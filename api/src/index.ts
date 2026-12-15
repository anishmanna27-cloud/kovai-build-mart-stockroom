import express from "express";
import { db, contract } from "./db.js";
const app = express();
const port = 3000;
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/db/health", async (_req, res) => {
  try {
    const dbKeys = Object.keys(db);
    const contractModels = Object.keys(contract.models ?? {});
    res.json({ status: "debug", dbKeys, contractModels });
  } catch (err) {
    res.status(500).json({ status: "error", message: err instanceof Error ? err.message : String(err) });
  }
});
app.listen(port, "127.0.0.1", () => console.log("StockRoom API running at http://127.0.0.1:" + port));
