import type { NextFunction, Request, Response } from "express";
import {
        AccountStatus,
        SecurityEventType,
        User,
} from "../api/v1/users/users.model";
import logger from "../config/logger";
import { analyzeBehavior } from "../utils/behavioral-analysis.utils";
import {
        type DeviceInfo,
        generateDeviceFingerprint,
} from "../utils/device-fingerprint.utils";
import { type JWTPayload, verifyToken } from "../utils/jwt.utils";

export interface ZeroTrustRequest extends Request {
        user?: any;
        deviceInfo?: DeviceInfo;
        riskAssessment?: any;
        requiresStepUp?: boolean;
}

/**
 * Extract device information from request
 * @param req - Express request object
 * @returns Device information
 */
const extractDeviceInfo = (req: Request): DeviceInfo => {
        return {
                userAgent: req.headers["user-agent"] || "Unknown",
                ipAddress: req.ip || req.connection.remoteAddress || "Unknown",
                acceptLanguage: req.headers["accept-language"] as string,
                acceptEncoding: req.headers["accept-encoding"] as string,
                accept: req.headers.accept as string,
                connection: req.headers.connection as string,
                host: req.headers.host as string,
                referer: req.headers.referer as string,
                origin: req.headers.origin as string,
        };
};

/**
 * Check if user account is locked or suspended
 * @param user - User document
 * @returns Boolean indicating if account is locked
 */
const isAccountLocked = (user: any): boolean => {
        if (
                user.accountStatus === AccountStatus.LOCKED ||
                user.accountStatus === AccountStatus.SUSPENDED
        ) {
                return true;
        }

        if (user.accountLockedUntil && user.accountLockedUntil > new Date()) {
                return true;
        }

        return false;
};

/**
 * Perform behavioral analysis and risk assessment
 * @param user - User document
 * @param deviceInfo - Device information
 * @returns Risk assessment
 */
const performRiskAssessment = async (user: any, deviceInfo: DeviceInfo) => {
        try {
                // Generate device fingerprint
                const fingerprint = generateDeviceFingerprint(deviceInfo);

                // Check if device is trusted
                const isTrustedDevice = user.trustedDevices.some(
                        (d: any) =>
                                d.deviceId === fingerprint.deviceId &&
                                d.isTrusted,
                );

                // Analyze behavior patterns
                const riskAssessment = analyzeBehavior(
                        user.securityEvents || [],
                        user.trustedDevices || [],
                );

                // Adjust risk score based on device trust
                if (!isTrustedDevice) {
                        riskAssessment.overallScore += 20;
                }

                // Update user's risk score
                await user.updateRiskScore(riskAssessment.overallScore);

                return {
                        ...riskAssessment,
                        deviceTrusted: isTrustedDevice,
                        deviceFingerprint: fingerprint,
                };
        } catch (error) {
                logger.error(`Risk assessment error: ${error}`);
                return {
                        overallScore: 50, // Default medium risk
                        patterns: [],
                        recommendations: ["Unable to complete risk assessment"],
                        threatLevel: "medium" as const,
                        deviceTrusted: false,
                        deviceFingerprint: null,
                };
        }
};

/**
 * Determine if step-up authentication is required
 * @param riskAssessment - Risk assessment result
 * @param user - User document
 * @returns Boolean indicating if step-up is required
 */
const requiresStepUpAuthentication = (
        riskAssessment: any,
        user: any,
): boolean => {
        // High risk activities require step-up
        if (
                riskAssessment.threatLevel === "critical" ||
                riskAssessment.threatLevel === "high"
        ) {
                return true;
        }

        // New untrusted devices require step-up
        if (!riskAssessment.deviceTrusted) {
                return true;
        }

        // Users with high risk scores require step-up
        if (user.riskScore > 70) {
                return true;
        }

        // MFA-enabled users might require step-up for sensitive operations
        if (user.isMFAEnabled && riskAssessment.overallScore > 50) {
                return true;
        }

        return false;
};

/**
 * Zero-trust authentication middleware
 * Implements continuous verification and behavioral analysis
 */
export const zeroTrustAuth = async (
        req: ZeroTrustRequest,
        res: Response,
        next: NextFunction,
): Promise<void> => {
        try {
                // Extract device information
                const deviceInfo = extractDeviceInfo(req);
                req.deviceInfo = deviceInfo;

                // Check for authentication token
                const authHeader = req.headers.authorization;
                const token = authHeader?.split(" ")[1];

                if (!token) {
                        res.status(401).json({
                                error: "Access token required",
                                requiresAuth: true,
                        });
                        return;
                }

                // Verify token
                let decoded: JWTPayload;
                try {
                        decoded = verifyToken(token);
                } catch (error) {
                        res.status(401).json({
                                error: "Invalid or expired token",
                                requiresAuth: true,
                        });
                        return;
                }

                // Fetch user with security data
                const user = await User.findById(decoded.id).select(
                        "+securityEvents +trustedDevices",
                );
                if (!user) {
                        res.status(401).json({ error: "User not found" });
                        return;
                }

                // Check account status
                if (isAccountLocked(user)) {
                        res.status(403).json({
                                error: "Account is locked or suspended",
                                accountStatus: user.accountStatus,
                                lockedUntil: user.accountLockedUntil,
                        });
                        return;
                }

                // Perform continuous risk assessment
                const riskAssessment = await performRiskAssessment(
                        user,
                        deviceInfo,
                );
                req.riskAssessment = riskAssessment;

                // Determine if step-up authentication is required
                const requiresStepUp = requiresStepUpAuthentication(
                        riskAssessment,
                        user,
                );
                req.requiresStepUp = requiresStepUp;

                // Log security event
                await user.addSecurityEvent({
                        type: SecurityEventType.LOGIN_SUCCESS,
                        ipAddress: deviceInfo.ipAddress,
                        userAgent: deviceInfo.userAgent,
                        riskScore: riskAssessment.overallScore,
                        metadata: {
                                deviceId: riskAssessment.deviceFingerprint
                                        ?.deviceId,
                                sessionId: decoded.sessionId,
                                requiresStepUp,
                        },
                });

                // Set user in request
                req.user = user;

                // Continue to next middleware
                next();
        } catch (error) {
                logger.error(`Zero-trust auth error: ${error}`);
                res.status(500).json({ error: "Authentication service error" });
        }
};

/**
 * Step-up authentication middleware
 * Requires additional verification for high-risk operations
 */
export const requireStepUpAuth = async (
        req: ZeroTrustRequest,
        res: Response,
        next: NextFunction,
): Promise<void> => {
        if (!req.user) {
                res.status(401).json({ error: "Authentication required" });
                return;
        }

        if (req.requiresStepUp) {
                res.status(403).json({
                        error: "Step-up authentication required",
                        riskLevel: req.riskAssessment?.threatLevel,
                        recommendations: req.riskAssessment?.recommendations,
                        requiresMFA: req.user.isMFAEnabled(),
                });
                return;
        }

        next();
};

/**
 * MFA verification middleware
 * Ensures MFA is completed for sensitive operations
 */
export const requireMFAVerification = async (
        req: ZeroTrustRequest,
        res: Response,
        next: NextFunction,
): Promise<void> => {
        if (!req.user) {
                res.status(401).json({ error: "Authentication required" });
                return;
        }

        if (!req.user.isMFAEnabled()) {
                res.status(403).json({
                        error: "MFA not enabled",
                        requiresMFA: true,
                });
                return;
        }

        // Check if MFA verification is provided in request
        const mfaToken = req.headers["x-mfa-token"] || req.body.mfaToken;
        if (!mfaToken) {
                res.status(403).json({
                        error: "MFA verification required",
                        mfaMethod: req.user.mfaSetup.method,
                });
                return;
        }

        // Verify MFA token (implementation depends on MFA method)
        // This is a placeholder - implement based on your MFA setup
        const mfaVerified = await verifyMFAToken(req.user, mfaToken);
        if (!mfaVerified) {
                res.status(403).json({ error: "Invalid MFA token" });
                return;
        }

        next();
};

/**
 * Placeholder for MFA token verification
 * Implement based on your specific MFA method
 */
const verifyMFAToken = async (user: any, token: string): Promise<boolean> => {
        // Implement MFA verification logic here
        // This could involve TOTP, SMS, email verification, etc.
        return true; // Placeholder
};

/**
 * Rate limiting middleware for authentication attempts
 */
export const authRateLimit = async (
        req: ZeroTrustRequest,
        res: Response,
        next: NextFunction,
): Promise<void> => {
        if (!req.user) {
                next();
                return;
        }

        // Check recent failed attempts
        const recentFailures =
                req.user.securityEvents?.filter(
                        (e: any) =>
                                e.type === SecurityEventType.LOGIN_FAILURE &&
                                Date.now() - e.timestamp.getTime() <
                                        5 * 60 * 1000, // 5 minutes
                ) || [];

        if (recentFailures.length >= 5) {
                res.status(429).json({
                        error: "Too many failed attempts. Account temporarily locked.",
                        lockedUntil: req.user.accountLockedUntil,
                });
                return;
        }

        next();
};
