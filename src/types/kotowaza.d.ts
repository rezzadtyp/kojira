// kotowaza@1.0.1 ships no type definitions. Only the parts the app uses are declared here.
declare module "kotowaza" {
	export type Proverb = {
		id: string;
		japanese: string;
		reading: string;
		romaji: string;
		literal: string;
		meaning: { id: string; en: string };
		tags: string[];
		tags_id: string[];
		jlpt: string;
		equivalent: { id: string; en: string };
		examples: { ja: string; romaji: string; id: string }[];
	};
	const kotowaza: {
		all(): Proverb[];
		get(id: string): Proverb | undefined;
		search(q: string): Proverb[];
		count(): number;
	};
	export default kotowaza;
}
