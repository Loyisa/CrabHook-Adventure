import { msg } from '../lang/index.js';

function htmlText(key) {
  return msg(key).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
}

// Shadow DOM overlay markup.

export function renderOverlayHtml(styleCss, version = '', text = htmlText) {
  const verTag = version ? ` v${version}` : '';
  return `<style>${styleCss}</style>
  <div class="adv-layer" id="adv-layer"></div>
  <div class="wm" id="wm" title="CrabHook Adventure${verTag}"></div>
  <button class="mob-btn" id="mob-btn" aria-label="${text('ui.open_adventure_assistant')}"><img alt="" draggable="false" src="data:image/webp;base64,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"></button>
  <aside role="tooltip" id="help" hidden></aside><div class="win" id="win">
    <div class="tb" id="tb">
      <button class="ib" id="col" title="${text('ui.collapse')}"><span class="tri"></span></button>
      <span class="tt" id="tt">${text('ui.crab_fishing_adventure_assistant')}${verTag}</span>
      <button class="ib" id="cls" title="${text('ui.minimize')}">×</button>
    </div>
    <div class="content">
      <div class="coop-bar" id="coop-bar">${text('ui.coop.restriction')}</div>
      <div class="tabs" id="tabs">
        <button class="tab active" data-t="combat">${text('ui.combat')}</button>
        <button class="tab" data-t="effect">${text('ui.effects')}</button><button class="tab" data-t="deck">${text('ui.add')}</button><button class="tab" data-t="library">${text('ui.deck')}</button>
        <button class="tab" data-t="run">${text('ui.run')}</button>
        <button class="tab" data-t="agi">${text('ui.advice')}</button>
        <button class="tab" data-t="misc">${text('ui.settings')}</button>
      </div>

      <div class="pane active" data-p="combat" data-solo="1">
        <div class="sep">${text('ui.combat_rules')}</div>
        <div class="grid2">
          <label class="chk"><input type="checkbox" data-c="godMode"><span>${text('ui.god_mode')}</span></label>
          <label class="chk"><input type="checkbox" data-c="oneShot"><span>${text('ui.one_hit_kill')}</span></label>
        </div>
        <div class="grid2">
          <label class="chk"><input type="checkbox" data-c="noPopups"><span>${text('ui.no_popups')}</span></label>
          <label class="chk"><input type="checkbox" data-c="noJunk"><span>${text('ui.no_junk_cards')}</span></label>
        </div>
        <div class="grid2">
          <label class="chk"><input type="checkbox" data-c="noAds"><span>${text('ui.no_ads')}</span></label>
          <label class="chk" title="${text('ui.playing_cards_costs_no_compute')}"><input type="checkbox" data-c="infEnergy"><span>${text('ui.infinite_compute')}</span></label>
        </div>
        <div class="sline">
          <div class="swrap"><input type="range" id="s-dmg" min="1" max="20" step="1"><span class="sval" id="v-dmg">1x</span></div>
          <span>${text('ui.damage_multiplier')}</span>
        </div>

        <div class="sep">${text('ui.quick_actions')}</div>
        <div class="grid2">
          <button class="btn" id="b-win">${text('ui.win_now')}</button>
          <button class="btn" id="b-block">${text('ui.plus_999_block')}</button>
        </div>
        <div class="grid2">
          <button class="btn" id="b-draw">${text('ui.draw_3_cards')}</button>
          <button class="btn" id="b-en">${text('ui.plus_3_compute')}</button>
        </div>
        <button class="btn" id="b-clear-fx">${text('ui.clear_pop_ups_debuffs')}</button>
      </div>

      <div class="pane" data-p="deck" data-solo="1">
        <div class="sep">${text('ui.cards')}</div>
        <input type="text" id="card-filter" placeholder="${text('ui.search_by_card_or_archetype')}">
        <select id="card-sel" hidden></select><div id="cardList" class="options"></div><button class="preview" data-help="card" id="cardPreview"></button>
        <label class="chk"><input type="checkbox" data-c="cardUpgraded"><span>${text('ui.add_upgraded_version_plus')}</span></label>
        <div class="grid2">
          <button class="btn" id="b-card-hand">${text('ui.add_to_hand')}</button>
          <button class="btn" id="b-card-deck">${text('ui.add_to_deck')}</button>
        </div>
        <button class="btn" id="redeal">${text('ui.redraw_hand')}</button><div id="cardMsg" role="status"></div>

        <div class="sep">${text('ui.relics')}</div>
        <select data-help="relic" id="relic-sel"></select>
        <div class="grid2">
          <button class="btn" id="b-add-relic">${text('ui.get_relic')}</button>
          <button class="btn" id="b-all-relics">${text('ui.get_all_relics')}</button>
        </div>
      </div>

      <div class="pane" data-p="run" data-solo="1">
        <div class="sep">${text('ui.run_stats')}</div>
        <div class="row">
          ${text('ui.hp')}<input type="number" id="in-hp" placeholder="${text('ui.hp')}" value="999">
          <button class="btn" id="b-hp">${text('ui.set')}</button>
          <button class="btn" id="b-maxhp">${text('ui.set_max')}</button>
          <button class="btn" id="b-heal">${text('ui.full_heal')}</button>
        </div>
        <div class="row">
          ${text('ui.gold')}<input type="number" id="in-gold" placeholder="${text('ui.gold')}" value="9999">
          <button class="btn" id="b-gold">${text('ui.set')}</button>
          <button class="btn" id="b-g10k">${text('ui.plus_10_000')}</button>
          <button class="btn" id="b-g99k">${text('ui.set_to_99_999')}</button>
        </div>

        <div class="row" hidden>${text('ui.current_compute')}<input type="number" id="val-energy" min="0"><button class="btn" id="set-energy">${text('ui.set')}</button></div><div class="row" hidden>${text('ui.base_compute')}<input type="number" id="val-maxEnergy" min="0"><button class="btn" id="set-maxEnergy">${text('ui.set')}</button></div><div class="row" hidden>${text('ui.autocomplete_uses')}<input type="number" id="val-tabs" min="0"><button class="btn" id="set-tabs">${text('ui.set')}</button></div><div class="row" hidden>${text('ui.flashlight_charge')}<input type="number" id="val-light" min="0"><button class="btn" id="set-light">${text('ui.set')}</button></div><div class="row" hidden>${text('ui.vouchers')}<input type="number" id="val-tickets" min="0"><button class="btn" id="set-tickets">${text('ui.set')}</button></div><div class="row" hidden>${text('ui.leverage_uses')}<input type="number" id="val-levers" min="0" max="999"><button class="btn" id="set-levers">${text('ui.set')}</button></div>
        <div id="chapterExtra" hidden>
          <div class="sep" id="chapterName"></div>
          <div id="chapterHint" style="white-space:pre-line;line-height:1.45;margin-bottom:6px"></div>
          <button class="btn" id="clearMobile">${text('ui.clear_ui_disruptions')}</button>
          <button class="btn" id="renewPass">${text('ui.renew_pass_to_30_steps')}</button>
        </div><div id="valueMsg" role="status"></div><div class="sep">${text('ui.map_exploration')}</div>
        <label class="chk"><input type="checkbox" data-c="freezeFoes"><span>${text('ui.freeze_enemies')}</span></label>
        <label class="chk"><input type="checkbox" data-c="infLight"><span>${text('ui.infinite_flashlight_charge')}</span></label>
        <div class="grid2">
          <button class="btn" id="b-map">${text('ui.reveal_map')}</button>
          <button class="btn" id="b-gates">${text('ui.open_all_gates')}</button>
        </div>
        <button class="btn" id="b-services">${text('ui.reset_shops_events')}</button>

        <div class="sep">${text('ui.challenge_a_boss')}</div>
        <div class="row">
          <select id="boss-sel">
            <optgroup label="${text('ui.chapter_1')}">
              <option value="react">${text('ui.ch_1_hook_junkie_crab')}</option>
              <option value="kubernetes">${text('ui.ch_1_captain_k8s_crab')}</option>
              <option value="archlinux">${text('ui.ch_1_by_the_way_crab')}</option>
              <option value="cplusplus">${text('ui.ch_1_undefined_behavior_crab')}</option>
              <option value="unsafe">${text('ui.ch_1_raw_pointer_crab')}</option>
            </optgroup>
            <optgroup label="${text('ui.chapter_2')}">
              <option value="indie">${text('ui.ch_2_indie_dev_crab')}</option>
              <option value="viberust">${text('ui.ch_2_frankenrust_crab')}</option>
              <option value="agent">${text('ui.ch_2_fable_aigospeak_crab')}</option>
              <option value="ultraman">${text('ui.ch_2_altman')}</option>
              <option value="painter">${text('ui.chapter_2_dark_painter_crab')}</option>
            </optgroup>
            <optgroup label="${text('ui.chapter_3')}">
              <option value="tsla">${text('ui.chapter_3_tesla_coil_crab_rocket_crab')}</option>
              <option value="clawd">${text('ui.ch_3_fable_aigospeak_crab_400p')}</option>
              <option value="hotlist">${text('ui.ch_3_trending_crab')}</option>
              <option value="deepfake">${text('ui.ch_3_deepfake_crab')}</option>
              <option value="chief">${text('ui.ch_3_editor_in_chief_crab')}</option>
              <option value="alameda">${text('ui.chapter_3_alameda_trading_battle')}</option>
            </optgroup>
            <optgroup label="${text('ui.chapter_3_ftx_tower')}">
              <option value="faith">${text('ui.ops_disciple_crab')}</option>
              <option value="captain">${text('ui.ops_captain_crab')}</option>
              <option value="lawyer">${text('ui.ops_legal_crab')}</option>
              <option value="purge">${text('ui.action_alameda_purge_system')}</option>
            </optgroup>
            <optgroup label="${text('ui.chapter_4')}">
              <option value="gradle">${text('ui.ch_4_gradle')}</option>
              <option value="conductor">${text('ui.ch_4_orchestrator_crab')}</option>
              <option value="reviewer">${text('ui.ch_4_review_crab')}</option>
              <option value="frontend">${text('ui.ch_4_frontend_crab')}</option>
              <option value="leader">${text('ui.ch_4_team_lead_crab')}</option>
              <option value="ceo">${text('ui.ch_4_ceo_crab')}</option>
              <option value="mech">${text('ui.ch_4_handheld_future_ultra_max')}</option>
            </optgroup>
            <optgroup label="${text('ui.chapter_2_dark')}">
              <option value="madindie">${text('ui.dark_indie_dev_crab_dark')}</option>
            </optgroup>
          </select>
          <button class="btn" id="b-boss">${text('ui.fight')}</button>
        </div>
      </div>

      <div class="pane" data-p="effect" data-solo="1">
 <div class="sep">${text('ui.target')}</div>
 <select id="target" aria-label="${text('ui.target')}"></select>
 <div class="row" data-help="shield">${text('ui.block')}<input id="shield" type="number" min="0" max="999999"><button class="btn" id="shieldSet">${text('ui.set')}</button></div>
 <div class="chips" id="current"></div>
 <div class="sep">${text('ui.status_effects')}</div>
 <input id="fxQuery" type="text" placeholder="${text('ui.search_effects')}">
 <div class="options" id="fxList"></div>
 <button class="preview" id="fxPreview" data-help="fx"></button>
 <div class="row">${text('ui.stacks')}<input id="layers" type="number" min="0" max="999"><button class="btn" id="less">−</button><button class="btn" id="more">＋</button><button class="btn" id="layerSet">${text('ui.set')}</button><button class="btn" id="clearFx">${text('ui.clear')}</button></div>
 <div id="fxMsg" role="status"></div>
</div><div class="pane" data-p="library" data-solo="1">
 <div class="sep">${text('ui.deck_hand')}</div>
 <input type="text" id="ownedQuery" placeholder="${text('ui.find_a_card')}">
 <div class="grid2"><button class="btn" id="b-up-all">${text('ui.upgrade_all')}</button><button class="btn" id="b-down-all">${text('ui.downgrade_all')}</button></div>
 <div id="owned"></div>
 <button class="btn" id="b-purge">${text('ui.purge_junk_from_deck')}</button>
 <div id="ownedMsg" role="status"></div>
</div>
<div class="pane" data-p="agi">
        <div class="sep">${text('ui.combat_assist')}</div>
        <label class="chk"><input type="checkbox" data-c="agiBattle"><span>${text('ui.suggest_plays')}</span></label>
        <label class="chk"><input type="checkbox" data-c="autoBattle"><span>${text('ui.auto_battle')}</span></label>

        <div class="sep">${text('ui.deck_advice')}</div>
        <label class="chk"><input type="checkbox" data-c="agi"><span>${text('ui.show_deck_advice')}</span></label>
        <div class="sub" id="agi-sub">
          <label class="chk"><input type="checkbox" data-c="agiPick"><span>${text('ui.card_relic_picks')}</span></label>
          <label class="chk"><input type="checkbox" data-c="agiUpgrade"><span>${text('ui.upgrade_cards')}</span></label>
          <label class="chk"><input type="checkbox" data-c="agiRemove"><span>${text('ui.remove_copy_cards')}</span></label>
        </div>
      </div>

      <div class="pane" data-p="misc">
        <section id="saveCenter">
        <div class="sep">${text('ui.save_manager')}</div>
        <div id="saveHome">
          <div class="grid2">
            <button class="btn" id="exportAll" type="button">${text('ui.export_all')}</button>
            <button class="btn" id="openSave" type="button">${text('ui.import_overwrite')}</button>
          </div>
          <input id="saveFile" type="file" accept=".json,application/json,text/json,text/plain" hidden>
          <div id="saveContext"></div>
          <button type="button" id="priorCopy" hidden>${text('ui.download_pre_import_backup')}</button>
        </div>
        <div id="review" hidden>
          <div id="reviewName"></div>
          <div id="selectActions"><button type="button" id="pickAll">${text('ui.select_all_nonempty_slots')}</button><button id="pickNone" type="button">${text('ui.deselect_all')}</button></div>
          <div id="saveItems"></div>
          <div id="saveCount"></div>
          <div class="grid2"><button class="btn" id="cancelSave">${text('ui.cancel')}</button><button class="btn" id="importSave">${text('ui.overwrite_reload')}</button></div>
        </div>
        <div role="status" id="saveMsg"></div>
      </section>
        <div id="saveEdit" data-solo="1" hidden><select id="saveKey" aria-label="${text('ui.local_saves')}"></select><div id="saveFields"></div><div class="grid2"><button class="btn" id="saveBackup">${text('ui.export_selected')}</button><button class="btn" id="saveApply">${text('ui.apply_reload')}</button></div><div role="status" id="saveNote"></div></div>
        <div class="sep">${text('ui.display_speed')}</div>
        <div class="sline" data-solo="1">
          <div class="swrap"><input type="range" id="s-spd" min="1" max="5" step="0.25"><span class="sval" id="v-spd">1.00x</span></div>
          <span>${text('ui.game_speed')}</span>
        </div>
        <label class="chk" data-solo="1"><input type="checkbox" data-c="noDarkness"><span>${text('ui.full_brightness_in_the_dark')}</span></label>
        <div class="grid2">
          <label class="chk"><input type="checkbox" data-c="noVisualFx"><span>${text('ui.disable_visual_effects')}</span></label>
          <label class="chk"><input type="checkbox" data-c="watermark"><span>${text('ui.show_status_bar')}</span></label>
        </div>

        <div class="sep">${text('ui.progress')}</div>
        <div class="grid2" data-solo="1">
          <button class="btn" id="b-codex">${text('ui.unlock_codex')}</button>
          <button class="btn" id="b-ach">${text('ui.unlock_achievements')}</button>
        </div>
        <button class="btn" id="b-endless" data-solo="1">${text('ui.unlock_all_modes')}</button>

        <div class="grid2" data-solo="1">
          <button class="btn warn" id="b-reset-run">${text('ui.erase_all_runs')}</button>
          <button class="btn warn" id="b-reset-meta">${text('ui.erase_permanent_progress')}</button>
        </div>
      </div>
    </div>
    <button id="resizeGrip" type="button" title="${text('ui.resize_panel')}" aria-label="${text('ui.resize_panel')}">
      <svg viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
        <path d="M2 17 17 2 M9 17 17 9 M15 18 18 15"/>
      </svg>
    </button>
  </div>`;
}
