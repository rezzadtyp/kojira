import kotowaza, { type Proverb } from "kotowaza";
import {
	alignFurigana,
	parseAnnotated,
	type RubySegment,
} from "#/lib/furigana";

export type { Proverb };

export function proverbsWith(ch: string, max = 4): Proverb[] {
	return kotowaza
		.all()
		.filter((p) => p.japanese.includes(ch))
		.slice(0, max);
}

export function allProverbs(): Proverb[] {
	return kotowaza.all();
}

const ANNOTATED: Record<string, string> = {
	"suki-koso-mono-no-jouzu-nare": "好[す]きこそ物[もの]の上手[じょうず]なれ",
	"nito-o-ou-mono-wa-itto-mo-ezu":
		"二兎[にと]を追[お]う者[もの]は一兎[いっと]をも得[え]ず",
};

const cache = new Map<string, RubySegment[]>();

export function proverbFurigana(p: Proverb): RubySegment[] {
	let segs = cache.get(p.id);
	if (!segs) {
		const fixed = ANNOTATED[p.id];
		segs = fixed
			? parseAnnotated(fixed)
			: (alignFurigana(p.japanese, p.reading)?.segments ?? [
					{ text: p.japanese },
				]);
		cache.set(p.id, segs);
	}
	return segs;
}

export function unalignedProverbs(): string[] {
	return kotowaza
		.all()
		.filter((p) => !ANNOTATED[p.id])
		.filter((p) => {
			const a = alignFurigana(p.japanese, p.reading);
			return !a || a.ambiguous;
		})
		.map((p) => p.id);
}

export function staleAnnotations(): string[] {
	return Object.entries(ANNOTATED)
		.filter(([id, s]) => {
			const p = kotowaza.get(id);
			return (
				!p ||
				parseAnnotated(s)
					.map((x) => x.text)
					.join("") !== p.japanese
			);
		})
		.map(([id]) => id);
}
