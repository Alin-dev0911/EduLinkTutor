import crypto from "crypto";
import { MFAMethod } from "../api/v1/users/users.model";

/**
 * Generate a cryptographically secure random string
 * @param length - Length of the random string
 * @returns Random string
 */
export const generateRandomString = (length: number): string => {
        return crypto.randomBytes(length).toString("hex").slice(0, length);
};

/**
 * Generate TOTP secret for a user
 * @param userEmail - User's email address
 * @param appName - Application name
 * @returns Object containing secret and QR code URL
 */
export const generateTOTPSecret = (
        userEmail: string,
        appName: string = "EL-01-BE",
) => {
        const secret = generateRandomString(32);
        const otpauthUrl = `otpauth://totp/${appName}:${userEmail}?secret=${secret}&issuer=${appName}&algorithm=SHA1&digits=6&period=30`;

        return {
                secret,
                otpauthUrl,
        };
};

/**
 * Generate TOTP code using a secret
 * @param secret - TOTP secret
 * @param timeStep - Time step in seconds (default: 30)
 * @param digits - Number of digits (default: 6)
 * @returns 6-digit TOTP code
 */
export const generateTOTPCode = (
        secret: string,
        timeStep: number = 30,
        digits: number = 6,
): string => {
        const now = Math.floor(Date.now() / 1000);
        const counter = Math.floor(now / timeStep);

        // Convert counter to buffer
        const counterBuffer = Buffer.alloc(8);
        counterBuffer.writeBigUInt64BE(BigInt(counter), 0);

        // Create HMAC-SHA1 hash
        const hmac = crypto.createHmac("sha1", secret);
        hmac.update(counterBuffer);
        const hash = hmac.digest();

        // Generate offset
        const offset = hash[hash.length - 1] & 0xf;

        // Generate 4-byte code
        const code =
                ((hash[offset] & 0x7f) << 24) |
                ((hash[offset + 1] & 0xff) << 16) |
                ((hash[offset + 2] & 0xff) << 8) |
                (hash[offset + 3] & 0xff);

        // Convert to string with specified digits
        const codeString = (code % 10 ** digits).toString();
        return codeString.padStart(digits, "0");
};

/**
 * Verify TOTP code
 * @param token - User-provided TOTP code
 * @param secret - TOTP secret
 * @param window - Time window for verification (default: 2)
 * @returns Boolean indicating if code is valid
 */
export const verifyTOTPCode = (
        token: string,
        secret: string,
        window: number = 2,
): boolean => {
        const timeStep = 30;
        const now = Math.floor(Date.now() / 1000);
        const counter = Math.floor(now / timeStep);

        // Check current and surrounding time windows
        for (let i = -window; i <= window; i++) {
                const testCounter = counter + i;
                const testCode = generateTOTPCode(secret, timeStep, 6);
                if (testCode === token) {
                        return true;
                }
        }

        return false;
};

/**
 * Generate backup codes for emergency access
 * @param count - Number of backup codes to generate (default: 10)
 * @param length - Length of each code (default: 8)
 * @returns Array of backup codes
 */
export const generateBackupCodes = (
        count: number = 10,
        length: number = 8,
): string[] => {
        const codes: string[] = [];
        for (let i = 0; i < count; i++) {
                codes.push(generateRandomString(length));
        }
        return codes;
};

/**
 * Hash backup codes for secure storage
 * @param codes - Array of backup codes
 * @returns Array of hashed codes
 */
export const hashBackupCodes = (codes: string[]): string[] => {
        return codes.map((code) => {
                const hash = crypto.createHash("sha256");
                hash.update(code);
                return hash.digest("hex");
        });
};

/**
 * Verify backup code
 * @param code - User-provided backup code
 * @param hashedCodes - Array of hashed backup codes
 * @returns Boolean indicating if code is valid
 */
export const verifyBackupCode = (
        code: string,
        hashedCodes: string[],
): boolean => {
        const hash = crypto.createHash("sha256");
        hash.update(code);
        const hashedCode = hash.digest("hex");
        return hashedCodes.includes(hashedCode);
};

/**
 * Generate SMS verification code
 * @param length - Length of the code (default: 6)
 * @returns Numeric verification code
 */
export const generateSMSVerificationCode = (length: number = 6): string => {
        let code = "";
        for (let i = 0; i < length; i++) {
                code += Math.floor(Math.random() * 10).toString();
        }
        return code;
};

/**
 * Generate email verification code
 * @param length - Length of the code (default: 8)
 * @returns Alphanumeric verification code
 */
export const generateEmailVerificationCode = (length: number = 8): string => {
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        let code = "";
        for (let i = 0; i < length; i++) {
                code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return code;
};

/**
 * Check if MFA method is supported
 * @param method - MFA method to check
 * @returns Boolean indicating if method is supported
 */
export const isMFAMethodSupported = (method: MFAMethod): boolean => {
        return Object.values(MFAMethod).includes(method);
};

/**
 * Get MFA method display name
 * @param method - MFA method
 * @returns Human-readable method name
 */
export const getMFAMethodDisplayName = (method: MFAMethod): string => {
        const displayNames: Record<MFAMethod, string> = {
                [MFAMethod.TOTP]: "Authenticator App",
                [MFAMethod.SMS]: "SMS",
                [MFAMethod.EMAIL]: "Email",
                [MFAMethod.BACKUP_CODES]: "Backup Codes",
        };
        return displayNames[method] || method;
};
