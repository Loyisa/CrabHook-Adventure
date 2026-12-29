# CrabHook Adventure

Multilingual browser trainer for **Fishing Crab Adventure** ([https://cubk.cn/rust-adventure/](https://cubk.cn/rust-adventure/)).

## Quick Install

- **Userscript (Recommended)**: Install [CrabHook-Adventure.user.js](https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.user.js) with Tampermonkey / Violentmonkey / ScriptCat / Safari Userscripts.
- **Bookmarklet**: Copy [CrabHook-Adventure.bookmarklet.txt](https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.bookmarklet.txt) as a browser bookmark URL and click it on the game page.
- **DevTools Console**: Paste [CrabHook-Adventure.min.js](https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.min.js) into F12 Console.

> Desktop hotkey: **`INS`** (Windows/Linux) or **`Right Shift`** (macOS); drag the resize handle (or use the arrow keys; double-click to reset) to resize the panel. On mobile, tap the floating crab to open the panel, or drag to reposition it.

## Features

- **Online Co-op Safe Mode**
  - Automatically detects multiplayer rooms & PvE co-op runs (`run.net` / `RemoteBattle` / room lobby) and locks all balance-breaking cheats, stat/deck/world edits, and Game Speed (`1.00x` enforced) at both UI and runtime hook layers (online status shown in the status bar)
  - Preserves fair-play tools in co-op: **AGI** (`Play Advisor (Hints)`, `Auto Battle` with full `RemoteBattle` server-sync, Tank `t_*` & Priest `p_*` party AI + teammate `pal` selection, and `Deck Advisor`) plus `No Visual FX` and the status bar
- **Combat & Effects**
  - `God Mode`, `One-Hit Kill`, `No Popups`, `No Ads`, `No Junk Cards` (also blocks Chapter 2 permanent `debt` & MadIndie `dk_slop` babble), `Infinite Compute` (0-cost plays), `Damage Mult` (`1x` – `20x`, also amplifies Ultraman valuation crashes)
  - **No Ads** blocks forced shake ads along with their Compute or HP penalties, and lets you claim the vending machine’s random ad discount without playing a video (preserving the one-discount limit). Popups and Junk cards remain independently toggleable.
  - Edit Block and status effect stacks on yourself or any selected enemy during solo battles from the **Effects** tab.
  - `Instant Win` (handles normal enemies, C++ `cheater` BSOD kill, Omega phase 2, Ultraman bankruptcy, and Dark Mode multi-wave evacuation/rescue cleanly), `+999 Block`, `Draw +3`, `+3 Compute`, `Clear Popups & Debuffs` (also clears `cite` fake rules, `deadlock` locks, and MadIndie masks/`dk_slop`)
- **Add & Deck**
  - Browse and filter cards across all four chapters (including production variants) with live card previews; add base or upgraded copies to your hand or deck, or redraw your hand on demand.
  - Upgrade, downgrade, or remove individual cards, upgrade or revert the entire deck at once, and purge Junk cards.
  - Search relics by name and preview their effects before adding one or unlocking all of them.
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
  - `Game Speed` (`1.00x` – `5.00x`), `Full brightness in the dark` (restores full overworld & battle lighting and enemy visibility), `Disable visual effects`, and a top-right status bar (showing `Light: XX%` in Dark Mode and `HINTS` / `AUTO` in battle)
  - **Save Manager**: export all or selected local saves as JSON, preview and selectively overwrite slots from the title screen (with automatic pre-import backup and rollback on failure), and edit HP/Gold directly on local saves
  - `Unlock Codex`, `Unlock achievements`, and `Unlock all modes` across all four chapters and alternate modes, plus 2-click confirmed run and permanent-progress resets

## Language

Open **Settings → CrabHook language** to follow the game’s locale or pick an independent language for the panel (`zh_CN`, `zh_TW`, `zh_HK`, `en_US`). Your choice is saved under `crab-hook-locale` without altering the game’s own settings, while card faces, relics, and stack-dependent effect descriptions always pull live from the running game.

All four catalogs in [`src/lang/`](src/lang) share a single set of stable message IDs (for example, `ui.no_ads` for a checkbox label and `choice.boon_fund.cash` for an event reward). Keep one string per key and preserve all `{placeholder}` tokens. Use `msg(key, params)` for named substitutions, `format(key, ...args)` for positional arguments, and `messages(tree)` for nested structures. When matching text-only game options, the advisor checks the game’s active translator first and falls back to localized catalog aliases.

After editing translations, run `npm run build` followed by `npm test -- i18n` to verify catalog parity, placeholders, and localized option matchers.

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
