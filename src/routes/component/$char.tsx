import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { KanjiTile } from "#/components/KanjiTile";
import { Loader } from "#/components/Loader";
import { makeLookups, useComponentIndex } from "#/lib/decomposition/load";
import { componentMeaning } from "#/lib/decomposition/resolve";
import type { Kanji } from "#/lib/kanji";
import { prefs } from "#/lib/prefs";
import { pageHead } from "#/lib/site";
import { useKanji } from "#/lib/use-kanji";

export const Route = createFileRoute("/component/$char")({
	head: ({ params }) =>
		pageHead({
			title: `Kanji dengan komponen ${params.char} · Kojira`,
			path: `/component/${encodeURIComponent(params.char)}`,
			description: `Daftar kanji yang memakai komponen ${params.char}, dengan arti bahasa Indonesia.`,
		}),
	component: ComponentPage,
});

const FILTERS = [
	{ key: "all", label: "Semua", jl: null },
	{ key: "n5", label: "N5", jl: 5 },
	{ key: "n4", label: "N4", jl: 4 },
	{ key: "n3", label: "N3", jl: 3 },
	{ key: "n2", label: "N2", jl: 2 },
	{ key: "n1", label: "N1", jl: 1 },
	{ key: "other", label: "Di luar JLPT", jl: 0 },
] as const;
type Filter = (typeof FILTERS)[number]["key"];

/** Reverse lookup: every kanji built with one component, JLPT kanji first. */
function ComponentPage() {
	const { char } = Route.useParams();
	const { list, error } = useKanji();
	const { index, error: indexError } = useComponentIndex();
	const [filter, setFilter] = useState<Filter>("all");
	const [viewed, setViewed] = useState<Set<string>>(new Set());
	useEffect(() => setViewed(new Set(prefs.viewed())), []);

	const byChar = useMemo(
		() => new Map((list ?? []).map((k) => [k.c, k])),
		[list],
	);
	const family = useMemo(
		() =>
			(index?.reverse.get(char) ?? [])
				.map((c) => byChar.get(c))
				.filter((k): k is Kanji => !!k && k.c !== char)
				.sort(
					(a, b) => (b.jl ?? 0) - (a.jl ?? 0) || (a.f ?? 1e9) - (b.f ?? 1e9),
				),
		[index, char, byChar],
	);

	if (error || indexError)
		return (
			<p className="rounded-[var(--radius-tile)] bg-brand-soft p-4 font-bold text-brand-text">
				Data gagal dimuat. Periksa koneksi, lalu muat ulang halaman.
			</p>
		);
	if (!list || !index) return <Loader label="Memuat kanji…" />;

	const meaning = componentMeaning(char, undefined, makeLookups(byChar, index));
	const self = byChar.get(char);
	const f = FILTERS.find((x) => x.key === filter)!;
	const shown =
		f.jl === null
			? family
			: family.filter((k) => (f.jl === 0 ? k.jl == null : k.jl === f.jl));
	const counts = new Map(
		FILTERS.map((x) => [
			x.key,
			x.jl === null
				? family.length
				: family.filter((k) => (x.jl === 0 ? k.jl == null : k.jl === x.jl))
						.length,
		]),
	);

	return (
		<div className="flex flex-col gap-5">
			<header className="tile flex items-center gap-5 p-5 sm:p-6">
				<span className="grid h-24 w-24 shrink-0 place-items-center rounded-[var(--radius-tile)] border-2 border-b-4 border-brand-line bg-brand-soft font-kanji text-[3.5rem] leading-none text-ink">
					{char}
				</span>
				<div className="min-w-0">
					<p className="t-meta">Komponen</p>
					<h1 className="t-title text-ink">
						{meaning.meaningId ?? meaning.meaningEn ?? "Arti belum ada"}
					</h1>
					<p className="t-meta mt-1">
						Dipakai di {family.length} kanji.
						{self && (
							<>
								{" "}
								<Link
									to="/kanji/$char"
									params={{ char }}
									className="text-brand-text underline-offset-4 hover:underline"
								>
									Buka {char} sebagai kanji
								</Link>
							</>
						)}
					</p>
				</div>
			</header>

			{family.length === 0 ? (
				<p className="rounded-[var(--radius-tile)] bg-sunken p-5 font-bold text-ink-soft">
					Belum ada kanji di kamus yang memakai komponen ini.
				</p>
			) : (
				<>
					<div
						className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none"
						role="group"
						aria-label="Saring menurut tingkat JLPT"
					>
						{FILTERS.filter((x) => counts.get(x.key)).map((x) => (
							<button
								key={x.key}
								type="button"
								aria-pressed={filter === x.key}
								onClick={() => setFilter(x.key)}
								className="chip press shrink-0 tabular-nums"
							>
								{x.label} · {counts.get(x.key)}
							</button>
						))}
					</div>
					<ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
						{shown.map((k) => (
							<li key={k.c}>
								<KanjiTile k={k} viewed={viewed.has(k.c)} />
							</li>
						))}
					</ul>
				</>
			)}
		</div>
	);
}
