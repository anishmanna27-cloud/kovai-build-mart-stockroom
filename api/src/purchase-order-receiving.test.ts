import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { db } from "./db.js";

test("purchase orders allow part receipts and reject over-receipts", async () => {
  const baseUrl = "http://127.0.0.1:3000";

  try {
    const company = await db.orm.public.Company.create({
      code: `po-test-${randomUUID()}`,
      name: "PO Test Company",
    });

    const site = await db.orm.public.Site.create({
      companyId: company.id,
      code: "TEST-YARD",
      name: "Test Yard",
      type: "YARD",
    });

    const item = await db.orm.public.ItemVariant.create({
      companyId: company.id,
      itemCode: "TEST-CEMENT",
      name: "Test Cement",
    });

    const orderResponse = await fetch(`${baseUrl}/api/v1/purchase-orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        poNumber: "PO-TEST-001",
        supplierName: "Test Supplier",
        siteId: site.id,
        lines: [
          {
            itemVariantId: item.id,
            orderedQuantity: "5",
          },
        ],
      }),
    });

    assert.equal(orderResponse.status, 201);
    const order = await orderResponse.json();

    const receive = (quantity: string) =>
      fetch(`${baseUrl}/api/v1/receipts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purchaseOrderLineId: order.lines[0].id,
          quantity,
          actorId: "local-test-actor",
        }),
      });

    // Partial receipt
    const partial = await receive("3");
    assert.equal(partial.status, 201);

    const partialResult = await partial.json();
    assert.equal(partialResult.remainingQuantity, "2.000");

    // Over-receipt
    const excess = await receive("4");
    assert.equal(excess.status, 409);

    // Verify that the order quantities are unchanged
    const orderDetails = await fetch(
      `${baseUrl}/api/v1/purchase-orders/${order.purchaseOrder.id}`,
    );

    assert.equal(orderDetails.status, 200);
    const details = await orderDetails.json();

    assert.equal(details.lines[0].receivedQuantity, "3.000");
    assert.equal(details.lines[0].remainingQuantity, "2.000");

    // Verify stock movement
    const stock = await fetch(
      `${baseUrl}/stock-on-hand?itemVariantId=${item.id}&siteId=${site.id}`,
    );

    assert.equal(stock.status, 200);
    assert.equal(Number((await stock.json()).stockOnHand), 3);
  } finally {
    await db.close();
  }
});
