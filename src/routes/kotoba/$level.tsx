import {
	ChevronLeftIcon,
	ChevronRightIcon,
	MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { BrowseTabs } from "#/components/BrowseTabs";
import { Loader } from "#/components/Loader";
import { ReadingAidsToggle } from "#/components/ReadingAidsToggle";
import { VocabRow } from "#/components/VocabRow";
import { LEVEL_LABEL } from "#/lib/kanji";
import { pageSlots } from "#/lib/pagination";
import { pageHead } from "#/lib/site";
import {
	KANA_ROWS,
	type KanaRow,
	searchVocab,
	useVocab,
	VOCAB_LEVELS,
	type VocabLevel,
	vocabId,
} from "#/lib/vocab";

const PAGE = 60;
type Search = { baris?: KanaRow; hal?: number };

export const Route = createFileRoute("/kotoba/$level")({
	validateSearch: (s: Record<string, unknown>): Search => {
		const baris = KANA_ROWS.find((r) => r === s.baris);
		const hal = Number(s.hal);
		return {
			...(baris ? { baris } : {}),
			...(Number.isInteger(hal) && hal > 1 ? { hal } : {}),
		};
	},
	beforeLoad: ({ params }) => {
		if (!VOCAB_LEVELS.includes(params.level as VocabLevel)) throw notFound();
	},
	head: ({ params }) => {
		const label = LEVEL_LABEL[params.level as VocabLevel] ?? params.level;
		return pageHead({
			title: `Kotoba ${label} · Kojira`,
			path: `/kotoba/${params.level}`,
			description: `Daftar kosakata bahasa Jepang JLPT ${label} dengan cara baca, romaji, dan arti bahasa Indonesia.`,
		});
	},
	component: KotobaPage,
});

function KotobaPage() {
	const level = Route.useParams().level as VocabLevel;
	const { baris, hal = 1 } = Route.useSearch();
	const navigate = Route.useNavigate();
	const { list, error } = useVocab([level]);
	const [q, setQ] = useState("");
	const results = useRef<HTMLDivElement>(null);
	const changeQuery = (next: string) => {
		setQ(next);
		if (hal > 1)
			navigate({
				search: baris ? { baris } : {},
				replace: true,
				resetScroll: false,
			});
	};

	const items = useMemo(() => {
		if (!list) return [];
		return searchVocab(
			baris ? list.filter((v) => v.row === baris) : list,
			q,
		);
	}, [list, baris, q]);
	const pages = Math.max(1, Math.ceil(items.length / PAGE));
	const page = Math.min(hal, pages);

	return (
		<div className="flex flex-col gap-5">
			<BrowseTabs current="kotoba" level={level} />
			<nav className="grid grid-cols-5 gap-2 sm:max-w-md" aria-label="Tingkat JLPT">
				{VOCAB_LEVELS.map((lv) => (
					<Link
						key={lv}
						to="/kotoba/$level"
						params={{ level: lv }}
						className={`chip press w-full !px-0 ${lv === level ? "is-on" : ""}`}
						aria-current={lv === level ? "page" : undefined}
					>
						{LEVEL_LABEL[lv]}
					</Link>
				))}
			</nav>

			<section
				aria-labelledby="kotoba-title"
				className="rounded-[var(--radius-panel)] border-b-4 border-brand-edge bg-brand-strong p-5 text-on-brand sm:p-6"
			>
				<h1 id="kotoba-title" className="t-title">
					Kotoba {LEVEL_LABEL[level]}
				</h1>
				<p className="mt-1 font-bold text-white/90">
					{list
						? `${list.length.toLocaleString("id-ID")} kata`
						: error
							? "Daftar kata tidak tersedia"
							: "Memuat daftar kata…"}
				</p>
			</section>

			{error && (
				<p className="rounded-[var(--radius-tile)] bg-brand-soft p-4 font-bold text-brand-text">
					Kotoba gagal dimuat. Periksa koneksi, lalu muat ulang halaman.
				</p>
			)}
			{!list && !error && <Loader label="Memuat kotoba…" />}

			{list && (
				<>
					<div className="flex flex-col gap-3">
						<div className="flex flex-wrap items-center justify-between gap-3">
							<label className="flex h-11 min-w-0 flex-1 basis-64 items-center gap-2 rounded-2xl border-2 border-line bg-sunken px-3.5 transition-colors focus-within:border-brand focus-within:bg-surface">
								<MagnifyingGlassIcon
									className="h-5 w-5 shrink-0 text-ink-soft"
									strokeWidth={2.5}
									aria-hidden
								/>
								<span className="sr-only">
									Cari kotoba {LEVEL_LABEL[level]}
								</span>
								<input
									type="search"
									value={q}
									onChange={(e) => changeQuery(e.target.value)}
									placeholder={`Cari di ${LEVEL_LABEL[level]}…`}
									autoComplete="off"
									className="w-full min-w-0 bg-transparent font-bold text-ink outline-none placeholder:text-ink-soft"
								/>
							</label>
							<ReadingAidsToggle />
						</div>
						<nav
							className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none"
							aria-label="Baris kana"
						>
							{[undefined, ...KANA_ROWS].map((r) => (
								<Link
									key={r ?? "semua"}
									to="/kotoba/$level"
									params={{ level }}
									search={r ? { baris: r } : {}}
									replace
									resetScroll={false}
									className={`chip press shrink-0 ${r === baris ? "is-on" : ""}`}
									aria-current={r === baris ? "true" : undefined}
								>
									{r ?? "Semua"}
								</Link>
							))}
						</nav>
					</div>

					<div ref={results} className="flex scroll-mt-20 flex-col gap-5">
						{items.length === 0 ? (
							<p className="rounded-[var(--radius-tile)] bg-sunken p-5 font-bold text-ink-soft">
								Tidak ada kata yang cocok. Coba kata, baris, atau tingkat lain.
							</p>
						) : (
							<>
								<p className="t-meta" aria-live="polite">
									{(page - 1) * PAGE + 1}–{Math.min(page * PAGE, items.length)}{" "}
									dari {items.length.toLocaleString("id-ID")} kata
								</p>
								<ul className="grid gap-3 md:grid-cols-2">
									{items.slice((page - 1) * PAGE, page * PAGE).map((v) => (
										<li key={vocabId(v)} className="tile p-4">
											<VocabRow v={v} />
										</li>
									))}
								</ul>
							</>
						)}
						{pages > 1 && (
							<Pagination
								level={level}
								baris={baris}
								page={page}
								pages={pages}
								onGo={() => results.current?.scrollIntoView()}
							/>
						)}
					</div>
				</>
			)}
		</div>
	);
}

function Pagination({
	level,
	baris,
	page,
	pages,
	onGo,
}: {
	level: VocabLevel;
	baris?: KanaRow;
	page: number;
	pages: number;
	onGo: () => void;
}) {
	const link = (to: number, label: string, children: ReactNode) => (
		<Link
			to="/kotoba/$level"
			params={{ level }}
			search={{ ...(baris ? { baris } : {}), ...(to > 1 ? { hal: to } : {}) }}
			resetScroll={false}
			onClick={onGo}
			aria-label={label}
			aria-current={to === page ? "page" : undefined}
			className={`chip press w-full !px-0 tabular-nums ${to === page ? "is-on" : ""}`}
		>
			{children}
		</Link>
	);
	return (
		<nav
			aria-label="Halaman"
			className="mx-auto grid w-full max-w-md grid-cols-7 gap-1.5 sm:gap-2"
		>
			<span>
				{page > 1 &&
					link(
						page - 1,
						"Halaman sebelumnya",
						<ChevronLeftIcon className="h-5 w-5" strokeWidth={3} />,
					)}
			</span>
			<span className="col-span-5 flex justify-center gap-1.5 sm:gap-2">
				{pageSlots(page, pages).map((n, i) =>
					n === null ? (
						<span
							key={`gap${i}`}
							className="grid flex-1 place-items-center font-black text-ink-soft"
							aria-hidden
						>
							…
						</span>
					) : (
						<span key={n} className="max-w-16 flex-1">
							{link(n, `Halaman ${n}`, n)}
						</span>
					),
				)}
			</span>
			<span>
				{page < pages &&
					link(
						page + 1,
						"Halaman berikutnya",
						<ChevronRightIcon className="h-5 w-5" strokeWidth={3} />,
					)}
			</span>
		</nav>
	);
}
