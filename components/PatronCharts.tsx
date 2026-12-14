'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatFcfa } from '@/lib/format';
import type { DailyTimelinePoint } from '@/lib/finance';

export function PatronRevenueExpenseChart({
  data,
}: {
  data: DailyTimelinePoint[];
}) {
  if (data.length === 0) {
    return (
      <div
        className="h-64 flex items-center justify-center text-sm border rounded-sm"
        style={{
          borderColor: 'var(--color-border)',
          color: 'var(--color-ink-muted)',
          backgroundColor: 'var(--color-paper)',
        }}
      >
        Aucune transaction enregistrée sur cette période.
      </div>
    );
  }

  return (
    <div className="w-full h-72" aria-label="Graphique des recettes et dépenses">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 8, bottom: 4 }}>
          <CartesianGrid stroke="#d6cfc0" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: '#47443d', fontSize: 12 }}
            axisLine={{ stroke: '#111111' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: '#47443d', fontSize: 11 }}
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
              backgroundColor: '#faf7f0',
              borderColor: '#111111',
              borderRadius: '2px',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar
            dataKey="inFcfa"
            name="Recettes"
            fill="#111111"
            radius={[2, 2, 0, 0]}
          />
          <Bar
            dataKey="outFcfa"
            name="Dépenses"
            fill="#d7261e"
            radius={[2, 2, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
