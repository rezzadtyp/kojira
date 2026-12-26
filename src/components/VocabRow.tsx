import { Link } from "@tanstack/react-router";
import { LevelBadge } from "#/components/KanjiTile";
import { useReadingAids } from "#/lib/use-reading-aids";
import { isHan, type Vocab } from "#/lib/vocab";

export function VocabRow({
	v,
	mark,
	badge = false,
}: {
	v: Vocab;
	mark?: string;
	badge?: boolean;
}) {
	const [aids] = useReadingAids();
	const words = v.kanji.length ? v.kanji : v.kana;
	const showKana = aids.furigana && v.kanji.length > 0;
	return (
		<div className="flex items-start gap-3">
			<div className="min-w-0 flex-1">
				<p
					lang="ja"
					className="font-kanji text-2xl font-bold leading-snug text-ink"
				>
					{words.map((w, i) => (
						<span key={w}>
							{i > 0 && <span className="text-ink-soft">・</span>}
							<KanjiLinks word={w} mark={mark} />
						</span>
					))}
				</p>
				{(showKana || aids.romaji) && (
					<p className="t-meta">
						{showKana && (
							<span lang="ja" className="font-kanji">
								{v.kana.join("・")}
							</span>
						)}
						{showKana && aids.romaji && " · "}
						{aids.romaji && v.romaji.join(", ")}
					</p>
				)}
				<p className="mt-1 font-bold text-ink">{v.arti}</p>
			</div>
			{badge && <LevelBadge level={v.level} />}
		</div>
	);
}

function KanjiLinks({ word, mark }: { word: string; mark?: string }) {
	return [...word].map((ch, i) => {
		const key = `${i}${ch}`;
		if (ch === mark)
			return (
				<span key={key} className="text-brand-text">
					{ch}
				</span>
			);
		if (!isHan(ch)) return <span key={key}>{ch}</span>;
		return (
			<Link
				key={key}
				to="/kanji/$char"
				params={{ char: ch }}
				aria-label={`Buka kanji ${ch}`}
				className="underline decoration-line decoration-2 underline-offset-[6px] hover:text-brand-text hover:decoration-brand"
			>
				{ch}
			</Link>
		);
	});
}
