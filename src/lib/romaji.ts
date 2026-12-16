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

// ---------- Kana -> romaji (Hepburn), for showing how a reading is spelled ----------

const KANA_ROMAJI: Record<string, string> = {
	あ: "a",
	い: "i",
	う: "u",
	え: "e",
	お: "o",
	か: "ka",
	き: "ki",
	く: "ku",
	け: "ke",
	こ: "ko",
	さ: "sa",
	し: "shi",
	す: "su",
	せ: "se",
	そ: "so",
	た: "ta",
	ち: "chi",
	つ: "tsu",
	て: "te",
	と: "to",
	な: "na",
	に: "ni",
	ぬ: "nu",
	ね: "ne",
	の: "no",
	は: "ha",
	ひ: "hi",
	ふ: "fu",
	へ: "he",
	ほ: "ho",
	ま: "ma",
	み: "mi",
	む: "mu",
	め: "me",
	も: "mo",
	や: "ya",
	ゆ: "yu",
	よ: "yo",
	ら: "ra",
	り: "ri",
	る: "ru",
	れ: "re",
	ろ: "ro",
	わ: "wa",
	ゐ: "i",
	ゑ: "e",
	を: "o",
	ん: "n",
	が: "ga",
	ぎ: "gi",
	ぐ: "gu",
	げ: "ge",
	ご: "go",
	ざ: "za",
	じ: "ji",
	ず: "zu",
	ぜ: "ze",
	ぞ: "zo",
	だ: "da",
	ぢ: "ji",
	づ: "zu",
	で: "de",
	ど: "do",
	ば: "ba",
	び: "bi",
	ぶ: "bu",
	べ: "be",
	ぼ: "bo",
	ぱ: "pa",
	ぴ: "pi",
	ぷ: "pu",
	ぺ: "pe",
	ぽ: "po",
	ゔ: "vu",
	ぁ: "a",
	ぃ: "i",
	ぅ: "u",
	ぇ: "e",
	ぉ: "o",
	ゃ: "ya",
	ゅ: "yu",
	ょ: "yo",
	ゎ: "wa",
};

const YOUON_SMALL: Record<string, string> = { ゃ: "a", ゅ: "u", ょ: "o" };

/** Hiragana or katakana -> Hepburn romaji. Other characters (".", "-") pass through. */
export function kanaToRomaji(input: string): string {
	const s = katakanaToHiragana(input);
	let out = "";
	for (let i = 0; i < s.length; i++) {
		const ch = s[i];
		const next = s[i + 1];

		// Sokuon: double the next consonant (っち -> tchi)
		if (ch === "っ") {
			const r = next ? syllable(s, i + 1).romaji : "";
			out += r.startsWith("ch")
				? "t"
				: r[0] && !"aiueo".includes(r[0])
					? r[0]
					: "";
			continue;
		}
		// Long vowel mark: repeat the previous vowel
		if (ch === "ー") {
			const v = out.match(/[aiueo](?=[^aiueo]*$)/)?.[0];
			out += v && out.endsWith(v) ? v : "";
			continue;
		}
		// Syllabic n before a vowel or y: n'
		if (ch === "ん") {
			const r = next ? syllable(s, i + 1).romaji : "";
			out += r && "aiueoy".includes(r[0]) ? "n'" : "n";
			continue;
		}
		const { romaji, len } = syllable(s, i);
		out += romaji;
		i += len - 1;
	}
	return out;
}

// One syllable at i, folding a following small ゃゅょ (きゃ -> kya, しゃ -> sha).
function syllable(s: string, i: number): { romaji: string; len: number } {
	const base = KANA_ROMAJI[s[i]];
	if (base === undefined) return { romaji: s[i], len: 1 };
	const small = YOUON_SMALL[s[i + 1]];
	if (small && base.endsWith("i") && base.length > 1) {
		const stem = base.slice(0, -1);
		// shi/chi/ji drop the y: sha, cha, ja
		const y = /^(sh|ch|j)$/.test(stem) ? "" : "y";
		return { romaji: stem + y + small, len: 2 };
	}
	return { romaji: base, len: 1 };
}
