import { Link } from "@tanstack/react-router";
import { TEST_LEVELS, type TestLevel } from "#/lib/jlpt/types";

export function LevelTabs({ current }: { current: TestLevel }) {
	return (
		<nav className="grid grid-cols-5 gap-2" aria-label="Level tes">
			{TEST_LEVELS.map((level) => (
				<Link
					key={level}
					to="/quiz/jlpt"
					search={level === "n5" ? {} : { level }}
					replace
					resetScroll={false}
					aria-current={level === current ? "page" : undefined}
					className={`chip press w-full !px-0 ${level === current ? "is-on" : ""}`}
				>
					{level.toUpperCase()}
				</Link>
			))}
		</nav>
	);
}
