'use client';

import React, { useState } from 'react';
import { ActionForm } from '@/components/ActionForm';
import {
  checkoutEquipmentAction,
  returnEquipmentAction,
  submitInventoryAuditAction,
  upsertEquipmentAction,
} from '@/app/actions/equipment-actions';
import {
  EQUIPMENT_STATUS_LABELS,
  EQUIPMENT_STATUSES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type EquipmentStatus,
  type PaymentMethod,
} from '@/lib/constants';
import { formatFcfa } from '@/lib/format';

export interface EquipmentCardItem {
  id: string;
  name: string;
  category: string;
  photoUrl: string | null;
  serialNumber: string | null;
  dailyRateFcfa?: number;
  depositFcfa?: number;
  isConsumable: boolean;
  quantity: number;
  minQuantity: number;
  status: EquipmentStatus;
}

export function EquipmentCheckoutFormClient({
  availableItems,
  defaultDueDate,
  showPrices,
}: {
  availableItems: EquipmentCardItem[];
  defaultDueDate: string;
  showPrices: boolean;
}) {
  const [selectedId, setSelectedId] = useState(availableItems[0]?.id ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const selectedItem = availableItems.find((i) => i.id === selectedId);

  if (availableItems.length === 0) {
    return (
      <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
        Aucun matériel disponible pour une sortie actuellement.
      </p>
    );
  }

  return (
    <ActionForm action={checkoutEquipmentAction} className="space-y-3">
      <div>
        <label htmlFor="chk-eq" className="st-label">
          Matériel à sortir
        </label>
        <select
          id="chk-eq"
          name="equipmentId"
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="st-select"
          required
        >
          {availableItems.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} ({item.category})
              {showPrices && typeof item.depositFcfa === 'number'
                ? ` — Caution ${formatFcfa(item.depositFcfa)}`
                : ''}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label htmlFor="chk-renter" className="st-label">
            Personne / Emprunteur
          </label>
          <input
            id="chk-renter"
            name="renterName"
            type="text"
            required
            placeholder="Nom complet"
            className="st-input"
          />
        </div>
        <div>
          <label htmlFor="chk-phone" className="st-label">
            Téléphone
          </label>
          <input
            id="chk-phone"
            name="renterPhone"
            type="tel"
            className="st-input font-mono-num"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label htmlFor="chk-due-date" className="st-label">
            Date retour prévue
          </label>
          <input
            id="chk-due-date"
            name="dueDate"
            type="date"
            defaultValue={defaultDueDate}
            required
            className="st-input"
          />
        </div>
        <div>
          <label htmlFor="chk-due-time" className="st-label">
            Heure retour
          </label>
          <input
            id="chk-due-time"
            name="dueTime"
            type="time"
            defaultValue="18:00"
            required
            className="st-input"
          />
        </div>
      </div>

      <div>
        <label htmlFor="chk-cond" className="st-label">
          État constaté au départ
        </label>
        <input
          id="chk-cond"
          name="outCondition"
          type="text"
          required
          defaultValue="Bon état complet, accessoires vérifiés"
          className="st-input"
        />
      </div>

      {showPrices && (
        <div
          className="p-3 border rounded-sm space-y-2.5"
          style={{
            backgroundColor: 'var(--color-paper-2)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="chk-fee" className="st-label">
                Frais location (FCFA)
              </label>
              <input
                id="chk-fee"
                name="rentalFeeFcfa"
                type="number"
                min={0}
                defaultValue={selectedItem?.dailyRateFcfa ?? 0}
                className="st-input font-mono-num"
              />
            </div>
            <div>
              <label htmlFor="chk-dep" className="st-label">
                Caution encaissée (FCFA)
              </label>
              <input
                id="chk-dep"
                name="collectDepositFcfa"
                type="number"
                min={0}
                defaultValue={selectedItem?.depositFcfa ?? 0}
                className="st-input font-mono-num"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="chk-method" className="st-label">
                Moyen
              </label>
              <select
                id="chk-method"
                name="paymentMethod"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="st-select"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="chk-ref" className="st-label">
                Référence
              </label>
              <input
                id="chk-ref"
                name="paymentReference"
                type="text"
                required={paymentMethod === 'wave' || paymentMethod === 'orange_money'}
                className="st-input font-mono-num"
              />
            </div>
          </div>
        </div>
      )}

      <button type="submit" className="st-btn-primary w-full">
        Valider la sortie matériel
      </button>
    </ActionForm>
  );
}

export function EquipmentReturnFormClient({
  rentalId,
  equipmentName,
  depositFcfa,
  showPrices,
}: {
  rentalId: string;
  equipmentName: string;
  depositFcfa: number;
  showPrices: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [withheld, setWithheld] = useState(0);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="st-btn-secondary text-xs py-1 px-2.5"
      >
        Enregistrer le retour
      </button>
    );
  }

  return (
    <div
      className="mt-2 p-3 border rounded-sm"
      style={{
        backgroundColor: 'var(--color-paper)',
        borderColor: 'var(--color-border-strong)',
      }}
    >
      <div className="flex items-center justify-between mb-2">
        <strong className="text-xs">Retour : {equipmentName}</strong>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs underline cursor-pointer"
        >
          Fermer
        </button>
      </div>
      <ActionForm
        action={returnEquipmentAction}
        onSuccess={() => setOpen(false)}
        className="space-y-2.5"
      >
        <input type="hidden" name="rentalId" value={rentalId} />
        <div>
          <label className="st-label">État constaté au retour</label>
          <input
            name="returnCondition"
            type="text"
            required
            defaultValue="Matériel complet et fonctionnel"
            className="st-input text-xs"
          />
        </div>

        <div>
          <label className="st-label">Nouvel état de la fiche</label>
          <select name="nextEquipmentStatus" className="st-select text-xs">
            <option value="available">Disponible</option>
            <option value="maintenance">Maintenance</option>
            <option value="lost">Perdu</option>
          </select>
        </div>

        {showPrices && depositFcfa > 0 && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="st-label">
                  Retenue sur caution (max {formatFcfa(depositFcfa)})
                </label>
                <input
                  name="depositWithheldFcfa"
                  type="number"
                  min={0}
                  max={depositFcfa}
                  value={withheld}
                  onChange={(e) => setWithheld(Number(e.target.value))}
                  className="st-input font-mono-num text-xs"
                />
              </div>
              <div>
                <label className="st-label">Moyen restitution</label>
                <select name="refundMethod" className="st-select text-xs">
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {PAYMENT_METHOD_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {withheld > 0 && (
              <div>
                <label className="st-label">Justification de la retenue (obligatoire)</label>
                <input
                  name="withheldReason"
                  type="text"
                  required
                  minLength={3}
                  placeholder="Dégât constaté ou accessoire manquant"
                  className="st-input text-xs"
                />
              </div>
            )}
          </div>
        )}

        <button type="submit" className="st-btn-primary text-xs w-full">
          Confirmer le retour
        </button>
      </ActionForm>
    </div>
  );
}

export function AdminCreateEquipmentFormClient() {
  return (
    <ActionForm action={upsertEquipmentAction} className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label htmlFor="eq-name" className="st-label">
            Nom du matériel
          </label>
          <input
            id="eq-name"
            name="name"
            type="text"
            required
            placeholder="Ex: Caméra Sony FX3"
            className="st-input"
          />
        </div>
        <div>
          <label htmlFor="eq-cat" className="st-label">
            Catégorie
          </label>
          <input
            id="eq-cat"
            name="category"
            type="text"
            required
            placeholder="Caméra, Micro, Éclairage, Consommable"
            className="st-input"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label htmlFor="eq-serial" className="st-label">
            N° de série
          </label>
          <input id="eq-serial" name="serialNumber" type="text" className="st-input font-mono-num" />
        </div>
        <div>
          <label htmlFor="eq-pdate" className="st-label">
            Date d’achat
          </label>
          <input id="eq-pdate" name="purchasedAt" type="date" className="st-input" />
        </div>
        <div>
          <label htmlFor="eq-cost" className="st-label">
            Coût d’achat (FCFA)
          </label>
          <input
            id="eq-cost"
            name="purchaseCostFcfa"
            type="number"
            min={0}
            className="st-input font-mono-num"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div>
          <label htmlFor="eq-rate" className="st-label">
            Tarif / jour (FCFA)
          </label>
          <input
            id="eq-rate"
            name="dailyRateFcfa"
            type="number"
            min={0}
            defaultValue={0}
            className="st-input font-mono-num"
          />
        </div>
        <div>
          <label htmlFor="eq-dep" className="st-label">
            Caution (FCFA)
          </label>
          <input
            id="eq-dep"
            name="depositFcfa"
            type="number"
            min={0}
            defaultValue={0}
            className="st-input font-mono-num"
          />
        </div>
        <div>
          <label htmlFor="eq-qty" className="st-label">
            Quantité
          </label>
          <input
            id="eq-qty"
            name="quantity"
            type="number"
            min={0}
            defaultValue={1}
            className="st-input font-mono-num"
          />
        </div>
        <div>
          <label htmlFor="eq-minq" className="st-label">
            Seuil alerte
          </label>
          <input
            id="eq-minq"
            name="minQuantity"
            type="number"
            min={0}
            defaultValue={0}
            className="st-input font-mono-num"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
        <div>
          <label htmlFor="eq-photo" className="st-label">
            Photo (JPEG, PNG, WebP)
          </label>
          <input
            id="eq-photo"
            name="photoFile"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="st-input text-xs"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-medium pt-4 cursor-pointer">
          <input type="checkbox" name="isConsumable" />
          Article consommable (suivi stock bas)
        </label>
      </div>

      <button type="submit" className="st-btn-primary w-full">
        Ajouter à l’inventaire
      </button>
    </ActionForm>
  );
}

export function AdminMonthlyAuditFormClient({
  items,
  currentMonth,
}: {
  items: EquipmentCardItem[];
  currentMonth: string;
}) {
  if (items.length === 0) return null;

  return (
    <ActionForm action={submitInventoryAuditAction} resetOnSuccess={false} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="audit-month" className="st-label">
            Mois inventorié
          </label>
          <input
            id="audit-month"
            name="month"
            type="month"
            defaultValue={currentMonth}
            required
            className="st-input font-mono-num"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="audit-notes" className="st-label">
            Observations globales
          </label>
          <input
            id="audit-notes"
            name="notes"
            type="text"
            placeholder="Contrôle physique mensuel des locaux Seven Truth"
            className="st-input"
          />
        </div>
      </div>

      <div className="overflow-x-auto border rounded-sm" style={{ borderColor: 'var(--color-border)' }}>
        <table className="st-table">
          <thead>
            <tr>
              <th>Matériel</th>
              <th>État théorique</th>
              <th>État constaté</th>
              <th>Qté constatée</th>
              <th>Note d’écart</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <input type="hidden" name="equipmentId" value={item.id} />
                  <span className="font-medium">{item.name}</span>
                </td>
                <td className="text-xs">
                  {EQUIPMENT_STATUS_LABELS[item.status]} ({item.quantity})
                </td>
                <td>
                  <select
                    name={`observedStatus_${item.id}`}
                    defaultValue={item.status}
                    className="st-select text-xs py-1"
                  >
                    {EQUIPMENT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {EQUIPMENT_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="w-24">
                  <input
                    name={`observedQuantity_${item.id}`}
                    type="number"
                    min={0}
                    defaultValue={item.quantity}
                    className="st-input font-mono-num text-xs py-1"
                  />
                </td>
                <td>
                  <input
                    name={`discrepancyNote_${item.id}`}
                    type="text"
                    placeholder="Si écart..."
                    className="st-input text-xs py-1"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button type="submit" className="st-btn-primary">
        Valider l’inventaire mensuel
      </button>
    </ActionForm>
  );
}
