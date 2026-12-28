import { createFileRoute, Link } from "@tanstack/react-router";
import { TestPage } from "#/components/jlpt/TestPage";
import { QuizTabs } from "#/components/QuizTabs";
import { LEVELS } from "#/lib/jlpt/test";
import { JFT_SETS } from "#/lib/jlpt/types";

const setOf = (paket: number | undefined) => JFT_SETS[(paket ?? 1) - 1];

export const Route = createFileRoute("/quiz_/jft")({
	validateSearch: (s: Record<string, unknown>): { paket?: number } => {
		const paket = Number(s.paket);
		return { paket: setOf(paket) && paket > 1 ? paket : undefined };
	},
	head: ({ match }) => ({
		meta: [
			{
				title: `Simulasi tes ${LEVELS[setOf(match.search.paket) ?? "jft-1"].name} · Kojira`,
			},
			{ name: "robots", content: "noindex, follow" },
		],
	}),
	component: JftPage,
});

function JftPage() {
	const { paket } = Route.useSearch();
	const set = setOf(paket) ?? "jft-1";
	return (
		<TestPage
			key={set}
			level={set}
			tabs={
				<>
					<QuizTabs current="jft" />
					<h1 className="t-title text-ink">{LEVELS[set].name}</h1>
					<nav className="grid grid-cols-6 gap-2" aria-label="Paket soal">
						{JFT_SETS.map((s, i) => (
							<Link
								key={s}
								to="/quiz/jft"
								search={i === 0 ? {} : { paket: i + 1 }}
								replace
								resetScroll={false}
								aria-label={`Paket ${i + 1}`}
								aria-current={s === set ? "page" : undefined}
								className={`chip press w-full !px-0 ${s === set ? "is-on" : ""}`}
							>
								{i + 1}
							</Link>
						))}
					</nav>
				</>
			}
		/>
	);
}
