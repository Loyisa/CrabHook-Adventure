# CrabHook Adventure

Dear ImGui Default Dark trainer for **Fishing Crab Adventure** ([https://cubk.cn/rust-adventure/](https://cubk.cn/rust-adventure/)).

## Quick Install

- **Userscript (Recommended)**: Install [CrabHook-Adventure.user.js](https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.user.js) with Tampermonkey / Violentmonkey / ScriptCat / Safari Userscripts.
- **Bookmarklet**: Copy [CrabHook-Adventure.bookmarklet.txt](https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.bookmarklet.txt) as a browser bookmark URL and click it on the game page.
- **DevTools Console**: Paste [CrabHook-Adventure.min.js](https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.min.js) into F12 Console.

> Desktop hotkey: **`INS`** (Windows/Linux) or **`Right Shift`** (macOS). Mobile: tap the top-left **`Menu`** button.

## Features

- **Online Co-op Safe Mode**
  - Automatically detects multiplayer rooms & PvE co-op runs (`run.net` / `RemoteBattle` / room lobby) and locks all balance-breaking cheats, stat/deck/world edits, and Game Speed (`1.00x` enforced) at both UI and runtime hook layers (`CO-OP` badge in watermark)
  - Preserves fair-play tools in co-op: **AGI** (`Play Advisor (Hints)`, `Auto Battle` with full `RemoteBattle` server-sync, Tank `t_*` & Priest `p_*` party AI + teammate `pal` selection, and `Deck Advisor`) plus `No Visual FX` and `Watermark`
- **Combat**
  - `God Mode`, `OneShot`, `No Popups`, `No Junk Cards` (also blocks Chapter 2 permanent `debt` & MadIndie `dk_slop` babble), `Infinite Energy (0-Cost)`, `Damage Mult` (`1x` – `20x`, also amplifies Ultraman valuation crashes)
  - `Instant Win` (handles normal enemies, C++ `cheater` BSOD kill, Omega phase 2, Ultraman bankruptcy, and Dark Mode multi-wave evacuation/rescue cleanly), `+999 Block`, `Draw +3`, `+3 Energy`, `Clear Popups & Debuffs` (also clears `cite` fake rules, `deadlock` locks, and MadIndie masks/`dk_slop`)
- **Deck**
  - Filterable browser for all **224 cards** (Chapter 1, Hard Mode AI, Chapter 2 `hand`/`fork`/`inject`/`tab`/`short`/`k_*`, Dark Mode `dk_*`, Open-Weights NG+ `ds_*`, Co-op `t_*`/`p_*`, and junk cards; `Add to Hand` / `Add to Deck`, optional `Upgraded (+)`)
  - `Upgrade All` deck, `Purge Junk`
  - All **38 relics** selector (`Add Relic` / `Unlock All`, with full localized names across Ch1/Ch2/Dark)
- **Run**
  - Live `HP` (`Set` / `Max` / `Heal`, also refills Dark Mode flashlight to 100%) and `Gold` (`Set` / `+10K` / `99K`) editor
  - `Freeze Foes (No Aggro)`, `Infinite Flashlight` (0 drain on walk, dig, and light cards), `Reveal Map`, `Unlock Gates`, `Reset Shops & Events`
  - Chapter-grouped Boss Fight selector (`[Ch1]` React / K8s / Arch / C++ / Omega, `[Ch2]` Indie / Vibe / Agent / Ultraman / Painter, `[Dark]` MadIndie)
- **AGI**
  - **Battle**
    - `Play Advisor (Hints)` — live floating combat recommendations (`PLAY` + reason tag on card, `TARGET` on enemy, `PICK` on secondary card, `USE TAB` / `GEN #1`, `CLOSE`, `END TURN`) powered by the exact same battle AI without auto-playing cards
    - `Auto Battle` — optional independent switch to automatically execute the recommended combat actions (covers Chapter 1, Hard Mode, Chapter 2, Dark Mode Blackout, and Open-Weights NG+: lethal targeting, threat-aware defense incl. `confuse`/`inject`, power/buff/craft/fork/shorting/`ds_*` sequencing, smart Tab completion, zombie `vuln` anti-revive & multi-card `lunge` interrupt, `dk_slop` skip, `painter` fan armor, flashlight/wear awareness, popup closing, `clone`/`fork_fork`/`transmute`/`x_paste` picking, C++ `nullptr`/buffer-overflow BSOD, Omega `d_catch`/`d_todo`, Agent `inj_system`, Ultraman shorting & coup bounce, Vim `quit3`)
  - **Deck Advisor**
    - `Enable Advisor` with toggleable sub-advisors: `Card & Relic Picks` (rewards, shops, vending machines, Endless Loop routes, and Hard Mode AI Forge prompt selection + generated card `TAKE` / `REDO` / `DROP` bug decoding), `Upgrade Cards` (press bench), and `Remove & Copy Cards` (shredder/copy bench) — context-aware across deck synergies, relics, HP/battery/gold, Hard Mode AI bugs (plain & corporate slop), and remaining map foes/bosses
- **Misc**
  - `Game Speed` (`1.00x` – `5.00x`), `No Darkness (Fullbright)` (restores full overworld & battle lighting and enemy visibility), `No Visual FX`, top-right `Watermark` (shows `Light: XX%` in Dark Mode and `HINTS` / `AUTO` in battle)
  - `Unlock Codex` (Ch1 + Ch2), `Unlock Ach` (Ch1 + Ch2), `Unlock All Modes` (Ch2 / Endless / Hard / Dark / NG+)
  - 2-click confirmed `Reset Run` / `Reset Meta`

## Build & Test

```bash
npm install
npm run build
npm test
```

Outputs in `dist/`:
- `CrabHook-Adventure.js` (readable DevTools console script)
- `CrabHook-Adventure.min.js` (minified console script)
- `CrabHook-Adventure.user.js` (Tampermonkey / Violentmonkey userscript)
- `CrabHook-Adventure.bookmarklet.txt` (gzip self-extracting `javascript:` bookmarklet)
