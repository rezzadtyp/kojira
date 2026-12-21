import {
	ArrowPathIcon,
	BackwardIcon,
	ForwardIcon,
	PauseIcon,
	PlayIcon,
} from "@heroicons/react/24/outline";
import { useEffect, useRef, useState } from "react";
import { Loader } from "#/components/Loader";

// Stroke-order animation (PRD §6.2 E, A-1..A-7). KanjiVG paths are drawn one after another
// with the Web Animations API on stroke-dashoffset, so there is no canvas or video.

const STROKE_MS = 650;
const PALETTE = [
	"#e53935",
	"#1899d6",
	"#46a302",
	"#e08600",
	"#a568cc",
	"#d4a000",
];
const SPEEDS = [0.5, 1, 2] as const;

type Phase = "loading" | "ready" | "none" | "error";

/** `char` is shown as the fallback; `url` is its KanjiVG file, null when there is none. */
export function StrokeAnimation({
	char,
	url,
	noun = "kanji",
}: {
	char: string;
	url: string | null;
	/** "kanji" or "huruf", for the labels. */
	noun?: string;
}) {
	const host = useRef<HTMLDivElement>(null);
	const anims = useRef<Animation[]>([]);
	const total = useRef(0);
	const cursor = useRef(0); // current time in ms along the whole timeline
	const frame = useRef(0); // requestAnimationFrame id while playing

	const [phase, setPhase] = useState<Phase>(url ? "loading" : "none");
	const [strokeCount, setStrokeCount] = useState(0);
	const [playing, setPlaying] = useState(false);
	const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
	const [numbers, setNumbers] = useState(true);
	const [markers, setMarkers] = useState(true);
	const [current, setCurrent] = useState(0); // 1-based stroke being drawn, 0 = none

	const reduced = () =>
		typeof window !== "undefined" &&
		matchMedia("(prefers-reduced-motion: reduce)").matches;

	// Load and mount the SVG.
	useEffect(() => {
		if (!url || !host.current) return;
		let alive = true;
		setPhase("loading");
		fetch(url)
			.then((r) => {
				if (r.status === 404) return null; // no stroke data for this kanji
				if (!r.ok) throw new Error(String(r.status));
				return r.text();
			})
			.then((text) => {
				if (!alive || !host.current) return;
				if (text === null) {
					setPhase("none");
					return;
				}
				const doc = new DOMParser().parseFromString(text, "image/svg+xml");
				const svg = doc.documentElement;
				if (svg.nodeName !== "svg") throw new Error("bad svg");
				const node = document.importNode(svg, true) as unknown as SVGSVGElement;
				node.setAttribute("class", "h-full w-full");
				node.setAttribute("role", "img");
				node.setAttribute("aria-label", `Urutan goresan ${noun} ${char}`);
				host.current.replaceChildren(node);
				setupStrokes(node);
			})
			.catch(() => alive && setPhase("error"));

		return () => {
			alive = false;
			anims.current.forEach((a) => a.cancel());
			anims.current = [];
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [url, char, noun]);

	// Build the per-stroke animations after the SVG is in the DOM.
	function setupStrokes(svg: SVGSVGElement) {
		anims.current.forEach((a) => a.cancel());
		anims.current = [];

		const paths = [...svg.querySelectorAll("path")]
			.filter((p) => /-s\d+$/.test(p.id))
			.sort((a, b) => strokeIndex(a) - strokeIndex(b));

		// Guides: a faint practice cross, drawn behind the strokes.
		const guides = document.createElementNS("http://www.w3.org/2000/svg", "g");
		guides.setAttribute("class", "guides");
		guides.innerHTML =
			'<line x1="54.5" y1="0" x2="54.5" y2="109" stroke="currentColor" stroke-opacity=".12" stroke-dasharray="3 4"/>' +
			'<line x1="0" y1="54.5" x2="109" y2="54.5" stroke="currentColor" stroke-opacity=".12" stroke-dasharray="3 4"/>';
		svg.insertBefore(guides, svg.firstChild);
		svg.style.color = "var(--ink-faint)";

		paths.forEach((p, i) => {
			p.setAttribute("stroke", PALETTE[i % PALETTE.length]!);
			p.setAttribute("stroke-width", "3.2");
			p.setAttribute("stroke-linecap", "round");
			p.setAttribute("fill", "none");
			p.style.strokeDasharray = "";
		});

		// Start-point markers (A-3): a dot where each stroke starts.
		const markerLayer = document.createElementNS(
			"http://www.w3.org/2000/svg",
			"g",
		);
		markerLayer.setAttribute("class", "markers");
		paths.forEach((p, i) => {
			const m = /M\s*([\d.]+)[ ,]([\d.]+)/.exec(p.getAttribute("d") ?? "");
			if (!m) return;
			const c = document.createElementNS(
				"http://www.w3.org/2000/svg",
				"circle",
			);
			c.setAttribute("cx", m[1]!);
			c.setAttribute("cy", m[2]!);
			c.setAttribute("r", "3.2");
			c.setAttribute("fill", PALETTE[i % PALETTE.length]!);
			markerLayer.appendChild(c);
		});
		svg.appendChild(markerLayer);

		svg.querySelectorAll('g[id^="kvg:StrokeNumbers"] text').forEach((t) => {
			(t as SVGElement).setAttribute("font-size", "7");
		});

		const motion = reduced();
		total.current = paths.length * STROKE_MS;
		paths.forEach((p, i) => {
			const len = p.getTotalLength();
			p.style.strokeDasharray = `${len} ${len}`;
			if (motion) {
				p.style.strokeDashoffset = "0";
				return;
			}
			p.style.strokeDashoffset = `${len}`;
			const a = p.animate(
				[{ strokeDashoffset: len }, { strokeDashoffset: 0 }],
				{
					duration: STROKE_MS,
					delay: i * STROKE_MS,
					fill: "both",
					easing: "ease-in-out",
				},
			);
			a.pause();
			anims.current.push(a);
		});

		setStrokeCount(paths.length);
		setPhase(paths.length ? "ready" : "none");
		cursor.current = motion ? total.current : 0;
		if (motion) setCurrent(paths.length);
		apply(cursor.current);
	}

	function apply(t: number) {
		cursor.current = Math.max(0, Math.min(total.current, t));
		anims.current.forEach((a) => {
			a.pause();
			a.currentTime = cursor.current;
		});
		// Strokes started so far: 0 at the beginning, n once stroke n has begun.
		setCurrent(Math.ceil(cursor.current / STROKE_MS));
	}

	function play() {
		if (phase !== "ready" || !anims.current.length) return;
		if (cursor.current >= total.current) apply(0);
		anims.current.forEach((a) => {
			a.playbackRate = speed;
			a.play();
		});
		setPlaying(true);
		cancelAnimationFrame(frame.current);
		frame.current = requestAnimationFrame(tick);
		const last = anims.current[anims.current.length - 1]!;
		last.onfinish = () => {
			cancelAnimationFrame(frame.current);
			cursor.current = total.current;
			setPlaying(false);
			setCurrent(anims.current.length);
		};
	}

	// While playing, follow the timeline so the stroke counter and step buttons stay in sync.
	function tick() {
		const t = Number(anims.current[0]?.currentTime ?? 0);
		cursor.current = Math.min(t, total.current);
		setCurrent(Math.ceil(cursor.current / STROKE_MS));
		frame.current = requestAnimationFrame(tick);
	}

	function pause() {
		cancelAnimationFrame(frame.current);
		anims.current.forEach((a) => a.pause());
		cursor.current = Number(anims.current[0]?.currentTime ?? cursor.current);
		setPlaying(false);
	}

	// A-5: pause when the tab is hidden.
	useEffect(() => {
		const onVis = () => {
			if (document.hidden && playing) pause();
		};
		document.addEventListener("visibilitychange", onVis);
		return () => document.removeEventListener("visibilitychange", onVis);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [playing]);

	// Speed applies to whatever is running.
	useEffect(() => {
		anims.current.forEach((a) => (a.playbackRate = speed));
	}, [speed]);

	// Toggle numbers and markers via DOM visibility, which is cheap.
	useEffect(() => {
		const svg = host.current?.querySelector("svg");
		if (!svg) return;
		svg
			.querySelectorAll('g[id^="kvg:StrokeNumbers"]')
			.forEach(
				(g) => ((g as SVGElement).style.display = numbers ? "" : "none"),
			);
	}, [numbers, phase]);
	useEffect(() => {
		const svg = host.current?.querySelector("svg");
		if (!svg) return;
		const m = svg.querySelector("g.markers") as SVGElement | null;
		if (m) m.style.display = markers ? "" : "none";
	}, [markers, phase]);

	const step = (dir: 1 | -1) => {
		setPlaying(false);
		anims.current.forEach((a) => a.pause());
		const idx = Math.floor(cursor.current / STROKE_MS);
		// Step forward to the end of the next stroke; step back to the start of the current one, or the previous one if already at its start.
		const atStart = cursor.current % STROKE_MS === 0;
		const target =
			dir === 1 ? (idx + 1) * STROKE_MS : (atStart ? idx - 1 : idx) * STROKE_MS;
		apply(target);
	};

	const replay = () => {
		apply(0);
		play();
	};

	const btn = "btn btn-icon press";

	return (
		<div className="flex flex-col gap-4">
			<div className="relative mx-auto aspect-square w-full max-w-[320px] overflow-hidden rounded-[var(--radius-tile)] border-2 border-line bg-surface">
				<div ref={host} className="absolute inset-0 p-3 text-ink" />
				{phase === "loading" && (
					<div className="absolute inset-0 grid place-items-center">
						<Loader label="Memuat goresan…" size={40} />
					</div>
				)}
				{(phase === "none" || phase === "error") && (
					<div className="absolute inset-0 grid place-items-center p-6 text-center">
						<div>
							<div className="font-kanji text-[9rem] leading-none text-ink">
								{char}
							</div>
							<p className="mt-3 text-sm font-bold text-ink-soft">
								{phase === "error"
									? "Gagal memuat urutan goresan. Periksa koneksi lalu muat ulang."
									: `Data urutan goresan belum tersedia untuk ${noun} ini.`}
							</p>
						</div>
					</div>
				)}
			</div>

			{phase === "ready" && (
				<div className="flex flex-col gap-3">
					<div className="flex flex-wrap items-center justify-center gap-2">
						<button
							type="button"
							className={btn}
							onClick={() => step(-1)}
							aria-label="Goresan sebelumnya"
							disabled={cursor.current <= 0}
						>
							<BackwardIcon className="h-5 w-5" />
						</button>
						{playing ? (
							<button
								type="button"
								className="btn btn-primary btn-icon press !h-14 !w-14 !rounded-2xl"
								onClick={pause}
								aria-label="Jeda"
							>
								<PauseIcon className="h-6 w-6" />
							</button>
						) : (
							<button
								type="button"
								className="btn btn-primary btn-icon press !h-14 !w-14 !rounded-2xl"
								onClick={play}
								aria-label="Putar goresan"
							>
								<PlayIcon className="h-6 w-6" />
							</button>
						)}
						<button
							type="button"
							className={btn}
							onClick={() => step(1)}
							aria-label="Goresan berikutnya"
							disabled={cursor.current >= total.current}
						>
							<ForwardIcon className="h-5 w-5" />
						</button>
						<button
							type="button"
							className={btn}
							onClick={replay}
							aria-label="Ulangi"
						>
							<ArrowPathIcon className="h-5 w-5" />
						</button>
					</div>

					<div className="flex flex-wrap items-center justify-center gap-2 text-sm font-bold">
						<span className="text-ink-soft">Kecepatan</span>
						{SPEEDS.map((s) => (
							<button
								key={s}
								type="button"
								onClick={() => setSpeed(s)}
								aria-pressed={speed === s}
								className={`chip press !h-9 !px-3 !text-sm ${speed === s ? "is-on" : ""}`}
							>
								{s}×
							</button>
						))}
						<label className="ml-2 inline-flex items-center gap-1.5 text-ink-soft">
							<input
								type="checkbox"
								checked={numbers}
								onChange={(e) => setNumbers(e.target.checked)}
								className="h-4 w-4 accent-[#d93030]"
							/>
							Nomor
						</label>
						<label className="inline-flex items-center gap-1.5 text-ink-soft">
							<input
								type="checkbox"
								checked={markers}
								onChange={(e) => setMarkers(e.target.checked)}
								className="h-4 w-4 accent-[#d93030]"
							/>
							Titik awal
						</label>
					</div>

					<p className="t-meta text-center tabular-nums" aria-live="polite">
						Goresan {current} dari {strokeCount}
					</p>
				</div>
			)}
		</div>
	);
}

function strokeIndex(p: Element): number {
	const m = /-s(\d+)$/.exec(p.id);
	return m ? Number(m[1]) : 0;
}
