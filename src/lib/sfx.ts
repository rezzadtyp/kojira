// Short answer sounds (files in public/). Web Audio for low latency; browser only.

const URLS = { correct: "/correct.wav", wrong: "/wrong.wav" } as const;
export type Sfx = keyof typeof URLS;

let ctx: AudioContext | null = null;
const buffers = new Map<Sfx, Promise<AudioBuffer | null>>();

function audio(): AudioContext | null {
	if (typeof window === "undefined" || !("AudioContext" in window)) return null;
	ctx ??= new AudioContext();
	return ctx;
}

function load(name: Sfx): Promise<AudioBuffer | null> {
	const a = audio();
	if (!a) return Promise.resolve(null);
	let b = buffers.get(name);
	if (!b) {
		b = fetch(URLS[name])
			.then((res) => res.arrayBuffer())
			.then((data) => a.decodeAudioData(data))
			.catch(() => null);
		buffers.set(name, b);
	}
	return b;
}

/** Fetch and decode ahead of time, so the first answer sounds without delay. */
export function preloadSfx(...names: Sfx[]) {
	for (const n of names) void load(n);
}

/** Play a sound; call from a user gesture (click or key). Silent if audio is unavailable. */
export async function playSfx(name: Sfx) {
	const a = audio();
	if (!a) return;
	if (a.state === "suspended") await a.resume().catch(() => {});
	const buf = await load(name);
	if (!buf) return;
	const src = a.createBufferSource();
	src.buffer = buf;
	src.connect(a.destination);
	src.start();
}
