// Shadow DOM Dear ImGui Default Dark overlay markup.

export function renderOverlayHtml(styleCss) {
  return `<style>${styleCss}</style>
  <div class="adv-layer" id="adv-layer"></div>
  <div class="wm" id="wm"></div>
  <button class="mob-btn" id="mob-btn">Menu</button>
  <div class="win" id="win">
    <div class="tb" id="tb">
      <button class="ib" id="col" title="Collapse"><span class="tri"></span></button>
      <span class="tt" id="tt">CrabHook Adventure [INS]</span>
      <button class="ib" id="cls" title="Hide">x</button>
    </div>
    <div class="content">
      <div class="tabs" id="tabs">
        <button class="tab active" data-t="combat">Combat</button>
        <button class="tab" data-t="deck">Deck</button>
        <button class="tab" data-t="world">World</button>
        <button class="tab" data-t="agi">AGI</button>
        <button class="tab" data-t="misc">Misc</button>
      </div>

      <div class="pane active" data-p="combat">
        <div class="sep">Survival</div>
        <label class="chk"><input type="checkbox" data-c="godMode"><span>God Mode</span></label>
        <label class="chk"><input type="checkbox" data-c="noPopups"><span>No Popups</span></label>
        <label class="chk"><input type="checkbox" data-c="noJunk"><span>No Junk Cards</span></label>
        <button class="btn" id="b-clear-fx">Clear Popups &amp; Debuffs</button>

        <div class="sep">Offense</div>
        <label class="chk"><input type="checkbox" data-c="oneShot"><span>OneShot</span></label>
        <label class="chk"><input type="checkbox" data-c="infEnergy"><span>Infinite Energy (0-Cost)</span></label>
        <div class="sline">
          <div class="swrap"><input type="range" id="s-dmg" min="1" max="20" step="1"><span class="sval" id="v-dmg">1x</span></div>
          <span>Damage Mult</span>
        </div>

        <div class="sep">Battle Actions</div>
        <div class="grid2">
          <button class="btn" id="b-win">Instant Win</button>
          <button class="btn" id="b-block">+999 Block</button>
        </div>
        <div class="grid2">
          <button class="btn" id="b-draw">Draw +3</button>
          <button class="btn" id="b-en">+3 Energy</button>
        </div>
      </div>

      <div class="pane" data-p="deck">
        <div class="sep">Add Card</div>
        <input type="text" id="card-filter" placeholder="Filter cards...">
        <select id="card-sel"></select>
        <label class="chk"><input type="checkbox" data-c="cardUpgraded"><span>Upgraded (+)</span></label>
        <div class="grid2">
          <button class="btn" id="b-card-hand">Add to Hand</button>
          <button class="btn" id="b-card-deck">Add to Deck</button>
        </div>

        <div class="sep">Deck Tools</div>
        <div class="grid2">
          <button class="btn" id="b-up-all">Upgrade All</button>
          <button class="btn" id="b-purge">Purge Junk</button>
        </div>

        <div class="sep">Relics</div>
        <select id="relic-sel"></select>
        <div class="grid2">
          <button class="btn" id="b-add-relic">Add Relic</button>
          <button class="btn" id="b-all-relics">Unlock All Relics</button>
        </div>
      </div>

      <div class="pane" data-p="world">
        <div class="sep">Run Stats</div>
        <div class="row">
          <input type="number" id="in-hp" placeholder="HP" value="999">
          <button class="btn" id="b-hp">Set HP</button>
          <button class="btn" id="b-maxhp">Set MaxHP</button>
        </div>
        <div class="row">
          <input type="number" id="in-gold" placeholder="Gold" value="9999">
          <button class="btn" id="b-gold">Set Gold</button>
        </div>
        <div class="grid4">
          <button class="btn" id="b-g500">+500G</button>
          <button class="btn" id="b-g10k">+10KG</button>
          <button class="btn" id="b-g99k">99.9K</button>
          <button class="btn" id="b-heal">Heal</button>
        </div>

        <div class="sep">Exploration</div>
        <label class="chk"><input type="checkbox" data-c="freezeFoes"><span>Freeze Foes (No Aggro)</span></label>
        <label class="chk"><input type="checkbox" data-c="infLight"><span>Infinite Flashlight</span></label>
        <label class="chk"><input type="checkbox" data-c="noDarkness"><span>No Darkness (Fullbright)</span></label>
        <div class="grid2">
          <button class="btn" id="b-map">Reveal Map</button>
          <button class="btn" id="b-gates">Unlock Gates</button>
        </div>
        <button class="btn" id="b-services">Reset Shops &amp; Events</button>

        <div class="sep">Boss Fight</div>
        <div class="grid5">
          <button class="btn" data-boss="react">React</button>
          <button class="btn" data-boss="kubernetes">K8s</button>
          <button class="btn" data-boss="archlinux">Arch</button>
          <button class="btn" data-boss="cplusplus">C++</button>
          <button class="btn" data-boss="unsafe">Omega</button>
        </div>
        <div class="grid3">
          <button class="btn" data-boss="indie">Indie</button>
          <button class="btn" data-boss="viberust">Vibe</button>
          <button class="btn" data-boss="agent">Agent</button>
        </div>
        <div class="grid3">
          <button class="btn" data-boss="ultraman">Ultra</button>
          <button class="btn" data-boss="painter">Painter</button>
          <button class="btn" data-boss="madindie">MadIndie</button>
        </div>
      </div>

      <div class="pane" data-p="agi">
        <div class="sep">Battle</div>
        <label class="chk"><input type="checkbox" data-c="agiBattle"><span>Play Advisor (Hints)</span></label>
        <label class="chk"><input type="checkbox" data-c="autoBattle"><span>Auto Battle</span></label>

        <div class="sep">Deck Advisor</div>
        <label class="chk"><input type="checkbox" data-c="agi"><span>Enable Advisor</span></label>
        <div class="sub" id="agi-sub">
          <label class="chk"><input type="checkbox" data-c="agiPick"><span>Card &amp; Relic Picks</span></label>
          <label class="chk"><input type="checkbox" data-c="agiUpgrade"><span>Upgrade Cards</span></label>
          <label class="chk"><input type="checkbox" data-c="agiRemove"><span>Remove &amp; Copy Cards</span></label>
        </div>
      </div>

      <div class="pane" data-p="misc">
        <div class="sep">Engine &amp; Visuals</div>
        <div class="sline">
          <div class="swrap"><input type="range" id="s-spd" min="1" max="5" step="0.25"><span class="sval" id="v-spd">1.00x</span></div>
          <span>Game Speed</span>
        </div>
        <label class="chk"><input type="checkbox" data-c="noVisualFx"><span>No Visual FX</span></label>
        <label class="chk"><input type="checkbox" data-c="watermark"><span>Watermark</span></label>

        <div class="sep">Progression</div>
        <button class="btn" id="b-codex">Unlock All Codex</button>
        <button class="btn" id="b-ach">Unlock All Achievements</button>
        <button class="btn" id="b-endless">Unlock All Modes</button>

        <div class="sep">Save Management</div>
        <div class="grid2">
          <button class="btn warn" id="b-reset-run">Reset Run</button>
          <button class="btn warn" id="b-reset-meta">Reset Meta</button>
        </div>
      </div>
    </div>
  </div>`;
}
