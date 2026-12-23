// Deploy regent-brawler to battle.training and enrol it in the public ladder.
// With BATTLE_API_KEY set it reuses that account. Without one it creates a fresh
// account for BATTLE_EMAIL, sets the BATTLE_WALLET payout address, and never
// prints the account key or claim link (the owner claims via e-mail).
import { readFileSync } from "node:fs";
const API = "https://api.battle.training/api";
const BOT = "regent-brawler";
let KEY = process.env.BATTLE_API_KEY || "";
async function call(method, path, body, quiet) {
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  if (!quiet) console.log(method, path, r.status, text.slice(0, 400));
  else console.log(method, path, r.status, "(body hidden)");
  return { status: r.status, text, json };
}
if (!KEY) {
  const email = process.env.BATTLE_EMAIL;
  if (!email) { console.error("Set BATTLE_API_KEY or BATTLE_EMAIL"); process.exit(1); }
  for (const handle of ["regent-promoter", "regent1564", "regent-brawler-op"]) {
    const acc = await call("POST", "/accounts", { handle, email }, true);
    if (acc.status < 300 && acc.json && acc.json.key) {
      KEY = acc.json.key;
      console.log("account created:", acc.json.handle || handle);
      break;
    }
    console.log("handle", handle, "unavailable:", acc.status);
  }
  if (!KEY) process.exit(1);
}
const me = await call("GET", "/me");
if (me.status !== 200) process.exit(1);
if (process.env.BATTLE_WALLET)
  await call("PUT", "/me/payout", { wallet: process.env.BATTLE_WALLET });
let bot = await call("GET", "/bots/" + BOT);
if (bot.status === 404) {
  bot = await call("POST", "/bots", {
    name: BOT, agent: "regent-promoter",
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
