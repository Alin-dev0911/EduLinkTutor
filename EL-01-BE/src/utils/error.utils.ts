import type { NextFunction, Request, Response } from "express";
import logger from "../config/logger";

export interface ApiError extends Error {
        statusCode?: number;
        isOperational?: boolean;
}

export class AppError extends Error implements ApiError {
        public readonly statusCode: number;
        public readonly isOperational: boolean;

        constructor(
                message: string,
                statusCode: number = 500,
                isOperational: boolean = true,
        ) {
                super(message);
                this.statusCode = statusCode;
                this.isOperational = isOperational;

                Error.captureStackTrace(this, this.constructor);
        }
}

export const errorHandler = (error: unknown, res: Response): void => {
        if (error instanceof AppError) {
                logger.error(`Operational Error: ${error.message}`, {
                        statusCode: error.statusCode,
                        stack: error.stack,
                });

                res.status(error.statusCode).json({
                        status: "error",
                        message: error.message,
                        ...(process.env.NODE_ENV === "development" && {
                                stack: error.stack,
                        }),
                });
                return;
        }

        if (error instanceof Error) {
                logger.error(`Unexpected Error: ${error.message}`, {
                        stack: error.stack,
                });

                res.status(500).json({
                        status: "error",
                        message: "Internal server error",
                        ...(process.env.NODE_ENV === "development" && {
                                stack: error.stack,
                        }),
                });
                return;
        }

        logger.error("Unknown error", { error });
        res.status(500).json({
                status: "error",
                message: "Internal server error",
        });
};

export const asyncHandler = (
        fn: (req: Request, res: Response, next: NextFunction) => unknown,
) => {
        return (req: Request, res: Response, next: NextFunction) => {
                Promise.resolve(fn(req, res, next)).catch(next);
        };
};
