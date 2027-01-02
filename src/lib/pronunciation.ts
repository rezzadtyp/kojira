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

const preloaded = new Map<string, HTMLAudioElement>();

/** Loads these readings ahead of time and releases any others, as browsers cap live players. */
export function preloadReadings(readings: string[]) {
	const wanted = new Set(readings);
	for (const [reading, audio] of preloaded) {
		if (wanted.has(reading)) continue;
		audio.pause();
		audio.removeAttribute("src");
		audio.load();
		preloaded.delete(reading);
	}
	for (const reading of wanted) {
		if (preloaded.has(reading)) continue;
		const audio = new Audio();
		audio.preload = "auto";
		audio.src = readingAudioUrl(reading);
		audio.load();
		preloaded.set(reading, audio);
	}
}

/** Plays a preloaded reading at once. False when it has no recording. */
export function playPreloaded(reading: string): boolean {
	const audio = preloaded.get(reading);
	if (!audio || audio.error) return false;
	current?.pause();
	current = audio;
	audio.currentTime = 0;
	audio.play().catch(() => {});
	return true;
}

export function stopReading() {
	current?.pause();
}
