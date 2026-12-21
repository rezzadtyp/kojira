// Furigana from a text and its full kana reading: the kana written in the text anchor the
// reading, and what lies between them belongs to the kanji run there (七転び → 七転[ななころ]び).

/** A piece of text; kanji runs carry their reading. */
export type RubySegment = { text: string; ruby?: string };

const KANJI = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff々〆ヶ]/;
const KANA = /[\u3041-\u3096\u30a1-\u30fa]/;
// Digits take a reading too (2000年 → にせんねん), so they join the kanji runs.
const RUBY_BASE = new RegExp(`${KANJI.source}|[0-9０-９]`);
// Sentence punctuation: never part of a reading, so it splits the readings around it.
const PUNCT = "、。，．？！,.?!";

const toHiragana = (s: string) =>
	s.replace(/[\u30a1-\u30f6]/g, (c) =>
		String.fromCharCode(c.charCodeAt(0) - 0x60),
	);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function runs(text: string): { text: string; kanji: boolean }[] {
	const out: { text: string; kanji: boolean }[] = [];
	for (const ch of text) {
		const kanji = RUBY_BASE.test(ch);
		const last = out[out.length - 1];
		if (last && last.kanji === kanji) last.text += ch;
		else out.push({ text: ch, kanji });
	}
	return out;
}

// A reading made from romaji spells some kana by sound: the particles は, へ, を as wa, e, o,
// づ/ぢ as zu/ji, and a katakana long mark as the vowel itself (スキー → sukii).
const BY_SOUND: Record<string, string> = {
	は: "[はわ]",
	へ: "[へえ]",
	を: "[をお]",
	づ: "[づず]",
	ぢ: "[ぢじ]",
	ー: "[ーあいうえお]",
};

function kanaPattern(c: string, bySound: boolean): string {
	if (bySound && BY_SOUND[c]) return BY_SOUND[c];
	return KANA.test(c) ? escapeRe(c) : `(?:${escapeRe(c)})?`;
}

// Loanwords and Latin letters need no furigana, and romaji often spells them its own way
// (サラティガ → Saratiga, DVD) or leaves them out (トイレ（お手洗い） → Otearai).
const LOOSE = /[\u30a1-\u30faー・A-Za-zＡ-Ｚａ-ｚ]+/g;

function textPattern(text: string, bySound: boolean, loose: boolean): string {
	const one = (t: string) =>
		[...toHiragana(t)].map((c) => kanaPattern(c, bySound)).join("");
	if (!loose) return one(text);
	let out = "";
	let at = 0;
	for (const m of text.matchAll(LOOSE)) {
		out += `${one(text.slice(at, m.index))}(?:[^${PUNCT}]*)`;
		at = m.index + m[0].length;
	}
	return out + one(text.slice(at));
}

function match(
	parts: { text: string; kanji: boolean }[],
	reading: string,
	lazy: boolean,
	bySound: boolean,
	loose: boolean,
): RubySegment[] | null {
	// Kana must appear in the reading; punctuation and other symbols may be left out of it.
	const pattern = parts
		.map((p) =>
			p.kanji
				? lazy
					? `([^${PUNCT}]+?)`
					: `([^${PUNCT}]+)`
				: `(${textPattern(p.text, bySound, loose)})`,
		)
		.join("");
	const m = new RegExp(`^${pattern}$`).exec(
		toHiragana(reading.replace(/\s+/g, "")),
	);
	if (!m) return null;
	return parts.map((p, i) =>
		p.kanji ? { text: p.text, ruby: m[i + 1] } : { text: p.text },
	);
}

/**
 * Splits `text` into kanji runs with their reading and the text between them. `ambiguous` is
 * set when the reading can be divided more than one way (then the shortest readings win, which
 * may be wrong: give an annotated override instead). Null when the reading does not fit.
 * `bySound`: the reading was made from romaji, so it spells some kana by sound (see BY_SOUND).
 * `loose`: katakana and Latin letters match anything (see LOOSE). This can hand their sounds
 * to a neighbouring kanji, so check the readings it gives before trusting them.
 */
export function alignFurigana(
	text: string,
	reading: string,
	{
		bySound = false,
		loose = false,
	}: { bySound?: boolean; loose?: boolean } = {},
): {
	segments: RubySegment[];
	ambiguous: boolean;
	/** The other extreme: longest readings first. Equal to `segments` unless ambiguous. */
	longest: RubySegment[];
} | null {
	const parts = runs(text);
	const shortest = match(parts, reading, true, bySound, loose);
	if (!shortest) return null;
	const longest = match(parts, reading, false, bySound, loose);
	const ambiguous = JSON.stringify(shortest) !== JSON.stringify(longest);
	return { segments: shortest, ambiguous, longest: longest ?? shortest };
}

/** Parses hand-written furigana, "物[もの]の上手[じょうず]", for texts that cannot be aligned. */
export function parseAnnotated(s: string): RubySegment[] {
	const out: RubySegment[] = [];
	const re = new RegExp(`(${KANJI.source}+)\\[([^\\]]+)\\]`, "gu");
	let at = 0;
	for (const m of s.matchAll(re)) {
		if (m.index > at) out.push({ text: s.slice(at, m.index) });
		out.push({ text: m[1] ?? "", ruby: m[2] });
		at = m.index + m[0].length;
	}
	if (at < s.length) out.push({ text: s.slice(at) });
	return out;
}
