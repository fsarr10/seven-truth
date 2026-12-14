import { formatDakarDateTime } from '../format';
import {
  PAYMENT_METHOD_LABELS,
  type PeriodFinancialReport,
} from '../finance';

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  // Mitigate spreadsheet formula injection (=, +, -, @) while keeping negative numbers intact if needed
  const safeStr =
    /^[=+@]/.test(str) || (/^-[^0-9]/.test(str)) ? `'${str}` : str;
  if (/[",\n\r;]/.test(safeStr)) {
    return `"${safeStr.replace(/"/g, '""')}"`;
  }
  return safeStr;
}

/**
 * Generates an RFC-4180 UTF-8 CSV (with BOM for Excel compatibility) of the period's financial transactions.
 */
export function buildTransactionsCsv(report: PeriodFinancialReport): string {
  const headers = [
    'ID',
    'Date (Africa/Dakar)',
    'Sens',
    'Montant (FCFA)',
    'Catégorie',
    'Moyen de paiement',
    'Référence',
    'Statut comptable',
    'Enregistré par',
    'Note',
  ];

  const lines: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const tx of report.transactions) {
    const statusLabel = tx.reversesId
      ? `Contre-passation de ${tx.reversesId.slice(0, 8)}`
      : tx.reversedById
        ? `Annulée par ${tx.reversedById.slice(0, 8)}`
        : 'Validée';

    const row = [
      tx.id,
      formatDakarDateTime(tx.occurredAt),
      tx.direction === 'in' ? 'Entrée' : 'Sortie',
      tx.amountFcfa,
      tx.category,
      PAYMENT_METHOD_LABELS[tx.method],
      tx.reference ?? '',
      statusLabel,
      tx.recordedByName,
      tx.note ?? '',
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  // Summary footer rows
  lines.push('');
  lines.push(
    ['TOTAL RECETTES (FCFA)', '', 'Entrée', report.totalInFcfa, '', '', '', '', '', '']
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    ['TOTAL DÉPENSES (FCFA)', '', 'Sortie', report.totalOutFcfa, '', '', '', '', '', '']
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    ['SOLDE NET (FCFA)', '', 'Net', report.netBalanceFcfa, '', '', '', '', '', '']
      .map(escapeCsvCell)
      .join(',')
  );

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
