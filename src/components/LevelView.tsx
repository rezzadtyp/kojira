import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { KanjiTile } from "#/components/KanjiTile";
import { Loader } from "#/components/Loader";
import { JLPT_KEYS, type JlptKey, LEVEL_LABEL, levelList } from "#/lib/kanji";
import { prefs } from "#/lib/prefs";
import { useKanji } from "#/lib/use-kanji";

/** Kanji outside any level are about 10,000, so that tab shows them in pages of this size. */
export const PAGE = 240;

const LEVEL_TITLE: Record<JlptKey, string> = {
	n5: "Tingkat N5",
	n4: "Tingkat N4",
	n3: "Tingkat N3",
	n2: "Tingkat N2",
	n1: "Tingkat N1",
	other: "Di luar JLPT",
};

/** The browse tabs: Kana first, then the JLPT levels. */
export function LevelTabs({ current }: { current: JlptKey | "kana" }) {
	return (
		<nav
			aria-label="Huruf dan tingkat JLPT"
			className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none"
		>
			<Link
				to="/kana"
				className={`chip press shrink-0 ${current === "kana" ? "is-on" : ""}`}
				aria-current={current === "kana" ? "page" : undefined}
			>
				Kana
			</Link>
			{JLPT_KEYS.map((lv) => (
				<Link
					key={lv}
					to="/browse/$level"
					params={{ level: lv }}
					className={`chip press shrink-0 ${lv === current ? "is-on" : ""}`}
					aria-current={lv === current ? "page" : undefined}
				>
					{LEVEL_LABEL[lv]}
				</Link>
			))}
		</nav>
	);
}

/** Browse view: JLPT level tabs, the level's progress card, and its kanji grid. Used on "/" and /browse/$level. */
export function LevelView({
	level,
	n,
	onMore,
}: {
	level: JlptKey;
	n: number;
	onMore?: () => void;
}) {
	const { list, error } = useKanji();
	const [viewed, setViewed] = useState<Set<string>>(new Set());

	useEffect(() => setViewed(new Set(prefs.viewed())), []);

	const all = useMemo(() => (list ? levelList(list, level) : []), [list, level]);
	const items = all.slice(0, level === "other" ? n : all.length);
	const doneCount = all.filter((k) => viewed.has(k.c)).length;
	const pct = all.length ? Math.round((doneCount / all.length) * 100) : 0;

	return (
		<div className="flex flex-col gap-5">
			<LevelTabs current={level} />

			<section
				aria-labelledby="level-title"
				className="rounded-[var(--radius-panel)] border-b-4 border-brand-edge bg-brand-strong p-5 text-on-brand sm:p-6"
			>
				<h1 id="level-title" className="t-title">
					{LEVEL_TITLE[level]}
				</h1>
				<p className="mt-1 font-bold text-white/90">
					{list
						? `${doneCount} dari ${all.length} kanji sudah dilihat`
						: "Memuat daftar kanji…"}
				</p>
				<div
					className="progress mt-4 text-white"
					role="progressbar"
					aria-label="Kanji yang sudah dilihat"
					aria-valuemin={0}
					aria-valuemax={100}
					aria-valuenow={pct}
				>
					<i style={{ width: `${Math.max(pct, doneCount ? 3 : 0)}%` }} />
				</div>
			</section>

			{error && (
				<p className="rounded-[var(--radius-tile)] bg-brand-soft p-4 font-bold text-brand-text">
					Kamus gagal dimuat. Periksa koneksi, lalu muat ulang halaman.
				</p>
			)}
			{!list && !error && <Loader label="Firing up…" />}

			{list && (
				<>
					<ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
						{items.map((k) => (
							<li key={k.c}>
								<KanjiTile k={k} from={level} viewed={viewed.has(k.c)} />
							</li>
						))}
					</ul>
					{level === "other" && n < all.length && onMore && (
						<button type="button" onClick={onMore} className="btn press mx-auto">
							Tampilkan lebih ({all.length - n} lagi)
						</button>
					)}
				</>
			)}
		</div>
	);
}
