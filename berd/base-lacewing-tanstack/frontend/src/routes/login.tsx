import { createFileRoute, redirect } from "@tanstack/react-router";
import { AuthPanel } from "../components/AuthPanel";

/** Only a path on this site, so a crafted link cannot send a new session elsewhere. */
function safePath(value: unknown): string | undefined {
	if (typeof value !== "string" || !value.startsWith("/")) return undefined;

	return URL.parse(value, window.location.origin)?.origin === window.location.origin
		? value
		: undefined;
}

export const Route = createFileRoute("/login")({
	// The key has to be there even when undefined: the router merges this over the raw
	// search, so a rejected value that is only left out comes back.
	validateSearch: (search): { redirect?: string | undefined } => ({
		redirect: safePath(search.redirect),
	}),
	// Also what moves the page on after signing in: useAuth runs the routes again.
	beforeLoad: ({ context, search }) => {
		if (context.user) throw redirect({ href: search.redirect ?? "/", replace: true });
	},
	head: () => ({ meta: [{ title: "Sign in - BERD" }] }),
	component: AuthPanel,
});
