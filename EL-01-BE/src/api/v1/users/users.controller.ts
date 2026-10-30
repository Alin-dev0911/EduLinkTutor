import type { Request, Response } from "express";
import mongoose from "mongoose";
import logger from "../../../config/logger";
import { asyncErrorHandler } from "../../../middleware/error.middleware";
import cache from "../../../utils/cache.utils";
import { generateToken } from "../../../utils/jwt.utils";
import { validation } from "../../../utils/validation.utils";
import { Wallet } from "../wallet/wallets.model";
import {
        adminCreateUserSchema,
        getAdminCount,
        isAdminLimitReached,
        Role,
        User,
        userRegisterSchema,
} from "./users.model";

const CACHE_KEYS = {
        ALL_USERS: "users:all",
        USER_BY_ID: (id: string) => `users:${id}`,
        ADMIN_COUNT: "users:admin:count",
        ADMIN_LIMIT: "users:admin:limit",
} as const;

const CACHE_DURATIONS = {
        ALL_USERS: 300, // 5 minutes
        USER_BY_ID: 600, // 10 minutes
        ADMIN_COUNT: 60, // 1 minute
} as const;

const invalidateUserCache = async (userId?: string) => {
        try {
                await cache.delete(CACHE_KEYS.ALL_USERS);
                if (userId) {
                        await cache.delete(CACHE_KEYS.USER_BY_ID(userId));
                }
                await cache.delete(CACHE_KEYS.ADMIN_COUNT);
                await cache.delete(CACHE_KEYS.ADMIN_LIMIT);
        } catch (error) {
                logger.error(`Cache invalidation error: ${error}`);
        }
};

/**
 * Register a new user
 * @param req - Express request object
 * @param res - Express response object
 * @returns Response with user data and JWT token
 */
const register = async (req: Request, res: Response) => {
        try {
                // Validate request body
                const parsed = userRegisterSchema.safeParse(req.body);
                if (!parsed.success) {
                        // Log all validation errors for debugging - extract only the issues array
                        const validationIssues = parsed.error.issues;
                        // logger.error(
                        //         `Validation errors: ${JSON.stringify(validationIssues, null, 4)}`,
                        // );
                        for (const issue of validationIssues) {
                                const issueMessage = issue.message;
                                const issuePath = issue.path.join(".");
                                const issueCode = issue.code;
                                // log as json
                                logger.error(
                                        JSON.stringify(
                                                {
                                                        code: issueCode,
                                                        path: issuePath,
                                                        message: issueMessage,
                                                },
                                                null,
                                                8,
                                        ),
                                );
                        }

                        // Return detailed validation errors
                        const validationErrors = validationIssues.map(
                                (issue) => ({
                                        field: issue.path.join("."),
                                        message: issue.message,
                                        code: issue.code,
                                }),
                        );

                        return res.status(400).json({
                                status: "error",
                                error: "Validation failed",
                                details: validationErrors,
                        });
                }

                const { name, email } = parsed.data;

                // Check for existing user
                const existing = await User.findOne({
                        $or: [{ name }, { email }],
                });
                if (existing) {
                        return res.status(409).json({
                                status: "error",
                                error: "Name or email already exists",
                        });
                }

                // Create and save new user
                const user = new User(parsed.data);
                await user.save();

                // Create wallet for the user
                try {
                        const userId = user?._id?.toString();
                        await Wallet.create({
                                userId,
                                balance: 0,
                                currency: "VND",
                                isActive: true,
                        });
                        logger.info(`Wallet created for user: ${userId}`);
                } catch (walletError) {
                        logger.error(
                                `Failed to create wallet for user ${user?._id?.toString()}: ${walletError}`,
                        );
                }

                // Invalidate cache
                await invalidateUserCache();

                // Send success response
                return res.status(201).json({
                        status: "success",
                        user: {
                                id: user._id,
                                name,
                                email,
                                typeAccount: user.typeAccount,
                        },
                });
        } catch (error) {
                logger.error(
                        `Registration error: ${error instanceof Error ? error.message : "Unknown error"}`,
                );
                return res.status(500).json({
                        status: "error",
                        error: "Internal server error",
                });
        }
};

/**
 * Login a user
 * @param req - The request object
 * @param res - The response object
 * @returns The response object
 */
const login = async (req: Request, res: Response) => {
        const { email, password } = req.body;

        if (!email || !password) {
                return res.status(400).json({
                        error: "Username and password are required",
                });
        }

        try {
                const user = await User.findOne({ email });

                if (!user) {
                        return res.status(401).json({
                                error: "Invalid credentials",
                        });
                }

                const isValid = await user.comparePassword(password);

                if (!isValid) {
                        return res.status(401).json({
                                error: "Invalid credentials",
                        });
                }

                const token = generateToken({
                        id: user._id as mongoose.Types.ObjectId,
                        name: user.name,
                        email: user.email,
                        phone: user.phone,
                        typeAccount: user.typeAccount,
                        sessionId: "",
                });

                await User.updateOne(
                        { _id: user._id },
                        { lastLogin: new Date() },
                );

                return res.json({
                        status: "success",
                        user: {
                                name: user.name,
                                email: user.email,
                                role: user.typeAccount,
                        },
                        token,
                });
        } catch (_err) {
                logger.error(
                        `Login error: ${_err instanceof Error ? _err.message : "Unknown error"}`,
                );
                logger.error(
                        `Login error stack: ${_err instanceof Error ? _err.stack : "No stack trace"}`,
                );
                return res.status(500).json({
                        error: "Internal server error",
                });
        }
};

/**
 * Logout a user (client-side token removal)
 * @param req - The request object
 * @param res - The response object
 * @returns The response object
 */
const logout = (_req: Request, res: Response) => {
        res.status(200).json({
                status: "success",
                message: "Logged out successfully",
        });
};

/**
 * Admin creates a new user
 * @param req - The request object
 * @param res - The response object
 * @returns The response object
 */
const createUser = async (req: Request, res: Response) => {
        try {
                // Validate request body
                const parsed = adminCreateUserSchema.safeParse(req.body);
                if (!parsed.success) {
                        // Log all validation errors for debugging - extract only the issues array
                        const validationIssues = parsed.error.issues;
                        logger.error(
                                `Admin create user validation errors: ${JSON.stringify(validationIssues, null, 4)}`,
                        );

                        // Return detailed validation errors
                        const validationErrors = validationIssues.map(
                                (issue) => ({
                                        field: issue.path.join("."),
                                        message: issue.message,
                                        code: issue.code,
                                }),
                        );

                        return res.status(400).json({
                                status: "error",
                                error: "Validation failed",
                                details: validationErrors,
                        });
                }

                const userData = parsed.data;

                // Check for existing user
                const existing = await User.findOne({
                        $or: [
                                { name: userData.name },
                                { email: userData.email },
                        ],
                });
                if (existing) {
                        return res.status(409).json({
                                status: "error",
                                error: "Name or email already exists",
                        });
                }

                // Check admin limit if creating admin
                if (userData.typeAccount === Role.ADMIN) {
                        const adminLimitReached = await isAdminLimitReached();
                        if (adminLimitReached) {
                                return res.status(400).json({
                                        status: "error",
                                        error: "Admin limit reached (maximum 5 admins)",
                                });
                        }
                }

                // Create and save new user
                const user = new User(userData);
                await user.save();

                // Create wallet for the user (only for STUDENT and TUTOR)
                if (
                        userData.typeAccount !== Role.ADMIN &&
                        userData.typeAccount !== Role.SPADMIN
                ) {
                        try {
                                const userId = user?._id?.toString();
                                await Wallet.create({
                                        userId,
                                        balance: 0,
                                        currency: "VND",
                                        isActive: true,
                                });
                                logger.info(
                                        `Wallet created for user: ${userId}`,
                                );
                        } catch (walletError) {
                                logger.error(
                                        `Failed to create wallet for user ${user?._id?.toString()}: ${walletError}`,
                                );
                                // Don't fail the user creation if wallet creation fails
                        }
                }

                // Invalidate cache
                await invalidateUserCache();

                // Send success response
                return res.status(200).json({
                        status: "success",
                        user: {
                                id: user._id,
                                name: user.name,
                                email: user.email,
                                typeAccount: user.typeAccount,
                                activateStatus: user.activateStatus,
                        },
                });
        } catch (error) {
                logger.error(
                        `Admin create user error: ${error instanceof Error ? error.message : "Unknown error"}`,
                );
                return res.status(500).json({
                        status: "error",
                        error: "Internal server error",
                });
        }
};

/**
 * Admin gets all users
 * @param req - The request object
 * @param res - The response object
 * @returns The response object
 */
const getAllUsers = async (_req: Request, res: Response) => {
        try {
                const cachedUsers = await cache.get(CACHE_KEYS.ALL_USERS);
                if (cachedUsers) {
                        return res.status(200).json({
                                status: "success",
                                users: cachedUsers,
                                total: cachedUsers.length,
                        });
                }

                const users = await User.find(
                        {},
                        {
                                password: 0,
                                __v: 0,
                        },
                ).sort({ createdAt: -1 });

                if (!users) {
                        return res.status(200).json({
                                status: "success",
                                users: [],
                                total: 0,
                        });
                }
                if (users.length === 0) {
                        return res.status(200).json({
                                status: "success",
                                users: [],
                                total: 0,
                        });
                }

                // Convert to plain objects for caching
                const usersPlain = users.map((user) => user.toObject());

                await cache.set(
                        CACHE_KEYS.ALL_USERS,
                        usersPlain as any, // Type assertion for cache compatibility
                        CACHE_DURATIONS.ALL_USERS,
                );

                return res.status(200).json({
                        status: "success",
                        users,
                        total: users.length,
                });
        } catch (error) {
                logger.error(
                        `Get all users error: ${error instanceof Error ? error.message : "Unknown error"}`,
                );
                return res.status(500).json({
                        status: "error",
                        error: "Internal server error",
                });
        }
};

/**
 * Admin gets user by ID
 * @param req - The request object
 * @param res - The response object
 * @returns The response object
 */
const getUserById = async (req: Request, res: Response) => {
        try {
                const { id } = req.params;
                if (!id) {
                        return res.status(400).json({
                                status: "error",
                                error: "User ID is required",
                        });
                }
                if (!mongoose.Types.ObjectId.isValid(id)) {
                        return res.status(400).json({
                                status: "error",
                                error: "Invalid user ID",
                        });
                }

                const cachedUser = await cache.get(CACHE_KEYS.USER_BY_ID(id));
                if (cachedUser) {
                        return res.status(200).json({
                                status: "success",
                                user: cachedUser,
                        });
                }

                const user = await User.findById(id, {
                        password: 0,
                        __v: 0,
                });

                if (!user) {
                        return res.status(404).json({
                                status: "error",
                                error: "User not found",
                        });
                }

                // Convert to plain object for caching
                const userPlain = user.toObject();

                await cache.set(
                        CACHE_KEYS.USER_BY_ID(id),
                        userPlain as any, // Type assertion for cache compatibility
                        CACHE_DURATIONS.USER_BY_ID,
                );

                return res.status(200).json({
                        status: "success",
                        user,
                });
        } catch (error) {
                logger.error(
                        `Get user by ID error: ${error instanceof Error ? error.message : "Unknown error"}`,
                );
                return res.status(500).json({
                        status: "error",
                        error: "Internal server error",
                });
        }
};

/**
 * Admin gets admin count
 * @param req - The request object
 * @param res - The response object
 * @returns The response object
 */
const getAdminCountController = async (_req: Request, res: Response) => {
        try {
                const cachedCount = await cache.get(CACHE_KEYS.ADMIN_COUNT);
                if (cachedCount) {
                        const cachedLimit = await cache.get(
                                CACHE_KEYS.ADMIN_LIMIT,
                        );
                        return res.status(200).json({
                                status: "success",
                                adminCount: cachedCount,
                                limitReached: cachedLimit === "true",
                                maxAdmins: 5,
                        });
                }

                const count = await getAdminCount();
                const limitReached = await isAdminLimitReached();

                await cache.set(
                        CACHE_KEYS.ADMIN_COUNT,
                        count,
                        CACHE_DURATIONS.ADMIN_COUNT,
                );
                await cache.set(
                        CACHE_KEYS.ADMIN_LIMIT,
                        limitReached ? "true" : "false",
                        CACHE_DURATIONS.ADMIN_COUNT,
                );

                return res.status(200).json({
                        status: "success",
                        adminCount: count,
                        limitReached,
                        maxAdmins: 5,
                });
        } catch (error) {
                logger.error(
                        `Get admin count error: ${error instanceof Error ? error.message : "Unknown error"}`,
                );
                return res.status(500).json({
                        status: "error",
                        error: "Internal server error",
                });
        }
};

/**
 * Get user's wallet
 * @param req - The request object
 * @param res - The response object
 * @returns The response object
 */
const getUserWallet = async (req: Request, res: Response) => {
        try {
                const { id } = req.params;

                if (!id || !validation.isValidMongoId(id)) {
                        return res.status(400).json({
                                status: "error",
                                error: "Invalid user ID",
                        });
                }

                // Check if user exists
                const user = await User.findById(id);
                if (!user) {
                        return res.status(404).json({
                                status: "error",
                                error: "User not found",
                        });
                }

                // Get user's wallet
                const wallet = await Wallet.findOne({ userId: id });
                if (!wallet) {
                        return res.status(404).json({
                                status: "error",
                                error: "Wallet not found for this user",
                        });
                }

                return res.status(200).json({
                        status: "success",
                        data: {
                                wallet,
                                user: {
                                        id: user._id,
                                        name: user.name,
                                        email: user.email,
                                        typeAccount: user.typeAccount,
                                },
                        },
                });
        } catch (error) {
                logger.error(
                        `Get user wallet error: ${error instanceof Error ? error.message : "Unknown error"}`,
                );
                return res.status(500).json({
                        status: "error",
                        error: "Internal server error",
                });
        }
};

/**
 * Get user's own profile
 * @param req - The request object (must be authenticated)
 * @param res - The response object
 * @returns The response object
 */
const getProfile = async (req: Request, res: Response) => {
        try {
                // User ID is available from the authenticated request
                const userId = req.user?._id;

                if (!userId) {
                        return res.status(401).json({
                                status: "error",
                                error: "User not authenticated",
                        });
                }

                const cachedUser = await cache.get(
                        CACHE_KEYS.USER_BY_ID(userId.toString()),
                );
                if (cachedUser) {
                        return res.status(200).json({
                                status: "success",
                                user: cachedUser,
                        });
                }

                const user = await User.findById(userId, {
                        password: 0,
                        __v: 0,
                });

                if (!user) {
                        return res.status(404).json({
                                status: "error",
                                error: "User not found",
                        });
                }

                // Convert to plain object for caching
                const userPlain = user.toObject();

                await cache.set(
                        CACHE_KEYS.USER_BY_ID(userId.toString()),
                        userPlain as any, // Type assertion for cache compatibility
                        CACHE_DURATIONS.USER_BY_ID,
                );

                return res.status(200).json({
                        status: "success",
                        user,
                });
        } catch (error) {
                logger.error(
                        `Get profile error: ${error instanceof Error ? error.message : "Unknown error"}`,
                );
                return res.status(500).json({
                        status: "error",
                        error: "Internal server error",
                });
        }
};

export default {
        register: asyncErrorHandler(register),
        login: asyncErrorHandler(login),
        logout,
        createUser: asyncErrorHandler(createUser),
        getAllUsers: asyncErrorHandler(getAllUsers),
        getUserById: asyncErrorHandler(getUserById),
        getAdminCount: asyncErrorHandler(getAdminCountController),
        getUserWallet: asyncErrorHandler(getUserWallet),
        getProfile: asyncErrorHandler(getProfile),
};
