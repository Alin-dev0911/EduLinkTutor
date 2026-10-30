import { Router } from "express";
import {
        authenticateToken,
        requireAdmin,
} from "../../../middleware/auth.middleware";
import controller from "./users.controller";

const router = Router();

router.post("/register", controller.register);
router.post("/login", controller.login);
router.post("/logout", controller.logout);

router.use(authenticateToken);
router.get("/profile", controller.getProfile);

// Admin/SPADMIN only routes
router.post("/", requireAdmin, controller.createUser);
router.get("/", requireAdmin, controller.getAllUsers);
router.get("/:id", requireAdmin, controller.getUserById);
router.get("/admin/count", requireAdmin, controller.getAdminCount);

// Wallet routes for users (only STUDENT and TUTOR)
router.get("/:id/wallet", controller.getUserWallet);

export default router;
