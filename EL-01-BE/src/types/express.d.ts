import type { UserDocument } from "../api/v1/users/users.model";

declare global {
        namespace Express {
                interface Request {
                        user?: UserDocument & { _id: any };
                }
        }
}
