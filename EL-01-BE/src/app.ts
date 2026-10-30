import path from "node:path";
import compression from "compression";
import cors from "cors";
import express, {
        type Express,
        type NextFunction,
        type Request,
        type Response,
} from "express";
import helmet from "helmet";
import routes from "./api/v1";
import config from "./config/env";
import logger from "./config/logger";
import passport from "./config/passport";
import {
        globalErrorHandler,
        notFoundHandler,
} from "./middleware/error.middleware";
import { generalRateLimit } from "./middleware/rateLimit.middleware";

const app: Express = express();

app.use(
        helmet({
                contentSecurityPolicy: {
                        directives: {
                                defaultSrc: ["'self'"],
                                styleSrc: ["'self'", "'unsafe-inline'"],
                                scriptSrc: ["'self'"],
                                imgSrc: ["'self'", "data:", "https:"],
                        },
                },
        }),
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

app.use(compression({ threshold: 1024 }));

app.use(
        cors({
                origin:
                        config.NODE_ENV === "production"
                                ? config.ALLOWED_ORIGINS?.split(",") || []
                                : true,
                credentials: true,
                methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
                allowedHeaders: ["Content-Type", "Authorization"],
        }),
);

// Initialize Passport
app.use(passport.initialize());

app.use(generalRateLimit);

app.use("/uploads", express.static(path.resolve(__dirname, "../uploads")));

app.get("/health", (_req: Request, res: Response) => {
        res.status(200).json({
                status: "ok",
                timestamp: new Date().toISOString(),
                uptime: process.uptime(),
                environment: config.NODE_ENV,
        });
});

app.use((req: Request, res: Response, next: NextFunction) => {
        const start = Date.now();
        res.on("finish", () => {
                const duration = Date.now() - start;
                logger.info(
                        `${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`,
                );
        });
        next();
});

app.use("/api/v1", routes);

app.use(notFoundHandler);

app.use(globalErrorHandler);

export default app;
