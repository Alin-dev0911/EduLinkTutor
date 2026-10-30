import { Router } from "express";
import {
        authenticateToken,
        requireAdmin,
} from "../../../middleware/auth.middleware";
import walletsController from "./wallets.controller";

const router = Router();

// Wallet routes
router.use(authenticateToken);
router.get("/me", walletsController.getMyWallet);

router.use(requireAdmin);
router.post("/", walletsController.createWallet);
router.get("/", walletsController.readAllWallets);
router.get("/:id", walletsController.readWallet);
router.get("/user/:userId", walletsController.getWalletByUserId);
router.put("/:id", walletsController.updateWallet);
router.delete("/:id", walletsController.removeWallet);

// Transaction routes
router.post("/transactions", walletsController.createTransaction);
router.get("/:walletId/transactions", walletsController.getWalletTransactions);
router.get("/:walletId/balance", walletsController.getWalletBalance);

export default router;
