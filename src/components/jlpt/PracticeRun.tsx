import { ArrowRightIcon } from "@heroicons/react/24/outline";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActionBar, SessionBar } from "#/components/jlpt/ActionBar";
import {
	AnswerLine,
	isAnswered,
	QuestionView,
	useAnswerKeys,
} from "#/components/jlpt/QuestionView";
import { answerPractice, type Practice } from "#/lib/jlpt/session";
import { isRight } from "#/lib/jlpt/test";
import type { Item, Pick } from "#/lib/jlpt/types";
import { playSfx, preloadSfx } from "#/lib/sfx";

export function PracticeRun({
	session,
	items,
	onChange,
	onQuit,
}: {
	session: Practice;
	items: Item[];
	onChange: (s: Practice) => void;
	onQuit: () => void;
}) {
	const [turn, setTurn] = useState(0);
	const item = items.find((i) => i.id === session.queue[0]);
	useEffect(() => preloadSfx("correct", "wrong"), []);
	if (!item) return null;
	return (
		<>
			<SessionBar
				value={session.ids.length - session.queue.length}
				max={session.ids.length}
				label="Soal yang sudah benar"
				onQuit={onQuit}
			/>
			<Turn
				key={turn}
				item={item}
				again={item.id in session.picks}
				last={session.queue.length === 1}
				onDone={(pick) => {
					onChange(answerPractice(session, item, pick));
					setTurn(turn + 1);
					window.scrollTo({ top: 0 });
				}}
			/>
		</>
	);
}

function Turn({
	item,
	again,
	last,
	onDone,
}: {
	item: Item;
	again: boolean;
	last: boolean;
	onDone: (pick: Pick) => void;
}) {
	const [pick, setPick] = useState<Pick>([]);
	const [checked, setChecked] = useState(false);
	const next = useRef<HTMLButtonElement>(null);
	const ready = isAnswered(item, pick);
	const right = isRight(item.q, pick);

	const forward = useCallback(() => {
		if (checked) onDone(pick);
		else if (ready) {
			setChecked(true);
			void playSfx(right ? "correct" : "wrong");
		}
	}, [checked, ready, right, pick, onDone]);
	useAnswerKeys({
		item,
		pick,
		locked: checked,
		onPick: setPick,
		onEnter: forward,
	});
	useEffect(() => {
		if (checked) next.current?.focus({ preventScroll: true });
	}, [checked]);

	return (
		<>
			{again && (
				<p className="badge self-start bg-gold">Soal ini muncul lagi</p>
			)}
			<QuestionView
				item={item}
				pick={pick}
				onPick={checked ? undefined : setPick}
				reveal={checked}
				playback={{ kind: "bebas", autoPlay: true }}
			/>
			<ActionBar tone={checked ? (right ? "right" : "wrong") : "plain"}>
				<div
					className={`flex flex-wrap items-center justify-end gap-3 ${checked ? "sheet-in" : ""}`}
				>
					<div
						className={checked ? "min-w-0 flex-1 basis-52" : "sr-only"}
						aria-live="polite"
					>
						{checked && (
							<>
								<p
									className={`text-xl font-black ${right ? "text-ink" : "text-brand-text"}`}
								>
									{right ? "Benar!" : "Belum tepat"}
								</p>
								{(!right || item.q.order) && (
									<p className="text-ink">
										<span className="t-meta">
											{item.q.order ? "Urutan lengkap: " : "Jawaban: "}
										</span>
										<AnswerLine item={item} />
									</p>
								)}
								{!right && (
									<p className="t-meta">Soal ini akan muncul lagi nanti.</p>
								)}
							</>
						)}
					</div>
					<button
						ref={next}
						type="button"
						data-no-click-sound={!checked || undefined}
						disabled={!ready}
						onClick={forward}
						className="btn btn-primary press w-full sm:w-auto sm:min-w-40"
					>
						{!checked ? "Periksa" : last && right ? "Lihat hasil" : "Lanjut"}
						{checked && <ArrowRightIcon className="h-4 w-4" strokeWidth={3} />}
					</button>
				</div>
			</ActionBar>
		</>
	);
}
