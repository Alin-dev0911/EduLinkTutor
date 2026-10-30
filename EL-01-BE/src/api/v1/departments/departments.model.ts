import mongoose from "mongoose";
import { z } from "zod";

export enum TypeOfDepartment {
        APARTMENT = "APARTMENT",
        OFFICE = "OFFICE",
        MIXED = "MIXED",
        SERVICE = "SERVICE",
        OTHER = "OTHER",
}

export enum Utilities {
        ELEVATOR = "ELEVATOR",
        GYM = "GYM",
        PARKING = "PARKING",
        POOL = "POOL",
        SECURITY = "SECURITY",
        LAUNDRY = "LAUNDRY",
        OTHER = "OTHER",
}

export const departmentSchemaZ = z.object({
        name: z.string(),
        id: z.string(),
        address: z.string(),
        noFloor: z.number(),
        noRoomEachFloor: z.number(),
        noRoom: z.number(),
        yearContruction: z.number(),
        typeOfDepartment: z.enum(TypeOfDepartment),
        utilities: z.array(z.enum(Utilities)),
        image: z.string(),
        description: z.string(),
        district: z.string(),
});

export type DepartmentInput = z.infer<typeof departmentSchemaZ>;

export interface DepartmentDocument extends mongoose.Document, DepartmentInput {
        name: string;
        id: string;
        address: string;
        noFloor: number;
        noRoomEachFloor: number;
        noRoom: number;
        yearContruction: number;
        typeOfDepartment: TypeOfDepartment;
        utilities: Utilities[];
        image: string;
        description: string;
        district: string;
}

const departmentSchema = new mongoose.Schema<DepartmentDocument>(
        {
                name: { type: String, required: true, unique: true },
                id: { type: String, required: true, unique: true },
                address: { type: String, required: true },
                noFloor: { type: Number, required: true },
                noRoomEachFloor: { type: Number },
                noRoom: { type: Number },
                yearContruction: { type: Number },
                typeOfDepartment: {
                        type: String,
                        enum: Object.values(TypeOfDepartment),
                },
                utilities: {
                        type: [String],
                        enum: Object.values(Utilities),
                },
                image: { type: String },
                description: { type: String },
                district: { type: String },
        },
        { timestamps: true },
);

export const Department = mongoose.model<DepartmentDocument>(
        "Department",
        departmentSchema,
);
