// Hiragana and katakana for the Kana pages: the chart, each letter's page and writing practice.
// Katakana sits 0x60 code points after hiragana, so it is derived rather than listed.

export type Script = "hiragana" | "katakana";
export type KanaGroup = "dasar" | "dakuten" | "yoon";

export type Kana = {
	/** One character, or two for yōon (きゃ). */
	c: string;
	romaji: string;
	script: Script;
	group: KanaGroup;
	/** Row in the chart ("k" for か-row); empty for the vowels. */
	row: string;
	/** Column 0–4 (a i u e o) for dasar and dakuten, 0–2 (ya yu yo) for yōon. */
	col: number;
};

export const SCRIPTS: Script[] = ["hiragana", "katakana"];
export const SCRIPT_LABEL: Record<Script, string> = {
	hiragana: "Hiragana",
	katakana: "Katakana",
};
export const GROUP_LABEL: Record<KanaGroup, string> = {
	dasar: "Huruf dasar",
	dakuten: "Dakuten dan handakuten",
	yoon: "Yōon (bunyi gabungan)",
};

// Rows of the gojūon table, a-i-u-e-o. Null marks an empty cell.
type Row = [string, (readonly [string, string] | null)[]];
const BASIC: Row[] = [
	[
		"",
		[
			["あ", "a"],
			["い", "i"],
			["う", "u"],
			["え", "e"],
			["お", "o"],
		],
	],
	[
		"k",
		[
			["か", "ka"],
			["き", "ki"],
			["く", "ku"],
			["け", "ke"],
			["こ", "ko"],
		],
	],
	[
		"s",
		[
			["さ", "sa"],
			["し", "shi"],
			["す", "su"],
			["せ", "se"],
			["そ", "so"],
		],
	],
	[
		"t",
		[
			["た", "ta"],
			["ち", "chi"],
			["つ", "tsu"],
			["て", "te"],
			["と", "to"],
		],
	],
	[
		"n",
		[
			["な", "na"],
			["に", "ni"],
			["ぬ", "nu"],
			["ね", "ne"],
			["の", "no"],
		],
	],
	[
		"h",
		[
			["は", "ha"],
			["ひ", "hi"],
			["ふ", "fu"],
			["へ", "he"],
			["ほ", "ho"],
		],
	],
	[
		"m",
		[
			["ま", "ma"],
			["み", "mi"],
			["む", "mu"],
			["め", "me"],
			["も", "mo"],
		],
	],
	["y", [["や", "ya"], null, ["ゆ", "yu"], null, ["よ", "yo"]]],
	[
		"r",
		[
			["ら", "ra"],
			["り", "ri"],
			["る", "ru"],
			["れ", "re"],
			["ろ", "ro"],
		],
	],
	["w", [["わ", "wa"], null, null, null, ["を", "wo"]]],
	["nn", [["ん", "n"], null, null, null, null]],
];
const VOICED: Row[] = [
	[
		"g",
		[
			["が", "ga"],
			["ぎ", "gi"],
			["ぐ", "gu"],
			["げ", "ge"],
			["ご", "go"],
		],
	],
	[
		"z",
		[
			["ざ", "za"],
			["じ", "ji"],
			["ず", "zu"],
			["ぜ", "ze"],
			["ぞ", "zo"],
		],
	],
	[
		"d",
		[
			["だ", "da"],
			["ぢ", "ji"],
			["づ", "zu"],
			["で", "de"],
			["ど", "do"],
		],
	],
	[
		"b",
		[
			["ば", "ba"],
			["び", "bi"],
			["ぶ", "bu"],
			["べ", "be"],
			["ぼ", "bo"],
		],
	],
	[
		"p",
		[
			["ぱ", "pa"],
			["ぴ", "pi"],
			["ぷ", "pu"],
			["ぺ", "pe"],
			["ぽ", "po"],
		],
	],
];
// Yōon: an i-column letter plus a small ゃ ゅ ょ.
const YOON_BASES: [string, string][] = [
	["き", "ky"],
	["し", "sh"],
	["ち", "ch"],
	["に", "ny"],
	["ひ", "hy"],
	["み", "my"],
	["り", "ry"],
	["ぎ", "gy"],
	["じ", "j"],
	["び", "by"],
	["ぴ", "py"],
];

/** Hiragana to katakana; other characters pass through. */
export function toKatakana(s: string): string {
	return s.replace(/[\u3041-\u3096]/g, (ch) =>
		String.fromCharCode(ch.charCodeAt(0) + 0x60),
	);
}

function build(): Kana[] {
	const out: Kana[] = [];
	for (const script of SCRIPTS) {
		const conv = script === "hiragana" ? (s: string) => s : toKatakana;
		for (const [group, rows] of [
			["dasar", BASIC],
			["dakuten", VOICED],
		] as const)
			for (const [row, cells] of rows)
				cells.forEach((cell, col) => {
					if (cell)
						out.push({
							c: conv(cell[0]),
							romaji: cell[1],
							script,
							group,
							row,
							col,
						});
				});
		for (const [base, r] of YOON_BASES)
			(["ゃ", "ゅ", "ょ"] as const).forEach((small, col) => {
				out.push({
					c: conv(base + small),
					romaji: r + "auo"[col],
					script,
					group: "yoon",
					row: r,
					col,
				});
			});
	}
	return out;
}

export const KANA: Kana[] = build();
const BY_CHAR = new Map(KANA.map((k) => [k.c, k]));

export function kanaOf(c: string): Kana | undefined {
	return BY_CHAR.get(c);
}

/** Single letters that can be written on their own (yōon are written as two letters). */
export function writable(script: Script, groups: KanaGroup[]): Kana[] {
	return KANA.filter(
		(k) =>
			k.script === script && k.group !== "yoon" && groups.includes(k.group),
	);
}

/** The rows of one group in chart order, cells keyed by column. */
export function chartRows(
	script: Script,
	group: KanaGroup,
): { row: string; cells: (Kana | null)[] }[] {
	const width = group === "yoon" ? 3 : 5;
	const rows = new Map<string, (Kana | null)[]>();
	for (const k of KANA) {
		if (k.script !== script || k.group !== group) continue;
		let cells = rows.get(k.row);
		if (!cells) {
			cells = Array(width).fill(null);
			rows.set(k.row, cells);
		}
		cells[k.col] = k;
	}
	return [...rows].map(([row, cells]) => ({ row, cells }));
}

/** Previous and next letter of the same script, in chart order, skipping yōon. */
export function neighbours(c: string): { prev?: Kana; next?: Kana } {
	const k = kanaOf(c);
	if (!k) return {};
	const list = KANA.filter((x) => x.script === k.script && x.group !== "yoon");
	const i = list.indexOf(k);
	return { prev: list[i - 1], next: list[i + 1] };
}

/** The same sound in the other script (あ ↔ ア). */
export function counterpart(c: string): Kana | undefined {
	const k = kanaOf(c);
	if (!k) return undefined;
	const other = k.script === "hiragana" ? toKatakana(c) : katakanaToHira(c);
	return kanaOf(other);
}

function katakanaToHira(s: string): string {
	return s.replace(/[\u30a1-\u30f6]/g, (ch) =>
		String.fromCharCode(ch.charCodeAt(0) - 0x60),
	);
}

// Letters learners mix up, each with what tells them apart. Both directions are looked up.
const LOOKALIKES: [string, string, string][] = [
	["さ", "ち", "さ menghadap kanan, ち menghadap kiri."],
	["き", "さ", "き punya dua garis mendatar, さ satu."],
	["ぬ", "め", "ぬ punya ekor melingkar di ujung, め tidak."],
	["ね", "れ", "ね berakhir dengan lingkaran kecil, れ dengan ekor ke kanan."],
	[
		"ね",
		"わ",
		"ね berakhir dengan lingkaran kecil, わ melengkung tanpa lingkaran.",
	],
	["れ", "わ", "れ berakhir dengan ekor ke kanan, わ melengkung ke dalam."],
	["る", "ろ", "る punya lingkaran kecil di bawah, ろ tidak."],
	["は", "ほ", "ほ punya garis mendatar tambahan di atas."],
	["い", "り", "り garis kanannya lebih panjang dan turun ke bawah."],
	["こ", "に", "に punya garis tegak di kiri."],
	[
		"あ",
		"お",
		"あ garis mendatarnya memotong garis tegak; お punya titik di kanan atas.",
	],
	[
		"シ",
		"ツ",
		"シ: dua titik berjajar ke bawah, garis naik dari bawah. ツ: titik berjajar mendatar, garis turun dari atas.",
	],
	[
		"ソ",
		"ン",
		"ソ: titik di atas, garis turun dari atas. ン: titik di kiri, garis naik dari bawah.",
	],
	["ク", "ケ", "ケ garis mendatarnya lurus menembus ke kanan."],
	["ク", "タ", "タ punya garis pendek di tengah."],
	["ウ", "ワ", "ウ punya titik di atas, ワ tidak."],
	["フ", "ワ", "ワ punya garis tegak pendek di kiri."],
	["ヌ", "ス", "ヌ punya garis pendek melintang di tengah."],
	["コ", "ユ", "ユ garis bawahnya lebih panjang menembus ke kiri."],
	["チ", "テ", "チ goresan pertamanya miring, テ mendatar."],
	["ナ", "メ", "ナ garis mendatarnya lurus, メ dua garis menyilang miring."],
	["ル", "レ", "ル terdiri dari dua goresan, レ satu."],
	["カ", "か", "Bentuknya mirip, tapi か punya titik tambahan di kanan."],
	["ヘ", "へ", "Hampir sama; katakana ヘ lebih lurus dan bersudut."],
	["リ", "り", "Hampir sama; katakana リ lebih lurus."],
	["モ", "も", "も goresan tegaknya melengkung ke atas, モ lurus."],
	["キ", "き", "き punya lengkung terpisah di bawah, キ tidak."],
];

export function lookalikes(c: string): { c: string; tip: string }[] {
	return LOOKALIKES.flatMap(([a, b, tip]) =>
		a === c ? [{ c: b, tip }] : b === c ? [{ c: a, tip }] : [],
	);
}

/** Short notes on spelling or use, keyed by hiragana (the katakana letter shares the note). */
const NOTES: Record<string, string> = {
	し: "Ditulis shi, bukan si.",
	ち: "Ditulis chi, bukan ti.",
	つ: "Ditulis tsu, bukan tu. Versi kecilnya (っ) menggandakan konsonan berikutnya: きって = kitte.",
	ふ: "Ditulis fu; bunyinya di antara f dan h.",
	ん: "Satu-satunya huruf tanpa vokal.",
	を: "Dibaca o. Hampir hanya dipakai sebagai partikel objek.",
	は: "Sebagai partikel topik dibaca wa.",
	へ: "Sebagai partikel arah dibaca e.",
	ぢ: "Bunyinya sama dengan じ (ji). Jarang dipakai.",
	づ: "Bunyinya sama dengan ず (zu). Jarang dipakai.",
	や: "Versi kecilnya (ゃ) membentuk bunyi gabungan: き + ゃ = きゃ (kya).",
	ゆ: "Versi kecilnya (ゅ) membentuk bunyi gabungan: し + ゅ = しゅ (shu).",
	よ: "Versi kecilnya (ょ) membentuk bunyi gabungan: ち + ょ = ちょ (cho).",
};

// Particle uses are written in hiragana only.
const HIRAGANA_ONLY = new Set(["は", "へ", "を"]);

export function noteFor(c: string): string | undefined {
	const h = katakanaToHira(c);
	const katakana = h !== c;
	if (katakana && HIRAGANA_ONLY.has(h)) return undefined;
	const note = NOTES[h];
	// Examples in the note follow the script of the letter.
	return note && katakana ? toKatakana(note) : note;
}
