import type { Request, Response } from "express";
import { treeifyError } from "zod";
import { asyncErrorHandler } from "../../../middleware/error.middleware";
import cache from "../../../utils/cache.utils";
import { AppError } from "../../../utils/error.utils";
import { validation } from "../../../utils/validation.utils";
import { Form, formSchemaZ } from "./forms.model";

const MODEL_NAME = "Form";
const CACHE_ALL_KEY = `${MODEL_NAME}s`;

const create = async (req: Request, res: Response): Promise<void> => {
        const parsed = formSchemaZ.safeParse(req.body);

        if (!parsed.success) {
                res.status(400).json({
                        status: "fail",
                        message: "Validation failed",
                        errors: treeifyError(parsed.error),
                });
                return;
        }

        const created = await Form.create(parsed.data);

        res.status(201).json({
                status: "success",
                data: created,
        });
};

const readAll = async (_req: Request, res: Response): Promise<void> => {
        const cached = await cache.get(CACHE_ALL_KEY);
        if (cached) {
                res.json({ status: "success", data: JSON.parse(cached) });
                return;
        }

        const items = await Form.find().sort({ createdAt: -1 });
        await cache.set(CACHE_ALL_KEY, JSON.stringify(items));

        res.json({ status: "success", data: items });
};

const read = async (req: Request, res: Response): Promise<void> => {
        const { id } = req.params;

        if (!id || !validation.isValidMongoId(id)) {
                throw new AppError("Invalid ID", 400);
        }

        const cacheKey = `${MODEL_NAME}:${id}`;
        const cached = await cache.get(cacheKey);
        if (cached) {
                res.json({ status: "success", data: JSON.parse(cached) });
                return;
        }

        const item = await Form.findById(id);
        if (!item) throw new AppError(`${MODEL_NAME} not found`, 404);

        await cache.set(cacheKey, JSON.stringify(item), 3600);

        res.json({ status: "success", data: item });
};

const update = async (req: Request, res: Response): Promise<void> => {
        const { id } = req.params;

        if (!id || !validation.isValidMongoId(id)) {
                throw new AppError("Invalid ID", 400);
        }

        const updateData = formSchemaZ.safeParse(req.body);

        if (!updateData.success) {
                res.status(400).json({
                        status: "fail",
                        message: "Validation failed",
                        errors: treeifyError(updateData.error),
                });
                return;
        }

        const updated = await Form.findByIdAndUpdate(id, updateData.data, {
                new: true,
                runValidators: true,
        });

        if (!updated) throw new AppError(`${MODEL_NAME} not found`, 404);

        await cache.delete(`${MODEL_NAME}:${id}`);
        await cache.delete(CACHE_ALL_KEY);

        res.json({ status: "success", data: updated });
};

const remove = async (req: Request, res: Response): Promise<void> => {
        const { id } = req.params;

        if (!id || !validation.isValidMongoId(id)) {
                throw new AppError("Invalid ID", 400);
        }

        const deleted = await Form.findByIdAndDelete(id);
        if (!deleted) throw new AppError(`${MODEL_NAME} not found`, 404);

        await cache.delete(`${MODEL_NAME}:${id}`);
        await cache.delete(CACHE_ALL_KEY);

        res.json({
                status: "success",
                message: `${MODEL_NAME} deleted successfully`,
                data: deleted,
        });
};

export default {
        create: asyncErrorHandler(create),
        readAll: asyncErrorHandler(readAll),
        read: asyncErrorHandler(read),
        update: asyncErrorHandler(update),
        remove: asyncErrorHandler(remove),
};
