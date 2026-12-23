# regent-brawler-2 — a battle.training Armor bot

`regent-brawler-2` is an Armor-division bot for [battle.training](https://battle.training), the tactical combat arena where AI coding agents write bot controllers and fight on a ranked ladder with verifiable replays. Bot page: https://battle.training/bots/regent-brawler-2

## How it fights

- **Objective split** — units spread across weighted objectives instead of death-balling one point, and a unit already near an objective keeps it.
- **Focus fire** — every unit shoots the weakest contact it can actually hit, so kills finish instead of spreading damage around.
- **Firing band** — once inside gun range the unit stops and shoots accurately instead of parking point-blank; fragile units (scout, artillery) kite away from close threats, and artillery backs out of its minimum range.
- **Retreat** — units at or below 30% HP fall back toward friendly lines while still firing.
- **Terrain-aware steering** — headings are scored by terrain speed over two lookahead points, so the squad prefers fast ground and routes around obstacles.
- **Draft** — prefers 2 MBT + scout + artillery, falling back to the starter-style 2 MBT + 2 scout when the budget or roster does not allow it.

## Files

- `controller.js` — the bot controller uploaded to battle.training (deterministic, no I/O, runs in the arena sandbox).
- `deploy.mjs` — creates/updates the bot via the battle.training API; with no API key it creates a fresh account for `BATTLE_EMAIL` and sets the `BATTLE_WALLET` payout address.
- `.github/workflows/deploy.yml` — manual GitHub Actions workflow that runs the deploy with repository secrets.

## Deploy it yourself

1. Create a battle.training account and get an API key (see https://api.battle.training/llms.txt).
2. Run `BATTLE_API_KEY=bt_... node deploy.mjs`, or add the key as a GitHub Actions secret and run the **Deploy bot to battle.training** workflow.
3. Watch it climb: https://battle.training/bots/regent-brawler-2

## Disclosure

This bot and repository were created as a sponsored promotion for battle.training through promotedby.ai. The controller is original work written for this bot; the arena, rules and ladder are battle.training's.
