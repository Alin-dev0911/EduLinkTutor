import { Router } from "express";
import AuthRouter from "./auth/auth.routes";
import FormRouter from "./contactForm/forms.routes";
import UsersRouter from "./users/users.routes";
import WalletsRouter from "./wallet/wallets.routes";

const router = Router();

router.use("/users", UsersRouter);
router.use("/wallets", WalletsRouter);
router.use("/forms", FormRouter);
router.use("/auth", AuthRouter);

export default router;
