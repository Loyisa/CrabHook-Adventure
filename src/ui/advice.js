import { catalogs, keys, msg } from '../lang/index.js';

// The upstream evaluator returns short English scoring tokens, including numeric deltas.
function tokenIndex(prefix) {
  return new Map(keys.filter(k => k.startsWith(prefix)).map(k => [catalogs.en_US[k], k]));
}
const reasons = tokenIndex('reason.');
const stats = tokenIndex('stat.');
const values = [
  [/^SCORE (.+)$/, 'points'],
  [/^BAD BUGS \(-(\d+)G\)$/, 'bad_bugs'],
  [/^Capped at (.+)$/, 'cap'],
  [/^Boost x(.+)$/, 'boost'],
  [/^Purge (\d+) Debt$/, 'debt'],
  [/^Deck (\d+) \/ Weak$/, 'weak'],
  [/^Deck (\d+) \/ Skip Copy$/, 'skip_copy'],
  [/^(.+)x->(.+)x RIIR$/, 'riir'],
  [/^(.+)x->(.+)x Mul$/, 'mul'],
  [/^(.+)th->(.+)rd 3x$/, 'triple'],
  [/^KILL \+(\d+)E$/, 'kill'],
  [/^CLICK (\d+)X$/, 'click'],
  [/^GEN #(\d+)$/, 'gen'],
];

export function formatAdvice(str) {
  if (!str) return '';
  if (reasons.has(str)) return msg(reasons.get(str));
  if (str.includes(' / ') && !str.startsWith('Deck ')) return str.split(' / ').map(formatAdvice).join(' · ');
  if (str.includes(' · ')) return str.split(' · ').map(formatAdvice).join(' · ');
  const stat = str.match(/^([+-]\d+%?)\s*(.*)$/);
  if (stat && stats.has(stat[2])) return msg(stats.get(stat[2])) + ' ' + stat[1];
  const score = str.match(/^(UP|DEL|COPY|BUY|BEST|NO GOLD) (?:#(\d+) )?(-?[\d.]+)$/);
  if (score) {
    const action = msg('advisor.action.' + score[1].replace(' ', '_'));
    return msg(score[2] ? 'advisor.rank' : 'advisor.score', { action, rank: score[2], score: score[3] });
  }
  if (str.startsWith('Up: ')) return msg('advisor.up', { value: formatAdvice(str.slice(4)) });
  if (str.startsWith('DRAG -> ')) return msg('advisor.drag', { target: str.slice(8) });
  if (str.startsWith('PICK ')) return msg('advisor.pick', { target: str.slice(5) });
  for (const [pattern, key] of values) {
    const match = str.match(pattern);
    if (match) return msg('advisor.' + key, { value: match[1], from: match[1], to: match[2] });
  }
  return str;
}
