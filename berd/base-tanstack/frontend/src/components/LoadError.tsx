import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

/** Shown in place of a page whose data did not load. The header stays. */
export function LoadError({ error }: ErrorComponentProps) {
	const router = useRouter();
	const { reset } = useQueryErrorResetBoundary();

	// Without this a failed query throws the same error again on the next visit.
	useEffect(reset, [reset]);

	return (
		<section>
			<p className="error" role="alert">
				{error instanceof Error ? error.message : "Something went wrong"}
			</p>
			<button type="button" onClick={() => router.invalidate()}>
				Try again
			</button>
		</section>
	);
}
