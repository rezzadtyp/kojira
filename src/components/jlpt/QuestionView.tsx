import { CheckIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { type ReactNode, useEffect } from "react";
import { AudioClip } from "#/components/jlpt/AudioClip";
import { Marked } from "#/components/jlpt/Marked";
import { BLANK, plainText, splitSlots } from "#/lib/jlpt/markup";
import { assetUrl, chosen, partTitle, SECTIONS } from "#/lib/jlpt/test";
import type { Item, Passage, Pick, Question, Table } from "#/lib/jlpt/types";

type Playback =
	| { kind: "bebas"; autoPlay: boolean }
	| { kind: "terbatas"; left: number; total: number; onHeard: () => void };

export function togglePick(q: Question, pick: Pick, n: number): Pick {
	if (!q.order) return [n];
	return pick.includes(n) ? pick.filter((x) => x !== n) : [...pick, n];
}

export function useAnswerKeys({
	item,
	pick,
	locked,
	onPick,
	onEnter,
}: {
	item: Item;
	pick: Pick;
	locked: boolean;
	onPick: (p: Pick) => void;
	onEnter: () => void;
}) {
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
			const control =
				e.target instanceof Element ? e.target.closest("button, a") : null;
			if (e.key === "Enter") {
				if (control && !control.matches("[data-choice][aria-pressed='true']"))
					return;
				e.preventDefault();
				onEnter();
				return;
			}
			const n = Number(e.key);
			if (!locked && n >= 1 && n <= item.q.choices.length)
				onPick(togglePick(item.q, pick, n));
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [item, pick, locked, onPick, onEnter]);
}

export function QuestionView({
	item,
	pick,
	onPick,
	reveal,
	playback,
}: {
	item: Item;
	pick: Pick;
	onPick?: (p: Pick) => void;
	reveal: boolean;
	playback: Playback;
}) {
	const { q, part, passage } = item;
	const spoken = item.section === "choukai";
	const picked = pick[0] === undefined ? undefined : q.choices[pick[0] - 1];
	const fill = picked && !q.order ? <Marked text={picked} /> : undefined;

	return (
		<div className="flex flex-col gap-4">
			<div>
				<p className="t-meta">
					{SECTIONS[item.section].label} · Bagian {part.number}
				</p>
				<h2 className="t-section text-ink">{partTitle(item)}</h2>
				{q.subNumber && (
					<p className="mt-1 font-bold text-ink">
						Jawab pertanyaan {q.subNumber}. Satu suara ini dipakai untuk{" "}
						{part.questions.filter((x) => x.number === q.number).length}{" "}
						pertanyaan.
					</p>
				)}
			</div>

			{passage && (
				<PassageCard
					passage={passage}
					intro={part.intro}
					blank={q.text === null ? `（${q.number}）` : BLANK}
					fill={fill}
				/>
			)}
			{q.image && (
				<div className="overflow-x-auto rounded-[var(--radius-tile)] border-2 border-line bg-snow p-2">
					<img
						src={assetUrl(item.level, q.image)}
						alt={
							q.choicesIn === "image"
								? `Gambar soal dengan pilihan ${q.choices.join(", ")}`
								: "Gambar situasi soal"
						}
						className={
							item.section === "reading"
								? "w-full min-w-[40rem]"
								: "max-h-[48dvh] w-full object-contain"
						}
					/>
				</div>
			)}
			{q.audio && (
				<AudioClip
					src={assetUrl(item.level, q.audio)}
					autoPlay={playback.kind === "terbatas" || playback.autoPlay}
					once={playback.kind === "terbatas" ? playback : undefined}
					stopped={reveal}
				/>
			)}

			{q.order && q.text ? (
				<WordBank q={q} text={q.text} pick={pick} onPick={onPick} />
			) : (
				<>
					{q.text && !spoken && (
						<p
							lang="ja"
							className="tile p-5 font-kanji text-[1.375rem] leading-[2] text-ink"
						>
							<Marked text={q.text} blank={BLANK} fill={fill} />
						</p>
					)}
					{q.table && <DataTable table={q.table} />}
					<Choices q={q} pick={pick} onPick={onPick} reveal={reveal} />
				</>
			)}

			{reveal && spoken && <Transcript q={q} />}
		</div>
	);
}

function PassageCard({
	passage,
	intro,
	blank,
	fill,
}: {
	passage: Passage;
	intro?: string;
	blank?: string;
	fill?: ReactNode;
}) {
	return (
		<article
			lang="ja"
			className="rounded-[var(--radius-tile)] bg-sunken p-4 font-kanji leading-[2.1] text-ink sm:p-5"
		>
			{intro && (
				<p className="mb-3 text-sm text-ink-soft">
					<Marked text={intro} />
				</p>
			)}
			{passage.title && (
				<h3 className="font-extrabold">
					<Marked text={passage.title} />
				</h3>
			)}
			{passage.author && (
				<p className="text-right text-sm">
					<Marked text={passage.author} />
				</p>
			)}
			<p>
				<Marked text={passage.text} blank={blank} fill={fill} />
			</p>
			{passage.table && (
				<div className="mt-3">
					<DataTable table={passage.table} />
				</div>
			)}
			{passage.shops && (
				<ul className="mt-3 grid gap-3 sm:grid-cols-2">
					{passage.shops.map((s) => (
						<li
							key={s.number}
							className="rounded-xl border-2 border-line bg-surface p-3 leading-[1.9]"
						>
							<h4 className="font-extrabold">
								{"①②③④"[s.number - 1]} <Marked text={s.name} />
							</h4>
							<ul>
								{s.items.map((x) => (
									<li key={x.day} className="flex flex-wrap gap-x-2 text-sm">
										<span className="text-ink-soft">
											<Marked text={x.day} />
										</span>
										<span className="flex-1">
											<Marked text={x.item} />
										</span>
										<span className="font-extrabold tabular-nums">
											{x.price}円
										</span>
									</li>
								))}
							</ul>
							<p className="text-sm text-ink-soft">☎ {s.phone}</p>
						</li>
					))}
				</ul>
			)}
		</article>
	);
}

function DataTable({ table }: { table: Table }) {
	const cell = "border-2 border-line p-2 text-left align-top";
	return (
		<div className="overflow-x-auto">
			<table
				lang="ja"
				className="w-full border-collapse bg-surface font-kanji text-sm leading-[1.8] text-ink"
			>
				<thead>
					<tr>
						{table.columns.map((c) => (
							<th key={c} scope="col" className={`${cell} bg-sunken`}>
								{c}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{table.rows.map(([name, ...cells]) => (
						<tr key={name}>
							<th scope="row" className={`${cell} whitespace-nowrap`}>
								{name}
							</th>
							{cells.map((c, i) => (
								<td key={table.columns[i + 1]} className={cell}>
									{c}
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

const RIGHT =
	"!border-n5-edge !bg-[color-mix(in_srgb,var(--color-n5)_20%,var(--surface))] !text-ink";
const WRONG = "!border-brand-line !bg-brand-soft !text-brand-text";
const PICKED = "!border-ink-soft !bg-sunken";

function Choices({
	q,
	pick,
	onPick,
	reveal,
}: {
	q: Question;
	pick: Pick;
	onPick?: (p: Pick) => void;
	reveal: boolean;
}) {
	const longest = Math.max(...q.choices.map((c) => plainText(c).length));
	const columns =
		q.choicesIn === "image"
			? "grid-cols-4"
			: q.choicesIn === "audio" || longest > 7
				? "grid-cols-1"
				: "grid-cols-2";
	const hidden = q.choicesIn === "audio" && !reveal;
	return (
		<fieldset className={`grid gap-2 ${columns}`} aria-label="Pilihan jawaban">
			{q.choices.map((c, i) => {
				const n = i + 1;
				const on = pick[0] === n;
				const right = reveal && n === q.answer;
				const wrong = reveal && on && !right;
				const look = right
					? RIGHT
					: wrong
						? WRONG
						: on
							? PICKED
							: reveal
								? "opacity-50"
								: "";
				return (
					<button
						key={n}
						type="button"
						data-choice
						aria-pressed={on}
						disabled={reveal || !onPick}
						onClick={() => onPick?.([n])}
						className={`tile press flex min-h-14 items-center gap-3 p-3 text-left text-ink disabled:cursor-default ${q.choicesIn === "image" ? "justify-center" : ""} ${look} ${wrong ? "pad-shake" : ""}`}
					>
						<span
							className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-sm font-black ${on && !reveal ? "bg-ink text-bg" : "bg-sunken text-ink-soft"}`}
						>
							{right ? (
								<CheckIcon className="h-4 w-4 text-n5-edge" strokeWidth={3.5} />
							) : wrong ? (
								<XMarkIcon className="h-4 w-4" strokeWidth={3.5} />
							) : q.choicesIn === "image" ? (
								c
							) : (
								n
							)}
						</span>
						{q.choicesIn !== "image" && (
							<span
								lang={hidden ? undefined : "ja"}
								className={`min-w-0 flex-1 ${hidden ? "font-extrabold text-ink-soft" : "font-kanji text-lg leading-[1.8]"}`}
							>
								{hidden ? `Jawaban ${n}` : <Marked text={c} />}
							</span>
						)}
						{right && <span className="sr-only">jawaban benar</span>}
						{wrong && <span className="sr-only">jawabanmu, salah</span>}
					</button>
				);
			})}
		</fieldset>
	);
}

function WordBank({
	q,
	text,
	pick,
	onPick,
}: {
	q: Question;
	text: string;
	pick: Pick;
	onPick?: (p: Pick) => void;
}) {
	const parts = splitSlots(text);
	if (!parts) return null;
	const tile =
		"btn press !h-auto min-h-11 !px-3 !text-lg !normal-case !tracking-normal font-kanji";
	return (
		<>
			<div
				lang="ja"
				className="tile flex flex-wrap items-end gap-x-2 gap-y-4 p-5 font-kanji text-[1.375rem] leading-[1.9] text-ink"
			>
				<Marked text={parts.before} />
				{q.choices.map((slot, i) => {
					const n = pick[i];
					const word = n === undefined ? undefined : q.choices[n - 1];
					const star = i === parts.star;
					return (
						<span
							key={slot}
							className={`relative grid min-h-12 min-w-16 place-items-center border-b-[3px] pb-1 ${star ? "border-brand" : "border-line"}`}
						>
							{star && (
								<span className="absolute -top-4 text-sm leading-none text-brand-text">
									★
								</span>
							)}
							{word && n !== undefined && (
								<button
									key={n}
									type="button"
									disabled={!onPick}
									onClick={() => onPick?.(togglePick(q, pick, n))}
									className={`${tile} tile-pop disabled:!opacity-100`}
									aria-label={`Lepas ${plainText(word)}`}
								>
									<Marked text={word} />
								</button>
							)}
						</span>
					);
				})}
				<Marked text={parts.after} />
			</div>
			{onPick && (
				<>
					<p className="t-meta text-center">
						Ketuk kata sesuai urutannya. Yang dinilai kata di posisi ★.
					</p>
					<fieldset
						lang="ja"
						className="flex flex-wrap justify-center gap-2"
						aria-label="Pilihan kata"
					>
						{q.choices.map((c, i) => (
							<button
								key={c}
								type="button"
								disabled={pick.includes(i + 1)}
								onClick={() => onPick(togglePick(q, pick, i + 1))}
								className={`${tile} disabled:!opacity-20`}
							>
								<Marked text={c} />
							</button>
						))}
					</fieldset>
				</>
			)}
		</>
	);
}

function Transcript({ q }: { q: Question }) {
	return (
		<section
			lang="ja"
			className="rounded-[var(--radius-tile)] bg-sunken p-4 font-kanji leading-[1.9] text-ink"
		>
			<h3 lang="id" className="t-meta font-sans">
				Transkrip
			</h3>
			{q.situation && <p className="text-ink-soft">{q.situation}</p>}
			{q.text && <p className="font-extrabold">{q.text}</p>}
			{q.script && (
				<ul className="mt-2 flex flex-col gap-1">
					{q.script.map((l) => (
						<li key={l.text} className="flex gap-2">
							{l.speaker && (
								<span className="shrink-0 text-ink-soft">{l.speaker}:</span>
							)}
							<span>{l.text}</span>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}

export function AnswerLine({ item }: { item: Item }) {
	const { q } = item;
	if (q.order && q.text) {
		const parts = splitSlots(q.text);
		return (
			<span lang="ja" className="font-kanji leading-[1.9]">
				<Marked text={parts?.before ?? ""} />{" "}
				{q.order.map((n) => (
					<b key={n} className={n === q.answer ? "text-brand-text" : ""}>
						<Marked text={q.choices[n - 1] ?? ""} />{" "}
					</b>
				))}
				<Marked text={parts?.after ?? ""} />
			</span>
		);
	}
	return (
		<span lang="ja" className="font-kanji leading-[1.9]">
			{q.choicesIn === "image" ? (
				q.choices[q.answer - 1]
			) : (
				<>
					{q.answer}. <Marked text={q.choices[q.answer - 1] ?? ""} />
				</>
			)}
		</span>
	);
}

export const isAnswered = (item: Item, pick: Pick | undefined) =>
	!!pick && chosen(item.q, pick) !== null;
