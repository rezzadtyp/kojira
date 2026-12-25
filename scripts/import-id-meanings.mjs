import fs from "node:fs";
import path from "node:path";

const file = process.argv[2];
if (!file) throw new Error("usage: node scripts/import-id-meanings.mjs <file.txt>");

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const expected = fs
	.readFileSync(path.join(root, "kanji-english.txt"), "utf8")
	.trim()
	.split("\n")
	.slice(1)
	.map((l) => l.split("\t")[0]);

const rows = fs.readFileSync(file, "utf8").replace(/​/g, "").trim().split("\n").slice(1);
if (rows.length !== expected.length)
	throw new Error(`row count ${rows.length} != ${expected.length}`);

const CJK = /[一-龯㐀-䶿]/;
const out = {};
const empty = [];
rows.forEach((line, i) => {
	const ch = expected[i];
	const found = line.match(CJK);
	if (found && found[0].normalize("NFKC") !== ch.normalize("NFKC")) throw new Error(`row ${i + 2}: found ${found[0]}, expected ${ch}`);
	const meanings = line
		.split("\t")
		.map((f) =>
			f
				.replace(/[一-龯㐀-䶿]/g, "")
				.replace(/\bN[1-5]\b/g, "")
				.replace(/^[\s;]+|[\s;]+$/g, ""),
		)
		.filter(Boolean)
		.join("; ")
		.split(";")
		.map((m) => m.trim())
		.filter((m) => m && !/^[-–—]+$/.test(m))
		.filter((m, j, arr) => arr.findIndex((x) => x.toLowerCase() === m.toLowerCase()) === j);
	if (meanings.length === 0) empty.push(ch);
	else out[ch] = meanings;
});

const dest = path.join(root, "src/data/curated/id-meanings.json");
fs.writeFileSync(dest, JSON.stringify(out, null, 1) + "\n");
console.log(`kanji with Indonesian meanings: ${Object.keys(out).length}`);
console.log(`rows left empty: ${empty.length}${empty.length ? " " + empty.slice(0, 40).join("") : ""}`);
