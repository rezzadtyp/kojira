import { createFileRoute } from "@tanstack/react-router";
import { LevelView, PAGE } from "#/components/LevelView";
import { pageHead } from "#/lib/site";

// The home page is Jelajah, starting at N5. Search lives in the nav bar.
export const Route = createFileRoute("/")({
	head: () => pageHead({ title: "Kojira · Kamus Kanji", path: "/" }),
	component: () => <LevelView level="n5" n={PAGE} />,
});
