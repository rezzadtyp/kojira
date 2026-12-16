import { createFileRoute, notFound } from "@tanstack/react-router";
import { LEVEL_LABEL, JLPT_KEYS, type JlptKey } from "#/lib/kanji";
import { LevelView, PAGE } from "#/components/LevelView";

type Search = { n?: number };

export const Route = createFileRoute("/browse/$level")({
	validateSearch: (s: Record<string, unknown>): Search => {
		const n = Number(s.n);
		return n > PAGE ? { n: Math.min(20000, n) } : {};
	},
	beforeLoad: ({ params }) => {
		if (!JLPT_KEYS.includes(params.level as JlptKey)) throw notFound();
	},
	head: ({ params }) => ({
		meta: [{ title: `${LEVEL_LABEL[params.level as JlptKey]} · Jelajah · Kojira` }],
	}),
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
				navigate({ search: (s) => ({ n: (s.n ?? PAGE) + PAGE }), resetScroll: false })
			}
		/>
	);
}
