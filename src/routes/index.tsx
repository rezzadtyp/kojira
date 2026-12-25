import { createFileRoute } from "@tanstack/react-router";
import { LevelView, PAGE } from "#/components/LevelView";
import { pageHead } from "#/lib/site";

export const Route = createFileRoute("/")({
	head: () => pageHead({ title: "Kojira · Kamus Kanji", path: "/" }),
	component: () => <LevelView level="n5" n={PAGE} />,
});
