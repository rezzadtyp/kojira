import { createFileRoute } from "@tanstack/react-router";
import { LevelView, PAGE } from "#/components/LevelView";

// The home page is Jelajah, starting at N5. Search lives in the nav bar.
export const Route = createFileRoute("/")({
	head: () => ({ meta: [{ title: "Kojira · Kamus Kanji" }] }),
	component: () => <LevelView level="n5" n={PAGE} />,
});
