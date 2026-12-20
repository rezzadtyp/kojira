// Spoken readings: one .ogg per reading on the CDN, named after the reading as it appears in
// public/data/audio-urls.json. The URL is derived from the name, so pages skip that 500 KB file.
const AUDIO_BASE = "https://pub-f7406b8292a5493e85457232f78c13e2.r2.dev/audio/ja";

let current: HTMLAudioElement | null = null;

export function readingAudioUrl(reading: string): string {
	return `${AUDIO_BASE}/${encodeURIComponent(reading)}.ogg`;
}

/** Plays a reading, stopping whichever one is playing. `onStop` runs once it ends, is stopped or fails. */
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
	// Browsers also fire "pause" when playback reaches the end.
	audio.addEventListener("pause", () => stop(false));
	audio.addEventListener("ended", () => stop(false));
	audio.addEventListener("error", () => stop(true));
	// Pausing before playback starts rejects with AbortError; that is a stop, not a failure.
	audio
		.play()
		.catch((e: unknown) =>
			stop(!(e instanceof DOMException && e.name === "AbortError")),
		);
	return audio;
}
