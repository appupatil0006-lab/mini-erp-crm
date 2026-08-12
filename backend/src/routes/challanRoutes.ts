import { Router } from "express";
import * as challanController from "../controllers/challanController";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

router.use(authenticate);

// All roles can view challans (Accounts needs them for invoicing, Warehouse for fulfillment)
router.get("/", challanController.listChallans);
router.get("/:id", challanController.getChallan);

// Sales creates and edits draft challans
router.post("/", requireRole("ADMIN", "SALES"), challanController.createChallan);
router.put("/:id", requireRole("ADMIN", "SALES"), challanController.updateChallan);

// Confirming reduces stock - Sales or Warehouse can trigger it (e.g. at dispatch time)
router.post("/:id/confirm", requireRole("ADMIN", "SALES", "WAREHOUSE"), challanController.confirmChallan);
router.post("/:id/cancel", requireRole("ADMIN", "SALES"), challanController.cancelChallan);

export default router;
