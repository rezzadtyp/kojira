import { type Kana, kanaOf, SCRIPTS, type Script } from "#/lib/kana";

export type KanaWord = Pick<Kana, "c" | "romaji" | "script"> & {
	group: "kata";
};
export type KanaCard = Kana | KanaWord;

const WORDS: Record<Script, string> = {
	hiragana: `
		あお あか あき あさ あし あね あめ いえ いか いし いす いぬ いま いみ いろ
		うえ うそ うた うで うみ うら えき えだ おと おや かお かぎ かさ かじ かぜ
		かた かど かべ かみ かり かわ きた きぬ くさ くち くつ くに くび くも くろ
		こえ こめ さか さき さら しお しま しろ すし すな すり そと そば そら たな
		ちず つき つめ てら とし とり なか なつ なべ なみ にく にし にわ ぬの ねこ
		ねつ のり はこ はし はな はる ひげ ひざ ひと ひま ひる ふた ふね ふゆ へび
		へや ほし ほね ほん まえ まち まど まめ みず みせ みそ みち みみ むし むら
		もり やま ゆか ゆき ゆび ゆめ よこ よる るす わけ`,
	katakana: `
		アリ イカ イヌ ウシ ウマ エビ カニ カバ カメ ガス ガム キス キロ クマ クモ
		ゴム サメ サル シカ ジム ゼミ ゼロ ゾウ タイ タコ ダム デモ トラ トン ドア
		ネコ ネジ ハエ ハチ ハト ハム バス バラ バン パス パパ パン ビル ピザ
		ピン ブタ プロ ヘビ ヘラ ベル ペア ペン ママ ミス メモ ヤギ リス レジ
		ロバ ワシ ワニ`,
};

export function kanaWord(first: Kana, second: Kana): KanaWord {
	return {
		c: first.c + second.c,
		romaji: first.romaji + second.romaji,
		script: first.script,
		group: "kata",
	};
}

export function lettersOf(word: string): [Kana, Kana] {
	const [first, second] = [...word].map(kanaOf);
	if (!first || !second) throw new Error(`Not a two-kana word: ${word}`);
	return [first, second];
}

export const KANA_WORDS: KanaWord[] = SCRIPTS.flatMap((script) =>
	WORDS[script]
		.trim()
		.split(/\s+/)
		.map((word) => kanaWord(...lettersOf(word))),
);
