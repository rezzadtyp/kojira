import { createFileRoute, Link } from "@tanstack/react-router";
import {
	ArrowsRightLeftIcon,
	ChevronLeftIcon,
	ChevronRightIcon,
} from "@heroicons/react/24/outline";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { Furigana } from "#/components/Furigana";
import { LevelBadge, levelKeyOf } from "#/components/KanjiTile";
import { Loader } from "#/components/Loader";
import { idMeaning, type JlptKey, type Kanji, levelList } from "#/lib/kanji";
import { allProverbs, type Proverb, proverbFurigana } from "#/lib/proverbs";
import { kanaToRomaji } from "#/lib/romaji";
import { pageHead } from "#/lib/site";
import { useKanji } from "#/lib/use-kanji";
import {
	useVocab,
	VOCAB_LEVELS,
	type Vocab,
	type VocabLevel,
	vocabId,
	vocabWord,
} from "#/lib/vocab";

export const Route = createFileRoute("/cards")({
	head: () =>
		pageHead({
			title: "Flash Cards · Kojira",
			path: "/cards",
			description:
				"Latihan kartu hafalan kanji dan kotoba JLPT N5 sampai N1: tebak arti dan cara bacanya.",
		}),
	component: KartuPage,
});

type Mode = "kanji" | "kotoba" | "peribahasa";
const MODE_LABEL: Record<Mode, string> = {
	kanji: "Kanji",
	kotoba: "Kotoba",
	peribahasa: "Peribahasa",
};
const LEVELS = ["Semua", "N5", "N4", "N3", "N2", "N1"] as const;
type LevelFilter = (typeof LEVELS)[number];

type Card = { id: string; front: ReactNode; back: ReactNode; char?: string };

function shuffled<T>(xs: T[]): T[] {
	const a = [...xs];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

function KartuPage() {
	const [mode, setMode] = useState<Mode>("kanji");
	const [level, setLevel] = useState<LevelFilter>("Semua");
	const [seed, setSeed] = useState(0);
	const { list, error } = useKanji();
	const proverbs = useMemo(() => allProverbs(), []);
	const vocab = useVocab(
		mode !== "kotoba"
			? []
			: level === "Semua"
				? VOCAB_LEVELS
				: [level.toLowerCase() as VocabLevel],
	);

	const [deck, setDeck] = useState<Card[] | null>(null);
	useEffect(() => {
		if (mode === "kanji") {
			if (!list) return;
			const pool = kanjiPool(list, level);
			setDeck(shuffled(pool.map(kanjiCard)));
		} else if (mode === "kotoba") {
			setDeck(vocab.list && shuffled(vocab.list).map(vocabCard));
		} else {
			const pool =
				level === "Semua" ? proverbs : proverbs.filter((p) => p.jlpt === level);
			setDeck(shuffled(pool.map(proverbCard)));
		}
	}, [mode, level, seed, list, proverbs, vocab.list]);

	const [i, setI] = useState(0);
	const [flipped, setFlipped] = useState(false);

	useEffect(() => {
		setI(0);
		setFlipped(false);
	}, [deck]);

	const card = deck?.[i];
	const go = (d: 1 | -1) => {
		const n = deck?.length ?? 0;
		if (!n) return;
		setFlipped(false);
		setI((x) => (x + d + n) % n);
	};

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (
				e.target instanceof HTMLElement &&
				e.target.closest("input, textarea, a")
			)
				return;
			if (e.key === " ") {
				e.preventDefault();
				setFlipped((f) => !f);
			} else if (e.key === "ArrowRight") go(1);
			else if (e.key === "ArrowLeft") go(-1);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	});

	if ((mode === "kanji" && error) || (mode === "kotoba" && vocab.error))
		return (
			<p className="rounded-[var(--radius-tile)] bg-brand-soft p-4 font-bold text-brand-text">
				Kamus gagal dimuat. Periksa koneksi, lalu muat ulang halaman.
			</p>
		);

	const total = deck?.length ?? 0;
	const pct = total ? Math.round(((i + 1) / total) * 100) : 0;

	return (
		<div className="mx-auto flex w-full max-w-xl flex-col gap-5">
			<header>
				<h1 className="t-title text-ink">Flash Cards</h1>
				<p className="t-meta mt-1">
					Ketuk kartu atau tekan spasi untuk membalik. Panah kiri dan kanan
					untuk pindah.
				</p>
			</header>

			<div className="flex flex-col gap-3">
				<div
					className="grid grid-cols-3 gap-2"
					role="group"
					aria-label="Jenis kartu"
				>
					{(["kanji", "kotoba", "peribahasa"] as Mode[]).map((m) => (
						<button
							key={m}
							type="button"
							aria-pressed={mode === m}
							onClick={() => setMode(m)}
							className="chip press w-full !px-1"
						>
							{MODE_LABEL[m]}
						</button>
					))}
				</div>
				<div
					className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none"
					role="group"
					aria-label="Tingkat JLPT"
				>
					{LEVELS.map((lv) => (
						<button
							key={lv}
							type="button"
							aria-pressed={level === lv}
							onClick={() => setLevel(lv)}
							className="chip press shrink-0"
						>
							{lv}
						</button>
					))}
				</div>
			</div>

			{!deck ? (
				<Loader label="Memuat kartu…" />
			) : !card ? (
				<p className="rounded-[var(--radius-tile)] bg-sunken p-5 font-bold text-ink-soft">
					Belum ada kartu untuk tingkat ini. Pilih tingkat lain.
				</p>
			) : (
				<>
					<div className="flex items-center gap-3">
						<div
							className="progress flex-1 text-ink-soft"
							role="progressbar"
							aria-label="Posisi kartu"
							aria-valuemin={1}
							aria-valuemax={total}
							aria-valuenow={i + 1}
						>
							<i style={{ width: `${pct}%` }} />
						</div>
						<span className="t-meta tabular-nums">
							{i + 1}/{total}
						</span>
					</div>
					<FlipCard
						key={card.id}
						front={card.front}
						back={card.back}
						flipped={flipped}
						onFlip={() => setFlipped((f) => !f)}
					/>
					<div className="flex items-center justify-between gap-3">
						<button
							type="button"
							onClick={() => go(-1)}
							aria-label="Kartu sebelumnya"
							className="btn btn-icon press"
						>
							<ChevronLeftIcon className="h-6 w-6" strokeWidth={3} />
						</button>
						<button
							type="button"
							onClick={() => setSeed((s) => s + 1)}
							className="btn press"
						>
							<ArrowsRightLeftIcon className="h-4 w-4" strokeWidth={3} /> Acak ulang
						</button>
						<button
							type="button"
							onClick={() => go(1)}
							aria-label="Kartu berikutnya"
							className="btn btn-primary btn-icon press"
						>
							<ChevronRightIcon className="h-6 w-6" strokeWidth={3} />
						</button>
					</div>
					{card.char && (
						<Link
							to="/kanji/$char"
							params={{ char: card.char }}
							className="mx-auto text-sm font-extrabold uppercase tracking-wide text-brand-text underline-offset-4 hover:underline"
						>
							Buka detail {card.char}
						</Link>
					)}
				</>
			)}
		</div>
	);
}

function kanjiPool(list: Kanji[], level: LevelFilter): Kanji[] {
	if (level === "Semua") return list.filter((k) => k.jl != null);
	return levelList(list, level.toLowerCase() as JlptKey);
}

function kanjiCard(k: Kanji): Card {
	const id = idMeaning(k.c);
	const meanings = id ?? k.en;
	const lvKey = levelKeyOf(k);
	return {
		id: k.c,
		char: k.c,
		front: (
			<>
				<span className="text-[1.75rem] font-black leading-tight text-ink">
					{meanings.slice(0, 3).join(", ") || "—"}
				</span>
				<span className="t-meta">
					{id
						? "Arti bahasa Indonesia"
						: "Arti bahasa Inggris (belum ada terjemahan Indonesia)"}
				</span>
				{k.jl != null && <LevelBadge level={lvKey} />}
			</>
		),
		back: (
			<>
				<span className="font-kanji text-[7rem] leading-none">{k.c}</span>
				{k.onK.length > 0 && (
					<span className="flex flex-col items-center">
						<span className="font-kanji text-lg font-bold">
							On: {k.onK.slice(0, 3).join("、")}
						</span>
						<span className="text-sm font-bold text-white/85">
							{k.onK.slice(0, 3).map(kanaToRomaji).join(", ")}
						</span>
					</span>
				)}
				{k.kun.length > 0 && (
					<span className="flex flex-col items-center">
						<span className="font-kanji text-lg font-bold">
							Kun: {k.kun.slice(0, 3).join("、")}
						</span>
						<span className="text-sm font-bold text-white/85">
							{k.kun.slice(0, 3).map(kanaToRomaji).join(", ")}
						</span>
					</span>
				)}
				{k.s != null && (
					<span className="text-sm font-bold text-white/85">{k.s} goresan</span>
				)}
			</>
		),
	};
}

function vocabCard(v: Vocab): Card {
	const word = vocabWord(v);
	return {
		id: `${v.level}${vocabId(v)}`,
		front: (
			<>
				<span className="line-clamp-6 text-[1.75rem] font-black leading-tight text-ink">
					{v.arti}
				</span>
				<LevelBadge level={v.level} />
			</>
		),
		back: (
			<>
				<span
					lang="ja"
					className={`font-kanji leading-tight ${word.length <= 3 ? "text-[4.5rem]" : word.length <= 6 ? "text-[2.75rem]" : "text-[1.75rem]"}`}
				>
					{word}
				</span>
				{v.kanji.length > 1 && (
					<span lang="ja" className="font-kanji text-lg font-bold">
						Juga ditulis {v.kanji.slice(1).join("・")}
					</span>
				)}
				{(v.kanji.length > 0 || v.kana.length > 1) && (
					<span lang="ja" className="font-kanji text-2xl font-bold">
						{v.kana.join("・")}
					</span>
				)}
				<span className="font-bold text-white/85">{v.romaji.join(", ")}</span>
			</>
		),
	};
}

function proverbCard(p: Proverb): Card {
	return {
		id: p.id,
		front: (
			<>
				<span className="font-kanji text-[2rem] font-bold leading-[1.9] text-ink">
					<Furigana segments={proverbFurigana(p)} />
				</span>
				<span className="font-bold text-ink-soft">{p.romaji}</span>
				<span className="badge mt-2 bg-sunken !text-ink">{p.jlpt}</span>
			</>
		),
		back: (
			<>
				<span className="text-xl font-extrabold leading-snug">
					{p.meaning.id}
				</span>
				<span className="text-sm font-bold text-white/85">{p.meaning.en}</span>
				<span className="mt-2 text-sm font-bold text-white/85">
					Harfiah: {p.literal}
				</span>
				{p.equivalent.id && (
					<span className="text-sm font-bold text-white/85">
						Padanan: {p.equivalent.id}
					</span>
				)}
			</>
		),
	};
}

function FlipCard({
	front,
	back,
	flipped,
	onFlip,
}: {
	front: ReactNode;
	back: ReactNode;
	flipped: boolean;
	onFlip: () => void;
}) {
	return (
		<button
			type="button"
			onClick={onFlip}
			aria-pressed={flipped}
			aria-label={flipped ? "Balik ke depan" : "Balik kartu"}
			className="mx-auto block h-[22rem] w-full [perspective:1200px] focus-visible:outline-offset-4"
		>
			<span
				className="relative block h-full w-full transition-transform duration-[450ms] ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none [transform-style:preserve-3d]"
				style={{
					transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
				}}
			>
				<span className="tile absolute inset-0 flex flex-col items-center justify-center gap-3 !rounded-[var(--radius-panel)] !border-b-[6px] p-6 text-center [backface-visibility:hidden]">
					{front}
				</span>
				<span className="absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-auto rounded-[var(--radius-panel)] border-2 border-b-[6px] border-brand-strong border-b-brand-edge bg-brand-strong p-6 text-center text-white [backface-visibility:hidden] [transform:rotateY(180deg)]">
					{back}
				</span>
			</span>
		</button>
	);
}
