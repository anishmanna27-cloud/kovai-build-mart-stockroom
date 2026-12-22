import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { db } from "./db.js";

test("company A cannot read company B stock on hand", async () => {
  const baseUrl = "http://127.0.0.1:3000";
  const tag = randomUUID().slice(0, 8);

  try {
    const companyA = await db.orm.public.Company.create({ code: `co-a-${tag}`, name: "Company A" });
    const companyB = await db.orm.public.Company.create({ code: `co-b-${tag}`, name: "Company B" });

    const siteA = await db.orm.public.Site.create({ companyId: companyA.id, code: "YARD-A", name: "Yard A", type: "YARD" });
    const siteB = await db.orm.public.Site.create({ companyId: companyB.id, code: "YARD-B", name: "Yard B", type: "YARD" });

    const itemA = await db.orm.public.ItemVariant.create({ companyId: companyA.id, itemCode: "ITEM-1", name: "Item A" });
    const itemB = await db.orm.public.ItemVariant.create({ companyId: companyB.id, itemCode: "ITEM-1", name: "Item B" });

    await db.orm.public.StockMovement.create({ itemVariantId: itemA.id, siteId: siteA.id, actorId: "actor-a", quantity: "50" });
    await db.orm.public.StockMovement.create({ itemVariantId: itemB.id, siteId: siteB.id, actorId: "actor-b", quantity: "90" });

    const res = await fetch(`${baseUrl}/stock-on-hand?itemVariantId=${itemB.id}&siteId=${siteB.id}`, {
      headers: { "x-company-id": companyA.id },
    });

    assert.ok([403, 404].includes(res.status), `Expected 403 or 404 for cross-company stock read, got ${res.status}`);
  } finally {
    await db.close();
  }
});
