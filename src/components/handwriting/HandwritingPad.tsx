import { useRef, useState } from "react";
import { BOX, type Pt, type Stroke } from "#/lib/handwriting/geometry";
import { pathStart } from "#/lib/handwriting/kanjivg";

export type PadStroke = { points: Stroke; color?: string };

/** Polyline points for an SVG element; a single tap becomes a dot. */
export const polyPoints = (s: Stroke) =>
	(s.length === 1 ? [s[0]!, s[0]!] : s).map((p) => `${p.x},${p.y}`).join(" ");

/** The practice square: a border and a dashed cross, in KanjiVG's 109 box. */
export function Grid() {
	return (
		<g stroke="currentColor" strokeOpacity=".14" strokeDasharray="3 4">
			<line x1="54.5" y1="0" x2="54.5" y2={BOX} />
			<line x1="0" y1="54.5" x2={BOX} y2="54.5" />
		</g>
	);
}

/**
 * Square writing pad using Pointer Events (touch-action: none, so drawing never scrolls the page).
 * The parent owns the strokes; the pad reports each finished stroke through `onStroke`.
 */
export function HandwritingPad({
	strokes,
	onStroke,
	ghost,
	hint,
	flash,
	shake = 0,
	disabled,
	label,
}: {
	strokes: PadStroke[];
	onStroke: (s: Stroke) => void;
	/** Faint underlay of the whole kanji with numbered start points (guided mode). */
	ghost?: string[];
	/** One reference stroke to show as a hint, with its start point. */
	hint?: string | null;
	/** A rejected stroke, shown in red for a moment. */
	flash?: Stroke | null;
	/** Changing this number shakes the pad once. */
	shake?: number;
	disabled?: boolean;
	label: string;
}) {
	const svg = useRef<SVGSVGElement>(null);
	const live = useRef<Stroke | null>(null);
	const [, redraw] = useState(0);

	const toBox = (e: React.PointerEvent): Pt => {
		const r = e.currentTarget.getBoundingClientRect();
		return {
			x: ((e.clientX - r.left) / r.width) * BOX,
			y: ((e.clientY - r.top) / r.height) * BOX,
		};
	};
	const down = (e: React.PointerEvent<SVGSVGElement>) => {
		if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
		e.preventDefault();
		e.currentTarget.setPointerCapture(e.pointerId);
		live.current = [toBox(e)];
		redraw((n) => n + 1);
	};
	const move = (e: React.PointerEvent<SVGSVGElement>) => {
		const s = live.current;
		if (!s) return;
		// Coalesced events keep fast strokes smooth on phones and pens.
		const coalesced = e.nativeEvent.getCoalescedEvents?.() ?? [];
		const events = coalesced.length ? coalesced : [e.nativeEvent];
		const r = e.currentTarget.getBoundingClientRect();
		for (const ev of events) {
			const p = {
				x: ((ev.clientX - r.left) / r.width) * BOX,
				y: ((ev.clientY - r.top) / r.height) * BOX,
			};
			const last = s[s.length - 1]!;
			if (Math.hypot(p.x - last.x, p.y - last.y) >= 0.6) s.push(p);
		}
		redraw((n) => n + 1);
	};
	const up = () => {
		const s = live.current;
		live.current = null;
		redraw((n) => n + 1);
		if (s) onStroke(s);
	};

	const hintStart = hint ? pathStart(hint) : null;

	return (
		<div key={shake} className={shake ? "pad-shake" : undefined}>
			<svg
				ref={svg}
				viewBox={`0 0 ${BOX} ${BOX}`}
				role="img"
				aria-label={label}
				className={`tile aspect-square w-full touch-none select-none text-ink ${disabled ? "" : "cursor-crosshair"}`}
				onPointerDown={down}
				onPointerMove={move}
				onPointerUp={up}
				onPointerCancel={up}
			>
				<Grid />
				{ghost && <Ghost paths={ghost} />}
				{hint && (
					<g aria-hidden>
						<path
							d={hint}
							fill="none"
							stroke="var(--color-brand)"
							strokeOpacity=".45"
							strokeWidth="5"
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
						{hintStart && (
							<circle
								cx={hintStart.x}
								cy={hintStart.y}
								r="3.5"
								fill="var(--color-brand)"
							/>
						)}
					</g>
				)}
				<g
					fill="none"
					strokeWidth="4"
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					{strokes.map((s, i) => (
						<polyline
							// biome-ignore lint/suspicious/noArrayIndexKey: strokes only append or pop
							key={i}
							points={polyPoints(s.points)}
							stroke={s.color ?? "currentColor"}
						/>
					))}
					{flash && (
						<polyline
							className="pad-flash"
							points={polyPoints(flash)}
							stroke="var(--color-brand-strong)"
						/>
					)}
					{live.current && (
						<polyline points={polyPoints(live.current)} stroke="currentColor" />
					)}
				</g>
			</svg>
		</div>
	);
}

/** Faint kanji with numbered start points. */
export function Ghost({ paths }: { paths: string[] }) {
	return (
		<g aria-hidden>
			<g
				fill="none"
				stroke="currentColor"
				strokeOpacity=".16"
				strokeWidth="5"
				strokeLinecap="round"
				strokeLinejoin="round"
			>
				{paths.map((d) => (
					<path key={d} d={d} />
				))}
			</g>
			{paths.map((d, i) => {
				const s = pathStart(d);
				return s ? (
					<g key={`m${d}`}>
						<circle
							cx={s.x}
							cy={s.y}
							r="3.6"
							fill="var(--ink-soft)"
							fillOpacity=".7"
						/>
						<text
							x={s.x}
							y={s.y + 1.5}
							textAnchor="middle"
							fontSize="4.2"
							fontWeight="800"
							fill="var(--bg)"
						>
							{i + 1}
						</text>
					</g>
				) : null;
			})}
		</g>
	);
}
