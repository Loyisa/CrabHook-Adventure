# CrabHook Adventure

Multilingual browser trainer for **Fishing Crab Adventure** ([https://cubk.cn/rust-adventure/](https://cubk.cn/rust-adventure/)).

## Quick Install

- **Userscript (Recommended)**: Install [CrabHook-Adventure.user.js](https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.user.js) with Tampermonkey / Violentmonkey / ScriptCat / Safari Userscripts.
- **Bookmarklet**: Copy [CrabHook-Adventure.bookmarklet.txt](https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.bookmarklet.txt) as a browser bookmark URL and click it on the game page.
- **DevTools Console**: Paste [CrabHook-Adventure.min.js](https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.min.js) into F12 Console.

> Desktop hotkey: **`INS`** (Windows/Linux) or **`Right Shift`** (macOS). On mobile, tap the floating crab to open the panel. Drag it to reposition it.

## Features

- **Online Co-op Safe Mode**
  - Automatically detects multiplayer rooms & PvE co-op runs (`run.net` / `RemoteBattle` / room lobby) and locks all balance-breaking cheats, stat/deck/world edits, and Game Speed (`1.00x` enforced) at both UI and runtime hook layers (online status in the HUD)
  - Preserves fair-play tools in co-op: **AGI** (`Play Advisor (Hints)`, `Auto Battle` with full `RemoteBattle` server-sync, Tank `t_*` & Priest `p_*` party AI + teammate `pal` selection, and `Deck Advisor`) plus `No Visual FX` and `Watermark`
- **Combat**
  - `God Mode`, `OneShot`, `No Popups`, `No Ads`, `No Junk Cards` (also blocks Chapter 2 permanent `debt` & MadIndie `dk_slop` babble), `Infinite Energy (0-Cost)`, `Damage Mult` (`1x` – `20x`, also amplifies Ultraman valuation crashes)
  - **No Ads** prevents forced shake ads and their Compute or HP cost. Tap the vending machine’s ad button to get the usual random discount without watching a video. The one-discount limit still applies. Popups and Junk cards have separate controls.
  - Edit Block and status stacks on the player or a selected enemy during a solo battle.
  - `Instant Win` (handles normal enemies, C++ `cheater` BSOD kill, Omega phase 2, Ultraman bankruptcy, and Dark Mode multi-wave evacuation/rescue cleanly), `+999 Block`, `Draw +3`, `+3 Energy`, `Clear Popups & Debuffs` (also clears `cite` fake rules, `deadlock` locks, and MadIndie masks/`dk_slop`)
- **Deck**
  - Browse cards across all four chapters, including production variants. Add base or upgraded cards to your hand or deck and redraw the hand.
  - Upgrade, revert or remove individual cards. Upgrade or revert the entire deck and purge Junk.
  - Search relics by name and inspect their effects before adding them.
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
  - `Game Speed` (`1.00x` – `5.00x`), `No Darkness (Fullbright)` (restores full overworld & battle lighting and enemy visibility), `No Visual FX`, top-right status display (shows `Light: XX%` in Dark Mode and `HINTS` / `AUTO` in battle)
  - `Unlock Codex` (all four chapters), `Unlock Ach` (all four chapters), `Unlock All Modes` (chapters and alternate modes)
  - 2-click confirmed `Reset Run` / `Reset Meta`

## Language

Choose **Settings → CrabHook language** to follow the game or select a language for the panel. The selection is stored under `crab-hook-locale`. It never changes the game's settings. Card faces, relics and stack-dependent effects use the running game's data and language.

The four [Hook catalogs](src/lang) share stable message IDs. For example, `ui.no_ads` labels a checkbox and `choice.boon_fund.cash` identifies a reward. Keep one string per key and preserve all placeholders. Use `msg(key, params)` for named substitutions, `format(key, ...args)` for numbered arguments and `messages(tree)` for nested structures. The advisor checks the game's active translator before using localized aliases to recognize text-only options.

Run `npm run build` followed by `npm test -- i18n` to verify the catalogs and localized options.

## Build & Test

```bash
npm ci
npm run build
npm test
```

Outputs in `dist/`:
- `CrabHook-Adventure.js` (readable DevTools console script)
- `CrabHook-Adventure.min.js` (minified console script)
- `CrabHook-Adventure.user.js` (Tampermonkey / Violentmonkey userscript)
- `CrabHook-Adventure.bookmarklet.txt` (gzip self-extracting `javascript:` bookmarklet)
