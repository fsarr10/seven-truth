'use client';

import React, { useMemo, useState } from 'react';
import { ActionForm } from '@/components/ActionForm';
import {
  createReservationAction,
  updateReservationStatusAction,
} from '@/app/actions/reservation-actions';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type PaymentMethod,
} from '@/lib/constants';
import { formatFcfa } from '@/lib/format';

export interface RoomOption {
  id: string;
  name: string;
  hourlyRateFcfa?: number;
}

export interface PackageOption {
  id: string;
  roomId: string | null;
  name: string;
  durationMinutes: number;
  priceFcfa?: number;
}

export function CreateReservationFormClient({
  rooms,
  packages,
  defaultDate,
  openingHour,
  closingHour,
  defaultDepositPercent,
  showPrices,
}: {
  rooms: RoomOption[];
  packages: PackageOption[];
  defaultDate: string;
  openingHour: number;
  closingHour: number;
  defaultDepositPercent: number;
  showPrices: boolean;
}) {
  const [roomId, setRoomId] = useState(rooms[0]?.id ?? '');
  const [packageId, setPackageId] = useState('');
  const [startTime, setStartTime] = useState(
    `${String(openingHour).padStart(2, '0')}:00`
  );
  const [endTime, setEndTime] = useState(
    `${String(Math.min(closingHour, openingHour + 2)).padStart(2, '0')}:00`
  );
  const [collectDeposit, setCollectDeposit] = useState(false);
  const [depositMethod, setDepositMethod] = useState<PaymentMethod>('cash');

  const estimate = useMemo(() => {
    if (!showPrices) return null;
    const room = rooms.find((r) => r.id === roomId);
    const pkg = packages.find((p) => p.id === packageId);
    if (pkg && typeof pkg.priceFcfa === 'number') {
      return {
        total: pkg.priceFcfa,
        deposit: Math.round((pkg.priceFcfa * defaultDepositPercent) / 100),
      };
    }
    const [sh = 0, sm = 0] = startTime.split(':').map(Number);
    const [eh = 0, em = 0] = endTime.split(':').map(Number);
    const hours = Math.max(0, (eh * 60 + em - (sh * 60 + sm)) / 60);
    const rate = room?.hourlyRateFcfa ?? 0;
    const total = Math.round(hours * rate);
    return {
      total,
      deposit: Math.round((total * defaultDepositPercent) / 100),
    };
  }, [
    showPrices,
    rooms,
    packages,
    roomId,
    packageId,
    startTime,
    endTime,
    defaultDepositPercent,
  ]);

  const filteredPackages = packages.filter(
    (p) => !p.roomId || p.roomId === roomId
  );

  return (
    <ActionForm action={createReservationAction} className="space-y-4">
      <div>
        <label htmlFor="res-room" className="st-label">
          Salle
        </label>
        <select
          id="res-room"
          name="roomId"
          value={roomId}
          onChange={(e) => {
            setRoomId(e.target.value);
            setPackageId('');
          }}
          className="st-select"
          required
        >
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
              {showPrices && typeof r.hourlyRateFcfa === 'number'
                ? ` (${formatFcfa(r.hourlyRateFcfa)} / h)`
                : ''}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="res-pkg" className="st-label">
          Tarif horaire ou formule
        </label>
        <select
          id="res-pkg"
          name="packageId"
          value={packageId}
          onChange={(e) => setPackageId(e.target.value)}
          className="st-select"
        >
          <option value="">Calcul automatique au taux horaire</option>
          {filteredPackages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({Math.round(p.durationMinutes / 60)}h
              {showPrices && typeof p.priceFcfa === 'number'
                ? ` — ${formatFcfa(p.priceFcfa)}`
                : ''}
              )
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="res-client" className="st-label">
            Client ou projet tournage
          </label>
          <input
            id="res-client"
            name="clientName"
            type="text"
            required
            placeholder="Nom de l'artiste ou du client"
            className="st-input"
          />
        </div>
        <div>
          <label htmlFor="res-phone" className="st-label">
            Téléphone
          </label>
          <input
            id="res-phone"
            name="clientPhone"
            type="tel"
            placeholder="+221 77 ..."
            className="st-input font-mono-num"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label htmlFor="res-date" className="st-label">
            Date
          </label>
          <input
            id="res-date"
            name="date"
            type="date"
            defaultValue={defaultDate}
            required
            className="st-input"
          />
        </div>
        <div>
          <label htmlFor="res-start" className="st-label">
            Début
          </label>
          <input
            id="res-start"
            name="startTime"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            required
            className="st-input"
          />
        </div>
        <div>
          <label htmlFor="res-end" className="st-label">
            Fin
          </label>
          <input
            id="res-end"
            name="endTime"
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            required
            className="st-input"
          />
        </div>
      </div>

      {showPrices && estimate && (
        <div
          className="p-3 border rounded-sm space-y-3"
          style={{
            backgroundColor: 'var(--color-paper-2)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="flex items-center justify-between text-sm">
            <span>Total calculé :</span>
            <strong className="font-mono-num">{formatFcfa(estimate.total)}</strong>
          </div>
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            <span>Acompte demandé ({defaultDepositPercent}%) :</span>
            <span className="font-mono-num">{formatFcfa(estimate.deposit)}</span>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              name="collectDepositNow"
              checked={collectDeposit}
              onChange={(e) => setCollectDeposit(e.target.checked)}
            />
            Encaisser l’acompte maintenant (crée la transaction et confirme la salle)
          </label>

          {collectDeposit && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div>
                <label htmlFor="res-dep-method" className="st-label">
                  Moyen d’encaissement
                </label>
                <select
                  id="res-dep-method"
                  name="depositMethod"
                  value={depositMethod}
                  onChange={(e) =>
                    setDepositMethod(e.target.value as PaymentMethod)
                  }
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
                <label htmlFor="res-dep-ref" className="st-label">
                  Référence{' '}
                  {depositMethod === 'wave' || depositMethod === 'orange_money'
                    ? '(obligatoire)'
                    : '(opt.)'}
                </label>
                <input
                  id="res-dep-ref"
                  name="depositReference"
                  type="text"
                  required={
                    depositMethod === 'wave' || depositMethod === 'orange_money'
                  }
                  className="st-input font-mono-num"
                />
              </div>
            </div>
          )}
        </div>
      )}

      <div>
        <label htmlFor="res-notes" className="st-label">
          Notes techniques
        </label>
        <input
          id="res-notes"
          name="notes"
          type="text"
          placeholder="Configuration micros, éclairage, équipe..."
          className="st-input"
        />
      </div>

      <button type="submit" className="st-btn-primary w-full">
        Enregistrer la réservation
      </button>
    </ActionForm>
  );
}

export function ReservationStatusControlsClient({
  reservationId,
  currentStatus,
  canManageFinance,
}: {
  reservationId: string;
  currentStatus: 'pending' | 'confirmed' | 'done' | 'cancelled';
  canManageFinance: boolean;
}) {
  if (currentStatus === 'cancelled' || currentStatus === 'done') {
    return null;
  }

  return (
    <div className="mt-2 pt-2 border-t flex flex-wrap gap-1.5" style={{ borderColor: 'var(--color-border)' }}>
      {currentStatus === 'pending' && (
        <ActionForm action={updateReservationStatusAction} resetOnSuccess={false}>
          <input type="hidden" name="reservationId" value={reservationId} />
          <input type="hidden" name="status" value="confirmed" />
          <button type="submit" className="st-btn-secondary text-xs py-1 px-2">
            Confirmer
          </button>
        </ActionForm>
      )}
      <ActionForm action={updateReservationStatusAction} resetOnSuccess={false}>
        <input type="hidden" name="reservationId" value={reservationId} />
        <input type="hidden" name="status" value="done" />
        <button type="submit" className="st-btn-secondary text-xs py-1 px-2">
          Marquer réalisée
        </button>
      </ActionForm>
      <ActionForm action={updateReservationStatusAction} resetOnSuccess={false}>
        <input type="hidden" name="reservationId" value={reservationId} />
        <input type="hidden" name="status" value="cancelled" />
        <input type="hidden" name="refundMethod" value="cash" />
        <input
          type="hidden"
          name="reason"
          value={
            canManageFinance
              ? 'Annulation avec remboursement acompte éventuel'
              : 'Annulation planning tournage'
          }
        />
        <button type="submit" className="st-btn-accent text-xs py-1 px-2">
          Annuler
        </button>
      </ActionForm>
    </div>
  );
}
