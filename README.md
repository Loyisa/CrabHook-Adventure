# CrabHook Adventure

Dear ImGui Default Dark trainer for **Fishing Crab Adventure** ([https://cubk.cn/rust-adventure/](https://cubk.cn/rust-adventure/)).

## Quick Install

- **Userscript (Recommended)**: Install [CrabHook-Adventure.user.js](https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.user.js) with Tampermonkey / Violentmonkey / ScriptCat / Safari Userscripts.
- **Bookmarklet**: Copy [CrabHook-Adventure.bookmarklet.txt](https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.bookmarklet.txt) as a browser bookmark URL and click it on the game page.
- **DevTools Console**: Paste [CrabHook-Adventure.min.js](https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.min.js) into F12 Console.

> Desktop hotkey: **`INS`** (Windows/Linux) or **`Right Shift`** (macOS). Mobile: tap the top-left **`Menu`** button.

## Features

- **Combat**
  - `God Mode`, `No Popups`, `No Junk Cards` (also blocks Chapter 2 permanent `debt`), `Clear Popups & Debuffs` (also clears `cite` fake rules & `deadlock` locks)
  - `OneShot`, `Infinite Energy (0-Cost)`, `Damage Mult` (`1x` – `20x`, also amplifies Ultraman valuation crashes)
  - `Auto Battle` (smart turn-by-turn AI covering Chapter 1, Hard Mode, and Chapter 2: lethal targeting, threat-aware defense incl. `confuse`/`inject`, power/buff/craft/fork/shorting sequencing, smart Tab completion, popup closing, `clone`/`fork_fork`/`transmute`/`x_paste` picking, C++ `nullptr`/buffer-overflow BSOD, Omega `d_catch`/`d_todo`, Agent `inj_system`, Ultraman shorting & coup bounce, Vim `quit3`)
  - `Instant Win` (handles normal enemies, C++ `cheater` BSOD kill, Omega phase 2, and Ultraman bankruptcy cleanly), `+999 Block`, `Draw +3`, `+3 Energy`
- **Deck**
  - Filterable browser for all **154 cards** (Chapter 1, Hard Mode AI, Chapter 2 `hand`/`fork`/`inject`/`tab`/`short`/`k_*`, and junk cards; `Add to Hand` / `Add to Deck`, optional `Upgraded (+)`)
  - `Upgrade All` deck, `Purge Junk`
  - All **37 relics** selector (`Add Relic` / `Unlock All Relics`)
- **World**
  - Live `HP` / `MaxHP` / `Gold` editor, `+500G` / `+10KG` / `99.9K` / `Heal`
  - `Freeze Foes (No Aggro)`, `Reveal Map`, `Unlock Gates`, `Reset Shops & Events`
  - Direct Boss triggers — Chapter 1 (`React`, `K8s`, `Arch`, `C++`, `Omega`) & Chapter 2 (`Indie`, `Vibe`, `Agent`, `Ultra`)
- **Misc**
  - `Game Speed` (`1.00x` – `5.00x`), `No Visual FX`, top-right `Watermark`
  - `Unlock All Codex` (Ch1 + Ch2), `Unlock All Achievements` (Ch1 + Ch2), `Unlock Ch2 / Endless / Hard`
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
