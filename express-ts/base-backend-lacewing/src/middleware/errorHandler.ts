import { Request, Response, NextFunction } from "express";
import createError, { HttpError } from "http-errors";
import { env } from "../config/env";
import logger from "../utils/logger";

export { createError, HttpError };

export const errorHandler = (
	err: Error,
	req: Request,
	res: Response,
	_next: NextFunction
): void => {
	// Not instanceof: body-parser decorates the SyntaxError from JSON.parse with a
	// status rather than constructing an HttpError, and that is a 400, not a 500.
	const isHttpError = createError.isHttpError(err);
	const statusCode = isHttpError ? err.statusCode : 500;
	const expose = isHttpError ? err.expose : false;

	logger.log(statusCode >= 500 ? "error" : "warn", err.message, {
		statusCode,
		...(statusCode >= 500 && { stack: err.stack }),
		path: req.path,
		method: req.method,
		expose,
	});

	res.status(statusCode).json({
		success: false,
		message: expose ? err.message : "Internal server error",
		...(env.NODE_ENV === "development" && { stack: err.stack }),
	});
};

export const notFoundHandler = (
	req: Request,
	_res: Response,
	next: NextFunction
): void => {
	next(createError(404, `Route not found: ${req.method} ${req.path}`));
};
