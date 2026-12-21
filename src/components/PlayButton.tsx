import { SpeakerWaveIcon, SpeakerXMarkIcon } from "@heroicons/react/24/outline";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { playReading } from "#/lib/pronunciation";
import { kanaToRomaji } from "#/lib/romaji";

type Status = "idle" | "playing" | "failed";

/** Button that speaks a reading. `reading` is the audio file name; children go before the icon. */
export function PlayButton({
	reading,
	className,
	children,
}: {
	reading: string;
	className: string;
	children?: ReactNode;
}) {
	const [status, setStatus] = useState<Status>("idle");
	const audio = useRef<HTMLAudioElement | null>(null);

	// Leaving the page stops the sound.
	useEffect(() => () => audio.current?.pause(), []);

	const play = () => {
		setStatus("playing");
		const started = playReading(reading, (failed) => {
			// Pressed again meanwhile: the newer clip owns the status.
			if (audio.current !== started) return;
			audio.current = null;
			setStatus(failed ? "failed" : "idle");
		});
		audio.current = started;
	};

	const Icon = status === "failed" ? SpeakerXMarkIcon : SpeakerWaveIcon;
	const name = `${reading} (${kanaToRomaji(reading)})`;
	return (
		<button
			type="button"
			onClick={play}
			data-no-click-sound
			data-playing={status === "playing" || undefined}
			aria-label={
				status === "failed"
					? `Suara ${name} gagal diputar, coba lagi`
					: `Putar suara ${name}`
			}
			title={status === "failed" ? "Suara gagal diputar" : undefined}
			className={`press data-playing:border-brand-line data-playing:bg-brand-soft data-playing:text-brand-text ${className}`}
		>
			{children}
			<Icon className="h-5 w-5 shrink-0" strokeWidth={2.5} aria-hidden />
		</button>
	);
}
