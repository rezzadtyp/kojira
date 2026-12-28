import {
	CheckIcon,
	ChevronDownIcon,
	XMarkIcon,
} from "@heroicons/react/24/outline";
import { useState } from "react";
import { AnswerLine, QuestionView } from "#/components/jlpt/QuestionView";
import { SectionName } from "#/components/jlpt/SectionName";
import { plainText } from "#/lib/jlpt/markup";
import type { Session } from "#/lib/jlpt/session";
import {
	estimate,
	isRight,
	LEVELS,
	partTitle,
	questionNumber,
	SECTIONS,
	tally,
} from "#/lib/jlpt/test";
import type { Item, Pick, TestId } from "#/lib/jlpt/types";

export function Results({
	level,
	session,
	items,
	onNew,
	onRetry,
}: {
	level: TestId;
	session: Session;
	items: Item[];
	onNew: () => void;
	onRetry: (ids: string[]) => void;
}) {
	const { picks } = session;
	const asked =
		session.mode === "latihan"
			? items.filter((i) => session.ids.includes(i.id))
			: items;
	const all = tally(asked, picks);
	const wrong = asked.filter((i) => !isRight(i.q, picks[i.id]));

	return (
		<section className="flex flex-col gap-4">
			{session.mode === "simulasi" ? (
				<ExamScore level={level} items={asked} picks={picks} />
			) : (
				<div className="tile flex flex-col items-center gap-1 p-6 text-center">
					<span className="text-[2.5rem] font-black leading-none tabular-nums text-brand">
						{all.right}/{all.total}
					</span>
					<span className="font-extrabold text-ink">
						benar pada percobaan pertama
					</span>
				</div>
			)}

			<div className="tile flex flex-col gap-4 p-5">
				{LEVELS[level].sections.map((id) => {
					const t = tally(
						asked.filter((i) => i.section === id),
						picks,
					);
					if (!t.total) return null;
					return (
						<div key={id}>
							<p className="mb-1 flex justify-between font-extrabold text-ink">
								<SectionName id={id} />
								<span className="tabular-nums">
									{t.right}/{t.total}
								</span>
							</p>
							<div className="progress text-ink-soft" aria-hidden>
								<i style={{ width: `${(t.right / t.total) * 100}%` }} />
							</div>
						</div>
					);
				})}
			</div>

			<div className="flex flex-wrap justify-center gap-2">
				<button type="button" className="btn press" onClick={onNew}>
					Sesi baru
				</button>
				{wrong.length > 0 && (
					<button
						type="button"
						className="btn btn-primary press"
						onClick={() => onRetry(wrong.map((i) => i.id))}
					>
						Latih yang salah ({wrong.length})
					</button>
				)}
			</div>

			<h2 className="t-section text-ink">Pembahasan</h2>
			<ul className="flex flex-col gap-2">
				{asked.map((i) => (
					<ReviewRow key={i.id} item={i} pick={picks[i.id] ?? []} />
				))}
			</ul>
		</section>
	);
}

function ExamScore({
	level,
	items,
	picks,
}: {
	level: TestId;
	items: Item[];
	picks: Session["picks"];
}) {
	const { name, pass, grades } = LEVELS[level];
	const e = estimate(level, items, picks);
	return (
		<div className="tile flex flex-col items-center gap-2 p-6 text-center">
			<span className="text-[2.5rem] font-black leading-none tabular-nums text-brand">
				{e.total}/{e.max}
			</span>
			<span className="t-section text-ink">
				{!grades
					? `Perkiraan: ${e.passed ? "lulus" : "belum lulus"} ${name}`
					: `Perkiraan: ${e.grade ? `tingkat ${e.grade}` : "di bawah A1"}${e.passed ? ", lulus" : ", belum lulus A2"}`}
			</span>
			{e.scores.length > 1 && (
				<dl
					className={`grid w-full gap-2 ${e.scores.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}
				>
					{e.scores.map((x) => (
						<div
							key={x.name}
							className="flex flex-col justify-between rounded-xl bg-sunken p-3"
						>
							<dt className="t-meta">{x.name}</dt>
							<dd className="font-black tabular-nums text-ink">
								{x.score}/{x.max}
								<span className="t-meta block">minimal {x.min}</span>
							</dd>
						</div>
					))}
				</dl>
			)}
			<p className="t-meta">
				{grades
					? `Lulus A2 jika total minimal ${pass}, tanpa batas nilai per bagian. JFT-Basic`
					: `Lulus jika total minimal ${pass} dan setiap nilai mencapai batasnya. JLPT`}{" "}
				asli memakai skala nilai sendiri, jadi angka ini hanya perkiraan.
			</p>
		</div>
	);
}

function ReviewRow({ item, pick }: { item: Item; pick: Pick }) {
	const [open, setOpen] = useState(false);
	const ok = isRight(item.q, pick);
	return (
		<li className="tile">
			<button
				type="button"
				aria-expanded={open}
				onClick={() => setOpen(!open)}
				className="flex w-full items-center gap-3 p-3 text-left"
			>
				<span
					className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${ok ? "bg-sunken text-n5-edge" : "bg-brand-soft text-brand-text"}`}
				>
					{ok ? (
						<CheckIcon className="h-5 w-5" strokeWidth={3.5} />
					) : (
						<XMarkIcon className="h-5 w-5" strokeWidth={3.5} />
					)}
					<span className="sr-only">{ok ? "Benar" : "Salah"}</span>
				</span>
				<span className="min-w-0 flex-1">
					<span className="t-meta block">
						{SECTIONS[item.section].label} · Bagian {item.part.number} · No.{" "}
						{questionNumber(item.q)}
						{pick.length === 0 && " · tidak dijawab"}
					</span>
					<span lang="ja" className="block truncate font-kanji text-ink">
						{item.q.text ? plainText(item.q.text) : partTitle(item)}
					</span>
				</span>
				<ChevronDownIcon
					className={`h-5 w-5 shrink-0 text-ink-soft ${open ? "rotate-180" : ""}`}
					strokeWidth={3}
					aria-hidden
				/>
			</button>
			{open && (
				<div className="border-t-2 border-line p-4">
					<QuestionView
						item={item}
						pick={pick}
						reveal
						playback={{ kind: "bebas", autoPlay: false }}
					/>
					{item.q.order && (
						<p className="mt-3 text-ink">
							<span className="t-meta">Urutan lengkap: </span>
							<AnswerLine item={item} />
						</p>
					)}
				</div>
			)}
		</li>
	);
}
