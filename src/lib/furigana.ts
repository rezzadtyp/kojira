export type RubySegment = { text: string; ruby?: string };

const KANJI = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff々〆ヶ]/;
const KANA = /[\u3041-\u3096\u30a1-\u30fa]/;
const RUBY_BASE = new RegExp(`${KANJI.source}|[0-9０-９]`);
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
	longest: RubySegment[];
} | null {
	const parts = runs(text);
	const shortest = match(parts, reading, true, bySound, loose);
	if (!shortest) return null;
	const longest = match(parts, reading, false, bySound, loose);
	const ambiguous = JSON.stringify(shortest) !== JSON.stringify(longest);
	return { segments: shortest, ambiguous, longest: longest ?? shortest };
}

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
