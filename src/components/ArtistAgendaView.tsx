import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  Clock,
  Copy,
  Edit2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Artist,
  ArtistEvent,
  MONTHS_SHORT,
  Restaurant,
} from '../types';
import { ArtistEventInput } from '../services/firestoreService';
import {
  formatCurrencyBRL,
  formatDateShortBR,
  formatMonthTitle,
  formatWeekdayShort,
} from '../utils/dates';

interface ArtistAgendaViewProps {
  year: number;
  monthIndex: number;
  monthKey: string;
  onSelectMonth: (monthIndex: number) => void;
  events: ArtistEvent[];
  artists: Artist[];
  restaurants: Restaurant[];
  isAdmin: boolean;
  canEdit: boolean;
  onSaveEvent: (existingId: string | null, input: ArtistEventInput, ownerUid?: string) => Promise<void>;
  onTogglePaid: (eventId: string, nextPaid: boolean) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
  onSyncFromRestaurants?: () => Promise<void>;
  onGoToArtists?: () => void;
}

export function ArtistAgendaView({
  year,
  monthIndex,
  monthKey,
  onSelectMonth,
  events,
  artists,
  restaurants,
  isAdmin,
  canEdit,
  onSaveEvent,
  onTogglePaid,
  onDeleteEvent,
  onSyncFromRestaurants,
  onGoToArtists,
}: ArtistAgendaViewProps) {
  const [selectedArtistId, setSelectedArtistId] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'pending' | 'paid'>('all');
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ArtistEvent | null>(null);
  const [artistId, setArtistId] = useState('');
  const [artistName, setArtistName] = useState('');
  const [venueName, setVenueName] = useState('');
  const [date, setDate] = useState(`${monthKey}-01`);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [feeText, setFeeText] = useState('');
  const [isPaid, setIsPaid] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // For admin, use full artist bank; for granted artist accounts, derive strictly from their own events
  const availableArtists = useMemo(() => {
    if (isAdmin) {
      return artists.map((a) => ({
        id: a.id,
        name: a.name,
        defaultFee: a.defaultFee,
        ownerId: a.ownerId,
      }));
    }
    const map = new Map<string, { id: string; name: string; defaultFee: number; ownerId: string }>();
    for (const ev of events) {
      if (!map.has(ev.artistId)) {
        map.set(ev.artistId, {
          id: ev.artistId,
          name: ev.artistName,
          defaultFee: 0,
          ownerId: ev.ownerId,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [isAdmin, artists, events]);

  const monthEvents = useMemo(() => {
    return events.filter((ev) => {
      if (ev.monthKey !== monthKey) return false;
      if (selectedArtistId !== 'all' && ev.artistId !== selectedArtistId) return false;
      return true;
    });
  }, [events, monthKey, selectedArtistId]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return monthEvents.filter((ev) => {
      if (paymentFilter === 'paid' && !ev.isPaid) return false;
      if (paymentFilter === 'pending' && ev.isPaid) return false;
      if (!q) return true;
      return (
        ev.artistName.toLowerCase().includes(q) ||
        ev.venueName.toLowerCase().includes(q) ||
        ev.notes.toLowerCase().includes(q) ||
        formatDateShortBR(ev.date).includes(q)
      );
    });
  }, [monthEvents, paymentFilter, search]);

  const metrics = useMemo(() => {
    let total = 0;
    let paid = 0;
    let pending = 0;
    for (const ev of monthEvents) {
      const v = Number(ev.fee) || 0;
      total += v;
      if (ev.isPaid) paid += v;
      else pending += v;
    }
    return { total, paid, pending, count: monthEvents.length };
  }, [monthEvents]);

  const openNew = () => {
    const defaultArtist =
      selectedArtistId !== 'all'
        ? availableArtists.find((a) => a.id === selectedArtistId) || availableArtists[0]
        : availableArtists[0];
    setEditing(null);
    setArtistId(defaultArtist?.id || '');
    setArtistName(defaultArtist?.name || '');
    setVenueName('');
    setDate(`${monthKey}-01`);
    setStartTime('');
    setEndTime('');
    setFeeText(defaultArtist && defaultArtist.defaultFee > 0 ? String(defaultArtist.defaultFee) : '');
    setIsPaid(false);
    setNotes('');
    setError('');
    setConfirmDeleteId(null);
    setModalOpen(true);
  };

  const openEdit = (ev: ArtistEvent) => {
    setEditing(ev);
    setArtistId(ev.artistId);
    setArtistName(ev.artistName);
    setVenueName(ev.venueName);
    setDate(ev.date);
    setStartTime(ev.startTime || '');
    setEndTime(ev.endTime || '');
    setFeeText(ev.fee > 0 ? String(ev.fee) : '');
    setIsPaid(Boolean(ev.isPaid));
    setNotes(ev.notes || '');
    setError('');
    setConfirmDeleteId(null);
    setModalOpen(true);
  };

  const handleArtistChange = (nextId: string) => {
    setArtistId(nextId);
    const found = availableArtists.find((a) => a.id === nextId);
    if (found) {
      setArtistName(found.name);
      if (!editing && found.defaultFee > 0) {
        setFeeText(String(found.defaultFee));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!artistId) {
      setError('Selecione um artista.');
      return;
    }
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Informe uma data válida.');
      return;
    }
    if (!venueName.trim()) {
      setError('Informe o local da apresentação.');
      return;
    }
    const parsedFee = feeText.trim() === '' ? 0 : Number(feeText.replace(',', '.'));
    if (!Number.isFinite(parsedFee) || parsedFee < 0) {
      setError('Informe um valor válido.');
      return;
    }

    const foundArtist = availableArtists.find((a) => a.id === artistId);
    const targetOwnerUid = editing?.ownerId || foundArtist?.ownerId;

    setSaving(true);
    try {
      await onSaveEvent(
        editing?.id || null,
        {
          artistId,
          artistName: foundArtist?.name || artistName || 'Artista',
          venueName: venueName.trim(),
          date,
          startTime,
          endTime,
          fee: parsedFee,
          isPaid,
          notes: notes.trim(),
        },
        targetOwnerUid
      );
      setModalOpen(false);
    } catch (err) {
      console.error('Erro ao salvar apresentação do artista:', err);
      setError('Não foi possível salvar a apresentação.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    setError('');
    try {
      await onDeleteEvent(id);
      setModalOpen(false);
    } catch (err) {
      console.error('Erro ao excluir apresentação:', err);
      setError('Não foi possível excluir a apresentação.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyWhatsApp = async () => {
    const selectedName =
      selectedArtistId !== 'all'
        ? availableArtists.find((a) => a.id === selectedArtistId)?.name
        : null;
    const header = selectedName
      ? `*Roma Produções e Eventos · Agenda de ${selectedName} (${formatMonthTitle(monthKey)})*`
      : `*Roma Produções e Eventos · Agenda de Artistas (${formatMonthTitle(monthKey)})*`;

    const lines = [header, ''];
    for (const ev of filteredEvents) {
      const dateStr = `${formatWeekdayShort(ev.date)} ${formatDateShortBR(ev.date)}`;
      const timeStr = ev.startTime
        ? ev.endTime
          ? ` (${ev.startTime} às ${ev.endTime})`
          : ` (${ev.startTime})`
        : '';
      const statusStr = ev.isPaid ? 'Pago' : 'Pendente';
      const artistPrefix = selectedName ? '' : `${ev.artistName} — `;
      lines.push(
        `• ${dateStr}${timeStr}: ${artistPrefix}${ev.venueName} — ${formatCurrencyBRL(ev.fee)} [${statusStr}]`
      );
    }
    lines.push('');
    lines.push(`Total: ${formatCurrencyBRL(metrics.total)} (Pago: ${formatCurrencyBRL(metrics.paid)} · Pendente: ${formatCurrencyBRL(metrics.pending)})`);

    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const formatTimeRange = (start: string, end: string) => {
    if (!start && !end) return '';
    if (start && end) return `${start} – ${end}`;
    return start || end;
  };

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

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total no mês</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrencyBRL(metrics.total)}
          </p>
        </div>
        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Total pago</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-teal-700 tabular-nums">
            {formatCurrencyBRL(metrics.paid)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Pendente de pagamento</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {formatCurrencyBRL(metrics.pending)}
          </p>
        </div>
        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Apresentações</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.count}
          </p>
        </div>
      </div>

      {/* Filters & actions toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          {availableArtists.length > 1 && (
            <select
              aria-label="Filtrar por artista"
              value={selectedArtistId}
              onChange={(e) => setSelectedArtistId(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            >
              <option value="all">Todos os artistas</option>
              {availableArtists.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(
              [
                ['all', 'Todos'],
                ['pending', 'Pendentes'],
                ['paid', 'Pagos'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPaymentFilter(key)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  paymentFilter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-52 sm:flex-none">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar artista ou local..."
              className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
            />
          </div>

          {isAdmin && onSyncFromRestaurants && restaurants.length > 0 && artists.length > 0 && (
            <button
              type="button"
              disabled={syncing}
              onClick={async () => {
                setSyncing(true);
                try {
                  await onSyncFromRestaurants();
                } finally {
                  setSyncing(false);
                }
              }}
              title="Importar shows já agendados nos restaurantes para os artistas cadastrados"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Sincronizando...' : 'Sincronizar restaurantes'}
            </button>
          )}

          {filteredEvents.length > 0 && (
            <button
              type="button"
              onClick={() => void handleCopyWhatsApp()}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-teal-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copiado' : 'Copiar WhatsApp'}
            </button>
          )}

          {canEdit && availableArtists.length > 0 && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Nova apresentação
            </button>
          )}
        </div>
      </div>

      {/* Empty states / table */}
      {isAdmin && artists.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mb-4">
            <CalendarClock className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Cadastre um artista primeiro
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
            Para montar a agenda individual dos artistas com local, horário, valor e pagamento, adicione pelo menos um artista no Banco de Artistas.
          </p>
          {onGoToArtists && (
            <button
              type="button"
              onClick={onGoToArtists}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Ir para Artistas
            </button>
          )}
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mb-4">
            <CalendarClock className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Nenhuma apresentação neste mês
          </h3>
          <p className="text-sm text-slate-500 mb-5">
            {monthEvents.length > 0
              ? 'Tente limpar a busca ou o filtro de pagamento.'
              : `Adicione datas, locais, horários e valores para ${formatMonthTitle(monthKey)}.`}
          </p>
          {canEdit && availableArtists.length > 0 && monthEvents.length === 0 && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Adicionar primeira apresentação
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">Data / Horário</th>
                  <th className="py-3 px-4 whitespace-nowrap">Artista</th>
                  <th className="py-3 px-4">Local</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Valor</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">Pagamento</th>
                  {canEdit && (
                    <th className="py-3 px-4 w-16 text-right print:hidden" aria-label="Editar" />
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredEvents.map((ev) => {
                  const timeStr = formatTimeRange(ev.startTime, ev.endTime);
                  return (
                    <tr key={ev.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono font-medium text-slate-900 tabular-nums">
                          {formatDateShortBR(ev.date)}
                          <span className="ml-2 font-sans text-xs font-normal text-slate-500">
                            {formatWeekdayShort(ev.date)}
                          </span>
                        </div>
                        {timeStr && (
                          <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-mono text-slate-500 tabular-nums">
                            <Clock className="w-3 h-3" />
                            {timeStr}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {ev.artistName}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-1.5 text-slate-800">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{ev.venueName}</span>
                        </div>
                        {ev.notes ? (
                          <p className="text-xs text-slate-500 truncate max-w-xs mt-0.5">
                            {ev.notes}
                          </p>
                        ) : ev.id.startsWith('bk_') ? (
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Agenda de restaurante
                          </p>
                        ) : null}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrencyBRL(ev.fee)}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => void onTogglePaid(ev.id, !ev.isPaid)}
                            title="Clique para alternar entre Pago e Pendente"
                            className={`text-xs font-semibold underline-offset-2 hover:underline cursor-pointer ${
                              ev.isPaid ? 'text-teal-700' : 'text-amber-700'
                            }`}
                          >
                            {ev.isPaid ? 'Pago' : 'Pendente'}
                          </button>
                        ) : (
                          <span
                            className={`text-xs font-semibold ${
                              ev.isPaid ? 'text-teal-700' : 'text-amber-700'
                            }`}
                          >
                            {ev.isPaid ? 'Pago' : 'Pendente'}
                          </span>
                        )}
                      </td>

                      {canEdit && (
                        <td className="py-3.5 px-4 text-right print:hidden">
                          <button
                            type="button"
                            onClick={() => openEdit(ev)}
                            aria-label={`Editar apresentação de ${ev.artistName}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Artist Event Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="artist-event-modal-title"
        >
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[92vh]"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 id="artist-event-modal-title" className="font-display text-lg font-semibold text-slate-900">
                {editing ? 'Editar apresentação' : 'Nova apresentação do artista'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fechar"
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {error && (
                <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="aev-artist" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Artista
                </label>
                <select
                  id="aev-artist"
                  required
                  disabled={Boolean(editing)}
                  value={artistId}
                  onChange={(e) => handleArtistChange(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 disabled:bg-slate-50 disabled:text-slate-500"
                >
                  <option value="">Selecione um artista...</option>
                  {availableArtists.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="aev-date" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Data
                  </label>
                  <input
                    id="aev-date"
                    type="date"
                    required
                    min="2024-01-01"
                    max="2035-12-31"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="aev-venue" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Local / Evento
                  </label>
                  <input
                    id="aev-venue"
                    type="text"
                    required
                    maxLength={100}
                    list="roma-venue-suggestions"
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                    placeholder="Ex.: Bombar, Casamento..."
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                  {restaurants.length > 0 && (
                    <datalist id="roma-venue-suggestions">
                      {restaurants.map((r) => (
                        <option key={r.id} value={r.name} />
                      ))}
                    </datalist>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="aev-start" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Horário de início
                  </label>
                  <input
                    id="aev-start"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="aev-end" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Horário de término (opcional)
                  </label>
                  <input
                    id="aev-end"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="aev-fee" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Valor (R$)
                  </label>
                  <input
                    id="aev-fee"
                    type="number"
                    min="0"
                    max="500000"
                    step="0.01"
                    value={feeText}
                    onChange={(e) => setFeeText(e.target.value)}
                    placeholder="0,00"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>

                {isAdmin && (
                  <div>
                    <span className="block text-xs font-medium text-slate-700 mb-1.5">
                      Situação do pagamento
                    </span>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-lg h-10">
                      <button
                        type="button"
                        onClick={() => setIsPaid(false)}
                        className={`rounded-md text-xs font-medium transition-colors cursor-pointer ${
                          !isPaid
                            ? 'bg-white text-amber-700 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Pendente
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPaid(true)}
                        className={`rounded-md text-xs font-medium transition-colors cursor-pointer ${
                          isPaid
                            ? 'bg-white text-teal-700 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Pago
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="aev-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Observações (opcional)
                </label>
                <textarea
                  id="aev-notes"
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Passagem de som, formato, equipamento..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 resize-none"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
              {editing ? (
                confirmDeleteId === editing.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-red-700 font-medium">Excluir show?</span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDelete(editing.id)}
                      className="px-2.5 py-1.5 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700 cursor-pointer"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Não
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(editing.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Excluir
                  </button>
                )
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
