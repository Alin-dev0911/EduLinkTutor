import type { Document } from "mongoose";
import cacheClient from "../config/cache";
import logger from "../config/logger";

const cache = {
        /** Find all keys matching the given pattern */
        keys: async (pattern: string): Promise<string[]> => {
                try {
                        return await cacheClient.keys(pattern);
                } catch (err) {
                        logger.error(`Error getting keys from cache: ${err}`);
                        return [];
                }
        },

        /** Get the value of a key */
        get: async (key: string): Promise<string> => {
                try {
                        const data = await cacheClient.get(key);
                        return data ? JSON.parse(data) : "";
                } catch (err) {
                        logger.error(`Error getting from cache: ${err}`);
                        return "";
                }
        },

        /** Set the string value of a key */
        set: async (
                key: string,
                value:
                        | Buffer
                        | number
                        | Document
                        | string
                        | ArrayBufferView
                        | Blob,
                duration: number = 3600,
        ) => {
                try {
                        const serializedValue = JSON.stringify(value);
                        await cacheClient.set(
                                key,
                                serializedValue,
                                "EX",
                                duration,
                        );
                } catch (err) {
                        logger.error(`Error setting cache: ${err}`);
                }
        },

        /** Set multiple keys in batch */
        batchSet: async (
                items: {
                        key: string;
                        value: string | Buffer | number | Document;
                        duration?: number;
                }[],
        ) => {
                try {
                        const promises = items.map(
                                ({ key, value, duration = 3600 }) =>
                                        cacheClient.set(
                                                key,
                                                JSON.stringify(value),
                                                "EX",
                                                duration,
                                        ),
                        );
                        await Promise.all(promises);
                } catch (err) {
                        logger.error(`Error in batchSet: ${err}`);
                }
        },

        /** Delete a key */
        delete: async (key: string) => {
                try {
                        await cacheClient.del(key);
                } catch (err) {
                        logger.error(`Error deleting cache: ${err}`);
                }
        },

        /** Determine if a key exists */
        exists: async (key: string): Promise<boolean> => {
                try {
                        const exists: boolean = await cacheClient.exists(key);
                        return exists;
                } catch (err) {
                        logger.error(`Error checking cache existence: ${err}`);
                        return false;
                }
        },
};

export default cache;
