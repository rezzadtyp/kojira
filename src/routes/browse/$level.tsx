import { createFileRoute, notFound } from "@tanstack/react-router";
import { LevelView, PAGE } from "#/components/LevelView";
import { JLPT_KEYS, type JlptKey, LEVEL_LABEL } from "#/lib/kanji";
import { pageHead } from "#/lib/site";

type Search = { n?: number };

export const Route = createFileRoute("/browse/$level")({
	validateSearch: (s: Record<string, unknown>): Search => {
		const n = Number(s.n);
		return n > PAGE ? { n: Math.min(20000, n) } : {};
	},
	beforeLoad: ({ params }) => {
		if (!JLPT_KEYS.includes(params.level as JlptKey)) throw notFound();
	},
	head: ({ params }) => {
		const label = LEVEL_LABEL[params.level as JlptKey] ?? params.level;
		const jlpt =
			params.level === "other" ? "kanji di luar JLPT" : `kanji JLPT ${label}`;
		return pageHead({
			title: `${label} · Jelajah · Kojira`,
			// Canonical drops ?n= so "load more" pages are not indexed as duplicates.
			path: `/browse/${params.level}`,
			description: `Daftar ${jlpt} dengan arti bahasa Indonesia, on-yomi, kun-yomi, dan urutan goresan.`,
		});
	},
	component: LevelPage,
});

function LevelPage() {
	const { level } = Route.useParams();
	const n = Route.useSearch().n ?? PAGE;
	const navigate = Route.useNavigate();
	return (
		<LevelView
			level={level as JlptKey}
			n={n}
			onMore={() =>
				navigate({
					search: (s) => ({ n: (s.n ?? PAGE) + PAGE }),
					resetScroll: false,
				})
			}
		/>
	);
}
