import { createFileRoute, Link } from "@tanstack/react-router";
import {
	ArrowTrendingDownIcon,
	ArrowTrendingUpIcon,
} from "@heroicons/react/24/outline";
import { useEffect, useMemo, useState } from "react";
import { LevelBadge, levelKeyOf, meaningLine } from "#/components/KanjiTile";
import { Loader } from "#/components/Loader";
import { PlayButton } from "#/components/PlayButton";
import { QuizTabs } from "#/components/QuizTabs";
import {
	type HandwritingHistory,
	type QuizMode,
	statsFor,
	useHandwritingHistory,
} from "#/lib/handwriting/history";
import { loadReferenceFor } from "#/lib/handwriting/kanjivg";
import {
	type Answer,
	WritingExercise,
} from "#/components/handwriting/WritingExercise";
import { shuffle, weightedSample, weightFor } from "#/lib/handwriting/sampling";
import { PASS } from "#/lib/handwriting/score";
import {
	type Kana,
	type KanaGroup,
	kanaOf,
	SCRIPT_LABEL,
	type Script,
	writable,
} from "#/lib/kana";
import type { Kanji } from "#/lib/kanji";
import { prefs } from "#/lib/prefs";
import { kanaToRomaji } from "#/lib/romaji";
import { useKanji } from "#/lib/use-kanji";

type Search = { materi?: Material };

export const Route = createFileRoute("/quiz")({
	validateSearch: (s: Record<string, unknown>): Search =>
		MATERIALS.some((m) => m.value === s.materi)
			? { materi: s.materi as Material }
			: {},
	head: () => ({
		meta: [
			{ title: "Kuis menulis · Kojira" },
			{ name: "robots", content: "noindex, follow" },
		],
	}),
	component: QuizPage,
});

const LENGTHS = [5, 10, 15] as const;
type Length = (typeof LENGTHS)[number];

const MODES: { value: QuizMode; label: string; note: string }[] = [
	{
		value: "recall",
		label: "Ingat",
		note: "Setiap goresan dicek langsung. Petunjuk muncul setelah 3 kali salah.",
	},
	{
		value: "blind",
		label: "Bebas",
		note: "Tulis semua goresan, lalu cek skornya sekaligus.",
	},
	{
		value: "guided",
		label: "Dipandu",
		note: "Latihan di atas bayangan jawaban dengan titik awal. Tidak memengaruhi pilihan soal.",
	},
];

/** Misses on one stroke before recall mode shows it. */

/** What the quiz asks for: kanji from the study history, or one of the kana scripts. */
type Material = "kanji" | Script;
const MATERIALS: { value: Material; label: string }[] = [
	{ value: "kanji", label: "Kanji" },
	{ value: "hiragana", label: "Hiragana" },
	{ value: "katakana", label: "Katakana" },
];
type KanaSet = "dasar" | "semua";
const KANA_SETS: { value: KanaSet; label: string; groups: KanaGroup[] }[] = [
	{ value: "dasar", label: "Huruf dasar", groups: ["dasar"] },
	{ value: "semua", label: "+ Dakuten", groups: ["dasar", "dakuten"] },
];

type Settings = {
	length: Length;
	mode: QuizMode;
	material: Material;
	kanaSet: KanaSet;
};
const SETTINGS_KEY = "kojira.quiz.settings";
const DEFAULT_SETTINGS: Settings = {
	length: 5,
	mode: "recall",
	material: "kanji",
	kanaSet: "dasar",
};

function readSettings(): Settings {
	try {
		const v = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
		const pick = <T,>(xs: { value: T }[], x: unknown, d: T): T =>
			xs.some((o) => o.value === x) ? (x as T) : d;
		return {
			length: LENGTHS.includes(v?.length) ? v.length : 5,
			mode: pick(MODES, v?.mode, DEFAULT_SETTINGS.mode),
			material: pick(MATERIALS, v?.material, DEFAULT_SETTINGS.material),
			kanaSet: pick(KANA_SETS, v?.kanaSet, DEFAULT_SETTINGS.kanaSet),
		};
	} catch {
		return DEFAULT_SETTINGS;
	}
}

type Session = {
	chars: string[];
	mode: QuizMode;
	material: Material;
	answers: Answer[];
};

function QuizPage() {
	const { list, error } = useKanji();
	const history = useHandwritingHistory();
	const [viewed, setViewed] = useState<string[] | null>(null);
	const { materi } = Route.useSearch();
	const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
	const [session, setSession] = useState<Session | null>(null);

	// Study history and settings live in localStorage: read them after mount.
	// A ?materi= link (from the kana pages) picks the material for this visit.
	useEffect(() => {
		setViewed(prefs.viewed());
		const saved = readSettings();
		setSettings(materi ? { ...saved, material: materi } : saved);
	}, [materi]);
	const changeSettings = (s: Settings) => {
		setSettings(s);
		try {
			localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
		} catch {
			/* not saved; still used for this visit */
		}
	};

	const byChar = useMemo(
		() => new Map((list ?? []).map((k) => [k.c, k])),
		[list],
	);
	const { material } = settings;
	// Candidates: for kanji, those opened or written before that have KanjiVG strokes;
	// for kana, every letter of the chosen set.
	const pool = useMemo(() => {
		if (material !== "kanji") {
			const groups = KANA_SETS.find((x) => x.value === settings.kanaSet)
				?.groups ?? ["dasar"];
			return writable(material, groups).map((k) => k.c);
		}
		if (!list || !viewed) return null;
		const chars = new Set([...viewed, ...Object.keys(history)]);
		return [...chars].filter((c) => {
			const k = byChar.get(c);
			return !!k && k.svg && !!k.cp;
		});
	}, [material, settings.kanaSet, list, viewed, history, byChar]);

	const start = (chars: string[], mode: QuizMode, m: Material) =>
		setSession({ chars, mode, material: m, answers: [] });
	const startNew = () => {
		if (!pool) return;
		const now = Date.now();
		const picked = weightedSample(
			pool,
			(c) => weightFor(statsFor(history[c]), now),
			settings.length,
		);
		start(shuffle(picked), settings.mode, material);
	};
	const shownMaterial = session?.material ?? material;

	if (error && shownMaterial === "kanji")
		return (
			<p className="rounded-[var(--radius-tile)] bg-brand-soft p-4 font-bold text-brand-text">
				Kamus gagal dimuat. Periksa koneksi, lalu muat ulang halaman.
			</p>
		);
	if (!pool) return <Loader label="Menyiapkan kuis…" />;

	return (
		<div className="mx-auto flex w-full max-w-xl flex-col gap-5">
			{!session && <QuizTabs current="menulis" />}
			<header>
				<h1 className="t-title text-ink">Kuis menulis</h1>
				<p className="t-meta mt-1">
					{shownMaterial === "kanji"
						? "Tulis kanji dari artinya. Soal diambil dari riwayat belajarmu; kanji yang lemah atau lama tidak dilatih lebih sering muncul."
						: `Tulis ${SCRIPT_LABEL[shownMaterial].toLowerCase()} dari bunyinya. Huruf yang lemah atau lama tidak dilatih lebih sering muncul.`}
				</p>
			</header>

			{!session ? (
				<Setup
					settings={settings}
					onChange={changeSettings}
					poolSize={pool.length}
					onStart={startNew}
				/>
			) : session.answers.length < session.chars.length ? (
				<Run
					key={session.chars.join("") + session.answers.length}
					session={session}
					byChar={byChar}
					onAnswer={(a) =>
						setSession({ ...session, answers: [...session.answers, a] })
					}
					onQuit={() => setSession(null)}
				/>
			) : (
				<Summary
					session={session}
					byChar={byChar}
					history={history}
					onRetry={(chars) => start(chars, session.mode, session.material)}
					onNew={() => setSession(null)}
				/>
			)}
		</div>
	);
}

function EmptyHistory() {
	return (
		<div className="flex flex-col items-center gap-4 py-4 text-center">
			<p className="font-extrabold text-ink">Belum ada kanji untuk diuji.</p>
			<p className="t-meta">
				Buka beberapa kanji dulu. Kanji yang pernah kamu buka akan muncul di
				kuis. Atau mulai dari hiragana dan katakana.
			</p>
			<Link to="/" className="btn btn-primary press">
				Jelajahi kanji
			</Link>
		</div>
	);
}

function Setup({
	settings,
	onChange,
	poolSize,
	onStart,
}: {
	settings: Settings;
	onChange: (s: Settings) => void;
	poolSize: number;
	onStart: () => void;
}) {
	const mode = MODES.find((m) => m.value === settings.mode)!;
	const kanji = settings.material === "kanji";
	return (
		<section className="tile flex flex-col gap-5 p-5 sm:p-6">
			<div>
				<h2 className="t-section text-ink">Materi</h2>
				<div
					className="mt-3 grid grid-cols-3 gap-2"
					role="group"
					aria-label="Materi"
				>
					{MATERIALS.map((m) => (
						<button
							key={m.value}
							type="button"
							aria-pressed={settings.material === m.value}
							onClick={() => onChange({ ...settings, material: m.value })}
							className="chip press w-full"
						>
							{m.label}
						</button>
					))}
				</div>
				{!kanji && (
					<div
						className="mt-2 grid grid-cols-2 gap-2"
						role="group"
						aria-label="Huruf yang diuji"
					>
						{KANA_SETS.map((k) => (
							<button
								key={k.value}
								type="button"
								aria-pressed={settings.kanaSet === k.value}
								onClick={() => onChange({ ...settings, kanaSet: k.value })}
								className="chip press !h-9 w-full !text-sm"
							>
								{k.label}
							</button>
						))}
					</div>
				)}
			</div>
			{kanji && poolSize === 0 ? (
				<EmptyHistory />
			) : (
				<>
					<div>
						<h2 className="t-section text-ink">Jumlah soal</h2>
						<div
							className="mt-3 grid grid-cols-3 gap-2"
							role="group"
							aria-label="Jumlah soal"
						>
							{LENGTHS.map((n) => (
								<button
									key={n}
									type="button"
									aria-pressed={settings.length === n}
									onClick={() => onChange({ ...settings, length: n })}
									className="chip press w-full tabular-nums"
								>
									{n}
								</button>
							))}
						</div>
						{kanji && poolSize < settings.length && (
							<p className="t-meta mt-2">
								Riwayatmu baru {poolSize} kanji, jadi sesi ini berisi {poolSize}{" "}
								soal.
							</p>
						)}
					</div>
					<div>
						<h2 className="t-section text-ink">Mode</h2>
						<div
							className="mt-3 grid grid-cols-3 gap-2"
							role="group"
							aria-label="Mode"
						>
							{MODES.map((m) => (
								<button
									key={m.value}
									type="button"
									aria-pressed={settings.mode === m.value}
									onClick={() => onChange({ ...settings, mode: m.value })}
									className="chip press w-full"
								>
									{m.label}
								</button>
							))}
						</div>
						<p className="t-meta mt-2">{mode.note}</p>
					</div>
					<button
						type="button"
						className="btn btn-primary press"
						onClick={onStart}
					>
						Mulai
					</button>
				</>
			)}
		</section>
	);
}

function Run({
	session,
	byChar,
	onAnswer,
	onQuit,
}: {
	session: Session;
	byChar: Map<string, Kanji>;
	onAnswer: (a: Answer) => void;
	onQuit: () => void;
}) {
	const i = session.answers.length;
	const ch = session.chars[i]!;
	const kanji = session.material === "kanji";
	const k = kanji ? byChar.get(ch) : undefined;
	const kana = kanji ? undefined : kanaOf(ch);
	const missing = !k && !kana;
	const total = session.chars.length;
	// A kanji that left the dictionary counts as skipped rather than blocking the session.
	useEffect(() => {
		if (missing) onAnswer({ ch, overall: 0, skipped: true });
	}, [missing, ch, onAnswer]);
	if (missing) return null;
	return (
		<>
			<div className="flex items-center gap-3">
				<div
					className="progress flex-1 text-ink-soft"
					role="progressbar"
					aria-label="Kemajuan sesi"
					aria-valuemin={0}
					aria-valuemax={total}
					aria-valuenow={i}
				>
					<i style={{ width: `${Math.round((i / total) * 100)}%` }} />
				</div>
				<span className="t-meta tabular-nums">
					{i + 1}/{total}
				</span>
				<button
					type="button"
					className="t-meta underline-offset-4 hover:underline"
					onClick={onQuit}
				>
					Berhenti
				</button>
			</div>
			{k ? (
				<Question
					k={k}
					mode={session.mode}
					onDone={onAnswer}
					last={i === total - 1}
				/>
			) : (
				kana && (
					<KanaQuestion
						kana={kana}
						mode={session.mode}
						onDone={onAnswer}
						last={i === total - 1}
					/>
				)
			)}
		</>
	);
}

function Question({
	k,
	mode,
	onDone,
	last,
}: {
	k: Kanji;
	mode: QuizMode;
	onDone: (a: Answer) => void;
	last: boolean;
}) {
	const [showReading, setShowReading] = useState(false);
	return (
		<WritingExercise
			char={k.c}
			load={loadReferenceFor}
			mode={mode}
			strokeCount={k.s ?? 0}
			onDone={onDone}
			last={last}
			prompt={
				<PromptCard
					k={k}
					meaning={meaningLine(k)}
					strokes={k.s ?? 0}
					showReading={showReading}
					onToggleReading={() => setShowReading((v) => !v)}
				/>
			}
			skippedNote={
				<Link
					to="/kanji/$char"
					params={{ char: k.c }}
					className="text-brand-text underline-offset-4 hover:underline"
				>
					Lihat urutan goresan {k.c}
				</Link>
			}
		/>
	);
}

function KanaQuestion({
	kana,
	mode,
	onDone,
	last,
}: {
	kana: Kana;
	mode: QuizMode;
	onDone: (a: Answer) => void;
	last: boolean;
}) {
	// じ/ぢ and ず/づ sound the same, so the row tells them apart.
	const sameSound =
		kana.group === "dakuten" && (kana.romaji === "ji" || kana.romaji === "zu");
	return (
		<WritingExercise
			char={kana.c}
			load={loadReferenceFor}
			mode={mode}
			onDone={onDone}
			last={last}
			prompt={
				<div className="tile flex flex-col items-center gap-2 p-5 text-center">
					<span className="t-meta">
						Tulis {SCRIPT_LABEL[kana.script].toLowerCase()} untuk bunyi
					</span>
					<span className="text-[2.75rem] font-black leading-none text-ink">
						{kana.romaji}
					</span>
					{sameSound && (
						<span className="badge bg-sunken !text-ink">
							baris {kana.row} ({kana.row}a, {kana.romaji}…)
						</span>
					)}
				</div>
			}
			skippedNote={
				<Link
					to="/kana/$char"
					params={{ char: kana.c }}
					className="text-brand-text underline-offset-4 hover:underline"
				>
					Lihat urutan goresan {kana.c}
				</Link>
			}
		/>
	);
}

function PromptCard({
	k,
	meaning,
	strokes,
	showReading,
	onToggleReading,
}: {
	k: Kanji;
	meaning: { text: string; isId: boolean };
	strokes: number;
	showReading: boolean;
	onToggleReading: () => void;
}) {
	const on = k.onK.slice(0, 3);
	const kun = k.kun.slice(0, 3);
	return (
		<div className="tile flex flex-col items-center gap-2 p-5 text-center">
			<span className="t-meta">Tulis kanji yang artinya</span>
			<span className="text-[1.75rem] font-black leading-tight text-ink">
				{meaning.text}
			</span>
			{!meaning.isId && (
				<span className="t-meta">
					Arti bahasa Inggris (belum ada terjemahan Indonesia)
				</span>
			)}
			<div className="mt-1 flex flex-wrap items-center justify-center gap-2">
				{k.jl != null && <LevelBadge level={levelKeyOf(k)} />}
				{strokes > 0 && (
					<span className="badge bg-sunken !text-ink">{strokes} goresan</span>
				)}
			</div>
			<div className="mt-1 flex flex-wrap items-center justify-center gap-2">
				<button
					type="button"
					aria-pressed={showReading}
					onClick={onToggleReading}
					className="chip press !h-9 !px-3 !text-sm"
				>
					Bacaan
				</button>
				{k.pr && (
					<PlayButton key={k.pr} reading={k.pr} className="btn !h-9 !px-3">
						Dengar
					</PlayButton>
				)}
			</div>
			{showReading && (
				<div className="flex flex-col items-center gap-0.5 text-sm font-bold text-ink-soft">
					{on.length > 0 && (
						<span>
							<span className="font-kanji text-ink">On: {on.join("、")}</span> ·{" "}
							{on.map(kanaToRomaji).join(", ")}
						</span>
					)}
					{kun.length > 0 && (
						<span>
							<span className="font-kanji text-ink">Kun: {kun.join("、")}</span>{" "}
							· {kun.map(kanaToRomaji).join(", ")}
						</span>
					)}
				</div>
			)}
		</div>
	);
}

function Summary({
	session,
	byChar,
	history,
	onRetry,
	onNew,
}: {
	session: Session;
	byChar: Map<string, Kanji>;
	history: HandwritingHistory;
	onRetry: (chars: string[]) => void;
	onNew: () => void;
}) {
	const answers = session.answers;
	const avg = answers.length
		? Math.round(answers.reduce((s, a) => s + a.overall, 0) / answers.length)
		: 0;
	const weak = answers.filter((a) => a.overall < PASS).map((a) => a.ch);
	const kanji = session.material === "kanji";
	return (
		<section className="flex flex-col gap-4">
			<div className="tile flex flex-col items-center gap-1 p-6 text-center">
				<span className="text-[2.5rem] font-black leading-none tabular-nums text-brand">
					{avg}
				</span>
				<span className="font-extrabold text-ink">skor rata-rata</span>
				<span className="t-meta">
					{answers.length - weak.length} dari {answers.length}{" "}
					{kanji ? "kanji" : "huruf"} lulus (≥ {PASS})
				</span>
			</div>

			<ul className="flex flex-col gap-2">
				{answers.map((a) => {
					const k = byChar.get(a.ch);
					const label = kanji
						? k
							? meaningLine(k).text
							: a.ch
						: (kanaOf(a.ch)?.romaji ?? a.ch);
					const stats = statsFor(history[a.ch]);
					const ok = a.overall >= PASS;
					return (
						<li key={a.ch}>
							<Link
								to={kanji ? "/kanji/$char" : "/kana/$char"}
								params={{ char: a.ch }}
								className="tile press flex items-center gap-3 p-3"
							>
								<span
									className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl font-kanji text-[1.75rem] leading-none ${ok ? "bg-sunken text-ink" : "bg-brand-soft text-brand-text"}`}
								>
									{a.ch}
								</span>
								<span className="min-w-0 flex-1">
									<span className="block truncate font-extrabold text-ink">
										{label}
									</span>
									<span className="t-meta">
										{a.skipped ? "Dilewati" : ok ? "Lulus" : "Perlu latihan"}
										{stats?.trend != null && stats.attempts > 1 && (
											<Trend delta={stats.trend} />
										)}
									</span>
								</span>
								{stats && stats.series.length > 1 && (
									<Sparkline values={stats.series} />
								)}
								<span
									className={`w-10 text-right text-xl font-black tabular-nums ${ok ? "text-ink" : "text-brand-text"}`}
								>
									{a.overall}
								</span>
							</Link>
						</li>
					);
				})}
			</ul>

			<div className="flex flex-wrap justify-center gap-2">
				<button type="button" className="btn press" onClick={onNew}>
					Sesi baru
				</button>
				{weak.length > 0 && (
					<button
						type="button"
						className="btn btn-primary press"
						onClick={() => onRetry(weak)}
					>
						Ulangi yang &lt; {PASS} ({weak.length})
					</button>
				)}
			</div>
		</section>
	);
}

function Trend({ delta }: { delta: number }) {
	if (delta === 0) return <span> · sama seperti sebelumnya</span>;
	const Icon = delta > 0 ? ArrowTrendingUpIcon : ArrowTrendingDownIcon;
	return (
		<span className="inline-flex items-center gap-1">
			{" "}
			· <Icon className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
			{delta > 0 ? "naik" : "turun"} {Math.abs(delta)} dari sebelumnya
		</span>
	);
}

/** Last scores, oldest to newest. */
function Sparkline({ values }: { values: number[] }) {
	const w = 56;
	const h = 22;
	const pts = values
		.map((v, i) => `${(i / (values.length - 1)) * w},${h - (v / 100) * h}`)
		.join(" ");
	return (
		<svg
			width={w}
			height={h}
			viewBox={`0 -2 ${w} ${h + 4}`}
			className="hidden shrink-0 text-ink-soft sm:block"
			aria-label={`Skor terakhir: ${values.join(", ")}`}
			role="img"
		>
			<line
				x1="0"
				x2={w}
				y1={h - (PASS / 100) * h}
				y2={h - (PASS / 100) * h}
				stroke="currentColor"
				strokeOpacity=".25"
				strokeDasharray="2 3"
			/>
			<polyline
				points={pts}
				fill="none"
				stroke="var(--color-brand)"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}
