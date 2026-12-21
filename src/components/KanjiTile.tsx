import { Link } from "@tanstack/react-router";
import { idMeaning, type JlptKey, type Kanji, LEVEL_LABEL } from "#/lib/kanji";

/** Fill colour per JLPT level. Always shown with its label, never colour alone. */
export const LEVEL_BG: Record<JlptKey, string> = {
	n5: "bg-n5",
	n4: "bg-n4",
	n3: "bg-n3",
	n2: "bg-n2",
	n1: "bg-n1",
	other: "bg-sunken",
};

export function levelKeyOf(k: Kanji): JlptKey {
	return k.jl == null
		? "other"
		: (["other", "n1", "n2", "n3", "n4", "n5"][k.jl] as JlptKey);
}

export function LevelBadge({ level }: { level: JlptKey }) {
	return (
		<span
			className={`badge ${LEVEL_BG[level]} ${level === "other" ? "!text-ink-soft" : ""}`}
		>
			{LEVEL_LABEL[level]}
		</span>
	);
}

/** Meaning shown on tiles and results: Indonesian if curated, else English, labelled (PRD D-2). */
export function meaningLine(k: Kanji): { text: string; isId: boolean } {
	const id = idMeaning(k.c);
	if (id) return { text: id.slice(0, 3).join(", "), isId: true };
	return { text: k.en.slice(0, 3).join(", ") || "—", isId: false };
}

type TileProps = {
	k: Kanji;
	/** Which list the detail page should step through (D-9), e.g. "n5". */
	from?: JlptKey;
	viewed?: boolean;
};

/** One kanji in the browse grid. Viewed kanji turn soft red. */
export function KanjiTile({ k, from, viewed }: TileProps) {
	const meaning = meaningLine(k);
	return (
		<Link
			to="/kanji/$char"
			params={{ char: k.c }}
			search={from ? { from } : {}}
			aria-label={`${k.c}, ${meaning.text}${viewed ? ", sudah dilihat" : ""}`}
			className={`tile press flex h-28 flex-col items-center justify-center gap-1.5 px-2 text-center ${
				viewed ? "!border-brand-line !bg-brand-soft" : ""
			}`}
		>
			<span
				className={`font-kanji-serif text-[2.5rem] leading-none ${viewed ? "text-brand-text" : "text-ink"}`}
			>
				{k.c}
			</span>
			<span className="line-clamp-1 w-full text-[0.8125rem] font-bold text-ink-soft">
				{meaning.text}
			</span>
		</Link>
	);
}
