import pino, { type Logger } from "pino";

/** A logger that keeps its lines, for tests about what the server records. */
export function recordingLogger(): { log: Logger; lines: Record<string, unknown>[] } {
	const lines: Record<string, unknown>[] = [];
	const log = pino({ level: "debug" }, { write: (line) => void lines.push(JSON.parse(line)) });

	return { log, lines };
}
