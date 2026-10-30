import mongoose from "mongoose";

export const validation = {
        isValidMongoId: (id: string): boolean => {
                return mongoose.Types.ObjectId.isValid(id);
        },
};
