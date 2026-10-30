import { Router } from "express";
import { authenticateToken } from "../../../middleware/auth.middleware";
import controller from "./customers.controller";

const router = Router();

router.use(authenticateToken);

router.post("/", controller.create);
router.get("/", controller.readAll);
router.get("/:id", controller.read);
router.patch("/:id", controller.update);
router.delete("/:id", controller.remove);
// router.delete("/", controller.removeAll);

export default router;
