import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const contractJson = JSON.parse(fs.readFileSync(path.join(__dirname, 'contract.json'), 'utf-8'));

export const contract = contractFromJson(contractJson);

export const db = postgres({
  contract,
  url: process.env['DATABASE_URL'],
});