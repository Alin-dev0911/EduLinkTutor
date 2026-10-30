import { z } from "zod";

const ENVIRONMENT_MODES = {
        DEV: "development",
        PROD: "production",
        TEST: "test",
};

const schema = z.object({
        HOSTNAME: z.string(),
        MONGO_APP_NAME: z.string(),
        MONGO_URI: z.url(),
        NODE_ENV: z.enum(ENVIRONMENT_MODES).default(ENVIRONMENT_MODES.DEV),
        PORT: z.string().transform(Number).default(3000),
        REDIS_HOST: z.string(),
        REDIS_PORT: z.string().transform(Number).default(6379),
        REDIS_PASS: z.string().optional(),
        ALLOWED_ORIGINS: z.string().optional(),
        JWT_SECRET: z.string(),
        SENTRY_DSN: z.string().optional(),
        LOG_LEVEL: z.string(),
        GOOGLE_CLIENT_ID: z.string().optional(),
        GOOGLE_CLIENT_SECRET: z.string().optional(),
        GOOGLE_CALLBACK_URL: z.string().optional(),
});

const config = schema.parse(process.env);

export default config;
export type Config = z.infer<typeof schema>;
