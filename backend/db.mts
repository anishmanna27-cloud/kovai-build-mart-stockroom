import { config } from "dotenv";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "./prisma/contract.d.ts";

const envPath = fileURLToPath(new URL("./.env", import.meta.url));
config();
if (process.env["DATABASE_URL"] === undefined) {
  config({ path: envPath });
}

const url = process.env["DATABASE_URL"];
if (!url) {
  throw new Error(`Missing DATABASE_URL. Expected it in environment or ${envPath}`);
}

const require = createRequire(import.meta.url);
const contractJson = require("./prisma/contract.json");

export const contract = contractFromJson<Contract>(contractJson);
export const db = postgres({ contract, url });
