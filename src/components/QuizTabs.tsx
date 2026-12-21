import { Link } from "@tanstack/react-router";

/** Switches between the two quizzes. Shown on their setup screens. */
export function QuizTabs({ current }: { current: "menulis" | "pilihan" }) {
	return (
		<nav className="grid grid-cols-2 gap-2" aria-label="Jenis kuis">
			<Link
				to="/quiz"
				className={`chip press w-full ${current === "menulis" ? "is-on" : ""}`}
				aria-current={current === "menulis" ? "page" : undefined}
			>
				Menulis
			</Link>
			<Link
				to="/quiz/pilihan-ganda"
				className={`chip press w-full ${current === "pilihan" ? "is-on" : ""}`}
				aria-current={current === "pilihan" ? "page" : undefined}
			>
				Pilihan ganda
			</Link>
		</nav>
	);
}
