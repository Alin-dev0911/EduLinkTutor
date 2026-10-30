import mongoose from "mongoose";
import { z } from "zod";

enum typeOfRoom {
        STUDIO = "STUDIO",
        ONE_BEDROOM = "ONE_BEDROOM",
        TWO_BEDROOM = "TWO_BEDROOM",
        DUPLEX = "DUPLEX",
        OTHER = "OTHER",
        GROUND_FLOOR = "GROUND_FLOOR",
}

enum typeOfUtility {
        AIR_CONDITIONER = "AIR_CONDITIONER",
        WIFI = "WIFI",
        KITCHEN = "KITCHEN",
        BALCONY = "BALCONY",
        FURNITURE = "FURNITURE",
        PARKING = "PARKING",
        GYM = "GYM",
}

export const roomSchemaZ = z.object({
        name: z.string(),
        typeOfRoom: z.enum(typeOfRoom),
        price: z.number(),
        pricePerMeter: z.number(),
        departmentId: z.instanceof(mongoose.Types.ObjectId),
        floor: z.number(),
        acreage: z.number(),
        utilities: z.array(z.enum(typeOfUtility)),
        description: z.string(),
        image: z.string(),
        block: z.string(),
});

export type RoomInput = z.infer<typeof roomSchemaZ>;

export interface RoomDocument extends mongoose.Document, RoomInput {
        name: string;
        typeOfRoom: typeOfRoom;
        price: number;
        pricePerMeter: number;
        departmentId: mongoose.Types.ObjectId;
        floor: number;
        acreage: number;
        utilities: typeOfUtility[];
        image: string;
        description: string;
        block: string;
}

const roomSchema = new mongoose.Schema<RoomDocument>(
        {
                name: { type: String, required: true },
                typeOfRoom: {
                        type: String,
                        enum: Object.values(typeOfRoom),
                        required: true,
                },
                price: { type: Number, required: true },
                pricePerMeter: { type: Number, required: true },
                departmentId: {
                        type: mongoose.Schema.Types.ObjectId,
                        ref: "Department",
                        required: true,
                },
                floor: { type: Number, required: true },
                acreage: { type: Number, required: true },
                utilities: {
                        type: [String],
                        enum: Object.values(typeOfUtility),
                },
                image: { type: String, required: true },
                description: { type: String, required: true },
                block: { type: String, required: true },
        },
        { timestamps: true },
);

export const Room = mongoose.model<RoomDocument>("Room", roomSchema);
