import type { Server } from "node:http";
import mongoose from "mongoose";
import app from "./app";
import cacheClient from "./config/cache";
import connectDB from "./config/database";
import config from "./config/env";
import logger from "./config/logger";

const PORT = config.PORT;
const HOSTNAME = config.HOSTNAME;

let server: Server;
let isShuttingDown: boolean = false;

/**
 * Logs errors to the logger, similar to bash err() function.
 * @param message - Error message
 * @param error - Optional error object
 */
const logError = (message: string, error?: unknown): void => {
        if (error instanceof Error) {
                logger.error(`${message} ${error.name}: ${error.message}`);
        } else if (error) {
                logger.error(`${message} ${String(error)}`);
        } else {
                logger.error(`${message}`);
        }
};

/**
 * Starts the HTTP server.
 * Exits process on failure.
 */
const startServer = async (): Promise<void> => {
        try {
                server = app.listen(PORT, async () => {
                        logger.info(
                                `Server running in ${config.NODE_ENV} mode on http://${HOSTNAME}:${PORT}`,
                        );
                        await connectDB();
                        logger.info(
                                `Health check available at http://${HOSTNAME}:${PORT}/health`,
                        );
                });
        } catch (error) {
                logError("Failed to start server", error);
                process.exit(1);
        }
};

/**
 * Gracefully shuts down the server and all connections.
 * Exits process after shutdown.
 */
const exitHandler = async (): Promise<void> => {
        if (isShuttingDown) {
                return;
        }
        isShuttingDown = true;

        try {
                cacheClient.close();
        } catch (error) {
                logger.error("Error closing Redis connection", error);
        }

        try {
                await mongoose.connection.close();
        } catch (error) {
                logger.error("Error closing MongoDB connection", error);
        }

        if (server) {
                await new Promise((resolve) => server.close(resolve));
                logger.info("Server closed");
        }

        process.exit(0);
};

/**
 * Handles unexpected errors (uncaught exceptions, unhandled rejections).
 * @param error - The error object
 */
const unexpectedErrorHandler = (error: Error): void => {
        if (error.name) {
                logError(`${error.name}: ${error.message}`);
        } else {
                logError("Unexpected error", error);
        }
};

process.on("uncaughtException", unexpectedErrorHandler);
process.on("unhandledRejection", unexpectedErrorHandler);

process.removeAllListeners("SIGTERM");
process.removeAllListeners("SIGINT");

process.on("SIGTERM", async () => {
        logger.info("SIGTERM signal received");
        await exitHandler();
});

process.on("SIGINT", async () => {
        logger.info("SIGINT signal received");
        await exitHandler();
});

startServer().catch((error) => {
        logError("Failed to start application", error);
        process.exit(1);
});
