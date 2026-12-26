import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeftIcon, ArrowRightIcon } from "@heroicons/react/24/outline";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { LevelBadge, levelKeyOf } from "#/components/KanjiTile";
import { DecompositionSection } from "#/components/decomposition/DecompositionSection";
import { Furigana } from "#/components/Furigana";
import { Loader } from "#/components/Loader";
import { PlayButton } from "#/components/PlayButton";
import { ReadingAidsToggle } from "#/components/ReadingAidsToggle";
import { VocabRow } from "#/components/VocabRow";
import { StrokeAnimation } from "#/components/StrokeAnimation";
import {
	idMeaning,
	JLPT_KEYS,
	kanjiSvgUrl,
	type JlptKey,
	type Kanji,
	LEVEL_LABEL,
	levelList,
} from "#/lib/kanji";
import { useComponentIndex } from "#/lib/decomposition/load";
import { readingsLookup, sentenceFurigana, useKotoba } from "#/lib/kotoba";
import { prefs } from "#/lib/prefs";
import { proverbFurigana, proverbsWith } from "#/lib/proverbs";
import { kanaToRomaji, katakanaToHiragana } from "#/lib/romaji";
import { pageHead } from "#/lib/site";
import { useReadingAids } from "#/lib/use-reading-aids";
import { useKanji } from "#/lib/use-kanji";
import { useVocab, VOCAB_LEVELS, vocabId, vocabWith } from "#/lib/vocab";

type Search = { from?: JlptKey };

export const Route = createFileRoute("/kanji/$char")({
	validateSearch: (s: Record<string, unknown>): Search => {
		const d =
			typeof s.from === "string" && (JLPT_KEYS as string[]).includes(s.from)
				? (s.from as JlptKey)
				: undefined;
		return d ? { from: d } : {};
	},
	head: ({ params }) => {
		const meaning = idMeaning(params.char)?.slice(0, 3).join(", ");
		return pageHead({
			title: meaning
				? `${params.char} (${meaning}) · Kojira`
				: `${params.char} · Kojira`,
			path: `/kanji/${encodeURIComponent(params.char)}`,
			description: `Arti kanji ${params.char}${meaning ? `: ${meaning}` : ""}. Cara baca on-yomi dan kun-yomi, urutan goresan, dan contoh kata dalam bahasa Indonesia.`,
		});
	},
	component: KanjiDetail,
});

function KanjiDetail() {
	const { char } = Route.useParams();
	const { from } = Route.useSearch();
	const { list, error } = useKanji();
	const k = list?.find((x) => x.c === char) ?? null;

	useEffect(() => {
		if (k) prefs.markViewed(char);
	}, [k, char]);

	if (error)
		return (
			<p className="rounded-[var(--radius-tile)] bg-brand-soft p-4 font-bold text-brand-text">
				Kamus gagal dimuat. Periksa koneksi, lalu muat ulang halaman.
			</p>
		);
	if (!list) return <Loader label="Memuat kanji…" />;
	if (!k)
		return (
			<div className="tile flex flex-col items-center gap-4 p-8 text-center">
				<p className="font-kanji text-7xl text-ink">{char}</p>
				<p className="font-bold text-ink-soft">Kanji ini tidak ada di kamus.</p>
				<Link to="/" className="btn btn-primary press">
					Kembali ke daftar kanji
				</Link>
			</div>
		);

	const siblings = from ? levelList(list, from) : [];
	const idx = siblings.findIndex((x) => x.c === char);
	const prev = idx > 0 ? siblings[idx - 1] : null;
	const next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;

	return <KanjiView k={k} list={list} from={from} prev={prev} next={next} />;
}

function KanjiView({
	k,
	list,
	from,
	prev,
	next,
}: {
	k: Kanji;
	list: Kanji[];
	from?: JlptKey;
	prev: Kanji | null;
	next: Kanji | null;
}) {
	const level = levelKeyOf(k);
	const id = idMeaning(k.c);
	const meanings = id ?? k.en;
	const proverbs = proverbsWith(k.c);
	const { index } = useComponentIndex();
	const [aids] = useReadingAids();

	return (
		<article className="flex flex-col gap-5">
			<nav
				aria-label="Kembali ke tingkat JLPT"
				className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 scrollbar-none"
			>
				<Link
					to="/browse/$level"
					params={{ level: from ?? (level === "other" ? "n5" : level) }}
					className="btn btn-icon press shrink-0"
					aria-label="Kembali ke daftar kanji"
				>
					<ArrowLeftIcon className="h-5 w-5" strokeWidth={3} />
				</Link>
				{JLPT_KEYS.filter((lv) => lv !== "other").map((lv) => (
					<Link
						key={lv}
						to="/browse/$level"
						params={{ level: lv }}
						className={`chip press shrink-0 ${from === lv ? "is-on" : ""}`}
					>
						{LEVEL_LABEL[lv]}
					</Link>
				))}
			</nav>

			<header className="tile flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
				<span className="grid h-36 w-36 shrink-0 place-items-center self-center rounded-[var(--radius-tile)] border-2 border-b-4 border-brand-line bg-brand-soft font-kanji-serif text-[5.5rem] leading-none text-ink sm:self-auto">
					{k.c}
				</span>
				<div className="flex min-w-0 flex-1 flex-col gap-2 text-center sm:text-left">
					<div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
						<LevelBadge level={level} />
						{k.s != null && (
							<span className="badge bg-sunken !text-ink">{k.s} goresan</span>
						)}
						{k.g != null && (
							<span className="badge bg-sunken !text-ink">Kelas {k.g}</span>
						)}
					</div>
					<h1 className="t-title text-ink">
						{meanings.slice(0, 4).join(", ") || "—"}
					</h1>
					<p className="t-meta">
						{id
							? "Arti dalam bahasa Indonesia"
							: "Arti dalam bahasa Inggris, terjemahan Indonesia belum ada"}
					</p>
					{k.pr && (
						<div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
							<p className="font-kanji text-lg font-bold text-ink-soft">
								Bacaan utama: <span className="text-ink">{k.pr}</span>{" "}
								<span className="font-sans">({kanaToRomaji(k.pr)})</span>
							</p>
							<PlayButton
								key={k.pr}
								reading={k.pr}
								className="btn btn-icon shrink-0"
							/>
						</div>
					)}
				</div>
			</header>

			{from && (prev || next) && (
				<div className="grid grid-cols-2 gap-3">
					{prev ? (
						<Link
							to="/kanji/$char"
							params={{ char: prev.c }}
							search={{ from }}
							className="btn press w-full"
						>
							<ArrowLeftIcon className="h-4 w-4" strokeWidth={3} />
							<span className="font-kanji text-lg normal-case">{prev.c}</span>
						</Link>
					) : (
						<span />
					)}
					{next ? (
						<Link
							to="/kanji/$char"
							params={{ char: next.c }}
							search={{ from }}
							className="btn btn-primary press w-full"
						>
							Berikutnya
							<span className="font-kanji text-lg normal-case">{next.c}</span>
							<ArrowRightIcon className="h-4 w-4" strokeWidth={3} />
						</Link>
					) : (
						<span />
					)}
				</div>
			)}

			<div className="grid gap-5 md:grid-cols-2">
				<ReadingCard
					title="On-yomi"
					note="Bacaan Tionghoa"
					items={k.onK}
					audioName={katakanaToHiragana}
				/>
				<ReadingCard title="Kun-yomi" note="Bacaan Jepang" items={k.kun} />
			</div>

			<Words key={k.c} ch={k.c} />

			<Sentences ch={k.c} list={list} />

			<Section title="Komponen">
				<DecompositionSection k={k} list={list} index={index} />
			</Section>

			<Section title="Urutan goresan">
				<StrokeAnimation char={k.c} url={kanjiSvgUrl(k)} />
			</Section>

			<Section title="Detail">
				<dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
					<Meta label="Jumlah goresan" value={k.s ?? "—"} />
					<Meta
						label="Tingkat JLPT"
						value={k.jl != null ? LEVEL_LABEL[level] : "Di luar JLPT"}
					/>
					<Meta label="Peringkat frekuensi" value={k.f ?? "—"} />
					<Meta label="Kelas sekolah" value={k.g ?? "—"} />
					<Meta label="Radikal" value={k.rad ?? "—"} />
					<Meta
						label="Kode Unicode"
						value={k.cp ? `U+${k.cp.toUpperCase()}` : "—"}
					/>
				</dl>
			</Section>

			{proverbs.length > 0 && (
				<Section title="Peribahasa" action={<ReadingAidsToggle />}>
					<ul className="flex flex-col gap-3">
						{proverbs.map((p) => (
							<li
								key={p.id}
								className="rounded-[var(--radius-tile)] bg-sunken p-4"
							>
								<p className="font-kanji text-xl font-bold leading-loose text-ink">
									<Furigana
										segments={proverbFurigana(p)}
										off={!aids.furigana}
									/>
								</p>
								{aids.romaji && <p className="t-meta mt-0.5">{p.romaji}</p>}
								<p className="mt-2 font-bold text-ink">{p.meaning.id}</p>
							</li>
						))}
					</ul>
				</Section>
			)}
		</article>
	);
}

const WORDS_SHOWN = 8;

function Words({ ch }: { ch: string }) {
	const { list } = useVocab(VOCAB_LEVELS);
	const [all, setAll] = useState(false);
	const words = useMemo(() => (list ? vocabWith(list, ch) : []), [list, ch]);
	if (!words.length) return null;
	return (
		<Section title="Kosakata" action={<ReadingAidsToggle />}>
			<ul className="grid gap-3 md:grid-cols-2">
				{(all ? words : words.slice(0, WORDS_SHOWN)).map((v) => (
					<li
						key={`${v.level}${vocabId(v)}`}
						className="rounded-[var(--radius-tile)] bg-sunken p-4"
					>
						<VocabRow v={v} mark={ch} badge />
					</li>
				))}
			</ul>
			{!all && words.length > WORDS_SHOWN && (
				<button
					type="button"
					onClick={() => setAll(true)}
					className="btn press mx-auto mt-4 flex"
				>
					Lihat semua ({words.length})
				</button>
			)}
		</Section>
	);
}

function Sentences({ ch, list }: { ch: string; list: Kanji[] }) {
	const items = useKotoba(ch);
	const readingsOf = useMemo(() => readingsLookup(list), [list]);
	const [aids] = useReadingAids();
	if (!items?.length) return null;
	return (
		<Section title="Contoh kalimat" action={<ReadingAidsToggle />}>
			<ul className="flex flex-col gap-3">
				{items.map((e) => (
					<li
						key={e.kalimat}
						className="rounded-[var(--radius-tile)] bg-sunken p-4"
					>
						<p
							lang="ja"
							className="font-kanji text-xl font-bold leading-loose text-ink"
						>
							<Furigana
								segments={
									sentenceFurigana(e, readingsOf) ?? [{ text: e.kalimat }]
								}
								mark={ch}
								off={!aids.furigana}
							/>
						</p>
						{aids.romaji && <p className="t-meta mt-0.5">{e.romaji}</p>}
						<p className="mt-2 font-bold text-ink">{e.arti}</p>
					</li>
				))}
			</ul>
		</Section>
	);
}

function Section({
	title,
	action,
	children,
}: {
	title: string;
	action?: ReactNode;
	children: ReactNode;
}) {
	return (
		<section className="tile p-5 sm:p-6">
			<div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
				<h2 className="t-section text-ink">{title}</h2>
				{action}
			</div>
			{children}
		</section>
	);
}

function ReadingCard({
	title,
	note,
	items,
	audioName = (r) => r,
}: {
	title: string;
	note: string;
	items: string[];
	audioName?: (reading: string) => string;
}) {
	return (
		<section className="tile p-5">
			<h2 className="t-section text-ink">{title}</h2>
			<p className="t-meta">{note}</p>
			{items.length === 0 ? (
				<p className="mt-3 font-bold text-ink-soft">Tidak ada</p>
			) : (
				<ul className="mt-3 flex flex-wrap gap-2">
					{items.map((r) => (
						<li key={r}>
							<PlayButton
								reading={audioName(r)}
								className="flex items-center gap-2.5 rounded-xl border-2 border-b-4 border-line bg-sunken px-3 py-1 text-ink"
							>
								<span className="flex flex-col text-left">
									<span className="font-kanji text-lg font-bold">{r}</span>
									<span className="t-meta -mt-0.5">{kanaToRomaji(r)}</span>
								</span>
							</PlayButton>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}

function Meta({ label, value }: { label: string; value: string | number }) {
	return (
		<div>
			<dt className="t-meta">{label}</dt>
			<dd className="text-lg font-extrabold tabular-nums text-ink">{value}</dd>
		</div>
	);
}
