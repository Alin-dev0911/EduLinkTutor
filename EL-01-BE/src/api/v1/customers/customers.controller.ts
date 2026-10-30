import type { Request, Response } from "express";
import { treeifyError } from "zod";
import { asyncErrorHandler } from "../../../middleware/error.middleware";
import cache from "../../../utils/cache.utils";
import { AppError } from "../../../utils/error.utils";
import { validation } from "../../../utils/validation.utils";
import { Customer, schemaZ } from "./customers.model";

const create = async (req: Request, res: Response): Promise<void> => {
        const result = schemaZ.safeParse(req.body);
        if (!result.success) {
                res.status(400).json({
                        status: "fail",
                        message: "Validation failed",
                        errors: treeifyError(result.error),
                });
                return; // Add missing return statement
        }

        if (!result.data) {
                throw new AppError("Invalid request", 400);
        }

        const { name, email, phone } = result.data;

        const customer = await Customer.create({ name, email, phone });

        res.status(201).json({
                status: "success",
                data: customer,
        });
};

const readAll = async (_req: Request, res: Response): Promise<void> => {
        const cacheKey = "Customers";
        const cachedCustomers: string = await cache.get(cacheKey);

        if (cachedCustomers) {
                res.json({
                        status: "success",
                        data: JSON.parse(cachedCustomers), // Parse the cached string
                });
                return;
        }

        const customers = await Customer.find().sort({ createdAt: -1 });
        await cache.set(cacheKey, JSON.stringify(customers) || "");

        res.json({
                status: "success",
                data: customers,
                count: customers.length,
        });
};

const read = async (req: Request, res: Response): Promise<void> => {
        const { id } = req.params;

        if (!id || !validation.isValidMongoId(id)) {
                throw new AppError("Invalid ID", 400);
        }

        const cacheKey = `Customer:${id}`;
        const cachedCustomer: string = await cache.get(cacheKey);

        if (cachedCustomer) {
                res.json({
                        status: "success",
                        data: JSON.parse(cachedCustomer), // Parse the cached string
                });
                return;
        }

        const customer = await Customer.findById(id);
        if (!customer) {
                throw new AppError("Customer not found", 404);
        }

        await cache.set(cacheKey, JSON.stringify(customer) || "", 3600);

        res.json({
                status: "success",
                data: customer,
        });
};

const update = async (req: Request, res: Response): Promise<void> => {
        const { id } = req.params;

        if (!id || !validation.isValidMongoId(id)) {
                throw new AppError("Invalid customer ID", 400);
        }

        const updateData = schemaZ.parse(req.body);

        const customer = await Customer.findByIdAndUpdate(id, updateData, {
                new: true,
                runValidators: true,
        });

        if (!customer) {
                throw new AppError("Customer not found", 404);
        }

        await cache.delete(`Customer:${id}`);
        await cache.delete("Customers");

        res.json({
                status: "success",
                data: customer,
        });
};

const remove = async (req: Request, res: Response): Promise<void> => {
        const { id } = req.params;

        if (!id || !validation.isValidMongoId(id)) {
                throw new AppError("Invalid Customer ID", 400);
        }

        const customer = await Customer.findByIdAndDelete(id);
        if (!customer) {
                throw new AppError("Customer not found", 404);
        }

        await cache.delete(`Customer:${id}`);
        await cache.delete("Customers");

        res.json({
                status: "success",
                data: customer,
                message: "Customer deleted successfully",
        });
};

// Remove the problematic removeAll function that references undefined imports
// const removeAll = async (_req: Request, res: Response): Promise<void> => {
//         // Get all jobs to delete their files
//         const jobs = await PrintJob.find({});
//
//         // Delete all uploaded files
//         for (const job of jobs) {
//                 if (job.fileName) {
//                         await deleteUploadedFile(job.fileName);
//                 }
//         }
//
//         await PrintJob.deleteMany({});
//         await cache.delete("PrintJobs");
//
//         res.json({
//                 status: "success",
//                 message: "All print jobs and files deleted successfully",
//         });
// };

export default {
        create: asyncErrorHandler(create),
        readAll: asyncErrorHandler(readAll),
        read: asyncErrorHandler(read),
        update: asyncErrorHandler(update),
        remove: asyncErrorHandler(remove),
        // removeAll: asyncErrorHandler(removeAll), // Comment out the problematic function
};
