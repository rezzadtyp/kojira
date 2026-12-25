import { SECTIONS } from "#/lib/jlpt/test";
import type { SectionId } from "#/lib/jlpt/types";

export function SectionName({ id }: { id: SectionId }) {
	return (
		<span className="whitespace-normal text-left">
			{SECTIONS[id].label}{" "}
			<span className="whitespace-nowrap">({SECTIONS[id].romaji})</span>
		</span>
	);
}
