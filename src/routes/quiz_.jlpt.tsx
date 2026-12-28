import { createFileRoute } from "@tanstack/react-router";
import { LevelTabs } from "#/components/jlpt/LevelTabs";
import { TestPage } from "#/components/jlpt/TestPage";
import { QuizTabs } from "#/components/QuizTabs";
import { LEVELS } from "#/lib/jlpt/test";
import { TEST_LEVELS, type TestLevel } from "#/lib/jlpt/types";

export const Route = createFileRoute("/quiz_/jlpt")({
	validateSearch: (s: Record<string, unknown>): { level?: TestLevel } => ({
		level: TEST_LEVELS.find((l) => l === s.level),
	}),
	head: ({ match }) => ({
		meta: [
			{
				title: `Simulasi tes ${LEVELS[match.search.level ?? "n5"].name} · Kojira`,
			},
			{ name: "robots", content: "noindex, follow" },
		],
	}),
	component: JlptPage,
});

function JlptPage() {
	const { level = "n5" } = Route.useSearch();
	return (
		<TestPage
			key={level}
			level={level}
			tabs={
				<>
					<QuizTabs current="jlpt" />
					<h1 className="t-title text-ink">{LEVELS[level].name}</h1>
					<LevelTabs current={level} />
				</>
			}
		/>
	);
}
