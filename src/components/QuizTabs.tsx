import { Link } from "@tanstack/react-router";

export function QuizTabs({
	current,
}: {
	current: "menulis" | "mengetik" | "pilihan" | "jlpt" | "jft";
}) {
	return (
		<nav
			className="grid grid-cols-6 gap-2 sm:grid-cols-5"
			aria-label="Jenis kuis"
		>
			<Link
				to="/quiz"
				className={`chip press col-span-2 w-full sm:col-span-1 !px-1 text-sm sm:text-[0.9375rem] ${current === "menulis" ? "is-on" : ""}`}
				aria-current={current === "menulis" ? "page" : undefined}
			>
				Menulis
			</Link>
			<Link
				to="/quiz/mengetik"
				className={`chip press col-span-2 w-full sm:col-span-1 !px-1 text-sm sm:text-[0.9375rem] ${current === "mengetik" ? "is-on" : ""}`}
				aria-current={current === "mengetik" ? "page" : undefined}
			>
				Mengetik
			</Link>
			<Link
				to="/quiz/pilihan-ganda"
				className={`chip press col-span-2 w-full sm:col-span-1 !px-1 text-sm sm:text-[0.9375rem] ${current === "pilihan" ? "is-on" : ""}`}
				aria-current={current === "pilihan" ? "page" : undefined}
			>
				Pilihan ganda
			</Link>
			<Link
				to="/quiz/jlpt"
				className={`chip press col-span-3 w-full sm:col-span-1 !px-1 text-sm sm:text-[0.9375rem] ${current === "jlpt" ? "is-on" : ""}`}
				aria-current={current === "jlpt" ? "page" : undefined}
			>
				Tes JLPT
			</Link>
			<Link
				to="/quiz/jft"
				className={`chip press col-span-3 w-full sm:col-span-1 !px-1 text-sm sm:text-[0.9375rem] ${current === "jft" ? "is-on" : ""}`}
				aria-current={current === "jft" ? "page" : undefined}
			>
				Tes JFT
			</Link>
		</nav>
	);
}
