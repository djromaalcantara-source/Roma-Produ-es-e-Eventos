import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { Booking, MONTHS_FULL, MONTHS_SHORT, Restaurant } from '../types';
import {
  formatCurrencyBRL,
  formatCurrencyCompact,
  formatMonthKey,
  getBookingTotal,
} from '../utils/dates';

interface SummaryViewProps {
  year: number;
  restaurants: Restaurant[];
  bookings: Booking[];
  onJumpToMonth: (monthIndex: number) => void;
}

export function SummaryView({
  year,
  restaurants,
  bookings,
  onJumpToMonth,
}: SummaryViewProps) {
  const { rows, chartData, totals, peakMonth } = useMemo(() => {
    const activeBookings = bookings.filter((b) => !b.isCanceled && b.artistName.trim());

    const monthRows = MONTHS_FULL.map((monthName, idx) => {
      const mKey = formatMonthKey(year, idx);
      const monthBookings = activeBookings.filter((b) => b.monthKey === mKey);

      const perVenue: Record<string, number> = {};
      let monthTotal = 0;

      for (const r of restaurants) {
        const venueSum = monthBookings
          .filter((b) => b.restaurantId === r.id)
          .reduce((acc, b) => acc + getBookingTotal(b), 0);
        perVenue[r.id] = venueSum;
        monthTotal += venueSum;
      }

      return {
        monthIndex: idx,
        monthKey: mKey,
        monthName,
        monthShort: MONTHS_SHORT[idx],
        perVenue,
        total: monthTotal,
        showCount: monthBookings.length,
      };
    });

    const cData = monthRows.map((row) => {
      const entry: Record<string, string | number> = { name: row.monthShort };
      for (const r of restaurants) {
        entry[r.id] = row.perVenue[r.id] || 0;
      }
      return entry;
    });

    const annualTotal = monthRows.reduce((acc, r) => acc + r.total, 0);
    const totalShows = monthRows.reduce((acc, r) => acc + r.showCount, 0);
    const monthsWithSpend = monthRows.filter((r) => r.total > 0).length;
    const avgMonthly = monthsWithSpend > 0 ? annualTotal / monthsWithSpend : 0;

    const perVenueTotals: Record<string, number> = {};
    for (const r of restaurants) {
      perVenueTotals[r.id] = monthRows.reduce((acc, row) => acc + (row.perVenue[r.id] || 0), 0);
    }

    const peak = monthRows.reduce(
      (best, row) => (row.total > best.total ? row : best),
      monthRows[0]
    );

    return {
      rows: monthRows,
      chartData: cData,
      totals: { annualTotal, totalShows, avgMonthly, perVenueTotals },
      peakMonth: peak,
    };
  }, [year, restaurants, bookings]);

  return (
    <div className="space-y-6">
      {/* Annual KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total anual ({year})</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrencyBRL(totals.annualTotal)}
          </p>
        </div>
        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Média por mês ativo</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrencyBRL(totals.avgMonthly)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Apresentações no ano</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totals.totalShows}
          </p>
        </div>
        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Mês de maior gasto</p>
          <p className="mt-1.5 font-display text-xl font-semibold text-slate-900 truncate">
            {peakMonth && peakMonth.total > 0 ? peakMonth.monthName : '—'}
          </p>
          {peakMonth && peakMonth.total > 0 && (
            <p className="text-xs font-mono text-slate-500 tabular-nums mt-0.5">
              {formatCurrencyBRL(peakMonth.total)}
            </p>
          )}
        </div>
      </div>

      {/* Monthly Spending Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Gasto mensal por restaurante
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Soma de cachês e custos extras ao longo de {year}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            {restaurants.map((r) => (
              <span key={r.id} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: r.accentColor }}
                  aria-hidden="true"
                />
                {r.name}
              </span>
            ))}
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={72}
                tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }}
                tickFormatter={(v) => formatCurrencyCompact(Number(v))}
              />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontFamily: 'IBM Plex Mono, monospace',
                }}
                formatter={(value, name) => {
                  const rest = restaurants.find((r) => r.id === String(name));
                  return [formatCurrencyBRL(Number(value)), rest?.name || String(name)];
                }}
              />
              {restaurants.map((r) => (
                <Bar
                  key={r.id}
                  dataKey={r.id}
                  name={r.id}
                  stackId="spend"
                  fill={r.accentColor}
                  radius={[2, 2, 0, 0]}
                  maxBarSize={42}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 12-Month Breakdown Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Detalhamento mensal ({year})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-5">Mês</th>
                {restaurants.map((r) => (
                  <th key={r.id} className="py-3 px-4 text-right whitespace-nowrap">
                    {r.name}
                  </th>
                ))}
                <th className="py-3 px-4 text-right whitespace-nowrap">Shows</th>
                <th className="py-3 px-5 text-right whitespace-nowrap">Total do mês</th>
                <th className="py-3 px-4 w-10" aria-label="Abrir mês" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rows.map((row) => (
                <tr
                  key={row.monthKey}
                  onClick={() => onJumpToMonth(row.monthIndex)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer group"
                >
                  <td className="py-3 px-5 font-medium text-slate-900 whitespace-nowrap">
                    {row.monthName}
                  </td>
                  {restaurants.map((r) => (
                    <td
                      key={r.id}
                      className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap"
                    >
                      {row.perVenue[r.id] > 0 ? formatCurrencyBRL(row.perVenue[r.id]) : '—'}
                    </td>
                  ))}
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                    {row.showCount}
                  </td>
                  <td className="py-3 px-5 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                    {row.total > 0 ? formatCurrencyBRL(row.total) : '—'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-700 transition-colors inline-block" />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50/70 font-semibold">
                <td className="py-3.5 px-5 text-xs text-slate-700">Total de {year}</td>
                {restaurants.map((r) => (
                  <td
                    key={r.id}
                    className="py-3.5 px-4 text-right font-mono text-sm tabular-nums text-slate-900 whitespace-nowrap"
                  >
                    {formatCurrencyBRL(totals.perVenueTotals[r.id] || 0)}
                  </td>
                ))}
                <td className="py-3.5 px-4 text-right font-mono text-sm tabular-nums text-slate-900">
                  {totals.totalShows}
                </td>
                <td className="py-3.5 px-5 text-right font-mono text-sm tabular-nums text-slate-900 whitespace-nowrap">
                  {formatCurrencyBRL(totals.annualTotal)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
