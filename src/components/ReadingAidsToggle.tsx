import { useReadingAids } from "#/lib/use-reading-aids";

export function ReadingAidsToggle() {
	const [aids, set] = useReadingAids();
	return (
		<div className="flex gap-2" role="group" aria-label="Bantuan baca">
			<button
				type="button"
				aria-pressed={aids.furigana}
				onClick={() => set({ furigana: !aids.furigana })}
				className="chip press !h-8 !px-3 !text-sm"
			>
				Furigana
			</button>
			<button
				type="button"
				aria-pressed={aids.romaji}
				onClick={() => set({ romaji: !aids.romaji })}
				className="chip press !h-8 !px-3 !text-sm"
			>
				Romaji
			</button>
		</div>
	);
}
