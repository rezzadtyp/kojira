import { createFileRoute, Link } from "@tanstack/react-router";
import {
	ArrowRightIcon,
	CheckIcon,
	SpeakerWaveIcon,
	SpeakerXMarkIcon,
	XMarkIcon,
} from "@heroicons/react/24/outline";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { LevelBadge, levelKeyOf, meaningLine } from "#/components/KanjiTile";
import { Loader } from "#/components/Loader";
import { PlayButton } from "#/components/PlayButton";
import { QuizTabs } from "#/components/QuizTabs";
import {
	buildQuiz,
	canAsk,
	CHOICE_LEVELS,
	CHOICE_TYPES,
	type ChoiceItem,
	type ChoiceQuestion,
	type ChoiceType,
	choicePool,
	isVocab,
	itemId,
	type LevelKey,
	makeQuestion,
	shuffled,
} from "#/lib/choice-quiz";
import {
	kanaReading,
	noteFor,
	SCRIPT_LABEL,
	SCRIPTS,
	type Script,
} from "#/lib/kana";
import {
	buildKanaQuiz,
	KANA_KINDS,
	type KanaKind,
	kanaPool,
	makeKanaQuestion,
} from "#/lib/kana-quiz";
import type { KanaCard } from "#/lib/kana-words";
import { LEVEL_LABEL } from "#/lib/kanji";
import {
	playPreloaded,
	preloadReadings,
	stopReading,
} from "#/lib/pronunciation";
import { kanaToRomaji } from "#/lib/romaji";
import { playSfx, preloadSfx } from "#/lib/sfx";
import { useKanji } from "#/lib/use-kanji";
import { meaningParts, useVocab, vocabWord } from "#/lib/vocab";

export const Route = createFileRoute("/quiz_/pilihan-ganda")({
	head: () => ({
		meta: [
			{ title: "Kuis pilihan ganda · Kojira" },
			{ name: "robots", content: "noindex, follow" },
		],
	}),
	component: ChoicePage,
});

const CHIME_UNDER_VOICE = 0.2;
const LENGTHS = [10, 20, 30] as const;
type Length = (typeof LENGTHS)[number];

type Item = ChoiceItem | KanaCard;
type Question = ChoiceQuestion<Item>;
const isKana = (x: Item): x is KanaCard => "script" in x;

type Material = "kanji" | "kotoba" | "kana";
const MATERIALS: { value: Material; label: string }[] = [
	{ value: "kanji", label: "Kanji" },
	{ value: "kotoba", label: "Kotoba" },
	{ value: "kana", label: "Kana" },
];
const INTRO: Record<Material, string> = {
	kanji: "Kanji diacak dari level JLPT yang kamu pilih.",
	kotoba: "Kotoba diacak dari level JLPT yang kamu pilih.",
	kana: "Huruf diacak dari hiragana atau katakana yang kamu pilih.",
};

type Kind = ChoiceType | "campur";
type KindOption = { value: Kind; label: string; note: string };
const KINDS: KindOption[] = [
	{ value: "campur", label: "Campur", note: "Arti, kanji, dan bacaan diacak." },
	{ value: "arti", label: "Arti", note: "Lihat kanjinya, pilih artinya." },
	{ value: "kanji", label: "Kanji", note: "Lihat artinya, pilih kanjinya." },
	{
		value: "bacaan",
		label: "Bacaan",
		note: "Lihat kanjinya, pilih cara bacanya.",
	},
];
const VOCAB_KINDS: KindOption[] = [
	{ value: "campur", label: "Campur", note: "Arti, kata, dan bacaan diacak." },
	{ value: "arti", label: "Arti", note: "Lihat katanya, pilih artinya." },
	{ value: "kanji", label: "Kata", note: "Lihat artinya, pilih katanya." },
	{
		value: "bacaan",
		label: "Bacaan",
		note: "Lihat kata berkanji, pilih cara bacanya.",
	},
];
const KANA_QUESTION_KINDS: {
	value: KanaKind | "campur";
	label: string;
	note: string;
}[] = [
	{
		value: "campur",
		label: "Campur",
		note: "Huruf tunggal, gabungan, dan kata diacak.",
	},
	{
		value: "tunggal",
		label: "Tunggal",
		note: "Satu huruf, termasuk dakuten: か, が, ぱ.",
	},
	{
		value: "gabungan",
		label: "Gabungan",
		note: "Dua huruf yang dibaca satu bunyi (yōon): きゃ, しゅ, ちょ.",
	},
	{
		value: "kata",
		label: "Kata",
		note: "Kata dari dua huruf: かり (kari), ねこ (neko), バス (basu).",
	},
];

type Settings = {
	material: Material;
	scripts: Script[];
	kanaKind: KanaKind | "campur";
	voice: boolean;
	levels: LevelKey[];
	length: Length;
	kind: Kind;
};
const SETTINGS_KEY = "kojira.choice.settings";
const DEFAULT_SETTINGS: Settings = {
	material: "kanji",
	scripts: ["hiragana"],
	kanaKind: "campur",
	voice: true,
	levels: ["n5"],
	length: 10,
	kind: "campur",
};

function readSettings(): Settings {
	try {
		const v = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
		const levels = Array.isArray(v?.levels)
			? CHOICE_LEVELS.filter((l) => v.levels.includes(l))
			: [];
		const scripts = Array.isArray(v?.scripts)
			? SCRIPTS.filter((s) => v.scripts.includes(s))
			: [];
		return {
			material: MATERIALS.some((m) => m.value === v?.material)
				? v.material
				: DEFAULT_SETTINGS.material,
			scripts: scripts.length ? scripts : DEFAULT_SETTINGS.scripts,
			kanaKind: KANA_QUESTION_KINDS.some((k) => k.value === v?.kanaKind)
				? v.kanaKind
				: DEFAULT_SETTINGS.kanaKind,
			voice: v?.voice !== false,
			levels: levels.length ? levels : DEFAULT_SETTINGS.levels,
			length: LENGTHS.includes(v?.length) ? v.length : DEFAULT_SETTINGS.length,
			kind: KINDS.some((k) => k.value === v?.kind)
				? v.kind
				: DEFAULT_SETTINGS.kind,
		};
	} catch {
		return DEFAULT_SETTINGS;
	}
}

const typesOf = (kind: Kind): ChoiceType[] =>
	kind === "campur" ? CHOICE_TYPES : [kind];

type Face = {
	word: string;
	reading: string | null;
	readings: string;
	romaji: string;
	readingRomaji: string;
	meaning: string;
	level: ReturnType<typeof levelKeyOf> | null;
};

function faceOf(x: Item): Face {
	if (isKana(x))
		return {
			word: x.c,
			reading: x.c,
			readings: x.c,
			romaji: x.romaji,
			readingRomaji: x.romaji,
			meaning: x.romaji,
			level: null,
		};
	if (isVocab(x))
		return {
			word: vocabWord(x),
			reading: x.kana[0] ?? null,
			readings: x.kana.join("・"),
			romaji: x.romaji.join(", "),
			readingRomaji: x.romaji[0] ?? "",
			meaning: meaningParts(x.arti).slice(0, 3).join(", "),
			level: x.level,
		};
	const romaji = kanaToRomaji(x.pr ?? "");
	return {
		word: x.c,
		reading: x.pr,
		readings: x.pr ?? "",
		romaji,
		readingRomaji: romaji,
		meaning: meaningLine(x).text,
		level: levelKeyOf(x),
	};
}

function Detail({ k }: { k: Item }) {
	if (isKana(k))
		return (
			<>
				{SCRIPT_LABEL[k.script]}
				{k.c.length > 1 && (
					<>
						{" "}
						· <span className="font-kanji">{[...k.c].join(" + ")}</span>
					</>
				)}
			</>
		);
	const face = faceOf(k);
	return (
		<>
			<span className="font-kanji">{face.readings}</span> · {face.romaji}
		</>
	);
}

const wordSize = (word: string, sizes: [string, string, string]) =>
	word.length <= 2 ? sizes[0] : word.length <= 5 ? sizes[1] : sizes[2];

type Session = { questions: Question[]; picks: number[] };

function ChoicePage() {
	const kanji = useKanji();
	const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
	const [session, setSession] = useState<Session | null>(null);

	useEffect(() => setSettings(readSettings()), []);
	const changeSettings = (s: Settings) => {
		setSettings(s);
		try {
			localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
		} catch {
		}
	};

	const kana = settings.material === "kana";
	const kotoba = settings.material === "kotoba";
	const vocab = useVocab(kotoba ? settings.levels : []);
	const error = kana ? null : kotoba ? vocab.error : kanji.error;
	const letters = useMemo(
		() =>
			kanaPool(
				settings.scripts,
				settings.kanaKind === "campur" ? KANA_KINDS : [settings.kanaKind],
			),
		[settings.scripts, settings.kanaKind],
	);
	const pool = useMemo((): ChoiceItem[] | null => {
		const types = typesOf(settings.kind);
		if (kotoba)
			return (
				vocab.list?.filter((v) => types.some((t) => canAsk(v, t))) ?? null
			);
		return kanji.list ? choicePool(kanji.list, settings.levels) : null;
	}, [kotoba, vocab.list, kanji.list, settings.levels, settings.kind]);

	// Drawn before the start button is pressed, so even the first recording is ready.
	const idle = !session;
	const nextKana = useMemo(
		() => (kana && idle ? buildKanaQuiz(letters, settings.length) : null),
		[kana, idle, letters, settings.length],
	);
	const questions: Question[] | null = session?.questions ?? nextKana;
	// With the voice off nothing is loaded, so answers fall back to the chime alone.
	useEffect(() => {
		preloadReadings(
			(settings.voice && questions ? questions : []).flatMap((q) =>
				isKana(q.k) ? [kanaReading(q.k.c)] : [],
			),
		);
	}, [questions, settings.voice]);
	useEffect(() => () => preloadReadings([]), []);

	if (error)
		return (
			<p className="rounded-[var(--radius-tile)] bg-brand-soft p-4 font-bold text-brand-text">
				Kamus gagal dimuat. Periksa koneksi, lalu muat ulang halaman.
			</p>
		);
	if (!pool && settings.material === "kanji")
		return <Loader label="Menyiapkan kuis…" />;

	const startNew = () => {
		if (nextKana) setSession({ questions: nextKana, picks: [] });
		else if (pool)
			setSession({
				questions: buildQuiz(pool, settings.length, typesOf(settings.kind)),
				picks: [],
			});
	};
	const retry = (qs: Question[]) => {
		const full: ChoiceItem[] =
			!kotoba && kanji.list
				? choicePool(kanji.list, CHOICE_LEVELS)
				: (pool ?? []);
		const questions = shuffled(qs).flatMap((q): Question[] => {
			if (isKana(q.k)) return [makeKanaQuestion(q.k)];
			const again = makeQuestion(q.k, q.type, full);
			return again ? [again] : [];
		});
		setSession({ questions, picks: [] });
	};

	const current = session?.questions[session.picks.length];

	return (
		<div className="mx-auto flex w-full max-w-xl flex-col gap-5">
			{!session && <QuizTabs current="pilihan" />}
			<header className="flex items-start justify-between gap-3">
				<div>
					<h1 className="t-title text-ink">Kuis pilihan ganda</h1>
					<p className="t-meta mt-1">
						{INTRO[settings.material]} Pilih satu dari empat jawaban.
					</p>
				</div>
				{kana && (
					<VoiceToggle
						on={settings.voice}
						onChange={(voice) => changeSettings({ ...settings, voice })}
					/>
				)}
			</header>

			{!session ? (
				<Setup
					settings={settings}
					onChange={changeSettings}
					poolSize={kana ? letters.length : (pool?.length ?? null)}
					onStart={startNew}
				/>
			) : current ? (
				<Run
					key={session.picks.length}
					session={session}
					q={current}
					onPick={(i) =>
						setSession({ ...session, picks: [...session.picks, i] })
					}
					onQuit={() => setSession(null)}
				/>
			) : (
				<Summary
					session={session}
					onRetry={retry}
					onNew={() => setSession(null)}
				/>
			)}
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
	poolSize: number | null;
	onStart: () => void;
}) {
	const kana = settings.material === "kana";
	const kotoba = settings.material === "kotoba";
	const kinds = kotoba ? VOCAB_KINDS : KINDS;
	const toggleScript = (s: Script) => {
		const scripts = SCRIPTS.filter((x) =>
			x === s
				? !settings.scripts.includes(x)
				: settings.scripts.includes(x),
		);
		if (scripts.length) onChange({ ...settings, scripts });
	};
	const toggleLevel = (l: LevelKey) => {
		const on = settings.levels.includes(l);
		if (on && settings.levels.length === 1) return;
		const levels = CHOICE_LEVELS.filter((x) =>
			x === l ? !on : settings.levels.includes(x),
		);
		onChange({ ...settings, levels });
	};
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
			</div>
			{kana ? (
				<div>
					<h2 className="t-section text-ink">Huruf</h2>
					<div
						className="mt-3 grid grid-cols-2 gap-2"
						role="group"
						aria-label="Huruf"
					>
						{SCRIPTS.map((s) => (
							<button
								key={s}
								type="button"
								aria-pressed={settings.scripts.includes(s)}
								onClick={() => toggleScript(s)}
								className="chip press w-full"
							>
								{SCRIPT_LABEL[s]}
							</button>
						))}
					</div>
					<p className="t-meta mt-2">
						Bisa pilih keduanya. {poolSize} soal dalam pilihan ini.
					</p>
				</div>
			) : (
				<div>
					<h2 className="t-section text-ink">Level JLPT</h2>
					<div
						className="mt-3 grid grid-cols-5 gap-2"
						role="group"
						aria-label="Level JLPT"
					>
						{CHOICE_LEVELS.map((l) => (
							<button
								key={l}
								type="button"
								aria-pressed={settings.levels.includes(l)}
								onClick={() => toggleLevel(l)}
								className="chip press w-full !px-0"
							>
								{LEVEL_LABEL[l]}
							</button>
						))}
					</div>
					<p className="t-meta mt-2">
						Bisa pilih lebih dari satu.{" "}
						{poolSize == null
							? "Memuat kata…"
							: `${poolSize} ${kotoba ? "kata" : "kanji"} dalam pilihan ini.`}
					</p>
				</div>
			)}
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
			</div>
			{kana ? (
				<KindPicker
					kinds={KANA_QUESTION_KINDS}
					value={settings.kanaKind}
					onPick={(kanaKind) => onChange({ ...settings, kanaKind })}
					columns="grid-cols-2 sm:grid-cols-4"
				/>
			) : (
				<KindPicker
					kinds={kinds}
					value={settings.kind}
					onPick={(kind) => onChange({ ...settings, kind })}
					columns="grid-cols-2 sm:grid-cols-4"
				/>
			)}
			<button
				type="button"
				className="btn btn-primary press"
				disabled={!poolSize}
				onClick={onStart}
			>
				Mulai
			</button>
		</section>
	);
}

function VoiceToggle({
	on,
	onChange,
}: {
	on: boolean;
	onChange: (on: boolean) => void;
}) {
	const Icon = on ? SpeakerWaveIcon : SpeakerXMarkIcon;
	return (
		<button
			type="button"
			aria-pressed={on}
			aria-label="Suara pelafalan"
			title={on ? "Matikan suara pelafalan" : "Nyalakan suara pelafalan"}
			onClick={() => onChange(!on)}
			className={`btn btn-icon press shrink-0 ${on ? "!border-brand-line !bg-brand-soft !text-brand-text" : "!text-ink-soft"}`}
		>
			<Icon className="h-5 w-5" strokeWidth={2.5} aria-hidden />
		</button>
	);
}

function KindPicker<T extends string>({
	kinds,
	value,
	onPick,
	columns,
}: {
	kinds: { value: T; label: string; note: string }[];
	value: T;
	onPick: (value: T) => void;
	columns: string;
}) {
	return (
		<div>
			<h2 className="t-section text-ink">Jenis soal</h2>
			<div
				className={`mt-3 grid gap-2 ${columns}`}
				role="group"
				aria-label="Jenis soal"
			>
				{kinds.map((k) => (
					<button
						key={k.value}
						type="button"
						aria-pressed={value === k.value}
						onClick={() => onPick(k.value)}
						className="chip press w-full !px-1"
					>
						{k.label}
					</button>
				))}
			</div>
			<p className="t-meta mt-2">
				{kinds.find((k) => k.value === value)?.note}
			</p>
		</div>
	);
}

function Run({
	session,
	q,
	onPick,
	onQuit,
}: {
	session: Session;
	q: Question;
	onPick: (i: number) => void;
	onQuit: () => void;
}) {
	const i = session.picks.length;
	const total = session.questions.length;
	const [picked, setPicked] = useState<number | null>(null);
	const next = useRef<HTMLButtonElement>(null);
	const done = picked != null;
	const choose = useCallback(
		(j: number) => {
			setPicked(j);
			const spoken = isKana(q.k) && playPreloaded(kanaReading(q.k.c));
			void playSfx(
				j === q.answer ? "correct" : "wrong",
				spoken ? CHIME_UNDER_VOICE : 1,
			);
		},
		[q],
	);
	useEffect(() => stopReading, []);
	useEffect(() => preloadSfx("correct", "wrong"), []);

	useEffect(() => {
		if (done) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.ctrlKey || e.metaKey || e.altKey) return;
			const n = Number(e.key);
			if (n >= 1 && n <= q.options.length) choose(n - 1);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [done, q.options.length, choose]);
	useEffect(() => {
		if (done) next.current?.focus();
	}, [done]);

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

			<Prompt q={q} />

			<div
				className={`grid gap-2 ${q.type === "arti" ? "grid-cols-1" : "grid-cols-2"}`}
				role="group"
				aria-label="Pilihan jawaban"
			>
				{q.options.map((o, j) => {
					const right = j === q.answer;
					const state = !done
						? ""
						: right
							? "!border-n5-edge !bg-[color-mix(in_srgb,var(--color-n5)_20%,var(--surface))] !text-ink"
							: j === picked
								? "!border-brand-line !bg-brand-soft !text-brand-text"
								: "opacity-50";
					return (
						<button
							key={itemId(o)}
							type="button"
							disabled={done}
							onClick={() => choose(j)}
							data-no-click-sound
							className={`tile press flex items-center gap-3 p-3 text-left text-ink disabled:cursor-default ${state}`}
							aria-label={`${j + 1}. ${optionLabel(o, q.type)}${done && right ? ", jawaban benar" : ""}`}
						>
							<span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-sunken text-sm font-black text-ink-soft">
								{done && right ? (
									<CheckIcon className="h-4 w-4 text-n5-edge" strokeWidth={3.5} />
								) : done && j === picked ? (
									<XMarkIcon className="h-4 w-4" strokeWidth={3.5} />
								) : (
									j + 1
								)}
							</span>
							<OptionText k={o} type={q.type} />
						</button>
					);
				})}
			</div>

			{done && (
				<Feedback q={q} correct={picked === q.answer}>
					<button
						ref={next}
						type="button"
						className="btn btn-primary press"
						onClick={() => onPick(picked)}
					>
						{i === total - 1 ? "Lihat hasil" : "Lanjut"}
						<ArrowRightIcon className="h-4 w-4" strokeWidth={3} />
					</button>
				</Feedback>
			)}
		</>
	);
}

function Prompt({ q }: { q: Question }) {
	const { k, type } = q;
	const face = faceOf(k);
	const thing =
		isVocab(k) || (isKana(k) && k.group === "kata")
			? "kata"
			: isKana(k)
				? "huruf"
				: "kanji";
	return (
		<div className="tile flex flex-col items-center gap-2 p-5 text-center">
			<span className="t-meta">
				{type === "arti"
					? `Apa arti ${thing} ini?`
					: type === "bacaan"
						? `Bagaimana cara baca ${thing} ini?`
						: `${isVocab(k) ? "Kata" : "Kanji"} mana yang artinya`}
			</span>
			{type === "kanji" ? (
				<span className="text-[1.75rem] font-black leading-tight text-ink">
					{face.meaning}
				</span>
			) : (
				<span
					lang="ja"
					className={`font-kanji leading-none text-ink ${wordSize(face.word, ["text-[5rem]", "text-[3.25rem]", "text-[2rem]"])}`}
				>
					{face.word}
				</span>
			)}
			{isKana(k) ? (
				<span className="badge bg-sunken !text-ink-soft">
					{SCRIPT_LABEL[k.script]}
				</span>
			) : (
				face.level && <LevelBadge level={face.level} />
			)}
		</div>
	);
}

function optionLabel(k: Item, type: ChoiceType): string {
	if (isKana(k)) return k.romaji;
	const face = faceOf(k);
	if (type === "kanji") return face.word;
	if (type === "bacaan") return `${face.reading} (${face.readingRomaji})`;
	return face.meaning;
}

function OptionText({ k, type }: { k: Item; type: ChoiceType }) {
	if (isKana(k))
		return (
			<span className="min-w-0 flex-1 text-center text-2xl font-black">
				{k.romaji}
			</span>
		);
	const face = faceOf(k);
	if (type === "kanji")
		return (
			<span
				lang="ja"
				className={`min-w-0 flex-1 text-center font-kanji leading-none ${wordSize(face.word, ["text-[2.5rem]", "text-2xl", "text-base"])}`}
			>
				{face.word}
			</span>
		);
	if (type === "bacaan")
		return (
			<span className="flex min-w-0 flex-1 flex-col items-center">
				<span
					className={`font-kanji font-bold leading-tight ${(face.reading ?? "").length > 4 ? "text-lg" : "text-2xl"}`}
				>
					{face.reading}
				</span>
				<span className="t-meta">{face.readingRomaji}</span>
			</span>
		);
	return (
		<span className="min-w-0 flex-1 font-extrabold">{face.meaning}</span>
	);
}

function Feedback({
	q,
	correct,
	children,
}: {
	q: Question;
	correct: boolean;
	children: ReactNode;
}) {
	const { k } = q;
	const face = faceOf(k);
	const audio = isVocab(k) || isKana(k) ? null : k.pr;
	const note = isKana(k) ? noteFor(k.c) : undefined;
	return (
		<div className="tile flex flex-col gap-3 p-4" aria-live="polite">
			<div className="flex items-center gap-3">
				{!isVocab(k) && (
					<span
						lang="ja"
						className={`grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-sunken font-kanji leading-none text-ink ${face.word.length > 1 ? "text-2xl" : "text-[2rem]"}`}
					>
						{face.word}
					</span>
				)}
				<span className="min-w-0 flex-1">
					<span
						className={`block font-black ${correct ? "text-n5-edge" : "text-brand-text"}`}
					>
						{correct ? "Benar!" : "Kurang tepat"}
					</span>
					{isVocab(k) && (
						<span lang="ja" className="block font-kanji text-xl text-ink">
							{face.word}
						</span>
					)}
					<span className="block truncate font-extrabold text-ink">
						{face.meaning}
					</span>
					<span className="t-meta">
						<Detail k={k} />
					</span>
					{note && <span className="t-meta block">{note}</span>}
				</span>
				{audio && (
					<PlayButton key={audio} reading={audio} className="btn !h-9 !px-3">
						Dengar
					</PlayButton>
				)}
			</div>
			<div className="flex justify-end">{children}</div>
		</div>
	);
}

function Summary({
	session,
	onRetry,
	onNew,
}: {
	session: Session;
	onRetry: (qs: Question[]) => void;
	onNew: () => void;
}) {
	const { questions, picks } = session;
	const wrong = questions.filter((q, i) => picks[i] !== q.answer);
	const right = questions.length - wrong.length;
	return (
		<section className="flex flex-col gap-4">
			<div className="tile flex flex-col items-center gap-1 p-6 text-center">
				<span className="text-[2.5rem] font-black leading-none tabular-nums text-brand">
					{right}/{questions.length}
				</span>
				<span className="font-extrabold text-ink">jawaban benar</span>
				<span className="t-meta">
					{Math.round((right / Math.max(1, questions.length)) * 100)}%
				</span>
			</div>

			<ul className="flex flex-col gap-2">
				{questions.map((q, i) => (
					<SummaryRow key={itemId(q.k)} q={q} pick={picks[i] ?? -1} />
				))}
			</ul>

			<div className="flex flex-wrap justify-center gap-2">
				<button type="button" className="btn press" onClick={onNew}>
					Sesi baru
				</button>
				{wrong.length > 0 && (
					<button
						type="button"
						className="btn btn-primary press"
						onClick={() => onRetry(wrong)}
					>
						Ulangi yang salah ({wrong.length})
					</button>
				)}
			</div>
		</section>
	);
}

function SummaryRow({ q, pick }: { q: Question; pick: number }) {
	const ok = pick === q.answer;
	const chosen = q.options[pick];
	const face = faceOf(q.k);
	const vocab = isVocab(q.k);
	const pair = isKana(q.k) && q.k.c.length > 1;
	const Mark = ok ? CheckIcon : XMarkIcon;
	const body = (
		<>
			<span
				lang="ja"
				className={`grid h-12 shrink-0 place-items-center rounded-xl font-kanji leading-none ${vocab ? `min-w-12 max-w-[45%] px-2 ${wordSize(face.word, ["text-xl", "text-lg", "text-sm"])}` : pair ? "w-12 text-xl" : "w-12 text-[1.75rem]"} ${ok ? "bg-sunken text-ink" : "bg-brand-soft text-brand-text"}`}
			>
				{face.word}
			</span>
			<span className="min-w-0 flex-1">
				<span className="block truncate font-extrabold text-ink">
					{face.meaning}
				</span>
				<span className="t-meta block truncate">
					<Detail k={q.k} />
					{!ok && chosen && <> · kamu pilih {optionLabel(chosen, q.type)}</>}
				</span>
			</span>
			<Mark
				className={`h-6 w-6 shrink-0 ${ok ? "text-n5-edge" : "text-brand-text"}`}
				strokeWidth={3.5}
				role="img"
				aria-hidden={false}
				aria-label={ok ? "Benar" : "Salah"}
			/>
		</>
	);
	return (
		<li>
			{isVocab(q.k) || pair ? (
				<div className="tile flex items-center gap-3 p-3">{body}</div>
			) : isKana(q.k) ? (
				<Link
					to="/kana/$char"
					params={{ char: q.k.c }}
					className="tile press flex items-center gap-3 p-3"
				>
					{body}
				</Link>
			) : (
				<Link
					to="/kanji/$char"
					params={{ char: q.k.c }}
					className="tile press flex items-center gap-3 p-3"
				>
					{body}
				</Link>
			)}
		</li>
	);
}
