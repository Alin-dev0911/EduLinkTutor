import type { NextFunction, Request, Response } from "express";
import { Role, User, type UserDocument } from "../api/v1/users/users.model";
import { verifyToken } from "../utils/jwt.utils";

export const authenticateToken = async (
        req: Request,
        res: Response,
        next: NextFunction,
): Promise<void> => {
        const authHeader = req.headers.authorization;
        const token = authHeader?.split(" ")[1];

        if (!token) {
                res.status(401).json({ error: "Access token required" });
                return;
        }

        try {
                const decoded = verifyToken(token) as { id: string };
                const user = await User.findById(decoded.id);

                if (!user) {
                        res.status(401).json({ error: "Invalid token" });
                        return;
                }

                req.user = user;
                next();
        } catch (_err) {
                res.status(403).json({ error: "Unauthorized" });
                return;
        }
};

export const requireAdmin = async (
        req: Request,
        res: Response,
        next: NextFunction,
): Promise<void> => {
        if (!req.user) {
                res.status(401).json({ error: "Authentication required" });
                return;
        }

        const user = req.user as UserDocument;
        if (
                user.typeAccount !== Role.ADMIN &&
                user.typeAccount !== Role.SPADMIN
        ) {
                res.status(403).json({ error: "Admin access required" });
                return;
        }

        next();
};

export const requireSPAdmin = async (
        req: Request,
        res: Response,
        next: NextFunction,
): Promise<void> => {
        if (!req.user) {
                res.status(401).json({ error: "Authentication required" });
                return;
        }

        const user = req.user as UserDocument;
        if (user.typeAccount !== Role.SPADMIN) {
                res.status(403).json({ error: "Super Admin access required" });
                return;
        }

        next();
};

export const requirePermission = (requiredPermission: string) => {
        return async (
                req: Request,
                res: Response,
                next: NextFunction,
        ): Promise<void> => {
                if (!req.user) {
                        res.status(401).json({
                                error: "Authentication required",
                        });
                        return;
                }

                const user = req.user as UserDocument;

                // SPADMIN has all permissions
                if (user.typeAccount === Role.SPADMIN) {
                        return next();
                }

                // ADMIN needs specific permission
                if (user.typeAccount === Role.ADMIN) {
                        if (
                                user.permissions &&
                                user.permissions.includes(requiredPermission)
                        ) {
                                return next();
                        }
                        res.status(403).json({
                                error: `Permission '${requiredPermission}' required`,
                        });
                        return;
                }

                res.status(403).json({ error: "Insufficient permissions" });
                return;
        };
};

export const requireAnyPermission = (requiredPermissions: string[]) => {
        return async (
                req: Request,
                res: Response,
                next: NextFunction,
        ): Promise<void> => {
                if (!req.user) {
                        res.status(401).json({
                                error: "Authentication required",
                        });
                        return;
                }

                const user = req.user as UserDocument;

                // SPADMIN has all permissions
                if (user.typeAccount === Role.SPADMIN) {
                        return next();
                }

                // ADMIN needs at least one of the required permissions
                if (user.typeAccount === Role.ADMIN) {
                        if (
                                user.permissions &&
                                user.permissions.some((permission) =>
                                        requiredPermissions.includes(
                                                permission,
                                        ),
                                )
                        ) {
                                return next();
                        }
                        res.status(403).json({
                                error: `At least one of these permissions required: ${requiredPermissions.join(", ")}`,
                        });
                        return;
                }

                res.status(403).json({ error: "Insufficient permissions" });
                return;
        };
};

export const optionalAuth = async (
        req: Request,
        _res: Response,
        next: NextFunction,
): Promise<void> => {
        const authHeader = req.headers.authorization;
        const token = authHeader?.split(" ")[1];

        if (!token) {
                next();
                return;
        }

        try {
                const decoded = verifyToken(token) as { id: string };
                const user = await User.findById(decoded.id);

                if (user) {
                        req.user = user;
                }

                next();
        } catch (_err) {
                next();
        }
};
