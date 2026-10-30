import fs from "node:fs";
import path from "node:path";
import type { Request } from "express";
import multer, {
        type FileFilterCallback,
        type Multer,
        type StorageEngine,
} from "multer";

const ensureUploadsDir = (): void => {
        const uploadsDir = "uploads";
        if (!fs.existsSync(uploadsDir)) {
                fs.mkdirSync(uploadsDir, { recursive: true });
        }
};

ensureUploadsDir();

const storage: StorageEngine = multer.diskStorage({
        destination: (_req, _file, callback) => {
                const destPath: string = "uploads";
                callback(null, destPath);
        },
        filename: (_req, file, callback) => {
                const ext: string = path.extname(file.originalname);
                const name: string = path.basename(file.originalname, ext);
                const uuid: string = Bun.randomUUIDv7();
                callback(
                        null,
                        `${name.replace(/[^a-zA-Z0-9-_]/g, "")}-${uuid}${ext}`,
                );
        },
});

const fileFilter = (
        _req: Request,
        file: Express.Multer.File,
        callback: FileFilterCallback,
) => {
        if (
                file.mimetype.startsWith("image/") ||
                file.mimetype === "application/pdf"
        ) {
                return callback(null, true);
        }
        callback(null, false);
};

export const upload: Multer = multer({
        storage,
        fileFilter,
        limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});
