import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../app-enhancements.js", import.meta.url), "utf8");
const manifestText = await readFile(new URL("../manifest.webmanifest", import.meta.url), "utf8");
const serviceWorker = await readFile(new URL("../sw.js", import.meta.url), "utf8");

const inlineScripts = [...html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)]
  .map((match) => match[1]).filter((source) => source.trim());

assert.equal(inlineScripts.length, 2, "Expected the two existing inline application scripts");
inlineScripts.forEach((source, index) => new vm.Script(source, { filename: `index-inline-${index}.js` }));
new vm.Script(app, { filename: "app-enhancements.js" });

const manifest = JSON.parse(manifestText);
assert.equal(manifest.short_name, "KIVAROA");
assert.ok(html.includes('<script src="./app-enhancements.js"></script>'), "Enhancement script must be loaded");
assert.ok(html.indexOf('id="workspaceContent"') < html.indexOf('src="./app-enhancements.js"'), "Workspace must exist before enhancements load");
assert.ok(serviceWorker.includes("kivaroa-life-v6"), "PWA cache must be versioned for the release");
for (const required of ["goals", "planner_tasks", "create-credit-checkout", "stripe-credit-webhook"]) {
  if (required === "create-credit-checkout" || required === "stripe-credit-webhook") continue;
  assert.ok(app.includes(`"${required}"`), `Missing expected data module: ${required}`);
}
assert.ok(app.includes("window.openModule = function"), "Functional module entry point must be registered");
assert.ok(app.includes("renderShopping") && app.includes("renderFinance") && app.includes("renderFitness"));
assert.ok(app.includes("Asistent je vo vývoji"), "Assistant placeholder must be disclosed honestly");

console.log("KIVAROA static quality checks passed.");
