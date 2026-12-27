# Combo Trainer

A browser practice tool for the Cabal Online combo gauge. It recreates the combo timing
system — the BAD / GOOD / EXCELLENT windows, the three difficulty tiers, and skill
cooldowns — so you can train your timing without the game.

All 9 classes are included, with every skill that has a combo cast time, real cooldowns,
and the original skill icons. The arena shows your fighter using each skill.

## Requirements

- [Node.js](https://nodejs.org) 20 or newer (check with `node --version`)

## Run it locally

```bash
npm install                  # install dependencies
node scripts/fetch-assets.mjs  # download the icon sprite sheets (not in git)
npm run dev                  # start the dev server
```

Then open the URL it prints (usually http://localhost:5173).

Other commands:

```bash
npm run build                # production build into dist/
npm run preview              # preview the production build
node --test src/combo/comboEngine.test.js   # run the timing tests
```

## How to play

- Press **Space** or the **Combo Start** skill (slot 1) to start a combo.
- Time each skill with keys **1–9** (or click the slots). Space uses the first skill on
  your bar that is off cooldown.
- Pressing a skill that is still on cooldown does nothing — it is not a miss.
- A miss (too early, too late, or no press before the deadline) ends the combo.
- Difficulty rises with your hit count: **Easy 1–10**, **Medium 11–20**, **Hardest 21+**.
- Click a skill in the list, then press 1–9 (or drag it) to put it on your bar.
- Esc stops the combo.
