import { useMemo, useState } from 'react';
import {
  AlertCircle,
  LayoutGrid,
  List,
  Plus,
  Search,
} from 'lucide-react';
import {
  AgendaSlot,
  Booking,
  MONTHS_SHORT,
  Restaurant,
} from '../types';
import {
  findArtistConflicts,
  formatCurrencyBRL,
  formatDateShortBR,
  formatMonthTitle,
  formatWeekdayFull,
  formatWeekdayShort,
  getBookingTotal,
} from '../utils/dates';
import { RomaLogo } from './RomaLogo';

interface AgendaViewProps {
  year: number;
  monthIndex: number;
  monthKey: string;
  onSelectMonth: (monthIndex: number) => void;
  restaurants: Restaurant[];
  selectedRestaurantId: string;
  onSelectRestaurant: (id: string) => void;
  slots: AgendaSlot[];
  allBookings: Booking[];
  onEditSlot: (slot: AgendaSlot) => void;
  onAddExtraDate: () => void;
  canEdit?: boolean;
}

export function AgendaView({
  year,
  monthIndex,
  monthKey,
  onSelectMonth,
  restaurants,
  selectedRestaurantId,
  onSelectRestaurant,
  slots,
  allBookings,
  onEditSlot,
  onAddExtraDate,
  canEdit = true,
}: AgendaViewProps) {
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'venues'>('table');

  const restaurantMap = useMemo(() => {
    const map = new Map<string, Restaurant>();
    restaurants.forEach((r) => map.set(r.id, r));
    return map;
  }, [restaurants]);

  const filteredSlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return slots;
    return slots.filter((slot) => {
      const artist = slot.booking?.artistName?.toLowerCase() || '';
      const genre = slot.booking?.genre?.toLowerCase() || '';
      const venue = slot.restaurant.name.toLowerCase();
      const day = formatWeekdayFull(slot.date).toLowerCase();
      const dateBR = formatDateShortBR(slot.date);
      const mode = slot.booking?.isCouvert ? 'couvert' : '';
      return (
        artist.includes(q) ||
        genre.includes(q) ||
        venue.includes(q) ||
        day.includes(q) ||
        dateBR.includes(q) ||
        mode.includes(q)
      );
    });
  }, [slots, search]);

  const metrics = useMemo(() => {
    let totalSpend = 0;
    let bookedCount = 0;
    let valuedBookedCount = 0;
    let openCount = 0;

    for (const s of slots) {
      if (s.booking?.isCanceled) continue;
      if (s.booking && s.booking.artistName.trim()) {
        bookedCount += 1;
        const t = getBookingTotal(s.booking);
        totalSpend += t;
        if (!(s.booking.isCouvert && t === 0)) {
          valuedBookedCount += 1;
        }
      } else {
        openCount += 1;
      }
    }

    const avg = valuedBookedCount > 0 ? totalSpend / valuedBookedCount : 0;
    return { totalSpend, bookedCount, openCount, avg };
  }, [slots]);

  const slotsByVenue = useMemo(() => {
    const groups: { restaurant: Restaurant; slots: AgendaSlot[]; subtotal: number }[] = [];
    const map = new Map<string, AgendaSlot[]>();
    for (const slot of filteredSlots) {
      const list = map.get(slot.restaurant.id) || [];
      list.push(slot);
      map.set(slot.restaurant.id, list);
    }
    for (const [rid, venueSlots] of map.entries()) {
      const rest = restaurantMap.get(rid);
      if (!rest) continue;
      const subtotal = venueSlots.reduce((acc, s) => acc + getBookingTotal(s.booking), 0);
      groups.push({ restaurant: rest, slots: venueSlots, subtotal });
    }
    return groups.sort((a, b) => a.restaurant.name.localeCompare(b.restaurant.name, 'pt-BR'));
  }, [filteredSlots, restaurantMap]);

  return (
    <div className="space-y-6">
      {/* Month selector strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 overflow-x-auto print:hidden">
        <div className="flex items-center gap-1 min-w-max">
          {MONTHS_SHORT.map((label, idx) => {
            const active = idx === monthIndex;
            return (
              <button
                key={label}
                type="button"
                onClick={() => onSelectMonth(idx)}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
          <span className="ml-auto pl-3 pr-2 text-xs font-mono text-slate-400 whitespace-nowrap">
            {year}
          </span>
        </div>
      </div>

      {/* 4-column KPI summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total de cachês no mês</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrencyBRL(metrics.totalSpend)}
          </p>
        </div>
        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Shows agendados</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.bookedCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Datas em aberto</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.openCount}
          </p>
        </div>
        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Média por apresentação</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrencyBRL(metrics.avg)}
          </p>
        </div>
      </div>

      {/* Filters & view toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => onSelectRestaurant('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedRestaurantId === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Todos os restaurantes
          </button>
          {restaurants.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onSelectRestaurant(r.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedRestaurantId === r.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {r.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar artista, estilo ou dia..."
              className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Visualização em tabela"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('venues')}
              aria-label="Visualização por restaurante"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'venues'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Print-only header */}
      <div className="hidden print:flex items-center justify-between gap-4 mb-5 pb-3 border-b border-slate-300">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Roma Produções e Eventos — {formatMonthTitle(monthKey)}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Total do mês: {formatCurrencyBRL(metrics.totalSpend)} · {metrics.bookedCount} apresentações agendadas
          </p>
        </div>
        <RomaLogo variant="mark" className="w-12 h-12 shrink-0" />
      </div>

      {/* Schedule content */}
      {filteredSlots.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Nenhuma data encontrada
          </h3>
          <p className="text-sm text-slate-500 mb-5">
            {search
              ? 'Tente limpar a busca para ver todas as sextas e sábados deste mês.'
              : 'Este restaurante ainda não possui dias fixos configurados ou datas extras neste mês.'}
          </p>
          {(search || canEdit) && (
            <button
              type="button"
              onClick={search ? () => setSearch('') : onAddExtraDate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {!search && <Plus className="w-4 h-4" />}
              {search ? 'Limpar busca' : 'Adicionar data extra'}
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">Data</th>
                  <th className="py-3 px-4 whitespace-nowrap">Restaurante</th>
                  <th className="py-3 px-4">Artista</th>
                  <th className="py-3 px-4 hidden md:table-cell">Estilo</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Cachê</th>
                  {canEdit && (
                    <th className="py-3 px-4 text-right whitespace-nowrap print:hidden">Ação</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredSlots.map((slot) => {
                  const b = slot.booking;
                  const isCanceled = Boolean(b?.isCanceled);
                  const hasArtist = Boolean(b && b.artistName.trim() && !isCanceled);
                  const total = getBookingTotal(b);
                  const conflicts =
                    hasArtist && b
                      ? findArtistConflicts(
                          allBookings,
                          slot.date,
                          b.artistId,
                          b.artistName,
                          slot.restaurant.id
                        )
                      : [];

                  return (
                    <tr
                      key={slot.key}
                      onClick={canEdit ? () => onEditSlot(slot) : undefined}
                      className={`transition-colors group ${
                        canEdit ? 'hover:bg-slate-50/90 cursor-pointer' : ''
                      }`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-mono text-sm font-medium text-slate-900 tabular-nums">
                          {formatDateShortBR(slot.date)}
                        </span>
                        <span className="ml-2 text-xs text-slate-500">
                          {formatWeekdayShort(slot.date)}
                          {slot.isExtraDate ? ' · Extra' : ''}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                          <span
                            className="inline-block w-1.5 h-3.5 rounded-xs shrink-0"
                            style={{ backgroundColor: slot.restaurant.accentColor }}
                            aria-hidden="true"
                          />
                          {slot.restaurant.name}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        {isCanceled ? (
                          <span className="text-slate-400 italic">Sem música</span>
                        ) : hasArtist && b ? (
                          <div>
                            <div className="font-medium text-slate-900 flex items-center gap-2">
                              <span>{b.artistName}</span>
                              {conflicts.length > 0 && (
                                <span
                                  className="inline-flex items-center gap-1 text-xs font-normal text-amber-700"
                                  title="Conflito de agenda nesta data"
                                >
                                  <AlertCircle className="w-3.5 h-3.5" />
                                  Conflito
                                </span>
                              )}
                            </div>
                            {b.notes && (
                              <p className="text-xs text-slate-500 truncate max-w-xs mt-0.5">
                                {b.notes}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Em aberto</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-slate-600 hidden md:table-cell">
                        {hasArtist && b?.genre ? b.genre : '—'}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums">
                        {isCanceled ? (
                          <span className="text-slate-400">—</span>
                        ) : hasArtist && b ? (
                          b.isCouvert && total === 0 ? (
                            <div>
                              <span className="font-sans font-medium text-slate-800">
                                Couvert
                              </span>
                              <span className="block font-sans text-[11px] text-slate-500">
                                A apurar
                              </span>
                            </div>
                          ) : (
                            <div>
                              <span className="font-medium text-slate-900">
                                {formatCurrencyBRL(total)}
                              </span>
                              {(b.isCouvert || b.extraCost > 0) && (
                                <span className="block font-sans text-[11px] text-slate-500">
                                  {[
                                    b.isCouvert ? 'Couvert' : '',
                                    b.extraCost > 0 ? `+${formatCurrencyBRL(b.extraCost)} extra` : '',
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                              )}
                            </div>
                          )
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {canEdit && (
                        <td className="py-3 px-4 text-right whitespace-nowrap print:hidden">
                          <span className="text-xs font-medium text-slate-600 group-hover:text-slate-900 underline-offset-2 group-hover:underline">
                            {isCanceled || hasArtist ? 'Editar' : 'Agendar'}
                          </span>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50/70">
                  <td colSpan={4} className="py-3 px-4 text-xs font-medium text-slate-600">
                    Total exibido ({formatMonthTitle(monthKey)})
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    {formatCurrencyBRL(
                      filteredSlots.reduce((acc, s) => acc + getBookingTotal(s.booking), 0)
                    )}
                  </td>
                  {canEdit && <td className="print:hidden" />}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6 items-stretch">
          {slotsByVenue.map(({ restaurant, slots: vSlots, subtotal }) => (
            <div
              key={restaurant.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2 h-5 rounded-xs shrink-0"
                    style={{ backgroundColor: restaurant.accentColor }}
                    aria-hidden="true"
                  />
                  <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                    {restaurant.name}
                  </h3>
                </div>
                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatCurrencyBRL(subtotal)}
                </span>
              </div>

              <div className="divide-y divide-slate-100 flex-1">
                {vSlots.map((slot) => {
                  const b = slot.booking;
                  const isCanceled = Boolean(b?.isCanceled);
                  const hasArtist = Boolean(b && b.artistName.trim() && !isCanceled);
                  const total = getBookingTotal(b);

                  return (
                    <button
                      key={slot.key}
                      type="button"
                      disabled={!canEdit}
                      onClick={canEdit ? () => onEditSlot(slot) : undefined}
                      className={`w-full px-5 py-3 flex items-center justify-between gap-4 transition-colors text-left ${
                        canEdit ? 'hover:bg-slate-50 cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-medium text-slate-500 tabular-nums shrink-0">
                            {formatDateShortBR(slot.date)} · {formatWeekdayShort(slot.date)}
                          </span>
                          {slot.isExtraDate && (
                            <span className="text-[11px] text-slate-400">Extra</span>
                          )}
                        </div>
                        <p
                          className={`text-sm mt-0.5 truncate ${
                            isCanceled
                              ? 'text-slate-400 italic'
                              : hasArtist
                              ? 'font-medium text-slate-900'
                              : 'text-slate-400'
                          }`}
                        >
                          {isCanceled ? 'Sem música' : hasArtist ? b?.artistName : 'Em aberto'}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        {hasArtist && b ? (
                          b.isCouvert && total === 0 ? (
                            <>
                              <span className="text-sm font-medium text-slate-800">Couvert</span>
                              <span className="block text-[11px] text-slate-500">A apurar</span>
                            </>
                          ) : (
                            <>
                              <span className="font-mono text-sm tabular-nums text-slate-800">
                                {formatCurrencyBRL(total)}
                              </span>
                              {(b.isCouvert || b.genre) && (
                                <span className="block text-[11px] text-slate-500">
                                  {[b.isCouvert ? 'Couvert' : '', b.genre].filter(Boolean).join(' · ')}
                                </span>
                              )}
                            </>
                          )
                        ) : (
                          <span className="font-mono text-sm tabular-nums text-slate-400">—</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
