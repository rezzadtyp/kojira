import { createFileRoute, Link } from "@tanstack/react-router";
import {
	ArrowRight,
	Eraser,
	Lightbulb,
	RotateCcw,
	SkipForward,
	TrendingDown,
	TrendingUp,
	Undo2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
	Ghost,
	Grid,
	HandwritingPad,
	type PadStroke,
} from "#/components/handwriting/HandwritingPad";
import { ResultView, VERDICT } from "#/components/handwriting/ResultView";
import { LevelBadge, levelKeyOf, meaningLine } from "#/components/KanjiTile";
import { Loader } from "#/components/Loader";
import { PlayButton } from "#/components/PlayButton";
import { alignTo, BOX, type Stroke } from "#/lib/handwriting/geometry";
import {
	type HandwritingHistory,
	handwritingHistory,
	type QuizMode,
	statsFor,
	useHandwritingHistory,
} from "#/lib/handwriting/history";
import { loadReference, type Reference } from "#/lib/handwriting/kanjivg";
import { shuffle, weightedSample, weightFor } from "#/lib/handwriting/sampling";
import {
	checkLiveStroke,
	emptyLog,
	PASS,
	type StrokeLog,
	type StrokeScoreResult,
	scoreLive,
	scoreStrokes,
} from "#/lib/handwriting/score";
import type { Kanji } from "#/lib/kanji";
import { prefs } from "#/lib/prefs";
import { kanaToRomaji } from "#/lib/romaji";
import { useKanji } from "#/lib/use-kanji";

export const Route = createFileRoute("/quiz")({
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
		note: "Latihan di atas bayangan kanji dengan titik awal. Tidak memengaruhi pilihan soal.",
	},
];

/** Misses on one stroke before recall mode shows it. */
const AUTO_HINT = 3;

type Settings = { length: Length; mode: QuizMode };
const SETTINGS_KEY = "kojira.quiz.settings";

function readSettings(): Settings {
	try {
		const v = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
		const length = LENGTHS.includes(v?.length) ? v.length : 5;
		const mode = MODES.some((m) => m.value === v?.mode) ? v.mode : "recall";
		return { length, mode };
	} catch {
		return { length: 5, mode: "recall" };
	}
}

type Answer = { ch: string; overall: number; skipped: boolean };
type Session = { chars: string[]; mode: QuizMode; answers: Answer[] };

function QuizPage() {
	const { list, error } = useKanji();
	const history = useHandwritingHistory();
	const [viewed, setViewed] = useState<string[] | null>(null);
	const [settings, setSettings] = useState<Settings>({
		length: 5,
		mode: "recall",
	});
	const [session, setSession] = useState<Session | null>(null);

	// Study history and settings live in localStorage: read them after mount.
	useEffect(() => {
		setViewed(prefs.viewed());
		setSettings(readSettings());
	}, []);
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
	// Candidates: kanji opened or written before, that have KanjiVG strokes.
	const pool = useMemo(() => {
		if (!list || !viewed) return null;
		const chars = new Set([...viewed, ...Object.keys(history)]);
		return [...chars]
			.map((c) => byChar.get(c))
			.filter((k): k is Kanji => !!k && k.svg && !!k.cp);
	}, [list, viewed, history, byChar]);

	const start = (chars: string[], mode: QuizMode) =>
		setSession({ chars, mode, answers: [] });
	const startNew = () => {
		if (!pool) return;
		const now = Date.now();
		const picked = weightedSample(
			pool,
			(k) => weightFor(statsFor(history[k.c]), now),
			settings.length,
		);
		start(
			shuffle(picked).map((k) => k.c),
			settings.mode,
		);
	};

	if (error)
		return (
			<p className="rounded-[var(--radius-tile)] bg-brand-soft p-4 font-bold text-brand-text">
				Kamus gagal dimuat. Periksa koneksi, lalu muat ulang halaman.
			</p>
		);
	if (!pool) return <Loader label="Menyiapkan kuis…" />;

	return (
		<div className="mx-auto flex w-full max-w-xl flex-col gap-5">
			<header>
				<h1 className="t-title text-ink">Kuis menulis</h1>
				<p className="t-meta mt-1">
					Tulis kanji dari artinya. Soal diambil dari riwayat belajarmu; kanji
					yang lemah atau lama tidak dilatih lebih sering muncul.
				</p>
			</header>

			{!session ? (
				pool.length === 0 ? (
					<EmptyHistory />
				) : (
					<Setup
						settings={settings}
						onChange={changeSettings}
						poolSize={pool.length}
						onStart={startNew}
					/>
				)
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
					onRetry={(chars) => start(chars, session.mode)}
					onNew={() => setSession(null)}
				/>
			)}
		</div>
	);
}

function EmptyHistory() {
	return (
		<div className="tile flex flex-col items-center gap-4 p-8 text-center">
			<p className="font-extrabold text-ink">Belum ada kanji untuk diuji.</p>
			<p className="t-meta">
				Buka beberapa kanji dulu. Kanji yang pernah kamu buka akan muncul di
				kuis.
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
	return (
		<section className="tile flex flex-col gap-5 p-5 sm:p-6">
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
				{poolSize < settings.length && (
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
			<button type="button" className="btn btn-primary press" onClick={onStart}>
				Mulai
			</button>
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
	const k = byChar.get(session.chars[i]!);
	const total = session.chars.length;
	// A kanji that left the dictionary counts as skipped rather than blocking the session.
	useEffect(() => {
		if (!k) onAnswer({ ch: session.chars[i]!, overall: 0, skipped: true });
	}, [k, i, session.chars, onAnswer]);
	if (!k) return null;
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
			<Question
				k={k}
				mode={session.mode}
				onDone={onAnswer}
				last={i === total - 1}
			/>
		</>
	);
}

type RefState = Reference | "loading" | "error";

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
	const [ref, setRef] = useState<RefState>("loading");
	const [attempt, setAttempt] = useState(0); // reload key after a network error
	const [strokes, setStrokes] = useState<Stroke[]>([]); // blind: all drawn; live: accepted
	const [logs, setLogs] = useState<StrokeLog[]>([]);
	const [hinted, setHinted] = useState<Set<number>>(new Set());
	const [hintFor, setHintFor] = useState<number | null>(null);
	const [flash, setFlash] = useState<Stroke | null>(null);
	const [shake, setShake] = useState(0);
	const [message, setMessage] = useState("");
	const [result, setResult] = useState<StrokeScoreResult | null>(null);
	const [skipped, setSkipped] = useState(false);
	const [answer, setAnswer] = useState<Answer | null>(null); // the first, recorded answer
	const [showReading, setShowReading] = useState(false);

	// biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` is the retry key after a network error
	useEffect(() => {
		let alive = true;
		setRef("loading");
		loadReference(k)
			.then((r) => alive && setRef(r ?? "error"))
			.catch(() => alive && setRef("error"));
		return () => {
			alive = false;
		};
	}, [k, attempt]);

	const reference = typeof ref === "object" ? ref : null;
	const n = reference?.strokes.length ?? k.s ?? 0;
	const live = mode !== "blind";
	const done = !!result || skipped;

	const record = (r: StrokeScoreResult | null) => {
		if (answer) return; // retries are practice
		const a: Answer = { ch: k.c, overall: r?.overallScore ?? 0, skipped: !r };
		handwritingHistory.record(k.c, {
			at: Date.now(),
			mode,
			overall: a.overall,
			shape: r?.shapeScore ?? 0,
			order: r?.orderScore ?? 0,
			direction: r?.directionScore ?? 0,
			...(r ? {} : { skipped: true }),
		});
		setAnswer(a);
	};
	const finish = (r: StrokeScoreResult) => {
		setResult(r);
		setHintFor(null);
		setMessage("");
		record(r);
	};

	const showHint = (idx: number) => {
		setHintFor(idx);
		setHinted((h) => new Set(h).add(idx));
	};

	const onStroke = (s: Stroke) => {
		if (!reference || done) return;
		if (!live) {
			setStrokes((xs) => [...xs, s]);
			setHintFor(null);
			return;
		}
		const next = strokes.length;
		const c = checkLiveStroke(s, strokes, reference.strokes, reference.groups);
		if (c.kind === "ok") {
			const accepted = [...strokes, s];
			setStrokes(accepted);
			setHintFor(null);
			setFlash(null);
			if (accepted.length === reference.strokes.length) {
				const merged = reference.strokes.map((_, j) => ({
					...(logs[j] ?? emptyLog()),
					hinted: hinted.has(j),
				}));
				finish(
					scoreLive(accepted, reference.strokes, merged, reference.groups),
				);
			} else setMessage(`Goresan ${next + 1} benar.`);
			return;
		}
		const log = { ...(logs[next] ?? emptyLog()) };
		if (c.kind === "order") log.order++;
		else if (c.kind === "reversed") log.reversed++;
		else log.shape++;
		const nextLogs = [...logs];
		nextLogs[next] = log;
		setLogs(nextLogs);
		setFlash(s);
		setShake((x) => x + 1);
		setMessage(
			c.kind === "order"
				? `Itu goresan ke-${c.matches + 1}. Sekarang goresan ke-${next + 1}.`
				: c.kind === "reversed"
					? `Arah goresan ${next + 1} terbalik. Mulai dari ujung yang lain.`
					: `Goresan ${next + 1} belum pas. Coba lagi.`,
		);
		const misses = log.order + log.reversed + log.shape;
		if (mode === "recall" && misses >= AUTO_HINT && hintFor !== next) {
			showHint(next);
			setMessage(`Lihat petunjuk untuk goresan ${next + 1}.`);
		}
	};

	const undo = useCallback(() => {
		if (done) return;
		setStrokes((xs) => xs.slice(0, -1));
		setFlash(null);
		setHintFor(null);
	}, [done]);
	const clear = () => {
		setStrokes([]);
		setFlash(null);
		setHintFor(null);
	};
	const check = () =>
		reference &&
		finish(scoreStrokes(strokes, reference.strokes, hinted, reference.groups));
	const skip = () => {
		setSkipped(true);
		setHintFor(null);
		record(null);
	};
	const retry = () => {
		setStrokes([]);
		setLogs([]);
		setHinted(new Set());
		setHintFor(null);
		setFlash(null);
		setMessage("");
		setResult(null);
		setSkipped(false);
	};

	// Ctrl/Cmd+Z undoes the last stroke.
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
				e.preventDefault();
				undo();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [undo]);

	const meaning = meaningLine(k);
	const padStrokes: PadStroke[] = strokes.map((points) => ({
		points,
		color: live ? VERDICT.ok.color : undefined,
	}));

	return (
		<section className="flex flex-col gap-4" aria-label="Soal">
			<PromptCard
				k={k}
				meaning={meaning}
				strokes={n}
				showReading={showReading}
				onToggleReading={() => setShowReading((v) => !v)}
			/>

			{done ? (
				result && reference ? (
					<ResultView
						result={result}
						drawn={alignTo(strokes, reference.strokes)}
						paths={reference.paths}
					/>
				) : (
					<SkippedAnswer k={k} paths={reference?.paths ?? null} />
				)
			) : (
				<div className="mx-auto grid w-full max-w-[340px] gap-3">
					{ref === "error" ? (
						<div className="tile flex aspect-square flex-col items-center justify-center gap-3 p-6 text-center">
							<p className="font-bold text-ink-soft">
								Data goresan gagal dimuat. Periksa koneksi.
							</p>
							<button
								type="button"
								className="btn press"
								onClick={() => setAttempt((a) => a + 1)}
							>
								Coba lagi
							</button>
						</div>
					) : (
						<div className="relative">
							<HandwritingPad
								strokes={padStrokes}
								onStroke={onStroke}
								ghost={mode === "guided" ? reference?.paths : undefined}
								hint={hintFor !== null ? reference?.paths[hintFor] : null}
								flash={flash}
								shake={shake}
								disabled={!reference}
								label={`Area menulis. ${strokes.length} dari ${n} goresan.`}
							/>
							{ref === "loading" && (
								<div className="absolute inset-0 grid place-items-center">
									<Loader label="Memuat goresan…" size={40} />
								</div>
							)}
						</div>
					)}
					<p
						className="min-h-5 text-center text-sm font-bold text-ink-soft"
						aria-live="polite"
					>
						{message ||
							(live
								? `Goresan ${Math.min(strokes.length + 1, n)} dari ${n}`
								: `${strokes.length} goresan`)}
					</p>
					<div className="flex items-center justify-center gap-2">
						<button
							type="button"
							className="btn btn-icon press"
							aria-label="Urungkan goresan"
							title="Urungkan (Ctrl+Z)"
							disabled={!strokes.length}
							onClick={undo}
						>
							<Undo2 className="h-5 w-5" strokeWidth={2.5} />
						</button>
						<button
							type="button"
							className="btn btn-icon press"
							aria-label="Hapus semua goresan"
							disabled={!strokes.length}
							onClick={clear}
						>
							<Eraser className="h-5 w-5" strokeWidth={2.5} />
						</button>
						<button
							type="button"
							className="btn btn-icon press"
							aria-label={`Petunjuk goresan ${strokes.length + 1}`}
							disabled={
								!reference || strokes.length >= n || hintFor === strokes.length
							}
							onClick={() => showHint(strokes.length)}
						>
							<Lightbulb className="h-5 w-5" strokeWidth={2.5} />
						</button>
						<button
							type="button"
							className="btn btn-icon press"
							aria-label="Lewati soal ini"
							onClick={skip}
						>
							<SkipForward className="h-5 w-5" strokeWidth={2.5} />
						</button>
					</div>
				</div>
			)}

			{done ? (
				<div className="flex items-center justify-between gap-2">
					<button type="button" className="btn press" onClick={retry}>
						<RotateCcw className="h-4 w-4" strokeWidth={3} /> Tulis lagi
					</button>
					<button
						type="button"
						className="btn btn-primary press"
						onClick={() => answer && onDone(answer)}
					>
						{last ? "Lihat hasil" : "Lanjut"}{" "}
						<ArrowRight className="h-4 w-4" strokeWidth={3} />
					</button>
				</div>
			) : (
				!live && (
					<button
						type="button"
						className="btn btn-primary press"
						disabled={!strokes.length || !reference}
						onClick={check}
					>
						Cek skor
					</button>
				)
			)}
			{answer &&
				(result || skipped) &&
				(result?.overallScore ?? 0) !== answer.overall && (
					<p className="t-meta text-center">
						Skor yang dicatat: {answer.overall} (percobaan pertama).
					</p>
				)}
		</section>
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

function SkippedAnswer({ k, paths }: { k: Kanji; paths: string[] | null }) {
	return (
		<div className="mx-auto flex w-full max-w-[320px] flex-col gap-2">
			{paths ? (
				<svg
					viewBox={`0 0 ${BOX} ${BOX}`}
					role="img"
					aria-label={`Jawaban: ${k.c}`}
					className="tile aspect-square w-full text-ink"
				>
					<Grid />
					<Ghost paths={paths} />
				</svg>
			) : (
				<div className="tile grid aspect-square place-items-center font-kanji text-[8rem] leading-none text-ink">
					{k.c}
				</div>
			)}
			<p className="t-meta text-center">
				Dilewati, dicatat skor 0.{" "}
				<Link
					to="/kanji/$char"
					params={{ char: k.c }}
					className="text-brand-text underline-offset-4 hover:underline"
				>
					Lihat urutan goresan {k.c}
				</Link>
			</p>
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
	return (
		<section className="flex flex-col gap-4">
			<div className="tile flex flex-col items-center gap-1 p-6 text-center">
				<span className="text-[2.5rem] font-black leading-none tabular-nums text-brand">
					{avg}
				</span>
				<span className="font-extrabold text-ink">skor rata-rata</span>
				<span className="t-meta">
					{answers.length - weak.length} dari {answers.length} kanji lulus (≥{" "}
					{PASS})
				</span>
			</div>

			<ul className="flex flex-col gap-2">
				{answers.map((a) => {
					const k = byChar.get(a.ch);
					const stats = statsFor(history[a.ch]);
					const ok = a.overall >= PASS;
					return (
						<li key={a.ch}>
							<Link
								to="/kanji/$char"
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
										{k ? meaningLine(k).text : a.ch}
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
	const Icon = delta > 0 ? TrendingUp : TrendingDown;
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
