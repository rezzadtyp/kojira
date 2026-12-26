import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { kanaToRomaji } from "../src/lib/romaji";
import {
	KANA_ROWS,
	type KanaRow,
	VOCAB_LEVELS,
	type VocabFile,
	type VocabLevel,
	type VocabRecord,
	vocabId,
} from "../src/lib/vocab";

type Raw = {
	kanji: string;
	hiragana: string;
	arti: string;
	category: string;
	romaji: string;
	artiByLocale: Record<string, string>;
};
type Forms = { kanji: string[]; kana: string[] };

const root = join(import.meta.dir, "..");
const readRaw = (level: VocabLevel): Raw[] =>
	JSON.parse(
		readFileSync(join(root, "scripts/kotoba-raw", `${level}.json`), "utf8"),
	).items;

const SPECIAL: Record<string, Forms> = {
	"|・・より ・・ほう": { kanji: [], kana: ["〜より〜ほう"] },
	"暖かい|あたたか(い)": { kanji: ["暖かい"], kana: ["あたたかい"] },
	"年月|としつき(ねんげつ)": { kanji: ["年月"], kana: ["としつき", "ねんげつ"] },
	"二十(歳)|はたち": { kanji: ["二十歳", "二十"], kana: ["はたち"] },
	"他(外)|ほか": { kanji: ["他", "外"], kana: ["ほか"] },
	"|ゆっくり/と": { kanji: [], kana: ["ゆっくり", "ゆっくりと"] },
	"|あげる(=やる)": { kanji: [], kana: ["あげる", "やる"] },
	"じゅうたん (カーペット)|じゅうたん (カーペット)": {
		kanji: [],
		kana: ["じゅうたん", "カーペット"],
	},
	"しいんと (する)|しいんと (する)": {
		kanji: [],
		kana: ["しいんと", "しいんとする"],
	},
	"勉強/勉強する|べんきょう·する": {
		kanji: ["勉強", "勉強する"],
		kana: ["べんきょう", "べんきょうする"],
	},
	"放送/放送する|ほうそう·する": {
		kanji: ["放送", "放送する"],
		kana: ["ほうそう", "ほうそうする"],
	},
	"堅/硬/固い|かたい": { kanji: ["固い", "堅い", "硬い"], kana: ["かたい"] },
	"けれど/けれども|": { kanji: [], kana: ["けれど", "けれども"] },
};

const split = (s: string) => [
	...new Set(
		s
			.split(/[、,/·]/)
			.map((x) => x.replace(/\s+/g, ""))
			.filter(Boolean),
	),
];

function formsOf(r: Raw): Forms {
	const special = SPECIAL[`${r.kanji}|${r.hiragana}`];
	if (special) return special;
	const kana = split(r.hiragana);
	return { kanji: split(r.kanji).filter((k) => !kana.includes(k)), kana };
}

const KANA_ONLY = /^[ぁ-んァ-ヶー〜]+$/;
const WORD = /^[一-龯㐀-䶿々〆ぁ-んァ-ヶー×]+$/;
const HAS_SYMBOL = /[一-龯㐀-䶿×]/;

function problem(r: Raw, f: Forms): string | null {
	if (!r.arti.trim()) return "arti kosong";
	if (!f.kana.length || !f.kana.every((k) => KANA_ONLY.test(k)))
		return "bacaan rusak";
	if (!f.kanji.every((k) => WORD.test(k) && HAS_SYMBOL.test(k)))
		return "kanji rusak";
	return null;
}

const ROWS: [RegExp, KanaRow][] = [
	[/[ぁ-おァ-オゔヴ]/, "あ"],
	[/[か-ごカ-ゴ]/, "か"],
	[/[さ-ぞサ-ゾ]/, "さ"],
	[/[た-どタ-ド]/, "た"],
	[/[な-のナ-ノ]/, "な"],
	[/[は-ぽハ-ポ]/, "は"],
	[/[ま-もマ-モ]/, "ま"],
	[/[ゃ-よャ-ヨ]/, "や"],
	[/[ら-ろラ-ロ]/, "ら"],
	[/[ゎ-んヮ-ン]/, "わ"],
];
function rowOf(kana: string): KanaRow {
	const first = kana.replace(/^〜/, "")[0] ?? "";
	const row = ROWS.find(([re]) => re.test(first))?.[1];
	if (!row) throw new Error(`No kana row for ${kana}`);
	return row;
}

function romajiOf(r: Raw, kana: string[]): string[] {
	if (SPECIAL[`${r.kanji}|${r.hiragana}`])
		return kana.map((k) => kanaToRomaji(k).replace(/〜/g, " ").trim());
	const words = r.romaji.split(/\s+/).filter(Boolean);
	if (kana.length === 1) return [words.join("")];
	return words.length === kana.length ? words : kana.map(kanaToRomaji);
}

const wordKeys = (f: Forms) =>
	(f.kanji.length ? f.kanji : [""]).flatMap((k) =>
		f.kana.map((r) => `${k}|${r}`),
	);

const seen = new Set<string>();
let broken = 0;
for (const level of VOCAB_LEVELS) {
	const byId = new Map<string, VocabRecord>();
	const keysHere: string[] = [];
	let easier = 0;
	for (const r of readRaw(level)) {
		const f = formsOf(r);
		const bad = problem(r, f);
		if (bad) {
			broken++;
			console.log(
				`  ${level} ${bad}: kanji="${r.kanji}" hiragana="${r.hiragana}" arti="${r.arti}" en="${r.artiByLocale.en}"`,
			);
			continue;
		}
		const keys = wordKeys(f);
		if (keys.some((k) => seen.has(k))) {
			easier++;
			continue;
		}
		keysHere.push(...keys);
		const item: VocabRecord = {
			...f,
			romaji: romajiOf(r, f.kana),
			arti: r.arti.trim(),
			row: rowOf(f.kana[0] ?? ""),
			artiByLocale: r.artiByLocale,
		};
		const twin = byId.get(vocabId(item));
		if (!twin) byId.set(vocabId(item), item);
		else if (twin.arti !== item.arti) {
			console.log(
				`  ${level} digabung: ${vocabId(item)} "${twin.arti}" + "${item.arti}"`,
			);
			twin.arti += `, ${item.arti}`;
			for (const [loc, text] of Object.entries(item.artiByLocale))
				twin.artiByLocale[loc] = [twin.artiByLocale[loc], text]
					.filter(Boolean)
					.join(", ");
		}
	}
	for (const k of keysHere) seen.add(k);
	const items = [...byId.values()].sort(
		(a, b) => KANA_ROWS.indexOf(a.row) - KANA_ROWS.indexOf(b.row),
	);
	const file: VocabFile = { level, count: items.length, items };
	writeFileSync(
		join(root, "public/data/kotoba", `${level}.json`),
		JSON.stringify(file),
	);
	console.log(
		`${level}.json: ${items.length} kata, ${easier} sudah ada di level lebih mudah`,
	);
}
console.log(`${broken} entri dilewati, perbaiki di scripts/kotoba-raw/`);
