import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Kanji } from "#/lib/kanji";
import type { RubySegment } from "#/lib/furigana";
import {
	indexKotoba,
	type KotobaRecord,
	readingsFromRomaji,
	readingsLookup,
	sentenceFurigana,
} from "#/lib/kotoba";

const read = <T>(f: string): T =>
	JSON.parse(readFileSync(join(import.meta.dir, "../public/data", f), "utf8"));
const N5: KotobaRecord[] = read("n5_kotoba.json");
const N4: KotobaRecord[] = read("n4_kotoba.json");
const INDEX = indexKotoba([...N5, ...N4]);
const LIST: Kanji[] = read<{ kanji: Kanji[] }>("kanji.json").kanji;

describe("example sentences", () => {
	test("every sentence is complete and uses its kanji", () => {
		expect(INDEX.size).toBe(new Set([...N5, ...N4].map((r) => r.kanji)).size);
		for (const [kanji, list] of INDEX)
			for (const e of list) {
				expect(e.kalimat).toContain(kanji);
				expect(e.romaji.trim()).not.toBe("");
				expect(e.arti.trim()).not.toBe("");
			}
	});

	test("every N5 kanji has at least three sentences", () => {
		const short = LIST.filter(
			(k) => k.jl === 5 && (INDEX.get(k.c)?.length ?? 0) < 3,
		);
		expect(short.map((k) => k.c)).toEqual([]);
	});

	test("every sentence kanji is in the dictionary", () => {
		const known = new Set(LIST.map((k) => k.c));
		expect([...INDEX.keys()].filter((c) => !known.has(c))).toEqual([]);
	});

	test("sentences without their kanji are skipped", () => {
		const s = { romaji: "x", arti: "y" };
		const got = indexKotoba([
			{ kanji: "多", contoh: [{ kalimat: "多い", ...s }, { kalimat: "たぶん", ...s }] },
		]);
		expect(got.get("多")?.map((e) => e.kalimat)).toEqual(["多い"]);
	});

	test("the old one-sentence format still reads", () => {
		const s = { kalimat: "一つ", romaji: "hitotsu", arti: "satu" };
		expect(indexKotoba([{ kanji: "一", ...s }]).get("一")).toEqual([s]);
	});

});

const READINGS = readingsLookup(LIST);
const show = (segs: RubySegment[] | null) =>
	segs?.map((g) => (g.ruby ? `${g.text}[${g.ruby}]` : g.text)).join("") ?? null;
const furigana = (kalimat: string, romaji: string) =>
	show(sentenceFurigana({ kalimat, romaji, arti: "" }, READINGS));

describe("sentence furigana", () => {
	test("almost every sentence gets furigana", () => {
		const all = [...INDEX.values()].flat();
		const missing = all.filter((e) => !sentenceFurigana(e, READINGS));
		expect(missing.length / all.length).toBeLessThan(0.02);
	});

	test("romaji spellings by sound line up with the kana", () => {
		// は/へ/を as wa/e/o, katakana long vowels, and n before a word break.
		expect(furigana("本を三百ページ読みました。", "Hon o sanbyaku peeji yomimashita.")).toBe(
			"本[ほん]を三百[さんびゃく]ページ読[よ]みました。",
		);
		expect(furigana("日本へ行きたいです。", "Nihon e ikitai desu.")).toBe(
			"日本[にほん]へ行[い]きたいです。",
		);
		expect(furigana("女の人が本を読んでいます。", "Onna no hito ga hon o yonde imasu.")).toBe(
			"女[おんな]の人[ひと]が本[ほん]を読[よ]んでいます。",
		);
	});

	test("n before y is read both ways until one fits", () => {
		expect(readingsFromRomaji("Kinyoubi")).toEqual(["きにょうび", "きんようび"]);
		expect(furigana("金曜日に会いましょう。", "Kinyoubi ni aimashou.")).toBe(
			"金曜日[きんようび]に会[あ]いましょう。",
		);
	});

	test("the dictionary settles splits the kana leave open", () => {
		expect(furigana("母は毎日、散歩します。", "Haha wa mainichi, sanpo shimasu.")).toBe(
			"母[はは]は毎日[まいにち]、散歩[さんぽ]します。",
		);
		expect(furigana("新しい言葉を覚えました。", "Atarashii kotoba o oboemashita.")).toBe(
			"新[あたら]しい言葉[ことば]を覚[おぼ]えました。",
		);
		expect(furigana("昨日、面白い映画を見ました。", "Kinou, omoshiroi eiga o mimashita.")).toBe(
			"昨日[きのう]、面白[おもしろ]い映画[えいが]を見[み]ました。",
		);
	});

	test("both readings of n are weighed against the dictionary", () => {
		expect(furigana("今日は何曜日ですか。", "Kyou wa nanyoubi desu ka.")).toBe(
			"今日[きょう]は何曜日[なんようび]ですか。",
		);
	});

	test("zu and ji become づ and ぢ where the word has them", () => {
		expect(furigana("市役所へ手続きに行きます。", "Shiyakusho e tetsuzuki ni ikimasu.")).toBe(
			"市役所[しやくしょ]へ手続[てつづ]きに行[い]きます。",
		);
	});

	test("loanwords the romaji spells its own way or leaves out still line up", () => {
		expect(furigana("サラティガ市に住んでいます。", "Saratiga-shi ni sunde imasu.")).toBe(
			"サラティガ市[し]に住[す]んでいます。",
		);
		expect(furigana("図書館でDVDを借ります。", "Toshokan de DVD o karimasu.")).toBe(
			"図書館[としょかん]でDVDを借[か]ります。",
		);
		expect(furigana("トイレ（お手洗い）はどこですか。", "Otearai wa doko desu ka.")).toBe(
			"トイレ（お手洗[てあら]い）はどこですか。",
		);
		// A loose match may not hand a loanword's sounds to the kanji after it.
		expect(furigana("北口にバス停があります。", "Kitaguchi ni basutei ga arimasu.")).toBe(
			"北口[きたぐち]にバス停[てい]があります。",
		);
	});

	test("a reading that does not fit gives no furigana", () => {
		expect(furigana("五月はとても過ごしやすいです。", "Gogatsu wa totemo sugoshii yasui desu.")).toBeNull();
	});
});
