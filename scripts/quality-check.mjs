import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const manifestText = await readFile(new URL("../manifest.webmanifest", import.meta.url), "utf8");
const serviceWorker = await readFile(new URL("../sw.js", import.meta.url), "utf8");

const inlineScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map((match) => match[1]).filter((source) => source.trim());

assert.equal(inlineScripts.length, 1, "Expected one inline KIVAROA Drama application script");
inlineScripts.forEach((source, index) => new vm.Script(source, { filename: "index-inline-" + index + ".js" }));

const manifest = JSON.parse(manifestText);
assert.equal(manifest.name, "KIVAROA — Drámy a audiopríbehy");
assert.equal(manifest.short_name, "KIVAROA");
assert.ok(html.includes("create-drama-credit-checkout"), "Credit packs must use the drama checkout function");
assert.ok(html.includes("drama_credit_wallets"), "Wallet balance must use the drama credit wallet");
assert.ok(html.includes("Zmluva s diablom"), "Drama catalogue must include the first sample title");
assert.ok(html.includes("Po polnoci"), "Drama catalogue must include the sample catalogue");
assert.ok(html.includes("35 KC"), "Paid episode price must be displayed");
assert.ok(html.includes("249 KC"), "Full drama unlock price must be displayed");
assert.ok(html.includes("s.price_credits"), "Published audio story prices must be rendered from the catalog");
assert.ok(!html.includes("približne 1,60 €"), "Audio section must not show an approximate euro conversion");
assert.ok(html.includes("unlock-audio-story"), "Audio unlock must use the server function");
assert.ok(html.includes("get-audio-playback"), "Audio playback must use signed URLs");
assert.ok(html.includes("unlock-drama-content"), "Drama unlock must use the server function");
assert.ok(html.includes("get-drama-playback"), "Drama playback must use signed URLs");
assert.ok(serviceWorker.includes("kivaroa-entertainment-v8"), "Drama PWA cache must be versioned");
assert.ok(serviceWorker.includes("./supabase-config.js"), "PWA must precache Supabase configuration");

console.log("KIVAROA Drama static quality checks passed.");
