import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  catalogs, connectGameLocale, detectLanguage, format, hookLocale, keys, translateGame,
  messages, msg, plural, setGameLanguage, setHookLanguage, tags,
} from '../src/lang/index.js';
import { matchChoiceId, getMatchers, matchForgePromptId, extractBugsFromText } from '../src/ui/matchers.js';
import { formatAdvice } from '../src/ui/advice.js';
import { renderOverlayHtml } from '../src/ui/template.js';

const params = text => (text.match(/\{\w+\}/g) || []).sort();

export async function run() {
  console.log('\n=== 9. Localized messages, HUD identification and independent language selection ===');
  const source = catalogs.zh_CN;
  for (const [tag, locale] of Object.entries(tags)) {
    const dict = catalogs[locale];
    const raw = fs.readFileSync(new URL('../src/lang/' + locale + '.json', import.meta.url), 'utf8');
    const keyCount = [...raw.matchAll(/"(?:[^"\\]|\\.)*"\s*:/g)].length;
    assert.equal(keyCount, keys.length, locale + ' duplicate or missing keys');
    assert.deepEqual(Object.keys(dict).sort(), [...keys].sort(), locale);
    setGameLanguage(tag);
    setHookLanguage('auto');
    assert.equal(hookLocale(), locale);
    for (const key of keys) {
      assert.match(key, /^[a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+$/);
      assert.ok(typeof dict[key] === 'string' && dict[key].trim(), locale + ' empty ' + key);
      assert.deepEqual(params(dict[key]), params(source[key]), locale + ' placeholders ' + key);
      if (key.startsWith('choice.')) assert.equal(matchChoiceId(dict[key]), key.split('.')[1], key);
      if (key.startsWith('forge.')) assert.equal(matchForgePromptId(dict[key], getMatchers()), key.split('.')[1], key);
      if (key.startsWith('bug.') && key.endsWith('.description')) {
        assert.ok(extractBugsFromText(dict[key], getMatchers()).includes(key.split('.')[1]), key);
      }
    }
    const markup = renderOverlayHtml('', '1.8.0', key => {
      assert.ok(dict[key], key);
      return msg(key);
    });
    assert.ok(markup.includes(dict['ui.no_ads']));
    if (locale === 'en_US') assert.doesNotMatch(markup, /\p{Script=Han}/u);
    assert.equal(format('ui.multiplier', 3), dict['ui.multiplier'].replace('{0}', 3));
    assert.ok(keys.every(k => !/^(?:game|card|effect|relic|dialogue)\./.test(k)), 'no game catalogs');
    assert.deepEqual(messages({ flags: ['ui.no_ads', false] }), { flags: [dict['ui.no_ads'], false] });
    assert.equal(formatAdvice('CLEAR UI'), dict['reason.clear_ui']);
    assert.equal(msg('save.preview', { file: '$&.json' }).includes('$&.json'), true);
  }
  assert.equal(detectLanguage(['zh-Hant-HK']), 'zh-HK');
  assert.equal(detectLanguage(['zh-Hant']), 'zh-TW');
  assert.equal(detectLanguage(['zh-MO']), 'zh-HK');
  assert.equal(detectLanguage(['de', 'en-US']), 'en');
  assert.equal(detectLanguage(['fr']), 'zh-CN');
  for (const term of ['众筹款', '眾籌款', '群眾募資款', 'Crowdfunded Cash', 'Gain 90 Gold',
    '未鎖定的錢包', '获得90金币', 'An Unsold Coin', 'Unlocked Wallet']) {
    assert.equal(matchChoiceId(term), 'boon_fund', term);
  }
  assert.equal(matchChoiceId('Gain 900 Gold'), null);
  assert.equal(matchChoiceId('Overwrite save?'), null);
  assert.equal(matchChoiceId('Fight again?'), null);
  assert.equal(matchChoiceId('Remove a card. Gain 45 Gold.'), 'ev_stable_rm');
  setGameLanguage('en');
  setHookLanguage('zh-HK');
  assert.equal(msg('ui.flashlight_charge'), '電筒電量');
  const native = text => text === source['choice.boon_fund.cash'] ? 'Native reward' : text;
  connectGameLocale('zh-TW', native);
  assert.equal(hookLocale(), 'zh_HK', 'manual selection stays independent from the game');
  assert.equal(translateGame('众筹款'), 'Native reward');
  assert.equal(matchChoiceId('Native reward', getMatchers(native)), 'boon_fund');
  assert.equal(translateGame('unknown', () => { throw Error('unsupported'); }), 'unknown');
  setHookLanguage('auto');
  assert.equal(hookLocale(), 'zh_TW');
  connectGameLocale('en-US', null);
  assert.equal(translateGame('unchanged'), 'unchanged');
  setHookLanguage('zh-TW');
  assert.equal(msg('ui.flashlight_charge'), '手電筒電量');
  assert.equal(msg('ui.no_ads'), '封鎖廣告');
  setHookLanguage('auto');
  assert.equal(plural('ui.picker.count', 1), '1 item');
  assert.equal(plural('ui.picker.count', 2), '2 items');
  setGameLanguage('zh-CN');
  console.log('  [PASS] ' + keys.length + ' keys in each of ' + Object.keys(tags).length + ' catalogs');
}
