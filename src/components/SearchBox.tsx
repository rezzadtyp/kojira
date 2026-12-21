import { Link, useRouterState } from "@tanstack/react-router";
import { MagnifyingGlassIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { useEffect, useMemo, useRef, useState } from "react";
import { LevelBadge, levelKeyOf, meaningLine } from "#/components/KanjiTile";
import { type Hit, search } from "#/lib/kanji";
import { kanaToRomaji } from "#/lib/romaji";
import { useKanji } from "#/lib/use-kanji";

const MAX_HITS = 8;

/** MagnifyingGlassIcon in the nav bar. Results open in a dropdown panel, not a new page. */
export function SearchBox() {
	const { list, error } = useKanji();
	const [q, setQ] = useState("");
	const [open, setOpen] = useState(false);
	const box = useRef<HTMLDivElement>(null);
	const pathname = useRouterState({ select: (s) => s.location.pathname });

	const result = useMemo(
		() => (list && q.trim() ? search(list, q, MAX_HITS) : { hits: [] as Hit[], total: 0 }),
		[list, q],
	);

	// Close the panel when the page changes, or when the user clicks or taps outside it.
	useEffect(() => setOpen(false), [pathname]);
	useEffect(() => {
		const onDown = (e: MouseEvent) => {
			if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
		};
		document.addEventListener("mousedown", onDown);
		return () => document.removeEventListener("mousedown", onDown);
	}, []);

	const showPanel = open && q.trim().length > 0;

	return (
		<div ref={box} className="relative min-w-0 flex-1 max-w-md">
			<label className="flex h-11 items-center gap-2 rounded-2xl border-2 border-line bg-sunken px-3.5 transition-colors focus-within:border-brand focus-within:bg-surface">
				<MagnifyingGlassIcon className="h-5 w-5 shrink-0 text-ink-soft" strokeWidth={2.5} aria-hidden />
				<span className="sr-only">Cari kanji</span>
				<input
					value={q}
					onChange={(e) => {
						setQ(e.target.value);
						setOpen(true);
					}}
					onFocus={() => setOpen(true)}
					onKeyDown={(e) => {
						if (e.key === "Escape") {
							setOpen(false);
							(e.target as HTMLInputElement).blur();
						}
					}}
					placeholder="Cari kanji, bacaan, arti…"
					className="min-w-0 flex-1 bg-transparent text-base font-bold text-ink outline-none placeholder:text-ink-soft"
					autoComplete="off"
					autoCapitalize="none"
					spellCheck={false}
					type="text"
				/>
				{q && (
					<button
						type="button"
						onClick={() => {
							setQ("");
							setOpen(false);
						}}
						aria-label="Hapus pencarian"
						className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-line text-ink-soft"
					>
						<XMarkIcon className="h-4 w-4" strokeWidth={3} />
					</button>
				)}
			</label>

			{showPanel && (
				<div className="tile absolute left-0 right-0 top-full z-50 mt-2 max-h-[70vh] overflow-auto p-2 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.25)]">
					{!list && !error && <p className="p-3 text-sm font-bold text-ink-soft">Memuat kamus…</p>}
					{error && <p className="p-3 text-sm font-bold text-brand-text">Kamus gagal dimuat. Muat ulang halaman.</p>}
					{list && result.total === 0 && (
						<p className="p-3 text-sm font-bold text-ink-soft">
							Tidak ada hasil untuk <span className="font-kanji text-ink">“{q}”</span>. Coba bacaan atau arti lain.
						</p>
					)}
					{result.total > 0 && (
						<>
							<p className="t-meta px-2 pb-1 pt-1">
								{result.total} hasil
								{result.total > result.hits.length ? ` (menampilkan ${result.hits.length})` : ""}
							</p>
							<ul className="flex flex-col gap-1">
								{result.hits.map(({ k }) => {
									const m = meaningLine(k);
									const reading = k.pr ?? k.on[0] ?? k.kun[0]?.split(".")[0] ?? "—";
									return (
										<li key={k.c}>
											<Link
												to="/kanji/$char"
												params={{ char: k.c }}
												className="flex items-center gap-3 rounded-xl p-2 text-ink hover:bg-sunken focus-visible:bg-sunken"
											>
												<span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-line font-kanji text-2xl">
													{k.c}
												</span>
												<span className="flex min-w-0 flex-1 flex-col">
													<span className="truncate text-[0.9375rem] font-extrabold">
														{m.text}
													</span>
													<span className="t-meta font-kanji">
														{reading}
														{reading !== "—" && <span className="font-sans"> ({kanaToRomaji(reading)})</span>} · {k.s ?? "?"} goresan
													</span>
												</span>
												{k.jl != null && <LevelBadge level={levelKeyOf(k)} />}
											</Link>
										</li>
									);
								})}
							</ul>
						</>
					)}
				</div>
			)}
		</div>
	);
}
