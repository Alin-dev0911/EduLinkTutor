import mongoose, { type ConnectOptions, MongooseError } from "mongoose";
import config from "./env";
import logger from "./logger";

const MONGO_CONFIG: ConnectOptions = {
        appName: config.MONGO_APP_NAME,
        retryWrites: true,
        w: "majority",
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
};

/**
 * Connects to the MongoDB database using Mongoose.
 * Exits process on failure.
 */
const connectDB = async (): Promise<void> => {
        try {
                await mongoose.connect(config.MONGO_URI, MONGO_CONFIG);
                logger.info("MongoDB Connected");
        } catch (error) {
                if (error instanceof MongooseError) {
                        logger.error("Failed to connect to MongoDB", {
                                error: error.message,
                        });
                } else if (error instanceof Error) {
                        logger.error("Failed to connect to MongoDB", {
                                error: error.message,
                        });
                } else {
                        logger.error("Failed to connect to MongoDB", {
                                error: String(error),
                        });
                }
                process.exit(1);
        }
};

mongoose.connection.on("disconnected", () => {
        logger.warn("MongoDB disconnected");
});

mongoose.connection.on("reconnected", () => {
        logger.warn("MongoDB reconnected");
});

mongoose.connection.on("error", (error: MongooseError) => {
        logger.error("MongoDB connection error", { error });
});

export default connectDB;
