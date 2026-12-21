// Drafts candidate Indonesian mnemonics for JLPT kanji that have none yet, from component
// glosses and shared on'yomi. Writes a review file; nothing here is shown to learners.
// Copy good drafts into src/data/curated/decomposition.json, rewrite them, and set verified
// to true only after review.
//
// Usage: bun scripts/draft-mnemonics.ts [--level n5] [--limit 100]
// Output: scripts/out/mnemonics.draft.json

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import glosses from "../src/data/curated/component-glosses.json";
import curated from "../src/data/curated/decomposition.json";
import idMeanings from "../src/data/curated/id-meanings.json";
import { draftMnemonic } from "../src/lib/decomposition/draft";
import { parseElementTree } from "../src/lib/decomposition/kanjivg-elements";
import { resolveDecomposition } from "../src/lib/decomposition/resolve";
import type { Kanji } from "../src/lib/kanji";

const root = join(import.meta.dir, "..");
const arg = (name: string) => {
	const i = process.argv.indexOf(`--${name}`);
	return i > 0 ? process.argv[i + 1] : undefined;
};
const level = arg("level")?.toLowerCase();
const limit = Number(arg("limit") ?? 1e9);
const levelNum = level ? Number(level.replace("n", "")) : null;

const list = JSON.parse(
	readFileSync(join(root, "public", "data", "kanji.json"), "utf8"),
).kanji as Kanji[];
const byChar = new Map(list.map((k) => [k.c, k]));
const { components } = JSON.parse(
	readFileSync(join(root, "public", "data", "components.json"), "utf8"),
) as { components: Record<string, string> };
const used = new Map<string, number>();
for (const s of Object.values(components))
	for (const c of new Set(Array.from(s))) used.set(c, (used.get(c) ?? 0) + 1);

const ids = idMeanings as Record<string, string[]>;
const lookups = {
	gloss: (c: string) => (glosses as Record<string, string>)[c],
	meaningsId: (c: string) => ids[c] ?? null,
	meaningsEn: (c: string) => byChar.get(c)?.en ?? null,
	usedIn: (c: string) => used.get(c) ?? 0,
};

const svgDir = join(root, "scripts", "data-src", "kanjivg", "kanji");
const out: Record<string, unknown> = {};
let count = 0;
const candidates = list
	.filter((k) => k.jl != null && (levelNum === null || k.jl === levelNum))
	.filter((k) => !(curated as Record<string, { mnemonicId?: string }>)[k.c]?.mnemonicId)
	.sort((a, b) => (b.jl ?? 0) - (a.jl ?? 0) || (a.jo ?? 1e9) - (b.jo ?? 1e9));

for (const k of candidates) {
	if (count >= limit) break;
	const file = k.cp ? join(svgDir, `${k.cp}.svg`) : "";
	const tree = file && existsSync(file) ? parseElementTree(readFileSync(file, "utf8")) : null;
	const d = resolveDecomposition(k.c, tree, undefined, lookups);
	if (!d.components.length) continue;
	const draft = draftMnemonic({
		decomposition: d,
		meaning: ids[k.c]?.[0] ?? "",
		on: k.onK,
		componentOn: (c) => byChar.get(c)?.onK ?? [],
	});
	if (!draft.mnemonicId && !draft.readingMnemonicId) continue;
	out[k.c] = {
		level: `N${k.jl}`,
		components: d.components.map((c) => `${c.character} ${c.meaningId ?? c.meaningEn ?? "?"}`),
		...draft,
	};
	count++;
}

const dir = join(root, "scripts", "out");
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "mnemonics.draft.json"), `${JSON.stringify(out, null, "\t")}\n`);
console.log(`${count} drafts → scripts/out/mnemonics.draft.json (unverified, for review)`);
