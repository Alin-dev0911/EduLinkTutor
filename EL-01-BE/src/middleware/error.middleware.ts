import type { NextFunction, Request, Response } from "express";
import logger from "../config/logger";
import { AppError, errorHandler } from "../utils/error.utils";

export const globalErrorHandler = (
        error: unknown,
        req: Request,
        res: Response,
        _next: NextFunction,
): void => {
        logger.error("Global error handler", {
                error: error instanceof Error ? error.message : String(error),
                stack: error instanceof Error ? error.stack : undefined,
                url: req.url,
                method: req.method,
                ip: req.ip,
                userAgent: req.get("User-Agent"),
        });

        errorHandler(error, res);
};

export const notFoundHandler = (req: Request, res: Response): void => {
        const error = new AppError(`Route ${req.originalUrl} not found`, 404);
        errorHandler(error, res);
};

export const asyncErrorHandler = (
        fn: (req: Request, res: Response, next: NextFunction) => unknown,
) => {
        return (req: Request, res: Response, next: NextFunction) => {
                Promise.resolve(fn(req, res, next)).catch((error) => {
                        next(error);
                });
        };
};
