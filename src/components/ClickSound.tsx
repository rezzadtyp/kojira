import { useEffect } from "react";

const SOUND_URL = "/button-click.wav";
// Anything that looks or behaves like a button, including links styled with .btn.
const BUTTON_SELECTOR = 'button, [role="button"], .btn';

/** Plays a click sound for every button press in the app, except buttons marked data-no-click-sound. */
export function ClickSound() {
	useEffect(() => {
		let ctx: AudioContext | null = null;
		let buffer: Promise<AudioBuffer | null> | null = null;

		// Web Audio keeps latency low and lets rapid clicks overlap cleanly.
		// The context is created on the first click, since browsers block audio before a user gesture.
		const load = (audio: AudioContext) =>
			fetch(SOUND_URL)
				.then((res) => res.arrayBuffer())
				.then((data) => audio.decodeAudioData(data))
				.catch(() => null);

		const onClick = async (event: MouseEvent) => {
			const target = event.target as Element | null;
			const button = target?.closest?.(BUTTON_SELECTOR);
			if (
				!button ||
				button.matches(
					":disabled, [aria-disabled='true'], [data-no-click-sound]",
				)
			)
				return;

			ctx ??= new AudioContext();
			buffer ??= load(ctx);
			if (ctx.state === "suspended") await ctx.resume();

			const decoded = await buffer;
			if (!decoded) return;
			const source = ctx.createBufferSource();
			source.buffer = decoded;
			source.connect(ctx.destination);
			source.start();
		};

		document.addEventListener("click", onClick, { capture: true });
		return () => {
			document.removeEventListener("click", onClick, { capture: true });
			void ctx?.close();
		};
	}, []);

	return null;
}
