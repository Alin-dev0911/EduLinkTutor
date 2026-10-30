import { RedisClient } from "bun";
import env from "./env";
import logger from "./logger";

/**
 * Initializes the Redis cache connection.
 * Exits process on failure.
 */

// Build Redis connection string from environment variables
const redisUrl = `redis://default:${env.REDIS_PASS}@${env.REDIS_HOST}:${env.REDIS_PORT}`;

const REDIS_CONFIG: Bun.RedisOptions = {
        connectionTimeout: 10000,
        enableOfflineQueue: false,
};

const cacheClient = new RedisClient(redisUrl, REDIS_CONFIG);

cacheClient.onconnect = () => {
        logger.info("Redis connected");
};

cacheClient.onclose = () => {
        logger.warn("Redis disconnected");
};

await cacheClient.connect();

export default cacheClient;
