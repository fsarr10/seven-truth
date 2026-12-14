'use client';

import React, { useMemo, useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import { formatDakarDateTime, formatFcfa } from '@/lib/format';
import {
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from '@/lib/constants';
import type { TransactionRowView } from '@/lib/finance';

export interface SerializedTransactionRow
  extends Omit<TransactionRowView, 'occurredAt' | 'recordedAt'> {
  occurredAt: string;
  recordedAt: string;
}

type SortField = 'occurredAt' | 'amountFcfa' | 'category' | 'method';
type SortDir = 'asc' | 'desc';

export function SortableTransactionsTable({
  rows,
  renderAction,
}: {
  rows: SerializedTransactionRow[];
  renderAction?: (row: SerializedTransactionRow) => React.ReactNode;
}) {
  const [sortField, setSortField] = useState<SortField>('occurredAt');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'amountFcfa' || field === 'occurredAt' ? 'desc' : 'asc');
    }
  };

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'occurredAt') {
        cmp = new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime();
      } else if (sortField === 'amountFcfa') {
        const signedA = a.direction === 'in' ? a.amountFcfa : -a.amountFcfa;
        const signedB = b.direction === 'in' ? b.amountFcfa : -b.amountFcfa;
        cmp = signedA - signedB;
      } else if (sortField === 'category') {
        cmp = a.category.localeCompare(b.category, 'fr');
      } else if (sortField === 'method') {
        cmp = a.method.localeCompare(b.method, 'fr');
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [rows, sortField, sortDir]);

  if (sortedRows.length === 0) {
    return (
      <div
        className="p-6 text-sm border rounded-sm"
        style={{
          borderColor: 'var(--color-border)',
          backgroundColor: 'var(--color-paper)',
          color: 'var(--color-ink-muted)',
        }}
      >
        Aucune écriture financière ne correspond aux critères sélectionnés sur cette période.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto border rounded-sm" style={{ borderColor: 'var(--color-border-strong)' }}>
      <table className="st-table" data-testid="transactions-table">
        <thead>
          <tr>
            <th>
              <button
                type="button"
                onClick={() => toggleSort('occurredAt')}
                className="inline-flex items-center gap-1 font-semibold cursor-pointer"
              >
                Date (Dakar)
                <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </th>
            <th>Sens</th>
            <th>
              <button
                type="button"
                onClick={() => toggleSort('category')}
                className="inline-flex items-center gap-1 font-semibold cursor-pointer"
              >
                Catégorie
                <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </th>
            <th>
              <button
                type="button"
                onClick={() => toggleSort('method')}
                className="inline-flex items-center gap-1 font-semibold cursor-pointer"
              >
                Moyen
                <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </th>
            <th>Référence</th>
            <th>Enregistré par</th>
            <th className="text-right">
              <button
                type="button"
                onClick={() => toggleSort('amountFcfa')}
                className="inline-flex items-center gap-1 font-semibold cursor-pointer"
              >
                Montant
                <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </th>
            {renderAction && <th>Correction</th>}
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((tx) => (
            <tr key={tx.id}>
              <td className="font-mono-num text-xs whitespace-nowrap">
                {formatDakarDateTime(tx.occurredAt)}
              </td>
              <td>
                <span
                  className={
                    tx.direction === 'in'
                      ? 'st-badge st-badge-positive'
                      : 'st-badge st-badge-accent'
                  }
                >
                  {tx.direction === 'in' ? 'Entrée' : 'Sortie'}
                </span>
              </td>
              <td>
                <div className="font-medium">{tx.category}</div>
                {tx.note && (
                  <div
                    className="text-xs mt-0.5"
                    style={{ color: 'var(--color-ink-muted)' }}
                  >
                    {tx.note}
                  </div>
                )}
                {tx.reversesId && (
                  <span className="st-badge st-badge-warning mt-1">
                    Contre-passation #{tx.reversesId.slice(0, 8)}
                  </span>
                )}
                {tx.reversedById && (
                  <span className="st-badge st-badge-warning mt-1">
                    Annulée par #{tx.reversedById.slice(0, 8)}
                  </span>
                )}
              </td>
              <td>{PAYMENT_METHOD_LABELS[tx.method as PaymentMethod]}</td>
              <td className="font-mono-num text-xs">
                {tx.reference ? tx.reference : '—'}
                {tx.proofUrl && (
                  <div className="mt-0.5">
                    <a
                      href={tx.proofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline text-xs"
                    >
                      Justificatif
                    </a>
                  </div>
                )}
              </td>
              <td className="text-xs">{tx.recordedByName}</td>
              <td
                className="font-mono-num text-right font-semibold whitespace-nowrap"
                style={{
                  color:
                    tx.direction === 'in'
                      ? 'var(--color-positive)'
                      : 'var(--color-accent)',
                }}
              >
                {tx.direction === 'in' ? '+' : '-'}
                {formatFcfa(tx.amountFcfa)}
              </td>
              {renderAction && <td>{renderAction(tx)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
