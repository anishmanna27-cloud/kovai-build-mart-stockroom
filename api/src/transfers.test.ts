import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { db } from "./db.js";

test("transfer dispatch and receipt move stock once and reject illegal transitions", async () => {
  const base = process.env.TEST_API_URL ?? "http://127.0.0.1:3000";
  const tag = randomUUID();
  try {
    const company = await db.orm.public.Company.create({ code: "transfer-" + tag, name: "Transfer test" });
    const other = await db.orm.public.Company.create({ code: "other-" + tag, name: "Other company" });
    const source = await db.orm.public.Site.create({ companyId: company.id, name: "Yard", code: "YARD", type: "YARD" });
    const destination = await db.orm.public.Site.create({ companyId: company.id, name: "Store", code: "STORE", type: "SHOWROOM" });
    const foreign = await db.orm.public.Site.create({ companyId: other.id, name: "Other yard", code: "YARD", type: "YARD" });
    const item = await db.orm.public.ItemVariant.create({ companyId: company.id, itemCode: "CEMENT", name: "Cement" });
    const second = await db.orm.public.ItemVariant.create({ companyId: company.id, itemCode: "STEEL", name: "Steel" });
    await db.orm.public.StockMovement.create({ itemVariantId: item.id, siteId: source.id, quantity: "100", actorId: "test" });
    await db.orm.public.StockMovement.create({ itemVariantId: second.id, siteId: source.id, quantity: "5.500", actorId: "test" });

    const request = (path: string, body?: object, tenant = company.id) => fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "x-company-id": tenant },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const stock = async (siteId: string, itemVariantId = item.id) => {
      const response = await request(`/stock-on-hand?siteId=${siteId}&itemVariantId=${itemVariantId}`);
      assert.equal(response.status, 200);
      const data = await response.json();
      return [Number(data.stockOnHand), Number(data.stockInTransit)];
    };
    const prefix = "/api/v1/transfers";
    const body = {
      transferNumber: "TR-001", sourceSiteId: source.id, destinationSiteId: destination.id,
      items: [{ itemVariantId: item.id, quantity: "20" }, { itemVariantId: second.id, quantity: "2.125" }],
    };
    assert.equal((await request(prefix, { ...body, destinationSiteId: foreign.id })).status, 404);
    assert.equal((await request(prefix, { ...body, destinationSiteId: source.id })).status, 400);
    assert.equal((await request(prefix, { ...body, status: "RECEIVED" })).status, 400);
    assert.equal((await request(prefix, { ...body, items: [{ itemVariantId: item.id, quantity: "-1" }] })).status, 400);
    const created = await request(prefix, body);
    assert.equal(created.status, 201);
    const draft = await created.json();
    assert.equal(draft.status, "DRAFT");
    assert.equal((await request(prefix, body)).status, 409);
    const path = prefix + "/" + draft.id;
    const actor = { actorId: "test-actor" };
    assert.equal((await request(path + "/receive", actor)).status, 409);
    assert.equal((await request(path, undefined, other.id)).status, 404);
    assert.equal((await request(path + "/dispatch", actor, other.id)).status, 404);
    assert.deepEqual(await stock(source.id), [100, 0]);
    assert.deepEqual(await stock(destination.id), [0, 0]);

    // Concurrent dispatch attempts: only one may create outbound movements.
    const dispatches = await Promise.all([request(path + "/dispatch", actor), request(path + "/dispatch", actor)]);
    assert.deepEqual(dispatches.map(response => response.status).sort(), [200, 409]);
    const dispatched = await dispatches.find(response => response.status === 200)!.json();
    assert.equal(dispatched.status, "DISPATCHED");
    assert.ok(dispatched.dispatchedAt);
    assert.deepEqual(await stock(source.id), [80, 0]);
    assert.deepEqual(await stock(destination.id), [0, 20]);
    assert.deepEqual(await stock(destination.id, second.id), [0, 2.125]);
    assert.equal((await request(path + "/receive", { ...actor, quantity: "1" })).status, 400);

    // Another transfer with insufficient stock on its second line must not debit the first.
    const tooMuch = await request(prefix, { ...body, transferNumber: "TR-002", items: [
      { itemVariantId: item.id, quantity: "1" }, { itemVariantId: second.id, quantity: "100" },
    ] });
    assert.equal(tooMuch.status, 201);
    const excess = await tooMuch.json();
    assert.equal((await request(prefix + "/" + excess.id + "/dispatch", actor)).status, 409);
    assert.deepEqual(await stock(source.id), [80, 0]);

    const receipts = await Promise.all([request(path + "/receive", actor), request(path + "/receive", actor)]);
    assert.deepEqual(receipts.map(response => response.status).sort(), [200, 409]);
    const received = await receipts.find(response => response.status === 200)!.json();
    assert.equal(received.status, "RECEIVED");
    assert.ok(received.receivedAt);
    for (const line of received.items) {
      assert.equal(Number(line.inTransitQuantity), 0);
      assert.ok(line.outboundMovementId);
      assert.ok(line.inboundMovementId);
    }
    assert.equal((await request(path + "/dispatch", actor)).status, 409);
    assert.deepEqual(await stock(source.id), [80, 0]);
    assert.deepEqual(await stock(destination.id), [20, 0]);
    assert.deepEqual(await stock(destination.id, second.id), [2.125, 0]);
    const movements = await db.orm.public.StockMovement.where({ itemVariantId: item.id }).all();
    assert.equal(movements.length, 3); // opening stock, dispatch, receipt
  } finally {
    await db.close();
  }
});
