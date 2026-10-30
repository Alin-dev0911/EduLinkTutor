import type { Request, Response } from "express";
import { treeifyError } from "zod";
import { asyncErrorHandler } from "../../../middleware/error.middleware";
import cache from "../../../utils/cache.utils";
import { AppError } from "../../../utils/error.utils";
import { validation } from "../../../utils/validation.utils";
import { User } from "../users/users.model";
import {
        Transaction,
        TransactionType,
        transactionSchemaZ,
        Wallet,
        walletSchemaZ,
} from "./wallets.model";

const MODEL_NAME = "Wallet";
const CACHE_ALL_KEY = `${MODEL_NAME}s`;

// Create wallet for a user
const createWallet = async (req: Request, res: Response): Promise<void> => {
        const parsed = walletSchemaZ.safeParse(req.body);

        if (!parsed.success) {
                res.status(400).json({
                        status: "fail",
                        message: "Validation failed",
                        errors: treeifyError(parsed.error),
                });
                return;
        }

        // Check if user exists
        const user = await User.findById(parsed.data.userId);
        if (!user) {
                throw new AppError("User not found", 404);
        }

        // Check if wallet already exists for this user
        const existingWallet = await Wallet.findOne({
                userId: parsed.data.userId,
        });
        if (existingWallet) {
                throw new AppError("Wallet already exists for this user", 400);
        }

        const created = await Wallet.create(parsed.data);

        res.status(201).json({
                status: "success",
                data: created,
        });
};

// Get all wallets
const readAllWallets = async (_req: Request, res: Response): Promise<void> => {
        const cached = await cache.get(CACHE_ALL_KEY);
        if (cached) {
                res.json({ status: "success", data: JSON.parse(cached) });
                return;
        }

        const items = await Wallet.find().sort({ createdAt: -1 });
        await cache.set(CACHE_ALL_KEY, JSON.stringify(items));

        res.json({ status: "success", data: items });
};

// Get wallet by ID
const readWallet = async (req: Request, res: Response): Promise<void> => {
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

        const item = await Wallet.findById(id);
        if (!item) throw new AppError(`${MODEL_NAME} not found`, 404);

        await cache.set(cacheKey, JSON.stringify(item), 3600);

        res.json({ status: "success", data: item });
};

/**
 * Get my wallet
 * @param req - The request object (must be authenticated)
 * @param res - The response object
 * @returns The response object
 */
const getMyWallet = async (req: Request, res: Response): Promise<void> => {
        const userId = req.user?._id;
        if (!userId) {
                throw new AppError("User ID is required", 400);
        }

        const wallet = await Wallet.findOne({ userId });
        if (!wallet) throw new AppError("Wallet not found", 404);

        res.json({ status: "success", data: wallet });
};

// Get wallet by user ID
const getWalletByUserId = async (
        req: Request,
        res: Response,
): Promise<void> => {
        const { userId } = req.params;

        if (!userId) {
                throw new AppError("User ID is required", 400);
        }

        const cacheKey = `${MODEL_NAME}:user:${userId}`;
        const cached = await cache.get(cacheKey);
        if (cached) {
                res.json({ status: "success", data: JSON.parse(cached) });
                return;
        }

        const wallet = await Wallet.findOne({ userId });
        if (!wallet) throw new AppError("Wallet not found for this user", 404);

        await cache.set(cacheKey, JSON.stringify(wallet), 3600);

        res.json({ status: "success", data: wallet });
};

// Update wallet
const updateWallet = async (req: Request, res: Response): Promise<void> => {
        const { id } = req.params;

        if (!id || !validation.isValidMongoId(id)) {
                throw new AppError("Invalid ID", 400);
        }

        const updateData = walletSchemaZ.safeParse(req.body);

        if (!updateData.success) {
                res.status(400).json({
                        status: "fail",
                        message: "Validation failed",
                        errors: treeifyError(updateData.error),
                });
                return;
        }

        const updated = await Wallet.findByIdAndUpdate(id, updateData.data, {
                new: true,
                runValidators: true,
        });

        if (!updated) throw new AppError(`${MODEL_NAME} not found`, 404);

        await cache.delete(`${MODEL_NAME}:${id}`);
        await cache.delete(CACHE_ALL_KEY);

        res.json({ status: "success", data: updated });
};

// Delete wallet
const removeWallet = async (req: Request, res: Response): Promise<void> => {
        const { id } = req.params;

        if (!id || !validation.isValidMongoId(id)) {
                throw new AppError("Invalid ID", 400);
        }

        const deleted = await Wallet.findByIdAndDelete(id);
        if (!deleted) throw new AppError(`${MODEL_NAME} not found`, 404);

        await cache.delete(`${MODEL_NAME}:${id}`);
        await cache.delete(CACHE_ALL_KEY);

        res.json({
                status: "success",
                message: `${MODEL_NAME} deleted successfully`,
                data: deleted,
        });
};

// Create transaction
const createTransaction = async (
        req: Request,
        res: Response,
): Promise<void> => {
        const parsed = transactionSchemaZ.safeParse(req.body);

        if (!parsed.success) {
                res.status(400).json({
                        status: "fail",
                        message: "Validation failed",
                        errors: treeifyError(parsed.error),
                });
                return;
        }

        // Check if wallet exists
        const wallet = await Wallet.findById(parsed.data.walletId);
        if (!wallet) {
                throw new AppError("Wallet not found", 404);
        }

        // Validate transaction amount
        if (parsed.data.amount <= 0) {
                throw new AppError(
                        "Transaction amount must be greater than 0",
                        400,
                );
        }

        // For withdrawals, check if sufficient balance
        if (parsed.data.type === TransactionType.WITHDRAWAL) {
                if (wallet.balance < parsed.data.amount) {
                        throw new AppError("Insufficient balance", 400);
                }
        }

        const transaction = await Transaction.create(parsed.data);

        // Update wallet balance based on transaction type
        let balanceChange = 0;
        switch (parsed.data.type) {
                case TransactionType.DEPOSIT:
                case TransactionType.BONUS:
                case TransactionType.REFUND:
                        balanceChange = parsed.data.amount;
                        break;
                case TransactionType.WITHDRAWAL:
                case TransactionType.PAYMENT:
                        balanceChange = -parsed.data.amount;
                        break;
        }

        // Update wallet balance
        await Wallet.findByIdAndUpdate(parsed.data.walletId, {
                $inc: { balance: balanceChange },
        });

        // Clear cache
        await cache.delete(`${MODEL_NAME}:${parsed.data.walletId}`);
        await cache.delete(CACHE_ALL_KEY);

        res.status(201).json({
                status: "success",
                data: transaction,
        });
};

// Get transactions for a wallet
const getWalletTransactions = async (
        req: Request,
        res: Response,
): Promise<void> => {
        const { walletId } = req.params;

        if (!walletId || !validation.isValidMongoId(walletId)) {
                throw new AppError("Invalid wallet ID", 400);
        }

        const transactions = await Transaction.find({ walletId })
                .sort({ createdAt: -1 })
                .limit(50);

        res.json({ status: "success", data: transactions });
};

// Get wallet balance
const getWalletBalance = async (req: Request, res: Response): Promise<void> => {
        const { walletId } = req.params;

        if (!walletId || !validation.isValidMongoId(walletId)) {
                throw new AppError("Invalid wallet ID", 400);
        }

        const wallet = await Wallet.findById(walletId);
        if (!wallet) throw new AppError("Wallet not found", 404);

        res.json({
                status: "success",
                data: {
                        balance: wallet.balance,
                        currency: wallet.currency,
                },
        });
};

export default {
        createWallet: asyncErrorHandler(createWallet),
        readAllWallets: asyncErrorHandler(readAllWallets),
        readWallet: asyncErrorHandler(readWallet),
        getWalletByUserId: asyncErrorHandler(getWalletByUserId),
        updateWallet: asyncErrorHandler(updateWallet),
        removeWallet: asyncErrorHandler(removeWallet),
        createTransaction: asyncErrorHandler(createTransaction),
        getWalletTransactions: asyncErrorHandler(getWalletTransactions),
        getWalletBalance: asyncErrorHandler(getWalletBalance),
        getMyWallet: asyncErrorHandler(getMyWallet),
};
