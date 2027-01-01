import express from "express";
import { db } from "./db.js";

export const stockCounts = express.Router();

stockCounts.post("/", async (req, res) => {
  const { companyId, siteId, countedBy, notes } = req.body ?? {};

  if (
    typeof companyId !== "string" ||
    !companyId.trim() ||
    typeof siteId !== "string" ||
    !siteId.trim() ||
    typeof countedBy !== "string" ||
    !countedBy.trim()
  ) {
    res.status(400).json({
      error: "companyId, siteId and countedBy are required",
    });
    return;
  }

  const site = await db.orm.public.Site.first({
    id: siteId,
  });

  if (!site) {
    res.status(404).json({
      error: "Site not found",
    });
    return;
  }

  if (site.companyId !== companyId) {
    res.status(403).json({
      error: "Site does not belong to company",
    });
    return;
  }

  const count = await db.orm.public.StockCount.create({
    companyId,
    siteId,
    countNumber: `COUNT-${Date.now()}`,
    countedBy,
    notes: typeof notes === "string" ? notes : null,
    status: "DRAFT",
  });

  res.status(201).json(count);
});

async function getSystemQuantity(
  itemVariantId: string,
  siteId: string,
): Promise<string> {
  const result = await db.orm.public.StockMovement.where({
    itemVariantId,
    siteId,
  }).aggregate((aggregate) => ({
    quantity: aggregate.sum("quantity"),
  }));

  return result.quantity ?? "0.000";
}

stockCounts.get("/:id/items", async (req, res) => {
  const count = await db.orm.public.StockCount.first({
    id: req.params.id,
  });

  if (!count) {
    res.status(404).json({
      error: "Stock count not found",
    });
    return;
  }

  const items = await db.orm.public.ItemVariant.where({
    companyId: count.companyId,
    isActive: true,
  }).all();

  const lines = await db.orm.public.StockCountLine.where({
    stockCountId: count.id,
  }).all();

  const lineMap = new Map(lines.map((line) => [line.itemVariantId, line]));

  const response = [];

  for (const item of items) {
    const existingLine = lineMap.get(item.id);
    const systemQuantity = await getSystemQuantity(item.id, count.siteId);

    response.push({
      itemVariantId: item.id,
      itemCode: item.itemCode,
      name: item.name,
      unit: item.unit,
      systemQuantity: existingLine?.systemQuantity ?? systemQuantity,
      countedQuantity: existingLine?.countedQuantity ?? null,
      differenceQuantity: existingLine?.differenceQuantity ?? null,
      status: existingLine?.status ?? null,
      notes: existingLine?.notes ?? null,
    });
  }

  res.json(response);
});

stockCounts.put("/:id/lines/:itemVariantId", async (req, res) => {
  const { countedQuantity, notes } = req.body ?? {};

  if (
    typeof countedQuantity !== "string" ||
    !/^\d{1,15}(?:\.\d{1,3})?$/.test(countedQuantity)
  ) {
    res.status(400).json({
      error: "countedQuantity must be a valid decimal",
    });
    return;
  }

  const count = await db.orm.public.StockCount.first({
    id: req.params.id,
  });

  if (!count) {
    res.status(404).json({
      error: "Stock count not found",
    });
    return;
  }

  if (count.status !== "DRAFT") {
    res.status(409).json({
      error: "Only draft counts can be edited",
    });
    return;
  }

  const item = await db.orm.public.ItemVariant.first({
    id: req.params.itemVariantId,
  });

  if (!item || item.companyId !== count.companyId) {
    res.status(404).json({
      error: "Item variant not found",
    });
    return;
  }

  const systemQuantity = await getSystemQuantity(item.id, count.siteId);

  const systemMilli = toMilliUnits(systemQuantity);
  const countedMilli = toMilliUnits(countedQuantity);
  const differenceMilli = countedMilli - systemMilli;

  const differenceQuantity = fromMilliUnits(differenceMilli);

  const line = await db.orm.public.StockCountLine.upsert({
    conflictOn: { stockCountId: count.id, itemVariantId: item.id },
    create: {
      stockCountId: count.id,
      itemVariantId: item.id,
      systemQuantity,
      countedQuantity,
      differenceQuantity,
      status: differenceMilli === 0n ? "MATCHED" : "DIFFERENCE",
      notes: typeof notes === "string" ? notes : null,
    },
    update: {
      systemQuantity,
      countedQuantity,
      differenceQuantity,
      status: differenceMilli === 0n ? "MATCHED" : "DIFFERENCE",
      notes: typeof notes === "string" ? notes : null,
    },
  });

  res.json(line);
});

function toMilliUnits(quantity: string): bigint {
  const [whole = "0", fraction = ""] = quantity.split(".");
  return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, "0"));
}

function fromMilliUnits(quantity: bigint): string {
  const sign = quantity < 0n ? "-" : "";
  const absolute = quantity < 0n ? -quantity : quantity;

  return `${sign}${absolute / 1000n}.${(absolute % 1000n)
    .toString()
    .padStart(3, "0")}`;
}

stockCounts.post("/:id/submit", async (req, res) => {
  const { submittedBy } = req.body ?? {};

  if (typeof submittedBy !== "string" || !submittedBy.trim()) {
    res.status(400).json({
      error: "submittedBy is required",
    });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const count = await tx.orm.public.StockCount.where({
      id: req.params.id,
    })
      .forUpdate()
      .first();

    if (!count) {
      return {
        status: 404,
        body: {
          error: "Stock count not found",
        },
      };
    }

    if (count.status !== "DRAFT") {
      return {
        status: 409,
        body: {
          error: "Only draft counts can be submitted",
        },
      };
    }

    const lines = await tx.orm.public.StockCountLine.where({
      stockCountId: count.id,
    }).all();

    if (lines.length === 0) {
      return {
        status: 400,
        body: {
          error: "At least one count line is required",
        },
      };
    }

    const differenceLines = lines.filter(
      (line) => line.differenceQuantity !== "0.000",
    );

    if (differenceLines.length === 0) {
      await tx.orm.public.StockCount.where({ id: count.id }).update({
        status: "COMPLETED",
        submittedAt: new Date(),
      });

      return {
        status: 200,
        body: {
          stockCountId: count.id,
          status: "COMPLETED",
          adjustmentRequired: false,
        },
      };
    }

    const adjustment = await tx.orm.public.StockAdjustment.create({
      stockCountId: count.id,
      status: "PENDING",
      totalLines: differenceLines.length,
      requestedBy: submittedBy,
    });

    await tx.orm.public.StockCount.where({ id: count.id }).update({
      status: "PENDING_APPROVAL",
      submittedAt: new Date(),
    });

    return {
      status: 200,
      body: {
        stockCountId: count.id,
        adjustmentId: adjustment.id,
        status: "PENDING_APPROVAL",
        adjustmentRequired: true,
        differenceLines: differenceLines.length,
      },
    };
  });

  res.status(result.status).json(result.body);
});

stockCounts.get("/approvals/pending", async (req, res) => {
  const companyId = req.get("x-company-id");

  if (!companyId) {
    res.status(401).json({
      error: "x-company-id header is required",
    });
    return;
  }

  const adjustments = await db.orm.public.StockAdjustment.where({
    status: "PENDING",
  })
    .include("stockCount")
    .all();

  const result = adjustments.filter(
    (adjustment) => adjustment.stockCount.companyId === companyId,
  );

  res.json(result);
});

stockCounts.post("/adjustments/:id/approve", async (req, res) => {
  const { reviewedBy, reason } = req.body ?? {};

  if (typeof reviewedBy !== "string" || !reviewedBy.trim()) {
    res.status(400).json({
      error: "reviewedBy is required",
    });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const adjustment = await tx.orm.public.StockAdjustment.where({
      id: req.params.id,
    })
      .forUpdate()
      .first();

    if (!adjustment) {
      return {
        status: 404,
        body: {
          error: "Adjustment not found",
        },
      };
    }

    if (adjustment.status !== "PENDING") {
      return {
        status: 409,
        body: {
          error: "Only pending adjustments can be approved",
        },
      };
    }

    if (adjustment.requestedBy === reviewedBy) {
      return {
        status: 403,
        body: {
          error: "The person who submitted the adjustment cannot approve it",
        },
      };
    }

    const count = await tx.orm.public.StockCount.first({
      id: adjustment.stockCountId,
    });

    if (!count) {
      return {
        status: 404,
        body: {
          error: "Stock count not found",
        },
      };
    }

    const lines = await tx.orm.public.StockCountLine.where({
      stockCountId: count.id,
    }).all();

    let createdMovements = 0;

    for (const line of lines) {
      if (line.differenceQuantity === "0.000") {
        continue;
      }

      const currentBalance = await tx.orm.public.StockMovement
        .where({
          itemVariantId: line.itemVariantId,
          siteId: count.siteId,
        })
        .aggregate((aggregate) => ({
          quantity: aggregate.sum("quantity"),
        }));

      const submittedQuantity = toMilliUnits(line.systemQuantity);
      const currentQuantity = toMilliUnits(currentBalance.quantity ?? "0.000");

      if (submittedQuantity !== currentQuantity) {
        return {
          status: 409,
          body: {
            error: "Count is stale because stock changed after submission",
            itemVariantId: line.itemVariantId,
            submittedSystemQuantity: line.systemQuantity,
            currentSystemQuantity: currentBalance.quantity ?? "0.000",
          },
        };
      }

      await tx.orm.public.StockMovement.create({
        itemVariantId: line.itemVariantId,
        siteId: count.siteId,
        quantity: line.differenceQuantity,
        actorId: reviewedBy,
        stockAdjustmentId: adjustment.id,
      });

      createdMovements++;
    }

    await tx.orm.public.StockAdjustment.where({ id: adjustment.id }).update({
      status: "APPLIED",
      reviewedBy,
      reviewedAt: new Date(),
      appliedAt: new Date(),
      reason: typeof reason === "string" ? reason : null,
    });

    await tx.orm.public.StockCount.where({ id: count.id }).update({
      status: "APPROVED",
      reviewedBy,
      reviewedAt: new Date(),
    });

    return {
      status: 200,
      body: {
        adjustmentId: adjustment.id,
        status: "APPLIED",
        createdMovements,
      },
    };
  });

  res.status(result.status).json(result.body);
});

stockCounts.post("/adjustments/:id/reject", async (req, res) => {
  const { reviewedBy, rejectionReason } = req.body ?? {};

  if (
    typeof reviewedBy !== "string" ||
    !reviewedBy.trim() ||
    typeof rejectionReason !== "string" ||
    !rejectionReason.trim()
  ) {
    res.status(400).json({
      error: "reviewedBy and rejectionReason are required",
    });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const adjustment = await tx.orm.public.StockAdjustment.where({
      id: req.params.id,
    })
      .forUpdate()
      .first();

    if (!adjustment) {
      return {
        status: 404,
        body: {
          error: "Adjustment not found",
        },
      };
    }

    if (adjustment.status !== "PENDING") {
      return {
        status: 409,
        body: {
          error: "Only pending adjustments can be rejected",
        },
      };
    }

    await tx.orm.public.StockAdjustment.where({ id: adjustment.id }).update({
      status: "REJECTED",
      reviewedBy,
      reviewedAt: new Date(),
      rejectionReason,
    });

    await tx.orm.public.StockCount.where({
      id: adjustment.stockCountId,
    }).update({
      status: "REJECTED",
      reviewedBy,
      reviewedAt: new Date(),
      rejectionReason,
    });

    return {
      status: 200,
      body: {
        adjustmentId: adjustment.id,
        status: "REJECTED",
      },
    };
  });

  res.status(result.status).json(result.body);
});
