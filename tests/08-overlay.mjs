import assert from 'node:assert/strict';
import vm from 'node:vm';
import { patchGameCode } from '../src/loader/patcher.js';
import { DEFAULT_CFG, loadCfg, saveCfg, PROTECT_KEYS } from '../src/config.js';
import { installHooks } from '../src/runtime/hooks.js';
import { renderOverlayHtml } from '../src/ui/template.js';
import { panelSize } from '../src/ui/gestures.js';
import { msgAt } from '../src/lang/index.js';

function testSettings() {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let data = '{}';
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => data,
      setItem: (_, value) => {
        data = value;
      },
    },
  });
  try {
    assert.equal(loadCfg().noAds, false);
    assert.equal(loadCfg().menuWidth, 0);
    assert.equal(loadCfg().menuHeight, 0);
    data = '{"noShake":true,"noJunk":true}';
    const cfg = loadCfg();
    assert.equal(cfg.noAds, true);
    cfg.noAds = false;
    Object.assign(cfg, panelSize(450, 315));
    saveCfg(cfg);
    assert.equal(loadCfg().menuWidth, 450);
    assert.equal(loadCfg().menuHeight, 315);
    assert.equal(loadCfg().noAds, false);
    assert.equal(loadCfg().noJunk, true);
    assert.equal('noShake' in JSON.parse(data), false);
    data = '{"noShake":true,"noAds":false}';
    assert.equal(loadCfg().noAds, false);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
}

async function testAdRules() {
  class Battle {
    ch4 = true;
    energy = 1;
    hp = 10;
    events = [];
    shake() {
      if (this.energy) this.energy--;
      else this.hp -= 2;
      this.events.push('ad');
      return true;
    }
    popups() {
      this.events.push('popup');
    }
    add(id) {
      this.events.push(id);
    }
  }
  class View {
    async show(ev) {
      return ev.type;
    }
  }
  const b = new Battle();
  const bv = new View();
  bv.b = b;
  const state = { run: {}, bv };
  const cfg = { ...DEFAULT_CFG };
  const room = {};
  installHooks({ cfg }, { BattleEngine: Battle, BattleView: View, STATE: state, ONLINE_STATE: room });

  cfg.noAds = true;
  assert.equal(b.shake(), false);
  assert.equal(b.energy, 1);
  b.energy = 0;
  assert.equal(b.shake(), false);
  assert.equal(b.hp, 10);
  assert.deepEqual(b.events, []);
  assert.equal(await bv.show({ type: 'ad' }), undefined);
  assert.equal(await bv.show({ type: 'ready' }), 'ready');
  b.popups();
  b.add('dirty_ad');
  assert.deepEqual(b.events, ['popup', 'dirty_ad'], 'separate popup and Junk rules');
  cfg.noAds = false;
  cfg.noPopups = cfg.noJunk = true;
  assert.equal(b.shake(), true);
  assert.equal(b.hp, 8);
  assert.equal(await bv.show({ type: 'ad' }), 'ad');
  cfg.noAds = true;
  b.ch4 = false;
  assert.equal(b.shake(), true);
  b.ch4 = true;
  for (const [obj, key] of [
    [state.run, 'net'],
    [room, 'room'],
    [b, 'far'],
  ]) {
    obj[key] = true;
    assert.equal(b.shake(), true, key);
    assert.equal(await bv.show({ type: 'ad' }), 'ad', key);
    delete obj[key];
  }
}

async function testVendingAds() {
  const fixture = `const shop={__name:"Vending",async watch(){
    if(busy.value||stock.off)return;busy.value=!0,sound("click");let seen=(meta.ads||[]);
    try{
      play();
      meta.ads=[...seen,1],stock.off=rates[Math.floor(Math.random()*rates.length)],view.shot.off(stock.off),sound("chest"),view.hud(),await view.shot.fill(items.value)
    }finally{await view.shot.focus(null),sync(),busy.value=!1}}
  };watch=shop.watch;`;
  const patch = raw => patchGameCode(raw, 'https://example.org/').code;
  for (const other of [fixture.replace('Vending', 'Cinema'), fixture.replace('shot.fill', 'shot.update')]) {
    assert.ok(!patch(other).includes('_shouldBlockAds'), 'leave unrelated or changed handlers alone');
  }

  const H = { cfg: { ...DEFAULT_CFG }, _attach() {} };
  const state = { run: {}, bv: { b: {} } };
  const online = {};
  installHooks(H, { STATE: state, ONLINE_STATE: online });
  const calls = [];
  const ctx = {
    window: { __CHA__: H },
    stock: {}, busy: { value: false }, meta: { ads: [] }, items: { value: 'prices' },
    rates: [9, 8.5, 5], Math: { floor: Math.floor, random: () => 0.5 },
    sound: name => calls.push(name), play: () => calls.push('play'), sync: () => calls.push('sync'),
    view: {
      hud: () => calls.push('hud'),
      shot: { off: n => calls.push(n), fill: items => calls.push(items), focus: () => calls.push('focus') },
    },
  };
  vm.runInNewContext(patch(fixture), ctx);
  H.cfg.noAds = true;
  ctx.busy.value = true;
  await ctx.watch();
  assert.deepEqual(calls, []);
  ctx.busy.value = false;
  await Promise.all([ctx.watch(), ctx.watch()]);
  await ctx.watch();
  assert.deepEqual(calls, ['click', 8.5, 'chest', 'hud', 'prices', 'sync']);
  assert.deepEqual(ctx.meta.ads, []);
  assert.equal(ctx.busy.value, false);

  for (const [obj, key] of [[state.run, 'net'], [online, 'room'], [state.bv.b, 'far'], [H.cfg, 'noAds']]) {
    calls.length = 0;
    ctx.stock.off = 0;
    obj[key] = key !== 'noAds';
    await ctx.watch();
    assert.ok(calls.includes('play'), key);
    delete obj[key];
  }
  assert.equal(ctx.meta.ads.length, 4);
  H.cfg.noAds = true;
  ctx.stock.off = 0;
  ctx.view.shot.fill = async () => { throw new Error('refresh failed'); };
  await assert.rejects(ctx.watch(), /refresh failed/);
  assert.equal(ctx.busy.value, false);
  assert.equal(ctx.stock.off, 8.5);
}

export async function run() {
  console.log('\n=== 8. Overlay, locale data and ad rules ===');
  const html = renderOverlayHtml('');
  assert.match(html, /id="resizeGrip"[^>]+aria-label=/);
  assert.deepEqual(panelSize(-10, 95), { menuWidth: 340, menuHeight: 240 });
  assert.deepEqual(panelSize(390.6, 901, 420, 550), { menuWidth: 391, menuHeight: 550 });
  assert.deepEqual(panelSize(912, 320, 510, 700), { menuWidth: 510, menuHeight: 320 });
  assert.ok(PROTECT_KEYS.has('crab-save-4'));
  assert.equal(html.match(/data-c="noAds"/g)?.length, 1);
  assert.match(html, /data-p="combat" data-solo="1"[^]*?data-c="noAds"><span>屏蔽广告<\/span>/);
  assert.equal(msgAt('ui.no_ads', 'en_US'), 'No Ads');
  testSettings();
  await testAdRules();
  await testVendingAds();
  console.log('  [PASS] toggle, config migration, ad costs, queued ads, vending discounts and co-op guards');
}
