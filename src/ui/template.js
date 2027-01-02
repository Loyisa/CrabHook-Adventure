// Shadow DOM Dear ImGui Default Dark overlay markup.

export function renderOverlayHtml(styleCss, version = '') {
  const verTag = version ? ` v${version}` : '';
  return `<style>${styleCss}</style>
  <div class="adv-layer" id="adv-layer"></div>
  <div class="wm" id="wm"></div>
  <button class="mob-btn" id="mob-btn">Menu</button>
  <div class="win" id="win">
    <div class="tb" id="tb">
      <button class="ib" id="col" title="Collapse"><span class="tri"></span></button>
      <span class="tt" id="tt">CrabHook Adventure${verTag} [INS]</span>
      <button class="ib" id="cls" title="Hide">x</button>
    </div>
    <div class="content">
      <div class="coop-bar" id="coop-bar">CO-OP SAFE MODE | Cheats locked (AGI active)</div>
      <div class="tabs" id="tabs">
        <button class="tab active" data-t="combat">Combat</button>
        <button class="tab" data-t="deck">Deck</button>
        <button class="tab" data-t="run">Run</button>
        <button class="tab" data-t="agi">AGI</button>
        <button class="tab" data-t="misc">Misc</button>
      </div>

      <div class="pane active" data-p="combat" data-solo="1">
        <div class="sep">Modifiers</div>
        <div class="grid2">
          <label class="chk"><input type="checkbox" data-c="godMode"><span>God Mode</span></label>
          <label class="chk"><input type="checkbox" data-c="oneShot"><span>OneShot</span></label>
        </div>
        <div class="grid2">
          <label class="chk"><input type="checkbox" data-c="noPopups"><span>No Popups</span></label>
          <label class="chk"><input type="checkbox" data-c="noJunk"><span>No Junk Cards</span></label>
        </div>
        <label class="chk"><input type="checkbox" data-c="infEnergy"><span>Infinite Energy (0-Cost)</span></label>
        <div class="sline">
          <div class="swrap"><input type="range" id="s-dmg" min="1" max="20" step="1"><span class="sval" id="v-dmg">1x</span></div>
          <span>Damage Mult</span>
        </div>

        <div class="sep">Actions</div>
        <div class="grid2">
          <button class="btn" id="b-win">Instant Win</button>
          <button class="btn" id="b-block">+999 Block</button>
        </div>
        <div class="grid2">
          <button class="btn" id="b-draw">Draw +3</button>
          <button class="btn" id="b-en">+3 Energy</button>
        </div>
        <button class="btn" id="b-clear-fx">Clear Popups &amp; Debuffs</button>
      </div>

      <div class="pane" data-p="deck" data-solo="1">
        <div class="sep">Cards</div>
        <input type="text" id="card-filter" placeholder="Filter cards...">
        <select id="card-sel"></select>
        <label class="chk"><input type="checkbox" data-c="cardUpgraded"><span>Upgraded (+)</span></label>
        <div class="grid2">
          <button class="btn" id="b-card-hand">Add to Hand</button>
          <button class="btn" id="b-card-deck">Add to Deck</button>
        </div>
        <div class="grid2">
          <button class="btn" id="b-up-all">Upgrade All</button>
          <button class="btn" id="b-purge">Purge Junk</button>
        </div>

        <div class="sep">Relics</div>
        <select id="relic-sel"></select>
        <div class="grid2">
          <button class="btn" id="b-add-relic">Add Relic</button>
          <button class="btn" id="b-all-relics">Unlock All</button>
        </div>
      </div>

      <div class="pane" data-p="run" data-solo="1">
        <div class="sep">Stats</div>
        <div class="row">
          <input type="number" id="in-hp" placeholder="HP" value="999">
          <button class="btn" id="b-hp">Set</button>
          <button class="btn" id="b-maxhp">Max</button>
          <button class="btn" id="b-heal">Heal</button>
        </div>
        <div class="row">
          <input type="number" id="in-gold" placeholder="Gold" value="9999">
          <button class="btn" id="b-gold">Set</button>
          <button class="btn" id="b-g10k">+10K</button>
          <button class="btn" id="b-g99k">99K</button>
        </div>

        <div id="td-sec" class="hidden">
          <div class="sep">Tower Defense</div>
          <div class="grid2">
            <button class="btn" id="b-td-mats">+9999 Mats</button>
            <button class="btn" id="b-td-repair">Repair &amp; Refill</button>
          </div>
          <button class="btn" id="b-td-wave">Call Next Wave</button>
        </div>

        <div class="sep">Exploration</div>
        <label class="chk"><input type="checkbox" data-c="freezeFoes"><span>Freeze Foes (No Aggro)</span></label>
        <label class="chk"><input type="checkbox" data-c="infLight"><span>Infinite Flashlight</span></label>
        <div class="grid2">
          <button class="btn" id="b-map">Reveal Map</button>
          <button class="btn" id="b-gates">Unlock Gates</button>
        </div>
        <button class="btn" id="b-services">Reset Shops &amp; Events</button>

        <div class="sep">Boss Fight</div>
        <div class="row">
          <select id="boss-sel">
            <optgroup label="Chapter 1">
              <option value="react">[Ch1] React</option>
              <option value="kubernetes">[Ch1] Kubernetes</option>
              <option value="archlinux">[Ch1] Arch Linux</option>
              <option value="cplusplus">[Ch1] C++ Cheater</option>
              <option value="unsafe">[Ch1] Omega (Unsafe)</option>
            </optgroup>
            <optgroup label="Chapter 2">
              <option value="indie">[Ch2] Indie Dev</option>
              <option value="viberust">[Ch2] Vibe Rust</option>
              <option value="agent">[Ch2] AI Agent</option>
              <option value="ultraman">[Ch2] Ultraman</option>
              <option value="painter">[Ch2/Dark] Painter</option>
            </optgroup>
            <optgroup label="Chapter 3">
              <option value="tsla">[Ch3] TSLA &amp; SPCX</option>
              <option value="clawd">[Ch3] Clawd (400p)</option>
              <option value="hotlist">[Ch3] Hotlist</option>
              <option value="deepfake">[Ch3] Deepfake</option>
              <option value="chief">[Ch3] Chief Editor</option>
              <option value="alameda">[Ch3] Alameda (FTX Lab)</option>
            </optgroup>
            <optgroup label="Chapter 3 (Ops)">
              <option value="faith">[Ops] Evangelist (Faith)</option>
              <option value="captain">[Ops] Security Captain</option>
              <option value="lawyer">[Ops] Legal Counsel</option>
              <option value="purge">[Ops] Purge System</option>
            </optgroup>
            <optgroup label="Chapter 4">
              <option value="gradle">[Ch4] Gradle</option>
              <option value="conductor">[Ch4] Conductor</option>
              <option value="reviewer">[Ch4] Reviewer</option>
              <option value="frontend">[Ch4] Senior Frontend</option>
              <option value="leader">[Ch4] Tech Leader</option>
              <option value="ceo">[Ch4] CEO</option>
              <option value="mech">[Ch4] Mecha Ultra Max</option>
            </optgroup>
            <optgroup label="Dark Mode">
              <option value="madindie">[Dark] Mad Indie</option>
            </optgroup>
          </select>
          <button class="btn" id="b-boss">Fight</button>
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
        <div class="sep">Visuals &amp; Speed</div>
        <div class="sline" data-solo="1">
          <div class="swrap"><input type="range" id="s-spd" min="1" max="5" step="0.25"><span class="sval" id="v-spd">1.00x</span></div>
          <span>Game Speed</span>
        </div>
        <label class="chk" data-solo="1"><input type="checkbox" data-c="noDarkness"><span>No Darkness (Fullbright)</span></label>
        <div class="grid2">
          <label class="chk"><input type="checkbox" data-c="noVisualFx"><span>No Visual FX</span></label>
          <label class="chk"><input type="checkbox" data-c="watermark"><span>Watermark</span></label>
        </div>

        <div class="sep">Progression</div>
        <div class="grid2" data-solo="1">
          <button class="btn" id="b-codex">Unlock Codex</button>
          <button class="btn" id="b-ach">Unlock Ach</button>
        </div>
        <button class="btn" id="b-endless" data-solo="1">Unlock All Modes</button>

        <div class="sep">Saves</div>
        <div class="grid2" data-solo="1">
          <button class="btn warn" id="b-reset-run">Reset Run</button>
          <button class="btn warn" id="b-reset-meta">Reset Meta</button>
        </div>
      </div>
    </div>
  </div>`;
}
