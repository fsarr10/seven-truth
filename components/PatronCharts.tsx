'use client';

import React from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatFcfa } from '@/lib/format';
import type { DailyTimelinePoint } from '@/lib/finance';

/**
 * Sober line chart without area fill ("courbes sobres, sans remplissage").
 * Recettes in solid ink (#111111), Dépenses in signature vermilion (#D7261E).
 */
export function PatronRevenueExpenseChart({
  data,
}: {
  data: DailyTimelinePoint[];
}) {
  if (data.length === 0) {
    return (
      <div
        className="h-64 flex items-center justify-center text-sm border border-neutral-300 bg-paper text-neutral-500"
        style={{ height: 256 }}
      >
        Aucune écriture financière enregistrée sur cette période.
      </div>
    );
  }

  return (
    <div
      className="w-full h-72"
      style={{ height: 288 }}
      aria-label="Courbes des recettes et dépenses dans le temps"
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 16, left: 4, bottom: 4 }}>
          <CartesianGrid stroke="#DDD6C5" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: '#36332E', fontSize: 12 }}
            axisLine={{ stroke: '#111111' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: '#36332E', fontSize: 12 }}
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
              backgroundColor: '#FAF7F0',
              borderColor: '#111111',
              borderRadius: '2px',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
          <Line
            type="monotone"
            dataKey="inFcfa"
            name="Recettes"
            stroke="#111111"
            strokeWidth={2}
            dot={{ r: 3, fill: '#111111', strokeWidth: 0 }}
            activeDot={{ r: 5, fill: '#111111' }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="outFcfa"
            name="Dépenses"
            stroke="#D7261E"
            strokeWidth={2}
            dot={{ r: 3, fill: '#D7261E', strokeWidth: 0 }}
            activeDot={{ r: 5, fill: '#D7261E' }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
