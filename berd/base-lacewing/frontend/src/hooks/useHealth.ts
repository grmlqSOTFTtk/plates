import { useQuery } from "@tanstack/react-query";
import { trpc } from "../lib/trpc";

/** The "is the backend there?" line in the header. */
export function useHealth(): string {
	const { data, isError } = useQuery(trpc.health.ping.queryOptions());

	if (isError) return "unreachable - is the backend running?";

	return data?.status ?? "checking...";
}
