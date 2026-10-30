import { Router } from "express";
import { requirePermission } from "../../../middleware/auth.middleware";
import {
        requireStepUpAuth,
        zeroTrustAuth,
} from "../../../middleware/zero-trust-auth.middleware";
import * as mfaController from "./mfa.controller";

const router = Router();

/**
 * @route   POST /api/v1/users/mfa/setup
 * @desc    Setup MFA for user account
 * @access  Private (requires authentication)
 */
router.post("/setup", zeroTrustAuth, mfaController.setupMFA);

/**
 * @route   POST /api/v1/users/mfa/verify
 * @desc    Verify MFA token
 * @access  Private (requires authentication)
 */
router.post("/verify", zeroTrustAuth, mfaController.verifyMFA);

/**
 * @route   POST /api/v1/users/mfa/disable
 * @desc    Disable MFA for user account
 * @access  Private (requires authentication + MFA verification)
 */
router.post(
        "/disable",
        zeroTrustAuth,
        requireStepUpAuth,
        mfaController.disableMFA,
);

/**
 * @route   POST /api/v1/users/mfa/backup-codes
 * @desc    Generate new backup codes
 * @access  Private (requires authentication + MFA verification)
 */
router.post(
        "/backup-codes",
        zeroTrustAuth,
        requireStepUpAuth,
        mfaController.generateBackupCodes,
);

/**
 * @route   POST /api/v1/users/mfa/backup-verify
 * @desc    Verify backup code
 * @access  Private (requires authentication)
 */
router.post("/backup-verify", zeroTrustAuth, mfaController.verifyBackupCode);

/**
 * @route   GET /api/v1/users/mfa/status
 * @desc    Get MFA status and setup information
 * @access  Private (requires authentication)
 */
router.get("/status", zeroTrustAuth, mfaController.getMFAStatus);

/**
 * @route   POST /api/v1/users/mfa/sms/send
 * @desc    Send SMS verification code
 * @access  Private (requires authentication)
 */
router.post("/sms/send", zeroTrustAuth, mfaController.sendSMSVerification);

/**
 * @route   POST /api/v1/users/mfa/sms/verify
 * @desc    Verify SMS code
 * @access  Private (requires authentication)
 */
router.post("/sms/verify", zeroTrustAuth, mfaController.verifySMSCode);

/**
 * @route   POST /api/v1/users/mfa/email/send
 * @desc    Send email verification code
 * @access  Private (requires authentication)
 */
router.post("/email/send", zeroTrustAuth, mfaController.sendEmailVerification);

/**
 * @route   POST /api/v1/users/mfa/email/verify
 * @desc    Verify email code
 * @access  Private (requires authentication)
 */
router.post("/email/verify", zeroTrustAuth, mfaController.verifyEmailCode);

/**
 * @route   POST /api/v1/users/mfa/device/trust
 * @desc    Trust current device
 * @access  Private (requires authentication + MFA verification)
 */
router.post(
        "/device/trust",
        zeroTrustAuth,
        requireStepUpAuth,
        mfaController.trustDevice,
);

/**
 * @route   DELETE /api/v1/users/mfa/device/:deviceId
 * @desc    Remove trusted device
 * @access  Private (requires authentication + MFA verification)
 */
router.delete(
        "/device/:deviceId",
        zeroTrustAuth,
        requireStepUpAuth,
        mfaController.removeTrustedDevice,
);

/**
 * @route   GET /api/v1/users/mfa/devices
 * @desc    Get list of trusted devices
 * @access  Private (requires authentication)
 */
router.get("/devices", zeroTrustAuth, mfaController.getTrustedDevices);

/**
 * Admin routes for MFA management
 */
router.use("/admin", requirePermission("manage_mfa"));

/**
 * @route   GET /api/v1/users/mfa/admin/users
 * @desc    Get all users with MFA status (admin only)
 * @access  Private (admin only)
 */
router.get("/admin/users", mfaController.getAllUsersMFAStatus);

/**
 * @route   POST /api/v1/users/mfa/admin/:userId/force-disable
 * @desc    Force disable MFA for user (admin only)
 * @access  Private (admin only)
 */
router.post("/admin/:userId/force-disable", mfaController.forceDisableMFA);

/**
 * @route   GET /api/v1/users/mfa/admin/:userId/security-events
 * @desc    Get user security events (admin only)
 * @access  Private (admin only)
 */
router.get(
        "/admin/:userId/security-events",
        mfaController.getUserSecurityEvents,
);

export default router;
