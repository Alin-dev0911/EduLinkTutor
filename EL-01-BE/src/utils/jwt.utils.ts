import jwt from "jsonwebtoken";
import type mongoose from "mongoose";
import config from "../config/env";

export interface JWTPayload {
        id: mongoose.Types.ObjectId;
        name: string;
        email: string;
        phone: string;
        typeAccount: string;
        permissions?: string[];
        deviceId?: string;
        sessionId: string;
        iat: number;
        exp: number;
}

export interface RefreshTokenPayload {
        id: string;
        sessionId: string;
        type: "refresh";
        iat: number;
        exp: number;
}

// In-memory token blacklist for immediate invalidation
const tokenBlacklist = new Set<string>();

/**
 * Generate access token with enhanced security
 * @param payload - Token payload
 * @returns JWT access token
 */
export const generateToken = (
        payload: Omit<JWTPayload, "iat" | "exp">,
): string => {
        return jwt.sign(payload, config.JWT_SECRET, {
                expiresIn: "15m", // Shorter expiration for zero-trust
                issuer: "EL-01-BE",
                audience: "EL-01-BE-Users",
                algorithm: "HS256",
        });
};

/**
 * Generate refresh token
 * @param payload - Token payload
 * @returns JWT refresh token
 */
export const generateRefreshToken = (
        payload: Omit<RefreshTokenPayload, "iat" | "exp" | "type">,
): string => {
        return jwt.sign({ ...payload, type: "refresh" }, config.JWT_SECRET, {
                expiresIn: "7d",
                issuer: "EL-01-BE",
                audience: "EL-01-BE-Users",
                algorithm: "HS256",
        });
};

/**
 * Verify access token with enhanced security checks
 * @param token - JWT token to verify
 * @returns Decoded token payload
 */
export const verifyToken = (token: string): JWTPayload => {
        // Check if token is blacklisted
        if (tokenBlacklist.has(token)) {
                throw new Error("Token has been revoked");
        }

        try {
                const decoded = jwt.verify(token, config.JWT_SECRET, {
                        issuer: "EL-01-BE",
                        audience: "EL-01-BE-Users",
                        algorithms: ["HS256"],
                }) as JWTPayload;

                return decoded;
        } catch (error) {
                if (error instanceof jwt.TokenExpiredError) {
                        throw new Error("Token has expired");
                } else if (error instanceof jwt.JsonWebTokenError) {
                        throw new Error("Invalid token");
                }
                throw error;
        }
};

/**
 * Verify refresh token
 * @param token - JWT refresh token to verify
 * @returns Decoded refresh token payload
 */
export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
        try {
                const decoded = jwt.verify(token, config.JWT_SECRET, {
                        issuer: "EL-01-BE",
                        audience: "EL-01-BE-Users",
                        algorithms: ["HS256"],
                }) as RefreshTokenPayload;

                if (decoded.type !== "refresh") {
                        throw new Error("Invalid token type");
                }

                return decoded;
        } catch (error) {
                if (error instanceof jwt.TokenExpiredError) {
                        throw new Error("Refresh token has expired");
                } else if (error instanceof jwt.JsonWebTokenError) {
                        throw new Error("Invalid refresh token");
                }
                throw error;
        }
};

/**
 * Blacklist a token (revoke it immediately)
 * @param token - Token to blacklist
 */
export const blacklistToken = (token: string): void => {
        tokenBlacklist.add(token);

        // Clean up expired tokens from blacklist periodically
        // In production, use Redis or database for persistence
        setTimeout(
                () => {
                        tokenBlacklist.delete(token);
                },
                15 * 60 * 1000,
        ); // 15 minutes
};

/**
 * Generate session ID for tracking
 * @returns Unique session ID
 */
export const generateSessionId = (): string => {
        return `sess_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Check if token is blacklisted
 * @param token - Token to check
 * @returns Boolean indicating if token is blacklisted
 */
export const isTokenBlacklisted = (token: string): boolean => {
        return tokenBlacklist.has(token);
};

/**
 * Get token expiration time
 * @param token - JWT token
 * @returns Expiration timestamp or null if invalid
 */
export const getTokenExpiration = (token: string): number | null => {
        try {
                const decoded = jwt.decode(token) as JWTPayload;
                return decoded?.exp || null;
        } catch {
                return null;
        }
};
