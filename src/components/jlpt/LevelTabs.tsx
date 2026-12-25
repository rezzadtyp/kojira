import { useEffect, useId, useState } from "react";

const LEVELS = [
	{ id: "n5", label: "N5", ready: true },
	{ id: "n4", label: "N4", ready: false },
	{ id: "n3", label: "N3", ready: false },
	{ id: "n2", label: "N2", ready: false },
	{ id: "n1", label: "N1", ready: false },
] as const;

export type TestLevel = Extract<(typeof LEVELS)[number], { ready: true }>["id"];

export function LevelTabs({ current }: { current: TestLevel }) {
	const tipId = useId();
	const [tip, setTip] = useState<string | null>(null);

	useEffect(() => {
		if (!tip) return;
		const close = () => setTip(null);
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
		document.addEventListener("pointerdown", close);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("pointerdown", close);
			document.removeEventListener("keydown", onKey);
		};
	}, [tip]);

	return (
		<fieldset className="grid grid-cols-5 gap-2" aria-label="Level tes">
			{LEVELS.map((l) =>
				l.ready ? (
					<button
						key={l.id}
						type="button"
						aria-pressed={l.id === current}
						className="chip press w-full !px-0"
					>
						{l.label}
					</button>
				) : (
					<div key={l.id} className="relative">
						<button
							type="button"
							aria-disabled="true"
							aria-describedby={`${tipId}-${l.id}`}
							className="chip w-full !px-0"
							onPointerEnter={() => setTip(l.id)}
							onPointerLeave={() => setTip(null)}
							onFocus={() => setTip(l.id)}
							onBlur={() => setTip(null)}
							onClick={() => setTip(l.id)}
						>
							{l.label}
						</button>
						<span
							id={`${tipId}-${l.id}`}
							role="tooltip"
							className={`pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-[0.8125rem] font-bold text-bg ${l.id === "n1" ? "right-0" : "left-1/2 -translate-x-1/2"} ${tip === l.id ? "" : "invisible"}`}
						>
							Segera hadir
						</span>
					</div>
				),
			)}
		</fieldset>
	);
}
