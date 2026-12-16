// Hepburn-style romaji -> hiragana, for reading search (S-3).
// Handles digraphs (kya), sokuon (kka -> っ), syllabic n (n before a consonant or at the end),
// and long vowels typed with a macron or doubled vowel is left as-is.

const BASE: Record<string, string> = {
	a: "あ",
	i: "い",
	u: "う",
	e: "え",
	o: "お",
	ka: "か",
	ki: "き",
	ku: "く",
	ke: "け",
	ko: "こ",
	sa: "さ",
	shi: "し",
	si: "し",
	su: "す",
	se: "せ",
	so: "そ",
	ta: "た",
	chi: "ち",
	ti: "ち",
	tsu: "つ",
	tu: "つ",
	te: "て",
	to: "と",
	na: "な",
	ni: "に",
	nu: "ぬ",
	ne: "ね",
	no: "の",
	ha: "は",
	hi: "ひ",
	fu: "ふ",
	hu: "ふ",
	he: "へ",
	ho: "ほ",
	ma: "ま",
	mi: "み",
	mu: "む",
	me: "め",
	mo: "も",
	ya: "や",
	yu: "ゆ",
	yo: "よ",
	ra: "ら",
	ri: "り",
	ru: "る",
	re: "れ",
	ro: "ろ",
	wa: "わ",
	wi: "ゐ",
	we: "ゑ",
	wo: "を",
	ga: "が",
	gi: "ぎ",
	gu: "ぐ",
	ge: "げ",
	go: "ご",
	za: "ざ",
	ji: "じ",
	zi: "じ",
	zu: "ず",
	ze: "ぜ",
	zo: "ぞ",
	da: "だ",
	di: "ぢ",
	du: "づ",
	de: "で",
	do: "ど",
	ba: "ば",
	bi: "び",
	bu: "ぶ",
	be: "べ",
	bo: "ぼ",
	pa: "ぱ",
	pi: "ぴ",
	pu: "ぷ",
	pe: "ぺ",
	po: "ぽ",
	ja: "じゃ",
	ju: "じゅ",
	jo: "じょ",
	fa: "ふぁ",
	fi: "ふぃ",
	fe: "ふぇ",
	fo: "ふぉ",
	va: "ゔぁ",
	vi: "ゔぃ",
	vu: "ゔ",
	ve: "ゔぇ",
	vo: "ゔぉ",
	ye: "いぇ",
	wh: "う",
};

// Small kana digraphs: ky, sh, ch, ny, hy, my, ry, gy, by, py, ...
const COMBO_ROWS: Record<string, string> = {
	ky: "き",
	gy: "ぎ",
	sh: "し",
	sy: "し",
	ch: "ち",
	cy: "ち",
	ty: "ち",
	ny: "に",
	hy: "ひ",
	my: "み",
	ry: "り",
	by: "び",
	py: "ぴ",
};
const SMALL: Record<string, string> = {
	a: "ぁ",
	i: "ぃ",
	u: "ぅ",
	e: "ぇ",
	o: "ぉ",
	ya: "ゃ",
	yu: "ゅ",
	yo: "ょ",
};

const SYLLABLE_KEYS = Object.keys(BASE).sort((a, b) => b.length - a.length);

export function romajiToHiragana(input: string): string {
	const s = input
		.toLowerCase()
		.replace(/[^a-z'\- ]/g, "")
		.replace(/\s+/g, "");
	let out = "";
	let i = 0;
	while (i < s.length) {
		const ch = s[i];
		if (ch === "-" || ch === "'" || ch === " ") {
			i++;
			continue;
		}
		// Sokuon: doubled consonant (not n) -> small tsu
		if (
			ch !== "n" &&
			i + 1 < s.length &&
			s[i + 1] === ch &&
			!"aiueo".includes(ch)
		) {
			out += "っ";
			i++;
			continue;
		}
		// Syllabic n
		if (ch === "n") {
			const next = s[i + 1];
			if (next === "'") {
				out += "ん";
				i += 2;
				continue;
			}
			if (next === undefined || !"aiueony".includes(next)) {
				out += "ん";
				i++;
				continue;
			}
			if (next === "n") {
				out += "ん";
				i += 2;
				continue;
			}
		}
		// Youon and small kana: 3-letter combos like "kya", "shu"
		const combo = s.slice(i, i + 2);
		const vowel = s[i + 2];
		// Only a, u, o take a small ya/yu/yo; "shi", "chi" are plain syllables.
		if (COMBO_ROWS[combo] && vowel && "auo".includes(vowel)) {
			out += youon(COMBO_ROWS[combo], vowel);
			i += 3;
			continue;
		}
		// Standard syllables, longest first
		const match = SYLLABLE_KEYS.find((k) => s.startsWith(k, i));
		if (match) {
			out += BASE[match];
			i += match.length;
			continue;
		}
		// Unknown letter: keep it so search still shows something sensible
		out += ch;
		i++;
	}
	return out;
}

// Build a youon (e.g. き + ゃ) from a row kana and a vowel.
function youon(row: string, vowel: string): string {
	const small = { a: "ゃ", u: "ゅ", o: "ょ" }[vowel as "a" | "u" | "o"];
	if (!small) return row + SMALL[vowel];
	return row + small;
}

// Katakana -> hiragana, so search treats both scripts alike.
export function katakanaToHiragana(s: string): string {
	return s.replace(/[ァ-ヶ]/g, (c) =>
		String.fromCharCode(c.charCodeAt(0) - 0x60),
	);
}
