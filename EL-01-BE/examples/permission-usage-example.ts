/**
 * Example of how to use the new permission system
 *
 * This file demonstrates how to implement role-based access control
 * using the updated user model and authentication middleware.
 */

import { Router } from "express";
import {
        requireAdmin,
        requireAnyPermission,
        requirePermission,
        requireSPAdmin,
} from "../src/middleware/auth.middleware";

const router = Router();

// Example 1: Require specific permission (ADMIN needs this permission, SPADMIN has all)
router.get("/users/manage", requirePermission("user:manage"), (req, res) => {
        res.json({ message: "User management access granted" });
});

// Example 2: Require any of multiple permissions
router.get(
        "/reports",
        requireAnyPermission(["reports:read", "reports:write"]),
        (req, res) => {
                res.json({ message: "Report access granted" });
        },
);

// Example 3: Admin only (ADMIN or SPADMIN)
router.post("/users", requireAdmin, (req, res) => {
        res.json({ message: "User creation access granted" });
});

// Example 4: SPADMIN only
router.delete("/system/config", requireSPAdmin, (req, res) => {
        res.json({ message: "System configuration deletion access granted" });
});

// Example 5: Combining permissions for complex operations
router.put(
        "/users/:id/role",
        requirePermission("user:role:modify"),
        (req, res) => {
                res.json({ message: "User role modification access granted" });
        },
);

/**
 * Common permission strings you might use:
 *
 * User Management:
 * - "user:create" - Create new users
 * - "user:read" - View user information
 * - "user:update" - Modify user details
 * - "user:delete" - Remove users
 * - "user:role:modify" - Change user roles
 *
 * Content Management:
 * - "content:create" - Create content
 * - "content:read" - View content
 * - "content:update" - Modify content
 * - "content:delete" - Remove content
 * - "content:publish" - Publish content
 *
 * Financial:
 * - "wallet:view" - View wallet information
 * - "wallet:modify" - Modify wallet balances
 * - "transactions:view" - View transaction history
 * - "transactions:create" - Create transactions
 *
 * System:
 * - "system:config" - Modify system configuration
 * - "system:logs" - View system logs
 * - "system:backup" - Create system backups
 *
 * Reports:
 * - "reports:read" - View reports
 * - "reports:write" - Generate reports
 * - "reports:export" - Export report data
 */

export default router;
