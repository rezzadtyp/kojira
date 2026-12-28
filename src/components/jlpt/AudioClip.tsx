import {
	PauseIcon,
	PlayIcon,
	SpeakerXMarkIcon,
} from "@heroicons/react/24/solid";
import { useEffect, useRef, useState } from "react";

const SLOW = 0.75;

export function AudioClip({
	src,
	autoPlay = false,
	once,
	stopped = false,
}: {
	src: string;
	autoPlay?: boolean;
	once?: { left: number; total: number; onHeard: () => void };
	stopped?: boolean;
}) {
	const audio = useRef<HTMLAudioElement>(null);
	const [playing, setPlaying] = useState(false);
	const [failed, setFailed] = useState(false);
	const [progress, setProgress] = useState(0);
	const [slow, setSlow] = useState(false);
	const spent = once?.left === 0;
	const fresh = !once || once.left === once.total;

	const play = () => {
		setFailed(false);
		audio.current?.play().catch((e: unknown) => {
			const waiting =
				e instanceof DOMException &&
				(e.name === "NotAllowedError" || e.name === "AbortError");
			if (!waiting) setFailed(true);
		});
	};

	useEffect(() => {
		if (stopped) audio.current?.pause();
	}, [stopped]);
	useEffect(() => {
		if (audio.current) audio.current.playbackRate = slow ? SLOW : 1;
	}, [slow]);

	const Icon = failed ? SpeakerXMarkIcon : playing ? PauseIcon : PlayIcon;
	const locked = !!once && !failed && (playing || spent);
	const status = failed
		? "Suara gagal dimuat. Tekan untuk mencoba lagi."
		: once
			? spent
				? "Sudah diputar"
				: playing
					? "Dengarkan baik-baik"
					: once.total === 1
						? "Hanya diputar satu kali"
						: fresh
							? `Bisa diputar ${once.total} kali`
							: `Bisa diputar ${once.left} kali lagi`
			: playing
				? "Sedang diputar"
				: "Putar suara";

	return (
		<div className="tile flex items-center gap-3 p-3">
			{/* biome-ignore lint/a11y/useMediaCaption: the transcript appears after answering, as in the real test */}
			<audio
				ref={audio}
				src={src}
				preload="auto"
				autoPlay={autoPlay && fresh}
				onPlay={() => setPlaying(true)}
				onPause={() => setPlaying(false)}
				onError={() => setFailed(true)}
				onEnded={() => once?.onHeard()}
				onTimeUpdate={(e) => {
					const { currentTime, duration } = e.currentTarget;
					setProgress(duration ? currentTime / duration : 0);
				}}
			/>
			<button
				type="button"
				data-no-click-sound
				disabled={locked}
				onClick={() => (playing ? audio.current?.pause() : play())}
				aria-label={playing ? "Jeda suara" : "Putar suara"}
				className="btn btn-primary btn-icon press shrink-0"
			>
				<Icon className="h-5 w-5" aria-hidden />
			</button>
			<div className="flex min-w-0 flex-1 flex-col gap-1.5">
				<span className="t-meta" aria-live="polite">
					{status}
				</span>
				<div className="progress !h-2 text-ink-soft" aria-hidden>
					<i
						className="!transition-none"
						style={{ width: `${progress * 100}%` }}
					/>
				</div>
			</div>
			{!once && (
				<button
					type="button"
					aria-pressed={slow}
					onClick={() => setSlow(!slow)}
					className="chip press shrink-0 !px-3"
				>
					Pelan
				</button>
			)}
		</div>
	);
}
