// Builds the component index (kanji → the components it contains) from KanjiVG, and checks the
// curated decompositions against it.
//
// Input:  scripts/data-src/kanjivg/kanji/*.svg (KanjiVG, CC BY-SA 3.0; see scripts/build-data.mjs)
// Output: public/data/components.json  { version, components: { "教": "孝耂老土子攵攴𠂉乂丿", … } }
//
// Usage: bun scripts/build-components.ts

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	componentChars,
	parseElementTree,
} from "../src/lib/decomposition/kanjivg-elements";
import type { CuratedEntry, ElementNode } from "../src/lib/decomposition/types";

const root = join(import.meta.dir, "..");
const svgDir = join(root, "scripts", "data-src", "kanjivg", "kanji");
if (!existsSync(svgDir)) {
	console.error(`Missing ${svgDir}. Download KanjiVG first (see scripts/build-data.mjs).`);
	process.exit(1);
}

const kanjiList = JSON.parse(
	readFileSync(join(root, "public", "data", "kanji.json"), "utf8"),
).kanji as { c: string }[];
const inDictionary = new Set(kanjiList.map((k) => k.c));

const components: Record<string, string> = {};
const trees = new Map<string, ElementNode>();
for (const f of readdirSync(svgDir)) {
	if (!/^[0-9a-f]{5}\.svg$/.test(f)) continue; // skip variant files (-Kaisho etc.)
	const ch = String.fromCodePoint(Number.parseInt(f.slice(0, 5), 16));
	if (!inDictionary.has(ch)) continue;
	const tree = parseElementTree(readFileSync(join(svgDir, f), "utf8"));
	if (!tree) continue;
	trees.set(ch, tree);
	const chars = componentChars(tree);
	if (chars.length) components[ch] = chars.join("");
}

const out = join(root, "public", "data", "components.json");
const body = JSON.stringify({ version: 1, components });
writeFileSync(out, body);
console.log(
	`components.json: ${Object.keys(components).length} kanji, ${(body.length / 1024).toFixed(0)} KB`,
);

// ---------- Check curated entries ----------

const curated = JSON.parse(
	readFileSync(join(root, "src", "data", "curated", "decomposition.json"), "utf8"),
) as Record<string, CuratedEntry>;
let problems = 0;
for (const [k, e] of Object.entries(curated)) {
	if (k.startsWith("$")) continue;
	const tree = trees.get(k);
	if (!tree) {
		console.warn(`  ${k}: no KanjiVG data; components will have no strokes`);
		continue;
	}
	const known = new Set(componentChars(tree));
	for (const c of e.components ?? [])
		if (!known.has(c.character)) {
			problems++;
			console.warn(`  ${k}: component ${c.character} not in KanjiVG (${[...known].join("")})`);
		}
}
console.log(problems ? `${problems} curated component(s) to check` : "curated entries match KanjiVG");
