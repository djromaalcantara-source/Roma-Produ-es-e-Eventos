import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Trash2, X } from 'lucide-react';
import { AgendaSlot, Artist, Booking, Restaurant } from '../types';
import {
  findArtistConflicts,
  formatDateBR,
  formatWeekdayFull,
} from '../utils/dates';

interface BookingModalProps {
  open: boolean;
  onClose: () => void;
  slot: AgendaSlot | null;
  isAddingExtraDate?: boolean;
  defaultRestaurantId?: string;
  defaultMonthKey?: string;
  restaurants: Restaurant[];
  artists: Artist[];
  allBookings: Booking[];
  onSave: (payload: {
    existingId: string | null;
    restaurantId: string;
    artistId: string;
    artistName: string;
    genre: string;
    date: string;
    fee: number;
    extraCost: number;
    isCouvert: boolean;
    isCanceled: boolean;
    isExtraDate: boolean;
    notes: string;
  }) => Promise<void>;
  onDelete: (bookingId: string) => Promise<void>;
}

export function BookingModal({
  open,
  onClose,
  slot,
  isAddingExtraDate = false,
  defaultRestaurantId,
  defaultMonthKey = '2027-01',
  restaurants,
  artists,
  allBookings,
  onSave,
  onDelete,
}: BookingModalProps) {
  const [restaurantId, setRestaurantId] = useState('');
  const [date, setDate] = useState(`${defaultMonthKey}-01`);
  const [artistId, setArtistId] = useState('');
  const [artistName, setArtistName] = useState('');
  const [genre, setGenre] = useState('');
  const [fee, setFee] = useState('');
  const [extraCost, setExtraCost] = useState('');
  const [isCouvert, setIsCouvert] = useState(false);
  const [isCanceled, setIsCanceled] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (slot && !isAddingExtraDate) {
      setRestaurantId(slot.restaurant.id);
      setDate(slot.date);
      setArtistId(slot.booking?.artistId || '');
      setArtistName(slot.booking?.artistName || '');
      setGenre(slot.booking?.genre || '');
      const initialCouvert = Boolean(slot.booking?.isCouvert);
      setIsCouvert(initialCouvert);
      const initialFee =
        slot.booking != null
          ? slot.booking.fee
          : slot.restaurant.defaultFee > 0
          ? slot.restaurant.defaultFee
          : 0;
      setFee(initialFee > 0 ? String(initialFee) : '');
      setExtraCost(slot.booking?.extraCost ? String(slot.booking.extraCost) : '');
      setIsCanceled(Boolean(slot.booking?.isCanceled));
      setNotes(slot.booking?.notes || '');
    } else {
      const targetRestId =
        defaultRestaurantId && defaultRestaurantId !== 'all'
          ? defaultRestaurantId
          : restaurants[0]?.id || '';
      setRestaurantId(targetRestId);
      setDate(`${defaultMonthKey}-01`);
      setArtistId('');
      setArtistName('');
      setGenre('');
      setIsCouvert(false);
      const r = restaurants.find((item) => item.id === targetRestId);
      setFee(r && r.defaultFee > 0 ? String(r.defaultFee) : '');
      setExtraCost('');
      setIsCanceled(false);
      setNotes('');
    }
  }, [open, slot, isAddingExtraDate, defaultRestaurantId, defaultMonthKey, restaurants]);

  const restaurantMap = useMemo(() => {
    const map = new Map<string, Restaurant>();
    restaurants.forEach((r) => map.set(r.id, r));
    return map;
  }, [restaurants]);

  const conflicts = useMemo(() => {
    if (!open || isCanceled || !date || !restaurantId) return [];
    return findArtistConflicts(allBookings, date, artistId, artistName, restaurantId);
  }, [open, isCanceled, date, artistId, artistName, restaurantId, allBookings]);

  if (!open) return null;

  const handleSelectArtist = (selectedId: string) => {
    setArtistId(selectedId);
    if (!selectedId) return;
    const found = artists.find((a) => a.id === selectedId);
    if (found) {
      setArtistName(found.name);
      if (found.genre) setGenre(found.genre);
      if (!isCouvert && found.defaultFee > 0) setFee(String(found.defaultFee));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!restaurantId) {
      setError('Selecione um restaurante.');
      return;
    }
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Informe uma data válida.');
      return;
    }
    if (!isCanceled && !artistName.trim()) {
      setError('Informe o nome do artista ou marque a data como sem música.');
      return;
    }

    const parsedFee = fee.trim() === '' ? 0 : Number(fee.replace(',', '.'));
    const parsedExtra = extraCost.trim() === '' ? 0 : Number(extraCost.replace(',', '.'));

    if (!Number.isFinite(parsedFee) || parsedFee < 0) {
      setError('Informe um valor de cachê válido.');
      return;
    }
    if (!Number.isFinite(parsedExtra) || parsedExtra < 0) {
      setError('Informe um valor de custo extra válido.');
      return;
    }

    setSaving(true);
    try {
      const existingBooking =
        !isAddingExtraDate && slot?.booking
          ? slot.booking
          : allBookings.find((b) => b.restaurantId === restaurantId && b.date === date) || null;

      await onSave({
        existingId: existingBooking?.id || null,
        restaurantId,
        artistId: isCanceled ? '' : artistId,
        artistName: isCanceled ? '' : artistName.trim(),
        genre: isCanceled ? '' : genre.trim(),
        date,
        fee: isCanceled ? 0 : parsedFee,
        extraCost: isCanceled ? 0 : parsedExtra,
        isCouvert: isCanceled ? false : isCouvert,
        isCanceled,
        isExtraDate: isAddingExtraDate ? true : Boolean(slot?.isExtraDate),
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      console.error('Erro ao salvar apresentação:', err);
      setError('Não foi possível salvar a data. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (!slot?.booking) return;
    setSaving(true);
    setError('');
    try {
      await onDelete(slot.booking.id);
      onClose();
    } catch (err) {
      console.error('Erro ao limpar data:', err);
      setError('Não foi possível remover este registro.');
    } finally {
      setSaving(false);
    }
  };

  const currentVenueName = restaurantMap.get(restaurantId)?.name || slot?.restaurant.name || '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="booking-modal-title" className="font-display text-lg font-semibold text-slate-900">
              {isAddingExtraDate ? 'Adicionar data extra' : slot?.booking ? 'Editar apresentação' : 'Agendar artista'}
            </h2>
            {!isAddingExtraDate && slot && (
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {currentVenueName} · {formatWeekdayFull(slot.date)}, {formatDateBR(slot.date)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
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

          {isAddingExtraDate && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="bk-venue" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Restaurante
                </label>
                <select
                  id="bk-venue"
                  value={restaurantId}
                  onChange={(e) => setRestaurantId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                >
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="bk-date" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Data
                </label>
                <input
                  id="bk-date"
                  type="date"
                  value={date}
                  min="2024-01-01"
                  max="2035-12-31"
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>
            </div>
          )}

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isCanceled}
              onChange={(e) => setIsCanceled(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            Sem música nesta data (ex.: feriado ou evento fechado)
          </label>

          {!isCanceled && (
            <>
              {artists.length > 0 && (
                <div>
                  <label htmlFor="bk-artist-pick" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Escolher do banco de artistas
                  </label>
                  <select
                    id="bk-artist-pick"
                    value={artistId}
                    onChange={(e) => handleSelectArtist(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  >
                    <option value="">Selecionar artista cadastrado (ou digite abaixo)</option>
                    {artists.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                        {a.genre ? ` · ${a.genre}` : ''}
                        {a.defaultFee > 0 ? ` · R$ ${a.defaultFee}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="bk-artist-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nome do artista
                  </label>
                  <input
                    id="bk-artist-name"
                    type="text"
                    maxLength={80}
                    value={artistName}
                    onChange={(e) => {
                      setArtistName(e.target.value);
                      if (artistId) {
                        const chosen = artists.find((a) => a.id === artistId);
                        if (chosen && chosen.name !== e.target.value) setArtistId('');
                      }
                    }}
                    placeholder="Ex.: Trio da Praia"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="bk-genre" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Estilo musical
                  </label>
                  <input
                    id="bk-genre"
                    type="text"
                    maxLength={60}
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    placeholder="Ex.: MPB, Samba, Pop Rock"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
              </div>

              {conflicts.length > 0 && (
                <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Atenção:</span> este artista já está agendado em{' '}
                    {conflicts
                      .map((c) => restaurantMap.get(c.restaurantId)?.name || 'outro restaurante')
                      .join(', ')}{' '}
                    nesta mesma data ({formatDateBR(date)}).
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-700">
                    Forma de cachê
                  </span>
                  <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setIsCouvert(false)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        !isCouvert
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Valor fixo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCouvert(true);
                        if (!slot?.booking && !isAddingExtraDate) {
                          setFee('');
                        }
                      }}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        isCouvert
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Couvert
                    </button>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bk-fee" className="block text-xs font-medium text-slate-700 mb-1.5">
                      {isCouvert ? 'Valor apurado (R$) — opcional' : 'Cachê (R$)'}
                    </label>
                    <input
                      id="bk-fee"
                      type="number"
                      min="0"
                      max="500000"
                      step="0.01"
                      value={fee}
                      onChange={(e) => setFee(e.target.value)}
                      placeholder={isCouvert ? 'Definir após o show' : '0,00'}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-extra" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Custo extra opcional (R$)
                    </label>
                    <input
                      id="bk-extra"
                      type="number"
                      min="0"
                      max="100000"
                      step="0.01"
                      value={extraCost}
                      onChange={(e) => setExtraCost(e.target.value)}
                      placeholder="Som, transporte..."
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                    />
                  </div>
                </div>

                {isCouvert && (
                  <p className="text-xs text-slate-500">
                    Deixe o valor em branco se o show ainda não aconteceu. Você poderá preencher o total apurado pela quantidade de couverts após a apresentação.
                  </p>
                )}
              </div>
            </>
          )}

          <div>
            <label htmlFor="bk-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
              Observações
            </label>
            <textarea
              id="bk-notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anotações sobre repertório, equipamento ou combinado..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 resize-none"
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
          {!isAddingExtraDate && slot?.booking ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              {slot.isExtraDate ? 'Excluir data' : 'Limpar data'}
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
