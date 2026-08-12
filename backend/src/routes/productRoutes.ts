import { Router } from "express";
import * as productController from "../controllers/productController";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

router.use(authenticate);

router.get("/", productController.listProducts);
router.get("/:id", productController.getProduct);

// Only Admin & Warehouse manage inventory
router.post("/", requireRole("ADMIN", "WAREHOUSE"), productController.createProduct);
router.put("/:id", requireRole("ADMIN", "WAREHOUSE"), productController.updateProduct);
router.post("/:id/stock", requireRole("ADMIN", "WAREHOUSE"), productController.addStockMovement);

export default router;
