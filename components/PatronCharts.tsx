'use client';

import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Table } from 'lucide-react';
import { formatFcfa } from '@/lib/format';
import type { DailyTimelinePoint } from '@/lib/finance';

/**
 * Violet gradient chart (#7C3AED -> #A78BFA) with light grey axis,
 * text legend, and accessible "Voir les données" table toggle.
 */
export function PatronRevenueExpenseChart({
  data,
}: {
  data: DailyTimelinePoint[];
}) {
  const [showTable, setShowTable] = useState(false);

  if (data.length === 0) {
    return (
      <div
        className="h-64 flex items-center justify-center text-sm rounded-[14px] border border-neutral-200 bg-white text-neutral-500"
        style={{ height: 256 }}
      >
        Aucune écriture financière enregistrée sur cette période.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-neutral-500">
          Recettes en rouge (#D7261E) et dépenses en noir (#111111)
        </p>
        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          className="st-btn-secondary text-xs py-1.5 px-3 min-h-[36px]"
        >
          <Table className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          {showTable ? 'Voir le graphique' : 'Voir les données'}
        </button>
      </div>

      {showTable ? (
        <div className="st-table-shell overflow-x-auto">
          <table className="st-table">
            <thead>
              <tr>
                <th>Date</th>
                <th className="text-right">Recettes</th>
                <th className="text-right">Dépenses</th>
              </tr>
            </thead>
            <tbody>
              {data.map((pt) => (
                <tr key={pt.label}>
                  <td className="font-mono-num">{pt.label}</td>
                  <td className="text-right font-mono-num font-semibold text-violet-deep">
                    {formatFcfa(pt.inFcfa)}
                  </td>
                  <td className="text-right font-mono-num text-neutral-500">
                    {formatFcfa(pt.outFcfa)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          className="w-full h-72"
          style={{ height: 288 }}
          aria-label="Courbes des recettes et dépenses dans le temps"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 12, right: 16, left: 4, bottom: 4 }}
            >
              <defs>
                <linearGradient id="stRedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#D7261E" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#D7261E" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="#E5E5E5"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: '#525252', fontSize: 12 }}
                axisLine={{ stroke: '#D4D4D4' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#525252', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val: number) =>
                  val >= 1000 ? `${Math.round(val / 1000)}k` : String(val)
                }
              />
              <Tooltip
                formatter={(value: number, name: string) => [
                  formatFcfa(Number(value)),
                  name,
                ]}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#D4D4D4',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Area
                type="monotone"
                dataKey="inFcfa"
                name="Recettes"
                stroke="#D7261E"
                strokeWidth={2.5}
                fill="url(#stRedGrad)"
                dot={{ r: 3, fill: '#D7261E', strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#B01C15' }}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="outFcfa"
                name="Dépenses"
                stroke="#111111"
                strokeWidth={2}
                fill="transparent"
                dot={{ r: 3, fill: '#111111', strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#111111' }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
