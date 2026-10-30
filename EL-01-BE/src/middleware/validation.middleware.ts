import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { AppError } from "../utils/error.utils";

export const validateRequest = (schema: z.ZodSchema) => {
        return (req: Request, _res: Response, next: NextFunction) => {
                try {
                        schema.parse(req.body);
                        next();
                } catch (error) {
                        if (error instanceof z.ZodError) {
                                const errorMessage: string = error.message;
                                next(
                                        new AppError(
                                                `Validation failed: ${errorMessage}`,
                                                400,
                                        ),
                                );
                        } else {
                                next(new AppError("Invalid request data", 400));
                        }
                }
        };
};

export const validateParams = (schema: z.ZodSchema) => {
        return (req: Request, _res: Response, next: NextFunction) => {
                try {
                        schema.parse(req.params);
                        next();
                } catch (error) {
                        if (error instanceof z.ZodError) {
                                const errorMessage: string = error.message;
                                next(
                                        new AppError(
                                                `Invalid parameters: ${errorMessage}`,
                                                400,
                                        ),
                                );
                        } else {
                                next(
                                        new AppError(
                                                "Invalid request parameters",
                                                400,
                                        ),
                                );
                        }
                }
        };
};

export const validateQuery = (schema: z.ZodSchema) => {
        return (req: Request, _res: Response, next: NextFunction) => {
                try {
                        schema.parse(req.query);
                        next();
                } catch (error) {
                        if (error instanceof z.ZodError) {
                                const errorMessage: string = error.message;
                                next(
                                        new AppError(
                                                `Invalid query parameters: ${errorMessage}`,
                                                400,
                                        ),
                                );
                        } else {
                                next(
                                        new AppError(
                                                "Invalid query parameters",
                                                400,
                                        ),
                                );
                        }
                }
        };
};
