import { toKatakana } from "#/lib/kana";
import { katakanaToHiragana } from "#/lib/romaji";

const VOWELS = "aiueo";
const ROWS: Record<string, string> = {
	"": "あいうえお",
	k: "かきくけこ",
	s: "さしすせそ",
	t: "たちつてと",
	n: "なにぬねの",
	h: "はひふへほ",
	m: "まみむめも",
	r: "らりるれろ",
	g: "がぎぐげご",
	z: "ざじずぜぞ",
	d: "だぢづでど",
	b: "ばびぶべぼ",
	p: "ぱぴぷぺぽ",
	x: "ぁぃぅぇぉ",
	l: "ぁぃぅぇぉ",
};
const Y_ROWS: Record<string, string> = {
	ky: "き",
	sy: "し",
	ty: "ち",
	cy: "ち",
	ny: "に",
	hy: "ひ",
	my: "み",
	ry: "り",
	gy: "ぎ",
	zy: "じ",
	jy: "じ",
	dy: "ぢ",
	by: "び",
	py: "ぴ",
};
const SOFT_ROWS: Record<string, string> = { sh: "し", ch: "ち", j: "じ" };

const TABLE = new Map<string, string>();
for (const [c, kana] of Object.entries(ROWS))
	[...kana].forEach((k, i) => TABLE.set(c + VOWELS[i], k));
for (const [c, k] of Object.entries(Y_ROWS))
	for (const [v, small] of ["aゃ", "iぃ", "uゅ", "eぇ", "oょ"])
		TABLE.set(`${c}${v}`, `${k}${small}`);
for (const [c, k] of Object.entries(SOFT_ROWS))
	for (const [v, small] of ["aゃ", "i", "uゅ", "eぇ", "oょ"])
		TABLE.set(`${c}${v}`, `${k}${small ?? ""}`);
for (const [romaji, kana] of Object.entries({
	ya: "や",
	yu: "ゆ",
	yo: "よ",
	ye: "いぇ",
	wa: "わ",
	wo: "を",
	wi: "うぃ",
	we: "うぇ",
	tsu: "つ",
	fu: "ふ",
	fa: "ふぁ",
	fi: "ふぃ",
	fe: "ふぇ",
	fo: "ふぉ",
	fyu: "ふゅ",
	va: "ゔぁ",
	vi: "ゔぃ",
	vu: "ゔ",
	ve: "ゔぇ",
	vo: "ゔぉ",
	thi: "てぃ",
	thu: "てゅ",
	dhi: "でぃ",
	dhu: "でゅ",
	twu: "とぅ",
	dwu: "どぅ",
	tsa: "つぁ",
	tse: "つぇ",
	tso: "つぉ",
	xya: "ゃ",
	xyu: "ゅ",
	xyo: "ょ",
	lya: "ゃ",
	lyu: "ゅ",
	lyo: "ょ",
	xtu: "っ",
	xtsu: "っ",
	ltu: "っ",
	ltsu: "っ",
	"-": "ー",
}))
	TABLE.set(romaji, kana);
const MAX_KEY = Math.max(...[...TABLE.keys()].map((k) => k.length));

export type KanaScript = "hiragana" | "katakana";

export function typeKana(
	input: string,
	{
		script = "hiragana",
		final = false,
	}: { script?: KanaScript; final?: boolean } = {},
): string {
	const s = input
		.normalize("NFKC")
		.toLowerCase()
		.replace(/[’‘`]/g, "'");
	let out = "";
	let i = 0;
	while (i < s.length) {
		const ch = s[i] ?? "";
		const next = s[i + 1];
		if (ch === "n" && (next === "n" || next === "'")) {
			out += "ん";
			i += 2;
			continue;
		}
		if (
			ch === "n" &&
			(next === undefined ? final : !`${VOWELS}y`.includes(next))
		) {
			out += "ん";
			i++;
			continue;
		}
		if (
			/[b-df-hj-mp-tv-z]/.test(ch) &&
			(next === ch || (ch === "t" && s.startsWith("ch", i + 1)))
		) {
			out += "っ";
			i++;
			continue;
		}
		let size = Math.min(MAX_KEY, s.length - i);
		while (size > 0 && !TABLE.has(s.slice(i, i + size))) size--;
		if (size > 0) {
			out += TABLE.get(s.slice(i, i + size));
			i += size;
			continue;
		}
		out += ch;
		i++;
	}
	return script === "katakana" ? toKatakana(out) : out;
}

const KEYS_FOR = new Map<string, string>();
for (const [romaji, kana] of TABLE)
	if (!KEYS_FOR.has(kana)) KEYS_FOR.set(kana, romaji);
for (const [kana, romaji] of [
	["し", "shi"],
	["ち", "chi"],
	["つ", "tsu"],
	["ふ", "fu"],
	["じ", "ji"],
	["しゃ", "sha"],
	["しゅ", "shu"],
	["しょ", "sho"],
	["ちゃ", "cha"],
	["ちゅ", "chu"],
	["ちょ", "cho"],
	["じゃ", "ja"],
	["じゅ", "ju"],
	["じょ", "jo"],
	["ん", "nn"],
] as const)
	KEYS_FOR.set(kana, romaji);

export function keysFor(kana: string): string {
	const s = katakanaToHiragana(kana);
	let out = "";
	let double = false;
	for (let i = 0; i < s.length; ) {
		const pair = KEYS_FOR.get(s.slice(i, i + 2));
		const ch = s[i] ?? "";
		if (ch === "っ" && /[か-ぽゔ]/.test(s[i + 1] ?? "")) {
			double = true;
			i++;
			continue;
		}
		const keys = pair && i + 1 < s.length ? pair : (KEYS_FOR.get(ch) ?? ch);
		out += double ? (keys.startsWith("ch") ? "t" : keys[0]) + keys : keys;
		double = false;
		i += pair && i + 1 < s.length ? 2 : 1;
	}
	return out;
}

const VOWEL_OF: Record<string, string> = {
	a: "あ",
	i: "い",
	u: "う",
	e: "え",
	o: "お",
};

export function sameKana(a: string, b: string): boolean {
	const plain = (x: string) => {
		let out = "";
		for (const ch of katakanaToHiragana(x).replace(/[\s〜~]/g, "")) {
			const last = out.at(-1);
			const vowel = last && (KEYS_FOR.get(last)?.at(-1) ?? "");
			out += ch === "ー" && vowel ? (VOWEL_OF[vowel] ?? ch) : ch;
		}
		return out;
	};
	return plain(a) === plain(b);
}
