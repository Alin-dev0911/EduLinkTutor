import mongoose from "mongoose";
import { z } from "zod";

enum TransactionType {
        DEPOSIT = "DEPOSIT",
        WITHDRAWAL = "WITHDRAWAL",
        PAYMENT = "PAYMENT",
        REFUND = "REFUND",
        BONUS = "BONUS",
}

enum TransactionStatus {
        PENDING = "PENDING",
        COMPLETED = "COMPLETED",
        FAILED = "FAILED",
        CANCELLED = "CANCELLED",
}

export const walletSchemaZ = z.object({
        userId: z.string(),
        balance: z.number().min(0).default(0),
        currency: z.string().default("VND"),
        isActive: z.boolean().default(true),
});

export const transactionSchemaZ = z.object({
        walletId: z.string(),
        amount: z.number(),
        type: z.enum(Object.values(TransactionType)),
        description: z.string().optional(),
        status: z
                .enum(Object.values(TransactionStatus))
                .default(TransactionStatus.PENDING),
        referenceId: z.string().optional(),
});

export type WalletInput = z.infer<typeof walletSchemaZ>;
export type TransactionInput = z.infer<typeof transactionSchemaZ>;

export interface WalletDocument extends mongoose.Document, WalletInput {
        userId: string;
        balance: number;
        currency: string;
        isActive: boolean;
        createdAt: Date;
        updatedAt: Date;
}

export interface TransactionDocument
        extends mongoose.Document,
                TransactionInput {
        walletId: string;
        amount: number;
        type: TransactionType;
        description?: string;
        status: TransactionStatus;
        referenceId?: string;
        createdAt: Date;
        updatedAt: Date;
}

const walletSchema = new mongoose.Schema<WalletDocument>(
        {
                userId: {
                        type: String,
                        required: true,
                        unique: true,
                        ref: "User",
                },
                balance: {
                        type: Number,
                        required: true,
                        default: 0,
                        min: 0,
                },
                currency: {
                        type: String,
                        required: true,
                        default: "VND",
                },
                isActive: {
                        type: Boolean,
                        required: true,
                        default: true,
                },
        },
        { timestamps: true },
);

const transactionSchema = new mongoose.Schema<TransactionDocument>(
        {
                walletId: {
                        type: String,
                        required: true,
                        ref: "Wallet",
                },
                amount: {
                        type: Number,
                        required: true,
                },
                type: {
                        type: String,
                        enum: Object.values(TransactionType),
                        required: true,
                },
                description: {
                        type: String,
                        required: false,
                },
                status: {
                        type: String,
                        enum: Object.values(TransactionStatus),
                        required: true,
                        default: TransactionStatus.PENDING,
                },
                referenceId: {
                        type: String,
                        required: false,
                },
        },
        { timestamps: true },
);

// Index for better query performance
// walletSchema.index({ userId: 1 });
// transactionSchema.index({ walletId: 1 });
// transactionSchema.index({ createdAt: -1 });

export const Wallet = mongoose.model<WalletDocument>("Wallet", walletSchema);
export const Transaction = mongoose.model<TransactionDocument>(
        "Transaction",
        transactionSchema,
);

export { TransactionType, TransactionStatus };
