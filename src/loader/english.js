// The game stores many glossary keys as Chinese object properties. Localizing
// their values alone leaves the automatic card highlights and tooltips empty.
function keywordIndex(input, translate) {
  const lookup = Object.create(null);
  for (const [key, value] of Object.entries(input)) {
    const term = translate(key);
    lookup[term] = value;
  }
  const names = Object.keys(lookup).sort((a, b) => b.length - a.length);
  const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [new RegExp('\\b(?:' + names.map(escape).join('|') + ')(?![A-Za-z0-9_])', 'g'), lookup];
}
function scaledTrait(e) {
  const desc = e.def.trait[1];
  return desc
    .replace(/(\d+) Block\b/g, (_, n) => Math.max(1, Math.round(n * Math.sqrt(e.big))) + ' Block')
    .replace(
      /\b(healing|heals?|resurrects with|revives with) (\d+) HP\b/gi,
      (_, verb, n) => verb + ' ' + Math.round(n * e.big) + ' HP',
    )
    .replace(
      /\b(deals only|deals|dealing|for|take|taking) (\d+) damage\b(?! to it)/gi,
      (_, verb, n) => verb + ' ' + Math.ceil(n * e.dmg) + ' damage',
    );
}
export function adaptCardText(s) {
  // Optional, version-specific presentation fixes. Older bundles keep their renderer.
  const active = 'window.crabText.en';
  window.crabText.keywordIndex = keywordIndex;
  window.crabText.scaledTrait = scaledTrait;
  const fix = (from, to) => {
    s = s.replace(from, () => to);
  };
  fix('mU=e=>e.def.trait[1].replace', 'mU=e=>' + active + '?window.crabText.scaledTrait(e):e.def.trait[1].replace');
  fix(
    'OC=e=>[new RegExp(Object.keys(e)',
    'OC=e=>' + active + '?window.crabText.keywordIndex(e,l):[new RegExp(Object.keys(e)',
  );
  fix('he.bugs[t][1]+`。`', 'he.bugs[t][1]+(' + active + '?". ":"。")');
  for (const a of [
    'PC(e).map(([,e])=>e).join(``)',
    'n.map(t=>FC(e,t)).join(``)',
    '<i class="bug">${n}</i>`).join(``)',
  ]) {
    fix(a, a.replace('join(``)', 'join(' + active + '?" ":"")'));
  }
  fix(
    'HC(t.text).replace(AC(t.id)',
    'HC(t.text).replace(/\\b1<\\/b> ((?:Attack |Temporary |extra |random )?)(cards|turns|times|stacks|attacks|uses|steps|copies)\\b/g,(_,prefix,w)=>"1</b> "+prefix+(w==="copies"?"copy":w.slice(0,-1))).replace(AC(t.id)',
  );
  return s;
}
