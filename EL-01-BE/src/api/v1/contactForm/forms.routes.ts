import { Router } from "express";
import { authenticateToken } from "../../../middleware/auth.middleware";
import controller from "./forms.controller";

const router = Router();

router.post("/", controller.create);

router.use(authenticateToken);
router.get("/", controller.readAll);
router.get("/:id", controller.read);
router.put("/:id", controller.update);
router.delete("/:id", controller.remove);

export default router;
