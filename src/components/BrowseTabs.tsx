import { Link } from "@tanstack/react-router";
import type { JlptKey } from "#/lib/kanji";

export function BrowseTabs({
	current,
	level = "n5",
}: {
	current?: "kanji" | "kotoba";
	level?: JlptKey;
}) {
	return (
		<nav
			className="grid grid-cols-2 gap-2 sm:max-w-xs"
			aria-label="Jenis daftar"
		>
			<Link
				to="/browse/$level"
				params={{ level }}
				className={`chip press w-full ${current === "kanji" ? "is-on" : ""}`}
				aria-current={current === "kanji" ? "page" : undefined}
			>
				Kanji
			</Link>
			<Link
				to="/kotoba/$level"
				params={{ level: level === "other" ? "n5" : level }}
				className={`chip press w-full ${current === "kotoba" ? "is-on" : ""}`}
				aria-current={current === "kotoba" ? "page" : undefined}
			>
				Kotoba
			</Link>
		</nav>
	);
}
