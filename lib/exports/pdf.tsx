import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from '@react-pdf/renderer';
import { formatDakarDateTime, formatFcfa } from '../format';
import { PAYMENT_METHOD_LABELS } from '../finance';
import type { PatronPeriodBundle } from '../patron-report';

const styles = StyleSheet.create({
  page: {
    padding: 36,
    backgroundColor: '#FAF7F0',
    color: '#111111',
    fontFamily: 'Helvetica',
    fontSize: 9.5,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 2,
    borderBottomColor: '#111111',
    paddingBottom: 12,
    marginBottom: 18,
  },
  brandMark: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoBadge: {
    width: 30,
    height: 30,
    backgroundColor: '#111111',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  logoBadgeText: {
    color: '#FAF7F0',
    fontFamily: 'Helvetica-Bold',
    fontSize: 12,
  },
  brandTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 18,
    color: '#111111',
  },
  brandSubtitle: {
    fontSize: 9,
    color: '#4A4740',
    marginTop: 2,
  },
  periodBox: {
    alignItems: 'flex-end',
  },
  periodTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 11,
    color: '#D7261E',
  },
  periodMeta: {
    fontSize: 8.5,
    color: '#4A4740',
    marginTop: 2,
  },
  kpiRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  kpiCard: {
    width: '31.5%',
    borderWidth: 1,
    borderColor: '#111111',
    padding: 10,
    backgroundColor: '#F3EFE4',
  },
  kpiLabel: {
    fontSize: 8.5,
    color: '#4A4740',
    marginBottom: 4,
  },
  kpiValue: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 14,
    color: '#111111',
  },
  kpiValueNegative: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 14,
    color: '#D7261E',
  },
  sectionTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 11,
    marginTop: 12,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#D5CFC0',
    paddingBottom: 3,
  },
  grid2: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  halfCol: {
    width: '48.5%',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
    borderBottomWidth: 0.5,
    borderBottomColor: '#E3DDD0',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#111111',
    color: '#FAF7F0',
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontFamily: 'Helvetica-Bold',
    fontSize: 8.5,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: '#D5CFC0',
    fontSize: 8,
  },
  colDate: { width: '19%' },
  colDir: { width: '10%' },
  colCat: { width: '19%' },
  colMethod: { width: '15%' },
  colRef: { width: '17%' },
  colAmount: { width: '20%', textAlign: 'right', fontFamily: 'Courier-Bold' },
  footer: {
    marginTop: 18,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#111111',
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7.5,
    color: '#4A4740',
  },
});

function PeriodReportPdfDocument({ bundle }: { bundle: PatronPeriodBundle }) {
  const { finance } = bundle;
  const generatedAt = formatDakarDateTime(new Date());
  const logoPath = path.join(
    process.cwd(),
    'public/images/seven-truth-logo.png'
  );
  const hasLogo = fs.existsSync(logoPath);

  return (
    <Document
      title={`Compte rendu financier — ${bundle.companyName} — ${finance.period.label}`}
      author={bundle.companyName}
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.brandMark}>
            {hasLogo ? (
              <Image
                src={logoPath}
                style={{ width: 64, height: 37 }}
              />
            ) : (
              <View style={styles.logoBadge}>
                <Text style={styles.logoBadgeText}>7T</Text>
              </View>
            )}
            <View>
              <Text style={styles.brandTitle}>{bundle.companyName}</Text>
              <Text style={styles.brandSubtitle}>
                {bundle.companyLocation} — Compte rendu certifié du registre financier
              </Text>
            </View>
          </View>
          <View style={styles.periodBox}>
            <Text style={styles.periodTitle}>{finance.period.label}</Text>
            <Text style={styles.periodMeta}>
              Du {finance.period.fromIsoDate} au {finance.period.toIsoDateInclusive}
            </Text>
            <Text style={styles.periodMeta}>Généré le {generatedAt} (Dakar)</Text>
          </View>
        </View>

        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Recettes de la période</Text>
            <Text style={styles.kpiValue}>{formatFcfa(finance.totalInFcfa)}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Dépenses de la période</Text>
            <Text style={styles.kpiValue}>{formatFcfa(finance.totalOutFcfa)}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Solde net</Text>
            <Text
              style={
                finance.netBalanceFcfa < 0
                  ? styles.kpiValueNegative
                  : styles.kpiValue
              }
            >
              {formatFcfa(finance.netBalanceFcfa)}
            </Text>
          </View>
        </View>

        <View style={styles.grid2}>
          <View style={styles.halfCol}>
            <Text style={styles.sectionTitle}>Recettes par moyen de paiement</Text>
            {finance.byMethod.map((m) => (
              <View key={m.method} style={styles.rowBetween}>
                <Text>
                  {m.label} ({m.percentage}%)
                </Text>
                <Text>{formatFcfa(m.amountFcfa)}</Text>
              </View>
            ))}
          </View>
          <View style={styles.halfCol}>
            <Text style={styles.sectionTitle}>Occupation des salles</Text>
            {bundle.occupancy.map((rm) => (
              <View key={rm.roomId} style={styles.rowBetween}>
                <Text>
                  {rm.roomName} ({rm.completedSessionsCount} session(s))
                </Text>
                <Text>
                  {rm.occupancyPercent}% ({rm.bookedHours}h)
                </Text>
              </View>
            ))}
          </View>
        </View>

        <Text style={styles.sectionTitle}>
          Activité réalisée : {bundle.completedSessions.length} session(s),{' '}
          {bundle.deliveredProjects.length} projet(s) livré(s),{' '}
          {bundle.rentalsInPeriod.length} sortie(s) matériel
        </Text>

        <Text style={styles.sectionTitle}>
          Journal des transactions ({finance.transactions.length} écriture(s))
        </Text>
        <View style={styles.tableHeader}>
          <Text style={styles.colDate}>Date</Text>
          <Text style={styles.colDir}>Sens</Text>
          <Text style={styles.colCat}>Catégorie</Text>
          <Text style={styles.colMethod}>Moyen</Text>
          <Text style={styles.colRef}>Référence</Text>
          <Text style={styles.colAmount}>Montant</Text>
        </View>
        {finance.transactions.slice(0, 60).map((tx) => (
          <View key={tx.id} style={styles.tableRow}>
            <Text style={styles.colDate}>{formatDakarDateTime(tx.occurredAt)}</Text>
            <Text style={styles.colDir}>
              {tx.direction === 'in' ? 'Entrée' : 'Sortie'}
            </Text>
            <Text style={styles.colCat}>{tx.category}</Text>
            <Text style={styles.colMethod}>{PAYMENT_METHOD_LABELS[tx.method]}</Text>
            <Text style={styles.colRef}>{tx.reference ?? '-'}</Text>
            <Text style={styles.colAmount}>
              {tx.direction === 'in' ? '+' : '-'}
              {formatFcfa(tx.amountFcfa)}
            </Text>
          </View>
        ))}

        <View style={styles.footer}>
          <Text>
            {bundle.companyName} ({bundle.companyLocation}) — Registre immuable Neon Postgres
          </Text>
          <Text>Fuseau : Africa/Dakar (UTC+0) — Monnaie : FCFA entier</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function renderPatronPeriodPdf(
  bundle: PatronPeriodBundle
): Promise<Buffer> {
  return renderToBuffer(<PeriodReportPdfDocument bundle={bundle} />);
}
