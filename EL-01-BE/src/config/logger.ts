import path from "node:path";
import {
        createLogger,
        format,
        type Logger,
        transports,
        config as winstonConfig,
} from "winston";
import config from "./env";
import "winston-daily-rotate-file";

const logDir: string = path.join(process.cwd(), "logs");
const errorLogFilePath: string = path.join(logDir, "error.log");
const combinedLogFilePath: string = path.join(logDir, "combined.log");

const consoleFormat = format.combine(
        format.colorize({ all: true }),
        format.timestamp({ format: "YYYY-MM-DD HH:mm:ss.SSS" }),
        format.printf(
                (info) =>
                        `[${info.timestamp}] ${info.level}: ${info.message} ${
                                info.stack ? `\n${info.stack}` : ""
                        }`,
        ),
);

const errorFilter = format((info) => (info.level === "error" ? info : false));
const infoFilter = format((info) => (info.level === "info" ? info : false));

const fileRotateTransport = new transports.DailyRotateFile({
        dirname: logDir,
        filename: "application-%DATE%.log",
        datePattern: "YYYY-MM-DD",
        zippedArchive: true,
        maxSize: "20m",
        maxFiles: "30d",
        createSymlink: true,
        symlinkName: "application-current.log",
});

const logger: Logger = createLogger({
        levels: winstonConfig.syslog.levels,
        level: config.LOG_LEVEL || "info",
        format: format.combine(
                format.errors({ stack: false }),
                format.timestamp({ format: "YYYY-MM-DD HH:mm:ss.SSS" }),
                format.json(),
        ),
        transports: [
                fileRotateTransport,
                new transports.File({
                        filename: errorLogFilePath,
                        level: "error",
                        format: format.combine(errorFilter(), format.json()),
                }),
                new transports.File({
                        filename: combinedLogFilePath,
                        format: format.combine(infoFilter(), format.json()),
                }),
        ],
        exceptionHandlers: [
                new transports.File({
                        filename: path.join(logDir, "exceptions.log"),
                        format: format.combine(
                                format.errors({ stack: true }),
                                format.json(),
                        ),
                }),
        ],
        rejectionHandlers: [
                new transports.File({
                        filename: path.join(logDir, "rejections.log"),
                        format: format.combine(
                                format.errors({ stack: true }),
                                format.json(),
                        ),
                }),
        ],
});

if (config.NODE_ENV !== "production") {
        logger.add(new transports.Console({ format: consoleFormat }));
}

logger.on("data", (info) => {
        // info.service = config.SERVICE_NAME || "unknown-service";
        info.environment = config.NODE_ENV || "development";
});

process.on("uncaughtException", (error) => {
        logger.emerg(`Uncaught Exception: ${error.message}`, {
                stack: error.stack,
        });
        process.exit(1);
});

process.on("unhandledRejection", (reason: Error) => {
        logger.emerg(`Unhandled Rejection: ${reason.message || reason}`, {
                stack: reason.stack,
        });
});

export default logger;
