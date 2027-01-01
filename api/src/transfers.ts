import { Router, type Request, type Response } from "express";
import { db } from "./db.js";

export const transfers = Router();

const validId = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const validQuantity = (value: unknown): value is string =>
  typeof value === "string" && /^\d{1,15}(?:\.\d{1,3})?$/.test(value) && /[1-9]/.test(value);
type Line = { itemVariantId: string; quantity: string };

function companyId(req: Request, res: Response) {
  const company = req.get("x-company-id")?.trim();
  if (!company) res.status(401).json({ error: "x-company-id header is required" });
  return company;
}

// Exact comparison, including existing stock movements with more than three decimal places.
function scaled(value: string, scale: number): bigint {
  const negative = value.startsWith("-");
  const [whole = "0", fraction = ""] = value.replace(/^-/, "").split(".");
  const units = BigInt(whole + fraction.padEnd(scale, "0"));
  return negative ? -units : units;
}

function enoughStock(available: string, required: string) {
  const scale = Math.max(available.split(".")[1]?.length ?? 0, required.split(".")[1]?.length ?? 0);
  return scaled(available, scale) >= scaled(required, scale);
}

function formatMilli(value: bigint) {
  return `${value / 1000n}.${(value % 1000n).toString().padStart(3, "0")}`;
}

function withTransit<T extends { status: string; items: { quantity: string; dispatchedQuantity: string; receivedQuantity: string }[] }>(transfer: T) {
  return {
    ...transfer,
    items: transfer.items.map(item => ({
      ...item,
      inTransitQuantity: transfer.status === "DISPATCHED"
        ? formatMilli(scaled(item.dispatchedQuantity, 3) - scaled(item.receivedQuantity, 3))
        : "0.000",
    })),
  };
}

transfers.post("/", async (req, res) => {
  const company = companyId(req, res);
  if (!company) return;
  const { transferNumber, sourceSiteId, destinationSiteId, items } = req.body ?? {};
  if (!validId(transferNumber) || !validId(sourceSiteId) || !validId(destinationSiteId) ||
      sourceSiteId.trim() === destinationSiteId.trim() || !Array.isArray(items) || !items.length ||
      req.body.status !== undefined || items.some(line => !line || !validId(line.itemVariantId) || !validQuantity(line.quantity))) {
    res.status(400).json({ error: "Provide a transfer number, different source and destination sites, and positive item quantities; status is assigned by the API" });
    return;
  }
  const lines: Line[] = items.map(line => ({ itemVariantId: line.itemVariantId.trim(), quantity: line.quantity }));
  if (new Set(lines.map(line => line.itemVariantId)).size !== lines.length) {
    res.status(400).json({ error: "Duplicate item variants are not allowed" });
    return;
  }
  const source = await db.orm.public.Site.first({ id: sourceSiteId.trim(), companyId: company });
  const destination = await db.orm.public.Site.first({ id: destinationSiteId.trim(), companyId: company });
  if (!source || !destination) {
    res.status(404).json({ error: "Source or destination site not found" });
    return;
  }
  if (!source.isActive || !destination.isActive) {
    res.status(409).json({ error: "Both sites must be active" });
    return;
  }
  for (const line of lines) {
    const item = await db.orm.public.ItemVariant.first({ id: line.itemVariantId, companyId: company });
    if (!item || !item.isActive) {
      res.status(404).json({ error: "Active item variant not found" });
      return;
    }
  }

  const result = await db.transaction(async tx => {
    // Serialize creation of transfer numbers within this company.
    await tx.orm.public.Company.where({ id: company }).forUpdate().first();
    if (await tx.orm.public.Transfer.first({ companyId: company, transferNumber: transferNumber.trim() })) return null;
    const transfer = await tx.orm.public.Transfer.create({
      companyId: company, transferNumber: transferNumber.trim(),
      sourceSiteId: source.id, destinationSiteId: destination.id,
    });
    const createdItems = [];
    for (const line of lines) {
      createdItems.push(await tx.orm.public.TransferItem.create({ transferId: transfer.id, ...line }));
    }
    return withTransit({ ...transfer, items: createdItems });
  });
  if (!result) {
    res.status(409).json({ error: "Transfer number already exists" });
    return;
  }
  res.status(201).json(result);
});

transfers.get("/", async (req, res) => {
  const company = companyId(req, res);
  if (!company) return;
  const records = await db.orm.public.Transfer.where({ companyId: company }).include("items").all();
  res.json(records.map(withTransit));
});

transfers.get("/:id", async (req, res) => {
  const company = companyId(req, res);
  if (!company) return;
  const record = await db.orm.public.Transfer.where({ id: req.params.id, companyId: company }).include("items").first();
  if (!record) {
    res.status(404).json({ error: "Transfer not found" });
    return;
  }
  res.json(withTransit(record));
});

function transition(action: "dispatch" | "receive") {
  return async (req: Request<{ id: string }>, res: Response) => {
    const company = companyId(req, res);
    if (!company) return;
    const { actorId } = req.body ?? {};
    if (!validId(actorId) || Object.keys(req.body ?? {}).some(key => key !== "actorId")) {
      res.status(400).json({ error: "Only actorId is required; transfer items and status cannot be changed" });
      return;
    }
    const dispatch = action === "dispatch";
    const result = await db.transaction(async tx => {
      const transfer = await tx.orm.public.Transfer.where({ id: req.params.id, companyId: company }).forUpdate().first();
      if (!transfer) return { status: 404, body: { error: "Transfer not found" } };
      const expected = dispatch ? "DRAFT" : "DISPATCHED";
      if (transfer.status !== expected) {
        return { status: 409, body: { error: `Cannot ${action} a transfer in ${transfer.status} status` } };
      }

      const siteId = dispatch ? transfer.sourceSiteId : transfer.destinationSiteId;
      // Site lock serializes dispatch checks and stock reads with transfer movements.
      const site = await tx.orm.public.Site.where({ id: siteId, companyId: company }).forUpdate().first();
      if (!site) return { status: 404, body: { error: "Transfer site not found" } };
      if (dispatch && !site.isActive) return { status: 409, body: { error: "Source site is inactive" } };
      const items = await tx.orm.public.TransferItem.where({ transferId: transfer.id }).all();
      if (!items.length) return { status: 409, body: { error: "Transfer has no items" } };

      if (dispatch) {
        // Validate every item before performing any writes.
        for (const item of items) {
          const balance = await tx.orm.public.StockMovement.where({ siteId, itemVariantId: item.itemVariantId })
            .aggregate(aggregate => ({ quantity: aggregate.sum("quantity") }));
          if (!enoughStock(balance.quantity ?? "0", item.quantity)) {
            return { status: 409, body: { error: "Insufficient stock to dispatch", itemVariantId: item.itemVariantId, availableQuantity: balance.quantity ?? "0" } };
          }
        }
      }

      for (const item of items) {
        const quantity = dispatch ? item.quantity : item.dispatchedQuantity;
        const movement = await tx.orm.public.StockMovement.create({
          itemVariantId: item.itemVariantId, siteId, actorId: actorId.trim(),
          quantity: dispatch ? "-" + quantity : quantity,
        });
        await tx.orm.public.TransferItem.where({ id: item.id }).update(dispatch
          ? { dispatchedQuantity: quantity, outboundMovementId: movement.id }
          : { receivedQuantity: quantity, inboundMovementId: movement.id });
      }

      await tx.orm.public.Transfer.where({ id: transfer.id }).update(dispatch
        ? { status: "DISPATCHED", dispatchedBy: actorId.trim(), dispatchedAt: new Date() }
        : { status: "RECEIVED", receivedBy: actorId.trim(), receivedAt: new Date() });
      const updated = await tx.orm.public.Transfer.where({ id: transfer.id }).include("items").first();
      if (!updated) throw new Error("Transfer disappeared during transition");
      return { status: 200, body: withTransit(updated) };
    });
    res.status(result.status).json(result.body);
  };
}

transfers.post("/:id/dispatch", transition("dispatch"));
transfers.post("/:id/receive", transition("receive"));
