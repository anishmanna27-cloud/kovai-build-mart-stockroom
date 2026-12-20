#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/3200fe4722032cc763969425675608678cdb4c0070aeacc1815de450e2da20d3/contract';
import startContract from '../../snapshots/3200fe4722032cc763969425675608678cdb4c0070aeacc1815de450e2da20d3/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/6167744e79da5f0f4e8902a8b5fcc7fe9c818e6c8421e2235c1c70df46ddfff8/contract';
import endContract from '../../snapshots/6167744e79da5f0f4e8902a8b5fcc7fe9c818e6c8421e2235c1c70df46ddfff8/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'purchase_order_lines',
        columns: [
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('itemVariantId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('orderedQuantity', 'numeric(18,3)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 18, scale: 3 } },
          }),
          col('purchaseOrderId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('receivedQuantity', 'numeric(18,3)', {
            notNull: true,
            default: lit('0.000'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 18, scale: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'purchase_orders',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('poNumber', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('siteId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('supplierName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'receipts',
        columns: [
          col('actorId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('grossWeight', 'numeric(18,3)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 18, scale: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('netWeight', 'numeric(18,3)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 18, scale: 3 } },
          }),
          col('purchaseOrderLineId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('quantity', 'numeric(18,3)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 18, scale: 3 } },
          }),
          col('stockMovementId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('tareWeight', 'numeric(18,3)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 18, scale: 3 } },
          }),
          col('weighbridgeSlipNumber', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'purchase_orders',
        constraint: 'purchase_orders_siteId_poNumber_key',
        columns: ['siteId', 'poNumber'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'receipts',
        constraint: 'receipts_stockMovementId_key',
        columns: ['stockMovementId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'purchase_order_lines',
        index: 'purchase_order_lines_itemVariantId_idx_6c8876dc',
        columns: ['itemVariantId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'purchase_order_lines',
        index: 'purchase_order_lines_purchaseOrderId_idx_3e3a8c45',
        columns: ['purchaseOrderId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'purchase_orders',
        index: 'purchase_orders_siteId_idx_cabdc5ab',
        columns: ['siteId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'receipts',
        index: 'receipts_purchaseOrderLineId_idx_0b6b66fb',
        columns: ['purchaseOrderLineId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'purchase_order_lines',
        foreignKey: {
          name: 'purchase_order_lines_itemVariantId_fkey',
          columns: ['itemVariantId'],
          references: { schema: 'public', table: 'item_variants', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'purchase_order_lines',
        foreignKey: {
          name: 'purchase_order_lines_purchaseOrderId_fkey',
          columns: ['purchaseOrderId'],
          references: { schema: 'public', table: 'purchase_orders', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'purchase_orders',
        foreignKey: {
          name: 'purchase_orders_siteId_fkey',
          columns: ['siteId'],
          references: { schema: 'public', table: 'sites', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'receipts',
        foreignKey: {
          name: 'receipts_purchaseOrderLineId_fkey',
          columns: ['purchaseOrderLineId'],
          references: { schema: 'public', table: 'purchase_order_lines', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'receipts',
        foreignKey: {
          name: 'receipts_stockMovementId_fkey',
          columns: ['stockMovementId'],
          references: { schema: 'public', table: 'stock_movements', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
