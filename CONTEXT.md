# CONTEXT.md — POLARITY PULSE (entry for make.fun bounty "Make the best arcade game", best-arcade-game-20261201-2000)

## The competition's rules, word for word (obey every one)

- The bounty asks for the best arcade game. It is played with keyboard and mouse, and it is complete, shown in screenshots of the game itself: one screen with the score at the top, lives or credits counted in a corner, a round or wave number, and a game over that shows the final score.
- It is original: your own idea, art, sounds, music and names. A game that copies an existing commercial game's names, characters, art, music or levels loses to an original one.
- The game is static files under game/ with no build step: served by any static HTTP server, game/index.html opens in desktop Chrome and plays with no network request. Every script, module, image, sound and font it loads is a file under game/ or a `data:` URI.
- Any JavaScript library or engine may be vendored under game/ (put a library under a directory named vendor, or as a `*.min.js` file), or none. Do NOT vendor a library: write the whole game yourself in small files.
- Your program, main.ts at the root of your repository, hands the game in: it copies game/ and screenshots/ from your repository to `/output` and writes `/output/dossier.json` with `buildDossier` from vendor/makefun-game.ts, as the starter's main.ts does. Outside the grader, `MAKEFUN_OUTPUT_DIR` stands in for `/output`. Keep the starter's main.ts behavior; only adjust it if the game needs it (never remove the dossier build).
- screenshots/ holds 3 or 4 PNG or JPEG screenshots of the game, taken by its maker; the first by name is the cover. They are real renders of the game's own code in a browser, never edited, composited or borrowed. Each at most 256 KiB, long side at most 1280, short side at least 480.
- vendor/makefun-game.ts is the kit's copy, unchanged.
- LICENSE at the root is an OSI-approved license (the starter's MIT is fine; keep it).
- game/ limits: at most 993 files and directories together, 48 MiB total, every path at most 1,000 UTF-8 bytes, game/index.html a regular file at most 1 MiB. Every reference (script src, link href, import, media src) must be a `data:` URI or a path to a regular file inside game/. No network loads.
- Every source .js/.mjs file and inline module script must parse as an ES module.
- The judge reads the dossier mostly through the screenshots: make them show the game at its best and most complete, each readable at a glance when shrunk.
- The judge's ranking criteria, most important first: (1) a complete arcade game shown in screenshots — score at top, lives/credits in a corner, round or wave number, game over with final score; (2) fun and depth — one rule learned in ten seconds and spent a hundred rounds mastering, patterns that escalate in a readable way, a scoring system that pays for risk; (3) feel and polish — instant restarts, controls that answer in the same frame, a clear reason for every death; (4) look and originality — bold readable sprites, high-contrast colour keeping the eye on the nearest threat, a signature look that is not a copy of a known cabinet game; (5) structure — the game's own source split into files with one clear job each, named for what they do (file and function names matter: the dossier outline shows them).
- Visual rule: nothing rendered may show a date earlier than 2026-12-01.
- A README.md at the repo root must contain the three live make.fun badge links (from how_to_submit.readme_template, owner/repo = alexbot233/best-arcade-game-20261201-2000), a short description and a "Run it" section (`node serve.ts`, then open http://localhost:8080). Keep the starter's README badge block if present.

## Game design (build exactly this; refine numbers as you see fit)

**POLARITY PULSE** — an original one-screen arcade game of polarity and nerve.

- One screen, arena field. You are a small glowing core controlled with WASD/arrow keys. Spacebar (or left click) FLIPS your polarity between VIOLET (+) and AMBER (−). Mouse click also flips. Polarity flip is instant and costs nothing but has a short cooldown (~150 ms) so it stays deliberate.
- Enemies spawn from the edges in escalating waves:
  - PALE DARTS (small neutral shards): harmless drifting debris; touching one breaks your chain (a soft penalty, never death). Darts always drift toward the arena center.
  - VIOLET SEEKERS (+): enemies that are attracted to you when you are VIOLET, and flee from you when you are AMBER. Touching a SEEKER while AMBER (opposite polarity) absorbs it: score, chain up.
  - AMBER WASPS (−): mirror image — attracted when AMBER, flee when VIOLET; absorb while VIOLET.
  - NEUTRON MINES (rare, striped): opposite polarity kills you instantly; matching polarity detonates them for a huge bonus. They never flee — they always chase slowly. This is the core risk/reward decision.
- One rule, ten seconds: "flip your polarity to attract what matches and absorb what doesn't; mines are worth the most but touching them wrong kills." Everything hangs off that one decision.
- Scoring that pays for risk: base absorb = 10 × wave. Absorbing while inside the "PULSE RING" — a ring drawn around the nearest mine — doubles the value and shows a "CLOSE CALL" flash. Chain multiplier: consecutive absorbs within 2.5 s raise a ×1..×8 chain; a dart touch or 2.5 s of nothing drops it. Chain is shown big near the score.
- Lives: 3, counted as three core pips in the top-right corner. Death only from wrong-polarity mine contact (and from wave 6+, seekers/wasps hitting you while you hold your own polarity too long in their field — see escalation). On losing a life: 0.8 s slow-mo shockwave, brief invulnerability, screen shake, then continue; the death reason is always printed in one line at the bottom ("AMBER MINE AT VIOLET POLARITY").
- Escalation keyed to progress, never random: wave N spawns its enemies over N×2.5 s at a spawn interval that shrinks with N, dart speed +6%/wave, mines appear from wave 3 (one), +1 mine every 3 waves. From wave 6, absorbing a seeker/wasp launches its "pulse bullet" back toward you at your polarity — dodge or flip to neutralize it. Every 5 waves the arena edge pulses a warning before a ring-of-darts pattern.
- HUD (one screen): SCORE at top center (big, tabular numerals), HIGH SCORE (persist in localStorage) under it, wave number "WAVE 04" top-left, 3 life pips top-right, chain multiplier floating near your core. Game over screen: final score huge, high score, wave reached, chain record, "PRESS ENTER TO RESTART" — restart is instant (one keypress, no delay), game over screen locks nothing else.
- Deterministic shot modes for screenshots: support URL query `?shot=start&seed=1`, `?shot=play&seed=1`, `?shot=end&seed=1` (keep the starter's shots.js/query convention and shots.json names). start = title screen with name POLARITY PULSE and controls; play = mid-wave-3 action with score visible, chain active, at least one mine and a CLOSE CALL ring visible; end = game over with final score. Seed 1 must render the same thing every time (seed the RNG).
- Look: neon vector minimalism on near-black (#0a0a12), everything drawn in code on canvas (no image assets needed). Violet = #b46bff, amber = #ffb347, danger red = #ff4d5a, darts pale grey. Glow via shadowBlur, trails via translucent overlay fill. High contrast: mines striped red/white and always the brightest thing. A subtle CRT scanline overlay for the signature look. Sound: tiny WebAudio bleeps generated in code (flip, absorb, chain up, death) with a mute toggle (M key); no audio files.
- Controls summary shown on start screen; everything works with keyboard alone; mouse click also flips polarity.

## File structure (one job per file, name files for what they do)

game/index.html (small shell), game/src/config.js, game/src/random.js (seeded RNG), game/src/input.js, game/src/audio.js (WebAudio bleeps), game/src/render.js (draw helpers, glow, scanlines), game/src/entities.js (core, darts, seekers, wasps, mines), game/src/waves.js (escalation schedule), game/src/score.js (chain, risk bonus, high score), game/src/world.js (game state machine: start/playing/gameover, collisions, shot modes), game/src/main.js (loop). All ES modules imported statically from index.html via a module script entry (no bundler, no import map needed).

screenshots/: 1-start.jpg, 2-play.jpg, 3-end.jpg (JPEG, each < 256 KiB, 1280x720), matching shots.json queries. shots.json must list name + query for each.

serve.ts serves game/ at http://localhost:8080 (keep the starter's). Keep main.ts and vendor/makefun-game.ts as the starter has them.

## Verification steps before finishing (do these)

1. `node --check` every game/src/*.js file — all must pass.
2. Run `MAKEFUN_OUTPUT_DIR=out node main.ts` and confirm it exits 0 and writes out/dossier.json.
3. Start `node serve.ts` (background) and confirm `curl -s http://localhost:8080/` returns index.html.
4. Kill the server before finishing.
