import crypto from "crypto";
import type { DeviceFingerprint } from "../api/v1/users/users.model";

export interface DeviceInfo {
        userAgent: string;
        ipAddress: string;
        acceptLanguage?: string;
        acceptEncoding?: string;
        accept?: string;
        connection?: string;
        host?: string;
        referer?: string;
        origin?: string;
}

export interface FingerprintData {
        deviceId: string;
        name: string;
        type: string;
        browser: string;
        os: string;
        riskScore: number;
        location?: {
                country?: string;
                city?: string;
                coordinates?: [number, number];
        };
}

/**
 * Generate a unique device fingerprint
 * @param deviceInfo - Device information from request
 * @returns Device fingerprint data
 */
export const generateDeviceFingerprint = (
        deviceInfo: DeviceInfo,
): FingerprintData => {
        // Create a hash of device characteristics
        const fingerprintString = [
                deviceInfo.userAgent,
                deviceInfo.ipAddress,
                deviceInfo.acceptLanguage,
                deviceInfo.acceptEncoding,
                deviceInfo.accept,
        ]
                .filter(Boolean)
                .join("|");

        const deviceId = crypto
                .createHash("sha256")
                .update(fingerprintString)
                .digest("hex")
                .slice(0, 16);

        // Parse user agent for browser and OS information
        const { browser, os } = parseUserAgent(deviceInfo.userAgent);

        // Determine device type
        const type = determineDeviceType(deviceInfo.userAgent);

        // Generate device name
        const name = generateDeviceName(browser, os, type);

        // Calculate initial risk score
        const riskScore = calculateInitialRiskScore(deviceInfo);

        return {
                deviceId,
                name,
                type,
                browser,
                os,
                riskScore,
        };
};

/**
 * Parse user agent string to extract browser and OS information
 * @param userAgent - User agent string
 * @returns Object with browser and OS information
 */
const parseUserAgent = (userAgent: string): { browser: string; os: string } => {
        let browser = "Unknown";
        let os = "Unknown";

        // Browser detection
        if (userAgent.includes("Chrome")) {
                browser = "Chrome";
        } else if (userAgent.includes("Firefox")) {
                browser = "Firefox";
        } else if (userAgent.includes("Safari")) {
                browser = "Safari";
        } else if (userAgent.includes("Edge")) {
                browser = "Edge";
        } else if (userAgent.includes("Opera")) {
                browser = "Opera";
        }

        // OS detection
        if (userAgent.includes("Windows")) {
                os = "Windows";
        } else if (userAgent.includes("Mac")) {
                os = "macOS";
        } else if (userAgent.includes("Linux")) {
                os = "Linux";
        } else if (userAgent.includes("Android")) {
                os = "Android";
        } else if (userAgent.includes("iOS")) {
                os = "iOS";
        }

        return { browser, os };
};

/**
 * Determine device type based on user agent
 * @param userAgent - User agent string
 * @returns Device type
 */
const determineDeviceType = (userAgent: string): string => {
        if (
                userAgent.includes("Mobile") ||
                userAgent.includes("Android") ||
                userAgent.includes("iPhone")
        ) {
                return "Mobile";
        } else if (userAgent.includes("Tablet") || userAgent.includes("iPad")) {
                return "Tablet";
        } else {
                return "Desktop";
        }
};

/**
 * Generate a human-readable device name
 * @param browser - Browser name
 * @param os - Operating system
 * @param type - Device type
 * @returns Device name
 */
const generateDeviceName = (
        browser: string,
        os: string,
        type: string,
): string => {
        return `${browser} on ${os} (${type})`;
};

/**
 * Calculate initial risk score for a device
 * @param deviceInfo - Device information
 * @returns Risk score (0-100)
 */
const calculateInitialRiskScore = (deviceInfo: DeviceInfo): number => {
        let score = 0;

        // Check for suspicious user agents
        if (
                deviceInfo.userAgent.includes("bot") ||
                deviceInfo.userAgent.includes("crawler")
        ) {
                score += 30;
        }

        if (
                deviceInfo.userAgent.includes("curl") ||
                deviceInfo.userAgent.includes("wget")
        ) {
                score += 25;
        }

        if (
                deviceInfo.userAgent.includes("python") ||
                deviceInfo.userAgent.includes("java")
        ) {
                score += 20;
        }

        // Check for missing or suspicious headers
        if (!deviceInfo.acceptLanguage) {
                score += 10;
        }

        if (!deviceInfo.accept) {
                score += 15;
        }

        // Check for suspicious IP patterns (basic)
        if (
                deviceInfo.ipAddress.startsWith("192.168.") ||
                deviceInfo.ipAddress.startsWith("10.") ||
                deviceInfo.ipAddress.startsWith("172.")
        ) {
                score += 5; // Internal network
        }

        return Math.min(100, score);
};

/**
 * Update device risk score based on behavior
 * @param device - Device fingerprint
 * @param behavior - Behavior indicators
 * @returns Updated risk score
 */
export const updateDeviceRiskScore = (
        device: DeviceFingerprint,
        behavior: {
                failedLogins: number;
                suspiciousActivity: boolean;
                unusualLocation: boolean;
                rapidRequests: boolean;
        },
): number => {
        let score = device.riskScore;

        // Adjust score based on behavior
        if (behavior.failedLogins > 0) {
                score += behavior.failedLogins * 5;
        }

        if (behavior.suspiciousActivity) {
                score += 15;
        }

        if (behavior.unusualLocation) {
                score += 20;
        }

        if (behavior.rapidRequests) {
                score += 25;
        }

        return Math.min(100, Math.max(0, score));
};

/**
 * Check if device should be trusted
 * @param device - Device fingerprint
 * @param userHistory - User's device history
 * @returns Boolean indicating if device should be trusted
 */
export const shouldTrustDevice = (
        device: DeviceFingerprint,
        userHistory: DeviceFingerprint[],
): boolean => {
        // Check if device is already trusted
        if (device.isTrusted) {
                return true;
        }

        // Check if device has low risk score
        if (device.riskScore < 30) {
                return true;
        }

        // Check if device is similar to previously used devices
        const similarDevices = userHistory.filter(
                (d) =>
                        d.browser === device.browser &&
                        d.os === device.os &&
                        d.type === device.type,
        );

        if (similarDevices.length > 0) {
                const avgRiskScore =
                        similarDevices.reduce(
                                (sum, d) => sum + d.riskScore,
                                0,
                        ) / similarDevices.length;
                if (avgRiskScore < 50) {
                        return true;
                }
        }

        return false;
};

/**
 * Generate device verification code
 * @param deviceId - Device ID
 * @returns Verification code
 */
export const generateDeviceVerificationCode = (deviceId: string): string => {
        const timestamp = Date.now().toString();
        const random = Math.random().toString(36).substring(2, 8);
        const hash = crypto
                .createHash("sha256")
                .update(`${deviceId}${timestamp}${random}`)
                .digest("hex");
        return hash.slice(0, 8).toUpperCase();
};

/**
 * Validate device fingerprint
 * @param fingerprint - Device fingerprint data
 * @returns Boolean indicating if fingerprint is valid
 */
export const validateDeviceFingerprint = (
        fingerprint: FingerprintData,
): boolean => {
        // Check required fields
        if (
                !fingerprint.deviceId ||
                !fingerprint.name ||
                !fingerprint.type ||
                !fingerprint.browser ||
                !fingerprint.os
        ) {
                return false;
        }

        // Validate device ID format
        if (!/^[a-f0-9]{16}$/.test(fingerprint.deviceId)) {
                return false;
        }

        // Validate risk score range
        if (fingerprint.riskScore < 0 || fingerprint.riskScore > 100) {
                return false;
        }

        return true;
};
