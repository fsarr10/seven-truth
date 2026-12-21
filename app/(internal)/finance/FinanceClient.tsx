'use client';

import React, { useState } from 'react';
import { Banknote, CreditCard, Smartphone, Wallet } from 'lucide-react';
import { ActionForm } from '@/components/ActionForm';
import {
  createTransactionAction,
  reverseTransactionAction,
} from '@/app/actions/finance-actions';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type PaymentMethod,
} from '@/lib/constants';
import {
  SortableTransactionsTable,
  type SerializedTransactionRow,
} from '@/components/SortableTransactionsTable';

export function FinanceEntryFormClient({
  categories,
  todayIso,
}: {
  categories: Array<{ id: string; label: string }>;
  todayIso: string;
}) {
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const requiresRef = method === 'wave' || method === 'orange_money';

  return (
    <ActionForm
      action={createTransactionAction}
      onSuccess={() => setMethod('cash')}
      className="space-y-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="tx-direction" className="st-label">
            Type de mouvement
          </label>
          <select id="tx-direction" name="direction" className="st-select" required>
            <option value="in">Entrée (Recette)</option>
            <option value="out">Sortie (Dépense)</option>
          </select>
        </div>

        <div>
          <label htmlFor="tx-amount" className="st-label">
            Montant (FCFA entier)
          </label>
          <input
            id="tx-amount"
            name="amountFcfa"
            type="number"
            min={1}
            step={1}
            required
            placeholder="150000"
            className="st-input font-mono-num"
          />
        </div>
      </div>

      <div>
        <label htmlFor="tx-category" className="st-label">
          Catégorie
        </label>
        <select id="tx-category" name="category" className="st-select" required>
          {categories.map((c) => (
            <option key={c.id} value={c.label}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <span className="st-label">Moyen de paiement</span>
        <input type="hidden" name="method" value={method} />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {PAYMENT_METHODS.map((m) => {
            const selected = method === m;
            const Icon =
              m === 'cash'
                ? Banknote
                : m === 'wave'
                  ? Smartphone
                  : m === 'orange_money'
                    ? Wallet
                    : CreditCard;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={selected}
                onClick={() => setMethod(m)}
                className={`p-3 rounded-[12px] border text-left transition-colors duration-fast cursor-pointer flex flex-col justify-between gap-2 min-h-[76px] bg-white ${
                  selected
                    ? 'border-violet ring-2 ring-violet/20'
                    : 'border-neutral-300 hover:border-violet-light'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <Icon
                    className={`w-5 h-5 ${
                      selected ? 'text-violet' : 'text-neutral-500'
                    }`}
                    strokeWidth={1.5}
                    aria-hidden={true}
                  />
                  {selected && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-violet-tint text-violet-deep">
                      Choisi
                    </span>
                  )}
                </div>
                <span
                  className={`text-xs font-semibold ${
                    selected ? 'text-violet-deep' : 'text-ink'
                  }`}
                >
                  {PAYMENT_METHOD_LABELS[m]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor="tx-reference" className="st-label">
          Référence de transaction{' '}
          {requiresRef ? '(obligatoire pour Wave / Orange Money)' : '(optionnel)'}
        </label>
        <input
          id="tx-reference"
          name="reference"
          type="text"
          required={requiresRef}
          placeholder={requiresRef ? 'Ex: WAVE-20261214-8842' : 'Numéro de reçu éventuel'}
          className="st-input font-mono-num"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="tx-date" className="st-label">
            Date (Thiès · UTC+0)
          </label>
          <input
            id="tx-date"
            name="date"
            type="date"
            defaultValue={todayIso}
            required
            className="st-input"
          />
        </div>
        <div>
          <label htmlFor="tx-time" className="st-label">
            Heure
          </label>
          <input
            id="tx-time"
            name="time"
            type="time"
            defaultValue="12:00"
            required
            className="st-input"
          />
        </div>
      </div>

      <div>
        <label htmlFor="tx-proof" className="st-label">
          Justificatif (JPEG, PNG, WebP ou PDF — max 5 Mo)
        </label>
        <input
          id="tx-proof"
          name="proofFile"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="st-input text-xs"
        />
        <label className="inline-flex items-center gap-2 text-xs mt-2 cursor-pointer">
          <input type="checkbox" name="proofPending" />
          Marquer en attente de justificatif (génère une alerte admin)
        </label>
      </div>

      <div>
        <label htmlFor="tx-note" className="st-label">
          Note explicative
        </label>
        <input
          id="tx-note"
          name="note"
          type="text"
          placeholder="Détail client, prestation ou fournisseur"
          className="st-input"
        />
      </div>

      <button type="submit" className="st-btn-primary w-full">
        Valider l’écriture immuable
      </button>
    </ActionForm>
  );
}

export function AdminLedgerWithReversalClient({
  rows,
}: {
  rows: SerializedTransactionRow[];
}) {
  const [reversingId, setReversingId] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      {reversingId && (
        <div className="st-panel-ink p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold text-sm">
              Écriture de contre-passation pour #{reversingId.slice(0, 8)}
            </h3>
            <button
              type="button"
              onClick={() => setReversingId(null)}
              className="st-btn-secondary text-xs py-1 px-2"
            >
              Fermer
            </button>
          </div>
          <ActionForm
            action={reverseTransactionAction}
            onSuccess={() => setReversingId(null)}
            className="flex flex-col sm:flex-row gap-2 items-end"
          >
            <input type="hidden" name="transactionId" value={reversingId} />
            <div className="flex-1 w-full">
              <label htmlFor="rev-reason" className="st-label">
                Motif obligatoire de l’annulation comptable
              </label>
              <input
                id="rev-reason"
                name="reason"
                type="text"
                required
                minLength={3}
                placeholder="Ex: Erreur de saisie sur le montant encaissé"
                className="st-input"
              />
            </div>
            <div className="w-full sm:w-56">
              <label htmlFor="rev-ref" className="st-label">
                Référence contre-passation (opt.)
              </label>
              <input
                id="rev-ref"
                name="reversalReference"
                type="text"
                placeholder="Auto si vide"
                className="st-input font-mono-num"
              />
            </div>
            <button type="submit" className="st-btn-accent whitespace-nowrap">
              Confirmer l’annulation
            </button>
          </ActionForm>
        </div>
      )}

      <SortableTransactionsTable
        rows={rows}
        renderAction={(tx) => {
          if (tx.reversesId || tx.reversedById) {
            return (
              <span className="text-xs" style={{ color: 'var(--color-ink-subtle)' }}>
                Verrouillée
              </span>
            );
          }
          return (
            <button
              type="button"
              onClick={() => setReversingId(tx.id)}
              className="st-btn-secondary text-xs py-1 px-2"
            >
              Contre-passer
            </button>
          );
        }}
      />
    </div>
  );
}
