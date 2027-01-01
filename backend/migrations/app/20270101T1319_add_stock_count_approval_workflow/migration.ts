#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/64dfe96fed4a14459dea34de79ec656943fd891af61256199d89baac5c06a219/contract';
import endContract from '../../snapshots/64dfe96fed4a14459dea34de79ec656943fd891af61256199d89baac5c06a219/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/7f1b552420720913c63dd1e57ba45420718a53d1b8da22e594fbfd0e47b74cc4/contract';
import startContract from '../../snapshots/7f1b552420720913c63dd1e57ba45420718a53d1b8da22e594fbfd0e47b74cc4/contract.json' with { type: 'json' };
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
        table: 'stock_adjustments',
        columns: [
          col('appliedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('reason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('rejectionReason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('requestedBy', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('reviewedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('reviewedBy', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('stockCountId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('totalLines', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'stock_adjustments_status_check_4eae16f8',
            sql`"status" IN ('PENDING', 'APPLIED', 'REJECTED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'stock_count_lines',
        columns: [
          col('countedQuantity', 'numeric(18,3)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 18, scale: 3 } },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('differenceQuantity', 'numeric(18,3)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 18, scale: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('itemVariantId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('stockCountId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('systemQuantity', 'numeric(18,3)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 18, scale: 3 } },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'stock_count_lines_status_check_924579eb',
            sql`"status" IN ('MATCHED', 'DIFFERENCE')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'stock_counts',
        columns: [
          col('companyId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('countNumber', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('countedBy', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('rejectionReason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('reviewedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('reviewedBy', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('siteId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('DRAFT'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('submittedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'stock_counts_status_check_4dfdef61',
            sql`"status" IN ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'COMPLETED', 'CANCELLED')`,
          ),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'stock_movements',
        column: col('stockAdjustmentId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'stock_adjustments',
        constraint: 'stock_adjustments_stockCountId_key',
        columns: ['stockCountId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'stock_count_lines',
        constraint: 'stock_count_lines_stockCountId_itemVariantId_key',
        columns: ['stockCountId', 'itemVariantId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'stock_counts',
        constraint: 'stock_counts_companyId_countNumber_key',
        columns: ['companyId', 'countNumber'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_adjustments',
        index: 'stock_adjustments_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_count_lines',
        index: 'stock_count_lines_itemVariantId_idx_6c8876dc',
        columns: ['itemVariantId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_count_lines',
        index: 'stock_count_lines_stockCountId_idx_9675e8d5',
        columns: ['stockCountId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_counts',
        index: 'stock_counts_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_counts',
        index: 'stock_counts_companyId_siteId_status_idx_e78121f7',
        columns: ['companyId', 'siteId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_counts',
        index: 'stock_counts_siteId_idx_cabdc5ab',
        columns: ['siteId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_movements',
        index: 'stock_movements_stockAdjustmentId_idx_5d4545ca',
        columns: ['stockAdjustmentId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_adjustments',
        foreignKey: {
          name: 'stock_adjustments_stockCountId_fkey',
          columns: ['stockCountId'],
          references: { schema: 'public', table: 'stock_counts', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_count_lines',
        foreignKey: {
          name: 'stock_count_lines_itemVariantId_fkey',
          columns: ['itemVariantId'],
          references: { schema: 'public', table: 'item_variants', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_count_lines',
        foreignKey: {
          name: 'stock_count_lines_stockCountId_fkey',
          columns: ['stockCountId'],
          references: { schema: 'public', table: 'stock_counts', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_counts',
        foreignKey: {
          name: 'stock_counts_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'companies', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_counts',
        foreignKey: {
          name: 'stock_counts_siteId_fkey',
          columns: ['siteId'],
          references: { schema: 'public', table: 'sites', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_movements',
        foreignKey: {
          name: 'stock_movements_stockAdjustmentId_fkey',
          columns: ['stockAdjustmentId'],
          references: { schema: 'public', table: 'stock_adjustments', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
