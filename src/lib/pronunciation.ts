const AUDIO_BASE = import.meta.env.VITE_CDN_URL!;

let current: HTMLAudioElement | null = null;

export function readingAudioUrl(reading: string): string {
	return `${AUDIO_BASE}/${encodeURIComponent(reading)}.ogg`;
}

export function playReading(
	reading: string,
	onStop: (failed: boolean) => void,
): HTMLAudioElement {
	current?.pause();
	const audio = new Audio(readingAudioUrl(reading));
	current = audio;

	let stopped = false;
	const stop = (failed: boolean) => {
		if (stopped) return;
		stopped = true;
		if (current === audio) current = null;
		onStop(failed);
	};
	audio.addEventListener("pause", () => stop(false));
	audio.addEventListener("ended", () => stop(false));
	audio.addEventListener("error", () => stop(true));
	audio
		.play()
		.catch((e: unknown) =>
			stop(!(e instanceof DOMException && e.name === "AbortError")),
		);
	return audio;
}
