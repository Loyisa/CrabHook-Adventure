import labels from './labels.json' with { type: 'json' };
const ups = {
  Cost: '费用',
  Draw: '抽牌',
  Energy: '算力',
  Copy: '复制',
  Liq: '流动性',
  '/Turn': '每回合',
  'Self HP': '自损生命',
  Power: '能力',
  'Alarm Delay': '警报延迟',
  Hit: '攻击次数',
  '/X Dmg': '每点算力伤害',
  Dmg: '伤害',
  Block: '护盾',
  'Ally Atk': '队友攻击',
  Heal: '回复生命',
  RIIR: '重写警告',
  Vuln: '弃用',
  Weak: '限流',
  Confuse: '混淆',
  Err: '未处理错误',
  Pride: '傲慢',
  Craft: '手感',
  '/Stack': '每层效果',
  Short: '做空',
  Light: '电量',
};
const action = { UP: '升级', COPY: '复制', DEL: '删除', BUY: '购买', BEST: '推荐', 'NO GOLD': '金币不足' };
export function zh(str) {
  if (!str) return '';
  if (Object.hasOwn(labels, str)) return labels[str];
  if (str.includes(' / ') && !str.startsWith('Deck ')) return str.split(' / ').map(zh).join(' · ');
  if (str.includes(' · ')) return str.split(' · ').map(zh).join(' · ');
  let m;
  if ((m = str.match(/^([+-]\d+%?)\s*(.*)$/)) && ups[m[2]]) return ups[m[2]] + ' ' + m[1];
  if ((m = str.match(/^(UP|DEL|COPY|BUY|BEST|NO GOLD) (?:#(\d+) )?(-?[\d.]+)$/)))
    return action[m[1]] + (m[2] ? ' 第' + m[2] + '名' : '') + ' · ' + m[3] + '分';
  if (str.startsWith('Up: ')) return '升级 · ' + zh(str.slice(4));
  if (str.startsWith('DRAG -> ')) return '拖向' + str.slice(8);
  if (str.startsWith('PICK ')) return '选择' + str.slice(5);
  return str
    .replace(/^SCORE (.+)$/, '评分 $1')
    .replace(/^BAD BUGS \(-(\d+)G\)$/, '缺陷严重（−$1 金币）')
    .replace(/^Capped at (.+)$/, '上限 $1')
    .replace(/^Boost x(.+)$/, '强化 $1 倍')
    .replace(/^Purge (\d+) Debt$/, '清除 $1 张债务')
    .replace(/^Deck (\d+) \/ Weak$/, '牌组 $1 张 · 收益低')
    .replace(/^Deck (\d+) \/ Skip Copy$/, '牌组 $1 张 · 跳过复制')
    .replace(/^(.+)x->(.+)x RIIR$/, '重写 $1 倍→$2 倍')
    .replace(/^(.+)x->(.+)x Mul$/, '倍率 $1→$2')
    .replace(/^(.+)th->(.+)rd 3x$/, '三倍伤害改为第 $2 次触发')
    .replace(/^KILL \+(\d+)E$/, '击杀回 $1 算力')
    .replace(/^CLICK (\d+)X$/, '点击 $1 次')
    .replace(/^GEN #(\d+)$/, '生成第 $1 张');
}
