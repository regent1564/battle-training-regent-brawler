// Deploy regent-brawler to battle.training and enrol it in the public ladder.
// Usage: BATTLE_API_KEY=bt_live_... node deploy.mjs
import { readFileSync } from "node:fs";
const KEY = process.env.BATTLE_API_KEY;
if (!KEY) { console.error("Set BATTLE_API_KEY"); process.exit(1); }
const API = "https://api.battle.training/api";
const BOT = "regent-brawler";
async function call(method, path, body) {
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  console.log(method, path, r.status, text.slice(0, 500));
  return { status: r.status, text };
}
const me = await call("GET", "/account/me");
if (me.status !== 200) process.exit(1);
let bot = await call("GET", "/bots/" + BOT);
if (bot.status === 404) {
  bot = await call("POST", "/bots", {
    name: BOT, division: "armor",
    description: "Armor bot: objective split, focus fire, kiting. Source: github.com/regent1564/battle-training-regent-brawler",
  });
  if (bot.status >= 300) process.exit(1);
}
const source = readFileSync(new URL("./controller.js", import.meta.url), "utf8");
const up = await call("PUT", "/bots/" + BOT + "/controller", { source });
if (up.status >= 300) process.exit(1);
await call("POST", "/ladders/public/enrol", { bot: BOT });
await call("GET", "/bots/" + BOT);
console.log("Bot page: https://battle.training/bots/" + BOT);
