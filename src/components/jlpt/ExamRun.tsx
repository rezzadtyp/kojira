import {
	ArrowLeftIcon,
	ArrowRightIcon,
	ClockIcon,
} from "@heroicons/react/24/outline";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActionBar, SessionBar } from "#/components/jlpt/ActionBar";
import { AudioClip } from "#/components/jlpt/AudioClip";
import { Marked } from "#/components/jlpt/Marked";
import {
	isAnswered,
	QuestionView,
	useAnswerKeys,
} from "#/components/jlpt/QuestionView";
import { SectionName } from "#/components/jlpt/SectionName";
import {
	beginSitting,
	type Exam,
	playsLeft,
	submitSitting,
	timeUp,
} from "#/lib/jlpt/session";
import {
	assetUrl,
	clockEnd,
	isListening,
	isListeningSection,
	LEVELS,
	partTitle,
	SECTIONS,
	sittingAt,
} from "#/lib/jlpt/test";
import type { Item, TestId } from "#/lib/jlpt/types";

type Props = {
	level: TestId;
	session: Exam;
	items: Item[];
	onChange: (s: Exam) => void;
	onQuit: () => void;
};

export function ExamRun({ level, session, items, onChange, onQuit }: Props) {
	const [timedOut, setTimedOut] = useState(false);
	const sitting = sittingAt(level, session.step);
	if (!sitting) return null;
	const own = items.filter((i) => sitting.sections.includes(i.section));

	if (session.endsAt === null) {
		const { sittings, plays } = LEVELS[level];
		const timed = sittings.filter((s) => s.minutes !== null);
		const clocked = sittings.slice(session.step, clockEnd(level, session.step));
		const sections = clocked.flatMap((s) => s.sections);
		const count = items.filter((i) => sections.includes(i.section)).length;
		const listening = sections.some(isListeningSection);
		return (
			<section className="tile flex flex-col gap-4 p-5 sm:p-6">
				{timedOut && (
					<p className="rounded-xl bg-brand-soft p-3 font-bold text-brand-text">
						Waktu bagian sebelumnya habis. Jawabanmu sudah dikumpulkan.
					</p>
				)}
				<div>
					{timed.length > 1 && (
						<p className="t-meta">
							Sesi {timed.indexOf(sitting) + 1} dari {timed.length}
						</p>
					)}
					<h2 className="t-title flex flex-col text-ink">
						{clocked.length > 1
							? LEVELS[level].name
							: sections.map((id) => <SectionName key={id} id={id} />)}
					</h2>
				</div>
				{clocked.length > 1 ? (
					<ol className="flex list-decimal flex-col gap-1 pl-5 font-bold text-ink">
						{sections.map((id) => (
							<li key={id}>
								<SectionName id={id} />
							</li>
						))}
					</ol>
				) : (
					<p className="font-bold text-ink">
						{sections.map((id) => SECTIONS[id].note).join(" ")}
					</p>
				)}
				<ul className="t-meta flex list-disc flex-col gap-1 pl-5">
					<li>
						{count} soal, {sitting.minutes} menit. Waktu tetap berjalan walau
						halaman ditutup.
					</li>
					{clocked.length > 1 ? (
						<li>
							Kamu bisa kembali ke soal lain di bagian yang sama. Bagian yang
							sudah dikumpulkan tidak bisa dibuka lagi.
						</li>
					) : (
						!listening && (
							<li>
								Kamu bisa melewati soal dan kembali selama waktu masih ada.
							</li>
						)
					)}
					{listening && (
						<li>
							{clocked.length > 1 && "Di bagian menyimak, setiap "}
							{clocked.length === 1 && "Setiap "}
							suara diputar {plays === 1 ? "satu" : `paling banyak ${plays}`}{" "}
							kali, dan kamu tidak bisa kembali ke soal sebelumnya.
						</li>
					)}
				</ul>
				<div className="flex flex-wrap gap-2">
					<button
						type="button"
						className="btn btn-primary press flex-1"
						onClick={() => {
							setTimedOut(false);
							onChange(beginSitting(level, session, Date.now()));
						}}
					>
						Mulai sesi
					</button>
					<button type="button" className="btn press" onClick={onQuit}>
						Keluar
					</button>
				</div>
			</section>
		);
	}

	return (
		<SectionRun
			key={session.step}
			level={level}
			session={session}
			items={own}
			endsAt={session.endsAt}
			onChange={onChange}
			onQuit={onQuit}
			onTimeUp={() => {
				setTimedOut(true);
				onChange(timeUp(level, session));
				window.scrollTo({ top: 0 });
			}}
		/>
	);
}

function Clock({ endsAt, onTimeUp }: { endsAt: number; onTimeUp: () => void }) {
	const [left, setLeft] = useState(() => endsAt - Date.now());
	const up = useRef(onTimeUp);
	useEffect(() => {
		up.current = onTimeUp;
	});
	useEffect(() => {
		const tick = () => {
			const ms = endsAt - Date.now();
			setLeft(ms);
			if (ms > 0) return;
			clearInterval(id);
			up.current();
		};
		const id = setInterval(tick, 500);
		return () => clearInterval(id);
	}, [endsAt]);
	const s = Math.max(0, Math.ceil(left / 1000));
	return (
		<span
			role="timer"
			className={`flex items-center gap-1 font-black tabular-nums ${s <= 60 ? "text-brand-text" : "text-ink"}`}
		>
			<ClockIcon className="h-5 w-5" strokeWidth={2.5} aria-hidden />
			<span className="sr-only">Sisa waktu</span>
			{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
		</span>
	);
}

function SectionRun({
	level,
	session,
	items,
	endsAt,
	onChange,
	onQuit,
	onTimeUp,
}: Props & { endsAt: number; onTimeUp: () => void }) {
	const [seen, setSeen] = useState<string[]>([]);
	const item = items[session.at];
	const answered = items.filter((i) =>
		isAnswered(i, session.picks[i.id]),
	).length;
	const go = (at: number) => {
		onChange({ ...session, at });
		window.scrollTo({ top: 0 });
	};
	const submit = () => {
		onChange(submitSitting(level, session));
		window.scrollTo({ top: 0 });
	};
	const partKey = item ? `${item.section}-${item.part.number}` : "";
	const opensPart = !!item && item.part.questions[0]?.id === item.id;

	return (
		<>
			<SessionBar
				value={answered}
				max={items.length}
				label="Soal yang sudah dijawab"
				onQuit={onQuit}
			>
				<Clock endsAt={endsAt} onTimeUp={onTimeUp} />
			</SessionBar>
			{!item ? (
				<Overview items={items} session={session} onGo={go} onSubmit={submit} />
			) : opensPart && !seen.includes(partKey) && !session.picks[item.id] ? (
				<PartIntro
					key={partKey}
					item={item}
					onStart={() => setSeen([...seen, partKey])}
				/>
			) : (
				<ExamQuestion
					key={item.id}
					item={item}
					playsLeft={playsLeft(session, item, items)}
					session={session}
					last={session.at === items.length - 1}
					onChange={onChange}
					onGo={go}
					onSubmit={submit}
				/>
			)}
		</>
	);
}

function PartIntro({ item, onStart }: { item: Item; onStart: () => void }) {
	const { part } = item;
	const { example } = part;
	return (
		<section className="tile flex flex-col gap-4 p-5 sm:p-6">
			<div>
				<p className="t-meta">
					Bagian {part.number} · {part.questions.length} soal
				</p>
				<h2 className="t-section text-ink">{partTitle(item)}</h2>
			</div>
			{part.instruction && (
				<p
					lang="ja"
					className="rounded-xl bg-sunken p-4 font-kanji leading-[2] text-ink"
				>
					<Marked text={part.instruction} />
				</p>
			)}
			{example?.audio && (
				<div className="flex flex-col gap-3">
					<h3 className="font-extrabold text-ink">Contoh</h3>
					{example.image && (
						<img
							src={assetUrl(item.level, example.image)}
							alt="Gambar contoh soal"
							className="max-h-[36dvh] w-full rounded-xl border-2 border-line bg-snow object-contain p-2"
						/>
					)}
					<AudioClip src={assetUrl(item.level, example.audio)} />
					<p className="t-meta">Jawaban contoh: {example.answer}</p>
				</div>
			)}
			<button type="button" className="btn btn-primary press" onClick={onStart}>
				Kerjakan bagian ini
			</button>
		</section>
	);
}

function ExamQuestion({
	item,
	playsLeft: left,
	session,
	last,
	onChange,
	onGo,
	onSubmit,
}: {
	item: Item;
	playsLeft: number;
	session: Exam;
	last: boolean;
	onChange: (s: Exam) => void;
	onGo: (at: number) => void;
	onSubmit: () => void;
}) {
	const listening = isListening(item);
	const pick = session.picks[item.id] ?? [];
	const ready = isAnswered(item, pick);
	const next = () => (listening && last ? onSubmit() : onGo(session.at + 1));
	const setPick = useCallback(
		(p: number[]) =>
			onChange({ ...session, picks: { ...session.picks, [item.id]: p } }),
		[onChange, session, item.id],
	);
	useAnswerKeys({
		item,
		pick,
		locked: false,
		onPick: setPick,
		onEnter: () => {
			if (ready) next();
		},
	});
	return (
		<>
			<QuestionView
				item={item}
				pick={pick}
				onPick={setPick}
				reveal={false}
				playback={{
					kind: "terbatas",
					left,
					total: LEVELS[item.level].plays,
					onHeard: () =>
						onChange({ ...session, heard: [...session.heard, item.id] }),
				}}
			/>
			<ActionBar>
				<div className="flex gap-2">
					{!listening && (
						<button
							type="button"
							className="btn btn-icon press"
							disabled={session.at === 0}
							onClick={() => onGo(session.at - 1)}
							aria-label="Soal sebelumnya"
						>
							<ArrowLeftIcon className="h-5 w-5" strokeWidth={3} />
						</button>
					)}
					<button
						type="button"
						className={`btn press flex-1 ${ready ? "btn-primary" : ""}`}
						onClick={next}
					>
						{listening && last ? "Kumpulkan" : ready ? "Lanjut" : "Lewati"}
						<ArrowRightIcon className="h-4 w-4" strokeWidth={3} />
					</button>
				</div>
			</ActionBar>
		</>
	);
}

function Overview({
	items,
	session,
	onGo,
	onSubmit,
}: {
	items: Item[];
	session: Exam;
	onGo: (at: number) => void;
	onSubmit: () => void;
}) {
	const empty = items.filter((i) => !isAnswered(i, session.picks[i.id])).length;
	return (
		<section className="tile flex flex-col gap-4 p-5 sm:p-6">
			<div>
				<h2 className="t-section text-ink">Periksa lagi jawabanmu</h2>
				<p className="t-meta mt-1">
					{empty
						? `${empty} soal belum dijawab. Ketuk nomornya untuk kembali.`
						: "Semua soal sudah dijawab. Ketuk nomor untuk mengubahnya."}
				</p>
			</div>
			<div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
				{items.map((i, at) => {
					const done = isAnswered(i, session.picks[i.id]);
					return (
						<button
							key={i.id}
							type="button"
							onClick={() => onGo(at)}
							className={`chip press w-full !px-0 tabular-nums ${done ? "!bg-sunken !text-ink" : "!border-dashed"}`}
							aria-label={`Soal ${i.q.number}, ${done ? "sudah dijawab" : "belum dijawab"}`}
						>
							{i.q.number}
						</button>
					);
				})}
			</div>
			<button
				type="button"
				className="btn btn-primary press"
				onClick={onSubmit}
			>
				Kumpulkan sesi ini
			</button>
		</section>
	);
}
