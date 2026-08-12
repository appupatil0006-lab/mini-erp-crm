import { Router } from "express";
import * as customerController from "../controllers/customerController";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

router.use(authenticate);

// All authenticated roles can view customers (Accounts/Warehouse may need lookups for challans/invoices)
router.get("/", customerController.listCustomers);
router.get("/:id", customerController.getCustomer);

// Only Admin & Sales manage the CRM data
router.post("/", requireRole("ADMIN", "SALES"), customerController.createCustomer);
router.put("/:id", requireRole("ADMIN", "SALES"), customerController.updateCustomer);
router.post("/:id/notes", requireRole("ADMIN", "SALES"), customerController.addFollowUpNote);

export default router;
