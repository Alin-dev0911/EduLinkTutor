import mongoose from "mongoose";
import { z } from "zod";

enum learningPackage {
        IELTS = "IELTS",
        UNIVERSITY_PREPARATION = "UNIVERSITY_PREPARATION",
        PROGRAMMING = "PROGRAMMING",
        FOREIGN_LANGUAGE = "FOREIGN_LANGUAGE",
        DESIGN = "DESIGN",
        CAP_1_2 = "CAP_1_2",
}

enum typeOfForm {
        ADVICE = "ADVICE",
        COMPLAINT = "COMPLAINT",
        OTHER = "OTHER",
}

export const formSchemaZ = z.object({
        name: z.string(),
        email: z.email(),
        phone: z.string(),
        message: z.string(),
        service: z.array(z.enum(learningPackage)),
        typeOfForm: z.enum(typeOfForm),
});

export type FormInput = z.infer<typeof formSchemaZ>;

export interface FormDocument extends mongoose.Document, FormInput {
        name: string;
        email: string;
        phone: string;
        message: string;
        service: learningPackage[];
        typeOfForm: typeOfForm;
}

const formSchema = new mongoose.Schema<FormDocument>(
        {
                name: { type: String, required: true },
                email: { type: String, required: true },
                phone: { type: String, required: true },
                message: { type: String, required: true },
                service: {
                        type: [String],
                        enum: Object.values(learningPackage),
                        required: true,
                },
                typeOfForm: {
                        type: String,
                        enum: Object.values(typeOfForm),
                        required: true,
                },
        },
        { timestamps: true },
);

export const Form = mongoose.model<FormInput>("Form", formSchema);
