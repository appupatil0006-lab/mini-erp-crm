import assert from "assert";
import { createChallanSchema } from "../src/validators/challanValidators";
import { createProductSchema, stockMovementSchema } from "../src/validators/productValidators";
import { createCustomerSchema } from "../src/validators/customerValidators";

console.log("🧪 Running Mini ERP + CRM Validation & Business Logic Tests...\n");

// Test 1: Customer validation
try {
  const validCustomer = createCustomerSchema.parse({
    name: "Acme Corp",
    mobile: "9876543210",
    customerType: "WHOLESALE",
    status: "ACTIVE",
  });
  assert.strictEqual(validCustomer.name, "Acme Corp");
  console.log("✅ Customer validation test passed");
} catch (e) {
  console.error("❌ Customer validation test failed", e);
  process.exit(1);
}

// Test 2: Product validation
try {
  const validProduct = createProductSchema.parse({
    name: "Widget A",
    sku: "WIDGET-001",
    unitPrice: 49.99,
    currentStock: 100,
    minStockAlert: 10,
    imageUrl: "https://example.com/widget.jpg",
  });
  assert.strictEqual(validProduct.sku, "WIDGET-001");
  console.log("✅ Product validation test passed");
} catch (e) {
  console.error("❌ Product validation test failed", e);
  process.exit(1);
}

// Test 3: Stock Movement schema validation
try {
  const validMovement = stockMovementSchema.parse({
    quantity: 50,
    type: "IN",
    reason: "Restock PO #1002",
  });
  assert.strictEqual(validMovement.type, "IN");
  console.log("✅ Stock movement validation test passed");
} catch (e) {
  console.error("❌ Stock movement validation test failed", e);
  process.exit(1);
}

// Test 4: Challan validation - rejects zero quantity items
try {
  let threw = false;
  try {
    createChallanSchema.parse({
      customerId: 1,
      status: "CONFIRMED",
      items: [{ productId: 1, quantity: 0 }],
    });
  } catch {
    threw = true;
  }
  assert.strictEqual(threw, true, "Should throw error for zero quantity items");
  console.log("✅ Challan validation test passed (rejects 0 qty)");
} catch (e) {
  console.error("❌ Challan validation test failed", e);
  process.exit(1);
}

// Test 5: Challan validation - requires at least 1 item
try {
  let threw = false;
  try {
    createChallanSchema.parse({
      customerId: 1,
      status: "DRAFT",
      items: [],
    });
  } catch {
    threw = true;
  }
  assert.strictEqual(threw, true, "Should throw error for empty items array");
  console.log("✅ Challan validation test passed (requires items)");
} catch (e) {
  console.error("❌ Challan validation test failed", e);
  process.exit(1);
}

console.log("\n🎉 All unit & validation tests passed successfully!");
