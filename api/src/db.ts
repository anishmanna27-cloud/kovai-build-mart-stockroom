import 'dotenv/config';
import path from 'node:path';
import { createRequire } from 'node:module';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from '../../backend/prisma/contract.d.ts';

const require = createRequire(import.meta.url);
const envPath = path.resolve(import.meta.dirname, '../../backend/.env');
if (process.env['DATABASE_URL'] === undefined) {
  const dotenv = require('dotenv');
  dotenv.config({ path: envPath });
}

const contractJson = require('../../backend/prisma/contract.json');
const url = process.env['DATABASE_URL'];
if (!url) {
  throw new Error(`Missing DATABASE_URL. Expected it in environment or ${envPath}`);
}

export const contract = contractFromJson<Contract>(contractJson);
export const db = postgres({ contract, url });
