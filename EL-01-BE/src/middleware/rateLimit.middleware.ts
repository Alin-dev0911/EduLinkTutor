import type { NextFunction, Request, Response } from "express";
import {
        RateLimiterMemory,
        type RateLimiterRedis,
} from "rate-limiter-flexible";
import logger from "../config/logger";
import { AppError } from "../utils/error.utils";

/**
 * Helper to create a middleware from a RateLimiter instance
 * @param rateLimiter - The rate limiter instance
 * @param message - The message to return when the rate limit is exceeded
 * @returns A middleware function that checks the rate limit and returns an error if it is exceeded
 */
const rateLimiterMiddleware = (
        rateLimiter: RateLimiterMemory | RateLimiterRedis,
        message: string,
) => {
        return async (req: Request, _res: Response, next: NextFunction) => {
                try {
                        await rateLimiter.consume(req.ip ?? "unknown");
                        next();
                } catch (rejRes) {
                        if (
                                rejRes &&
                                typeof rejRes === "object" &&
                                "remainingPoints" in rejRes
                        ) {
                                next(new AppError(message, 429));
                        } else {
                                logger.warn(
                                        "Rate limiter error, allowing request:",
                                        rejRes,
                                );
                                next();
                        }
                }
        };
};

/**
 * General rate limiter
 */
const generalLimiter = new RateLimiterMemory({
        points: 100,
        duration: 60,
        // blockDuration: 60,
        // keyPrefix: "rate-limiter",
});

export const generalRateLimit = rateLimiterMiddleware(
        generalLimiter,
        "Too many requests from this IP, please try again later",
);
