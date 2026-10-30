import mongoose from "mongoose";
import { z } from "zod";

// const _contractStatus = ["dealing", "viewHome", "signed"] as string[];

type CustomerDocument = mongoose.Document & {
        name: string;
        phone: string;
        email: string;
        birthday: Date;
        role: string;
        budget: number;

        // TODO: reference to Home model
        interestedHome: string;
        source: string;
        lastContactedAt: Date;

        address: string;
        note: string;

        isSignedContract: boolean;
};

const customerSchema = new mongoose.Schema<CustomerDocument>(
        {
                name: { type: String, required: true },
                phone: { type: String, required: true },
                email: { type: String, required: false },
                birthday: { type: Date, required: false },
                role: { type: String, required: false },
                budget: { type: Number, required: false },

                // TODO: reference to Home model
                interestedHome: { type: String, required: false },
                source: { type: String, required: false },
                lastContactedAt: { type: Date, required: false },

                address: { type: String, required: false },
                note: { type: String, required: false },

                isSignedContract: {
                        type: Boolean,
                        required: false,
                        default: false,
                },
        },
        {
                timestamps: true,
        },
);

const Customer = mongoose.model<CustomerDocument>("Customer", customerSchema);

const schemaZ = z.object({
        name: z.string(),
        phone: z.string(),
        email: z.email().optional(),
        birthday: z.date().optional(),
        role: z.string().optional(),
        budget: z.number().min(0).optional(),

        // TODO: reference to Home model
        interestedHome: z.string().optional(),
        source: z.string().optional(),
        lastContactedAt: z.date().optional(),

        address: z.string().optional(),
        note: z.string().optional(),

        isSignedContract: z.boolean().optional(),
});

type CustomerInput = z.infer<typeof schemaZ>;

export { Customer, schemaZ, type CustomerInput };
