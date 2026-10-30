import { Router } from "express";
import controller from "./departments.controller";

const router = Router();

router.post("/", controller.create);
router.get("/", controller.readAll);
router.get("/:id", controller.read);
router.put("/:id", controller.update);
router.delete("/:id", controller.remove);

export default router;
