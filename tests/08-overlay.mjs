import assert from 'node:assert/strict';
import { DEFAULT_CFG, loadCfg, saveCfg, PROTECT_KEYS } from '../src/config.js';
import { installHooks } from '../src/runtime/hooks.js';
import { renderOverlayHtml } from '../src/ui/template.js';
import words from '../src/locales/en.json' with { type: 'json' };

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
    data = '{"noShake":true,"noJunk":true}';
    const cfg = loadCfg();
    assert.equal(cfg.noAds, true);
    cfg.noAds = false;
    saveCfg(cfg);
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

export async function run() {
  console.log('\n=== 8. Overlay, locale data and ad rules ===');
  const html = renderOverlayHtml('');
  assert.ok(PROTECT_KEYS.has('crab-save-4'));
  assert.equal(html.match(/data-c="noAds"/g)?.length, 1);
  assert.match(html, /data-p="combat" data-solo="1"[^]*?data-c="noAds"><span>禁止弹广告<\/span>/);
  assert.equal(words['禁止弹广告'], 'No Ads');
  for (const [key, value] of Object.entries(words)) {
    const tokens = text => (text.match(/\{\w+\}/g) || []).sort();
    assert.deepEqual(tokens(value), tokens(key), key);
  }
  testSettings();
  await testAdRules();
  console.log('  [PASS] toggle, config migration, ad costs, queued ads and co-op guards');
}
