/** Loading indicator: the red kaiju head and its flame version take turns (crossfade). */
export function Loader({ label, size = 140 }: { label?: string; size?: number }) {
	return (
		<div
			role="status"
			className="flex flex-col items-center justify-center gap-3 py-6 text-ink-soft"
		>
			<span
				className="loader-swap relative block"
				style={{ width: size, height: size }}
				aria-hidden
			>
				<img src="/loader-1.svg" alt="" className="loader-a absolute inset-0 h-full w-full" />
				<img
					src="/loader-2.svg"
					alt=""
					className="loader-b absolute inset-0 h-full w-full"
				/>
			</span>
			{label && <span className="text-sm font-bold">{label}</span>}
		</div>
	);
}
