#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/02f376d0fdd614177a07fdb43c661bd920ef4f4d40f202aab8124777f998008c/contract';
import endContract from '../../snapshots/02f376d0fdd614177a07fdb43c661bd920ef4f4d40f202aab8124777f998008c/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/6167744e79da5f0f4e8902a8b5fcc7fe9c818e6c8421e2235c1c70df46ddfff8/contract';
import startContract from '../../snapshots/6167744e79da5f0f4e8902a8b5fcc7fe9c818e6c8421e2235c1c70df46ddfff8/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'import_batches',
        columns: [
          col('actorId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('companyId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fileHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('fileName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'import_batches_status_check_48358bb5',
            sql`"status" IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'import_rows',
        columns: [
          col('batchId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('itemVariantId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('outcome', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('reason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('rowNumber', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('sourceData', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'import_rows_outcome_check_73435778',
            sql`"outcome" IN ('LOADED', 'CORRECTED', 'SKIPPED')`,
          ),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'item_variants',
        column: col('grade', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'item_variants',
        column: col('hsnCode', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'item_variants',
        column: col('rate', 'numeric', { codecRef: { codecId: 'pg/numeric@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'item_variants',
        column: col('size', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'stock_movements',
        column: col('importRowId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'import_batches',
        constraint: 'import_batches_companyId_fileHash_key',
        columns: ['companyId', 'fileHash'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'import_rows',
        constraint: 'import_rows_batchId_rowNumber_key',
        columns: ['batchId', 'rowNumber'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'stock_movements',
        constraint: 'stock_movements_importRowId_siteId_key',
        columns: ['importRowId', 'siteId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'import_batches',
        index: 'import_batches_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'import_rows',
        index: 'import_rows_batchId_idx_84d4b0b9',
        columns: ['batchId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'import_rows',
        index: 'import_rows_itemVariantId_idx_6c8876dc',
        columns: ['itemVariantId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_movements',
        index: 'stock_movements_importRowId_idx_c858069d',
        columns: ['importRowId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'import_batches',
        foreignKey: {
          name: 'import_batches_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'companies', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'import_rows',
        foreignKey: {
          name: 'import_rows_batchId_fkey',
          columns: ['batchId'],
          references: { schema: 'public', table: 'import_batches', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'import_rows',
        foreignKey: {
          name: 'import_rows_itemVariantId_fkey',
          columns: ['itemVariantId'],
          references: { schema: 'public', table: 'item_variants', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_movements',
        foreignKey: {
          name: 'stock_movements_importRowId_fkey',
          columns: ['importRowId'],
          references: { schema: 'public', table: 'import_rows', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
