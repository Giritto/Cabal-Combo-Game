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
