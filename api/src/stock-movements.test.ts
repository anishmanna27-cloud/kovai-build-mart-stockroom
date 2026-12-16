import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { db } from "./db.js";

test("stock movements are append-only and stock on hand is their sum", async () => {
  const baseUrl = "http://127.0.0.1:3000";
  const testCode = `ledger-test-${randomUUID()}`;
  const actorId = "local-test-actor";

  try {
    const company = await db.orm.public.Company.create({
      code: testCode,
      name: "Ledger Test Company",
    });

    const site = await db.orm.public.Site.create({
      companyId: company.id,
      code: "TEST-YARD",
      name: "Ledger Test Yard",
      type: "YARD",
    });

    const item = await db.orm.public.ItemVariant.create({
      companyId: company.id,
      itemCode: "TEST-CEMENT",
      name: "Ledger Test Cement",
    });

    const movementIds: string[] = [];

    for (const quantity of ["100", "-30"]) {
      const response = await fetch(`${baseUrl}/stock-movements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemVariantId: item.id,
          siteId: site.id,
          actorId,
          quantity,
        }),
      });

      assert.equal(response.status, 201);
      const movement = await response.json();
      assert.equal(movement.actorId, actorId);
      assert.ok(
        movement.createdAt && Number.isFinite(Date.parse(movement.createdAt)),
      );
      assert.ok(movement.id);
      movementIds.push(movement.id);
    }

    assert.notEqual(movementIds[0], movementIds[1]);

    const stockUrl = `${baseUrl}/stock-on-hand?itemVariantId=${item.id}&siteId=${site.id}`;
    const before = await fetch(stockUrl);
    assert.equal(before.status, 200);
    assert.equal((await before.json()).stockOnHand, "70");

    const movementUrl = `${baseUrl}/stock-movements/${movementIds[0]}`;
    for (const method of ["PATCH", "DELETE"]) {
      const response = await fetch(movementUrl, { method });
      assert.equal(response.status, 404, `${method} should return 404`);
    }

    const after = await fetch(stockUrl);
    assert.equal(after.status, 200);
    assert.equal((await after.json()).stockOnHand, "70");
  } finally {
    await db.close();
  }
});
