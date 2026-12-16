#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/3200fe4722032cc763969425675608678cdb4c0070aeacc1815de450e2da20d3/contract';
import endContract from '../../snapshots/3200fe4722032cc763969425675608678cdb4c0070aeacc1815de450e2da20d3/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/5043e32d7137602b3aae44e8b37645b602a82f4383c99d367fc748a7a19daeaa/contract';
import startContract from '../../snapshots/5043e32d7137602b3aae44e8b37645b602a82f4383c99d367fc748a7a19daeaa/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'stock_movements',
        columns: [
          col('actorId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('itemVariantId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('quantity', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('siteId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_movements',
        index: 'stock_movements_itemVariantId_idx_6c8876dc',
        columns: ['itemVariantId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_movements',
        index: 'stock_movements_itemVariantId_siteId_idx_92d0c4cd',
        columns: ['itemVariantId', 'siteId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_movements',
        index: 'stock_movements_siteId_idx_cabdc5ab',
        columns: ['siteId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_movements',
        foreignKey: {
          name: 'stock_movements_itemVariantId_fkey',
          columns: ['itemVariantId'],
          references: { schema: 'public', table: 'item_variants', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_movements',
        foreignKey: {
          name: 'stock_movements_siteId_fkey',
          columns: ['siteId'],
          references: { schema: 'public', table: 'sites', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
