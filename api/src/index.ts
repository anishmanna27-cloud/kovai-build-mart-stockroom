import express from "express";
import { db, contract } from "./db.js";
const app = express();
app.use(express.json());
const port = 3000;
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/db/health", async (_req, res) => {
  try {
    const dbKeys = Object.keys(db);
    const contractModels = Object.keys(contract.domain.namespaces.public.models);
    res.json({ status: "debug", dbKeys, contractModels });
  } catch (err) {
    res.status(500).json({
      status: "error",
      message: err instanceof Error ? err.message : String(err),
    });
  }
});
app.listen(port, "127.0.0.1", () =>
  console.log("StockRoom API running at http://127.0.0.1:" + port),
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

  const result = await db.orm.public.StockMovement.where({
    itemVariantId,
    siteId,
  }).aggregate((aggregate) => ({
    stockOnHand: aggregate.sum("quantity"),
  }));

  res.json({
    itemVariantId,
    siteId,
    stockOnHand: result.stockOnHand ?? "0",
  });
});
