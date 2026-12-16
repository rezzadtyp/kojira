import { createFileRoute, redirect } from "@tanstack/react-router";

// /browse opens the first level tab (PRD L-1).
export const Route = createFileRoute("/browse/")({
	beforeLoad: () => {
		throw redirect({ to: "/browse/$level", params: { level: "n5" } });
	},
});
