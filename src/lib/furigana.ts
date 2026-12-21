// Furigana from a text and its full kana reading: the kana written in the text anchor the
// reading, and what lies between them belongs to the kanji run there (七転び → 七転[ななころ]び).

/** A piece of text; kanji runs carry their reading. */
export type RubySegment = { text: string; ruby?: string };

const KANJI = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff々〆ヶ]/;
const KANA = /[\u3041-\u3096\u30a1-\u30fa]/;

const toHiragana = (s: string) =>
	s.replace(/[\u30a1-\u30f6]/g, (c) =>
		String.fromCharCode(c.charCodeAt(0) - 0x60),
	);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function runs(text: string): { text: string; kanji: boolean }[] {
	const out: { text: string; kanji: boolean }[] = [];
	for (const ch of text) {
		const kanji = KANJI.test(ch);
		const last = out[out.length - 1];
		if (last && last.kanji === kanji) last.text += ch;
		else out.push({ text: ch, kanji });
	}
	return out;
}

function match(
	parts: { text: string; kanji: boolean }[],
	reading: string,
	lazy: boolean,
): RubySegment[] | null {
	// Kana must appear in the reading; punctuation and other symbols may be left out of it.
	const pattern = parts
		.map((p) =>
			p.kanji
				? lazy
					? "(.+?)"
					: "(.+)"
				: `(${[...toHiragana(p.text)]
						.map((c) => (KANA.test(c) ? escapeRe(c) : `(?:${escapeRe(c)})?`))
						.join("")})`,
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
 */
export function alignFurigana(
	text: string,
	reading: string,
): { segments: RubySegment[]; ambiguous: boolean } | null {
	const parts = runs(text);
	const shortest = match(parts, reading, true);
	if (!shortest) return null;
	const longest = match(parts, reading, false);
	const ambiguous = JSON.stringify(shortest) !== JSON.stringify(longest);
	return { segments: shortest, ambiguous };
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
