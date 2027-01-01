import express from "express";
import { db, contract } from "./db.js";
import { transfers } from "./transfers.js";
import { stockCounts } from "./stock-counts.js";

const app = express();
app.use(express.json());
app.use(["/stock-on-hand", "/api/v1/transfers", "/api/v1/stock-counts"], (req, res, next) => {
  const origin = req.get("Origin");
  res.vary("Origin");
  if (
    origin &&
    [
      "https://stockroom-staging-web-xi8j.onrender.com",
      "http://localhost:5173",
      "http://127.0.0.1:5173",
    ].includes(origin)
  ) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Access-Control-Allow-Headers", "Content-Type, x-company-id");
    res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});
app.use("/api/v1/transfers", transfers);
const port = Number(process.env.PORT || 3000);
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/db/health", async (_req, res) => {
  try {
    const dbKeys = Object.keys(db);
    const contractModels = Object.keys(
      contract.domain.namespaces.public.models,
    );
    res.json({ status: "debug", dbKeys, contractModels });
  } catch (err) {
    res.status(500).json({
      status: "error",
      message: err instanceof Error ? err.message : String(err),
    });
  }
});
app.listen(port, "0.0.0.0", () =>
  console.log(`StockRoom API running on port ${port}`),
);

app.post("/stock-movements", async (req, res) => {
  const { itemVariantId, siteId, actorId, quantity } = req.body ?? {};

  if (
    typeof itemVariantId !== "string" ||
    !itemVariantId.trim() ||
    typeof siteId !== "string" ||
    !siteId.trim() ||
    typeof actorId !== "string" ||
    !actorId.trim() ||
    typeof quantity !== "string" ||
    !/^-?\d+(?:\.\d+)?$/.test(quantity) ||
    !/[1-9]/.test(quantity)
  ) {
    res.status(400).json({
      error:
        "itemVariantId, siteId, actorId and a nonzero decimal quantity are required",
    });
    return;
  }

  const movement = await db.orm.public.StockMovement.create({
    itemVariantId,
    siteId,
    actorId,
    quantity,
  });

  res.status(201).json(movement);
});

app.get("/stock-on-hand", async (req, res) => {
  const callerCompanyId = req.get("x-company-id");
  if (typeof callerCompanyId !== "string" || !callerCompanyId.trim()) {
    res.status(401).json({ error: "x-company-id header is required" });
    return;
  }
  const { itemVariantId, siteId } = req.query;

  if (
    typeof itemVariantId !== "string" ||
    !itemVariantId.trim() ||
    typeof siteId !== "string" ||
    !siteId.trim()
  ) {
    res.status(400).json({ error: "itemVariantId and siteId are required" });
    return;
  }

  const site = await db.orm.public.Site.first({ id: siteId });
  if (!site) {
    res.status(404).json({ error: "Site not found" });
    return;
  }
  if (site.companyId !== callerCompanyId.trim()) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const item = await db.orm.public.ItemVariant.first({ id: itemVariantId });
  if (!item || item.companyId !== site.companyId) {
    res.status(404).json({ error: "Item variant not found" });
    return;
  }
  const balances = await db.transaction(async (tx) => {
    await tx.orm.public.Site.where({ id: siteId, companyId: site.companyId })
      .forUpdate()
      .first();
    const result = await tx.orm.public.StockMovement.where({
      itemVariantId,
      siteId,
    }).aggregate((aggregate) => ({ stockOnHand: aggregate.sum("quantity") }));
    const incoming = await tx.orm.public.Transfer.where({
      companyId: site.companyId,
      destinationSiteId: siteId,
      status: "DISPATCHED",
    })
      .include("items")
      .all();
    let inTransit = 0n;
    for (const transfer of incoming) {
      for (const line of transfer.items) {
        if (line.itemVariantId === itemVariantId) {
          inTransit +=
            toMilliUnits(line.dispatchedQuantity) -
            toMilliUnits(line.receivedQuantity);
        }
      }
    }
    return {
      stockOnHand: result.stockOnHand ?? "0",
      stockInTransit: fromMilliUnits(inTransit),
    };
  });

  res.json({ itemVariantId, siteId, ...balances });
});

app.post("/api/v1/purchase-orders", async (req, res) => {
  const { poNumber, supplierName, siteId, lines } = req.body ?? {};

  if (
    typeof poNumber !== "string" ||
    !poNumber.trim() ||
    typeof supplierName !== "string" ||
    !supplierName.trim() ||
    typeof siteId !== "string" ||
    !siteId.trim() ||
    !Array.isArray(lines) ||
    lines.length === 0
  ) {
    res.status(400).json({ error: "Invalid purchase order details" });
    return;
  }

  for (const line of lines) {
    if (
      !line ||
      typeof line.itemVariantId !== "string" ||
      !line.itemVariantId.trim() ||
      typeof line.orderedQuantity !== "string" ||
      !/^\d{1,15}(?:\.\d{1,3})?$/.test(line.orderedQuantity) ||
      !/[1-9]/.test(line.orderedQuantity)
    ) {
      res.status(400).json({ error: "Invalid purchase order line" });
      return;
    }
  }

  const site = await db.orm.public.Site.first({ id: siteId });

  if (!site) {
    res.status(404).json({ error: "Site not found" });
    return;
  }

  for (const line of lines) {
    const item = await db.orm.public.ItemVariant.first({
      id: line.itemVariantId,
    });

    if (!item || item.companyId !== site.companyId) {
      res.status(404).json({ error: "Item variant not found" });
      return;
    }
  }

  const result = await db.transaction(async (tx) => {
    const purchaseOrder = await tx.orm.public.PurchaseOrder.create({
      poNumber,
      supplierName,
      siteId,
    });

    const orderLines = [];

    for (const line of lines) {
      const orderLine = await tx.orm.public.PurchaseOrderLine.create({
        purchaseOrderId: purchaseOrder.id,
        itemVariantId: line.itemVariantId,
        orderedQuantity: line.orderedQuantity,
      });

      orderLines.push(orderLine);
    }

    return { purchaseOrder, lines: orderLines };
  });

  res.status(201).json(result);
});

function toMilliUnits(quantity: string): bigint {
  const [whole = "0", fraction = ""] = quantity.split(".");
  return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, "0"));
}

function fromMilliUnits(quantity: bigint): string {
  return `${quantity / 1000n}.${(quantity % 1000n)
    .toString()
    .padStart(3, "0")}`;
}

app.post("/api/v1/receipts", async (req, res) => {
  const { purchaseOrderLineId, quantity, actorId } = req.body ?? {};

  if (
    typeof purchaseOrderLineId !== "string" ||
    !purchaseOrderLineId.trim() ||
    typeof actorId !== "string" ||
    !actorId.trim() ||
    typeof quantity !== "string" ||
    !/^\d{1,15}(?:\.\d{1,3})?$/.test(quantity) ||
    !/[1-9]/.test(quantity)
  ) {
    res.status(400).json({ error: "Invalid receipt details" });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const line = await tx.orm.public.PurchaseOrderLine.where({
      id: purchaseOrderLineId,
    })
      .forUpdate()
      .first();

    if (!line) {
      return {
        status: 404,
        body: { error: "Purchase order line not found" },
      };
    }

    const ordered = toMilliUnits(line.orderedQuantity);
    const received = toMilliUnits(line.receivedQuantity);
    const receiving = toMilliUnits(quantity);
    const remaining = ordered - received;

    if (receiving > remaining) {
      return {
        status: 409,
        body: {
          error: "Receipt exceeds ordered quantity",
          remainingQuantity: fromMilliUnits(remaining),
        },
      };
    }

    const order = await tx.orm.public.PurchaseOrder.first({
      id: line.purchaseOrderId,
    });

    if (!order) {
      return {
        status: 404,
        body: { error: "Purchase order not found" },
      };
    }

    const movement = await tx.orm.public.StockMovement.create({
      itemVariantId: line.itemVariantId,
      siteId: order.siteId,
      quantity,
      actorId,
    });

    const receipt = await tx.orm.public.Receipt.create({
      purchaseOrderLineId,
      stockMovementId: movement.id,
      quantity,
      actorId,
    });

    const totalReceived = received + receiving;

    await tx.orm.public.PurchaseOrderLine.where({
      id: purchaseOrderLineId,
    }).update({
      receivedQuantity: fromMilliUnits(totalReceived),
    });

    return {
      status: 201,
      body: {
        receipt,
        orderedQuantity: fromMilliUnits(ordered),
        receivedQuantity: fromMilliUnits(totalReceived),
        remainingQuantity: fromMilliUnits(ordered - totalReceived),
      },
    };
  });

  res.status(result.status).json(result.body);
});

app.get("/api/v1/purchase-orders/:id", async (req, res) => {
  const order = await db.orm.public.PurchaseOrder.first({
    id: req.params.id,
  });

  if (!order) {
    res.status(404).json({ error: "Purchase order not found" });
    return;
  }

  const lines = await db.orm.public.PurchaseOrderLine.where({
    purchaseOrderId: order.id,
  }).all();

  res.json({
    purchaseOrder: order,
    lines: lines.map((line) => ({
      ...line,
      remainingQuantity: fromMilliUnits(
        toMilliUnits(line.orderedQuantity) -
          toMilliUnits(line.receivedQuantity),
      ),
    })),
  });
});

app.use("/api/v1/stock-counts", stockCounts);
