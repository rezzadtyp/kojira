import type { ReactNode } from "react";

const TONES = {
	plain: "border-line bg-bg",
	right:
		"border-n5-edge bg-[color-mix(in_srgb,var(--color-n5)_20%,var(--surface))]",
	wrong: "border-brand-line bg-brand-soft",
} as const;

export function ActionBar({
	tone = "plain",
	children,
}: {
	tone?: keyof typeof TONES;
	children: ReactNode;
}) {
	return (
		<div
			className={`sticky bottom-[calc(4.125rem+env(safe-area-inset-bottom))] z-30 -mx-4 border-t-2 px-4 py-3 md:bottom-4 md:mx-0 md:rounded-[var(--radius-tile)] md:border-2 ${TONES[tone]}`}
		>
			{children}
		</div>
	);
}

export function SessionBar({
	value,
	max,
	label,
	onQuit,
	children,
}: {
	value: number;
	max: number;
	label: string;
	onQuit: () => void;
	children?: ReactNode;
}) {
	return (
		<div className="flex items-center gap-3">
			<div
				className="progress flex-1 text-ink-soft"
				role="progressbar"
				aria-label={label}
				aria-valuemin={0}
				aria-valuemax={max}
				aria-valuenow={value}
			>
				<i style={{ width: `${(value / Math.max(1, max)) * 100}%` }} />
			</div>
			<span className="t-meta tabular-nums">
				{value}/{max}
			</span>
			{children}
			<button
				type="button"
				className="t-meta underline-offset-4 hover:underline"
				onClick={onQuit}
			>
				Keluar
			</button>
		</div>
	);
}
