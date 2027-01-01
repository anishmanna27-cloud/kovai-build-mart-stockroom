#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/02f376d0fdd614177a07fdb43c661bd920ef4f4d40f202aab8124777f998008c/contract';
import startContract from '../../snapshots/02f376d0fdd614177a07fdb43c661bd920ef4f4d40f202aab8124777f998008c/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/7f1b552420720913c63dd1e57ba45420718a53d1b8da22e594fbfd0e47b74cc4/contract';
import endContract from '../../snapshots/7f1b552420720913c63dd1e57ba45420718a53d1b8da22e594fbfd0e47b74cc4/contract.json' with { type: 'json' };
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
        table: 'transfer_items',
        columns: [
          col('dispatchedQuantity', 'numeric(18,3)', {
            notNull: true,
            default: lit('0.000'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 18, scale: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('inboundMovementId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('itemVariantId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('outboundMovementId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('quantity', 'numeric(18,3)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 18, scale: 3 } },
          }),
          col('receivedQuantity', 'numeric(18,3)', {
            notNull: true,
            default: lit('0.000'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 18, scale: 3 } },
          }),
          col('transferId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'transfers',
        columns: [
          col('companyId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('destinationSiteId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('dispatchedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('dispatchedBy', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('receivedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('receivedBy', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('sourceSiteId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('DRAFT'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('transferNumber', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'transfers_status_check_91b4f970',
            sql`"status" IN ('DRAFT', 'DISPATCHED', 'RECEIVED')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'transfer_items',
        constraint: 'transfer_items_inboundMovementId_key',
        columns: ['inboundMovementId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'transfer_items',
        constraint: 'transfer_items_outboundMovementId_key',
        columns: ['outboundMovementId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'transfer_items',
        constraint: 'transfer_items_transferId_itemVariantId_key',
        columns: ['transferId', 'itemVariantId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'transfers',
        constraint: 'transfers_companyId_transferNumber_key',
        columns: ['companyId', 'transferNumber'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'transfer_items',
        index: 'transfer_items_itemVariantId_idx_6c8876dc',
        columns: ['itemVariantId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'transfer_items',
        index: 'transfer_items_transferId_idx_2ecab561',
        columns: ['transferId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'transfers',
        index: 'transfers_companyId_destinationSiteId_status_idx_f8a36f71',
        columns: ['companyId', 'destinationSiteId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'transfers',
        index: 'transfers_companyId_idx_33acc5ed',
        columns: ['companyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'transfers',
        index: 'transfers_destinationSiteId_idx_f4d971da',
        columns: ['destinationSiteId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'transfers',
        index: 'transfers_sourceSiteId_idx_56bd6821',
        columns: ['sourceSiteId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'transfer_items',
        foreignKey: {
          name: 'transfer_items_itemVariantId_fkey',
          columns: ['itemVariantId'],
          references: { schema: 'public', table: 'item_variants', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'transfer_items',
        foreignKey: {
          name: 'transfer_items_transferId_fkey',
          columns: ['transferId'],
          references: { schema: 'public', table: 'transfers', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'transfer_items',
        foreignKey: {
          name: 'transfer_items_inboundMovementId_fkey',
          columns: ['inboundMovementId'],
          references: { schema: 'public', table: 'stock_movements', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'transfer_items',
        foreignKey: {
          name: 'transfer_items_outboundMovementId_fkey',
          columns: ['outboundMovementId'],
          references: { schema: 'public', table: 'stock_movements', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'transfers',
        foreignKey: {
          name: 'transfers_companyId_fkey',
          columns: ['companyId'],
          references: { schema: 'public', table: 'companies', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'transfers',
        foreignKey: {
          name: 'transfers_destinationSiteId_fkey',
          columns: ['destinationSiteId'],
          references: { schema: 'public', table: 'sites', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'transfers',
        foreignKey: {
          name: 'transfers_sourceSiteId_fkey',
          columns: ['sourceSiteId'],
          references: { schema: 'public', table: 'sites', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
