import React, { useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Edit2,
  ImagePlus,
  Music2,
  Phone,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  Booking,
  Restaurant,
  VENUE_ACCENT_OPTIONS,
  VenueImageKey,
  WEEKDAYS_SHORT,
} from '../types';
import { RestaurantInput } from '../services/firestoreService';
import {
  countAnnualDefaultDates,
  formatCurrencyBRL,
  formatDaysLabel,
  getBookingTotal,
} from '../utils/dates';
import { compressImageFile } from '../utils/imageUpload';

export type PhotoChange =
  | { type: 'keep' }
  | { type: 'set'; dataUrl: string }
  | { type: 'reset' };

interface RestaurantsViewProps {
  year: number;
  restaurants: Restaurant[];
  bookings: Booking[];
  photos: Record<string, string>;
  onCreate: (input: RestaurantInput, photoDataUrl?: string | null) => Promise<void>;
  onUpdate: (id: string, input: RestaurantInput, photoChange: PhotoChange) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onOpenVenueAgenda: (id: string) => void;
}

const DEFAULT_VENUE_PHOTO = '/assets/aistudio/IMG_3554_0e0e47ed.jpeg';

const IMAGE_PATHS: Record<VenueImageKey, string> = {
  bombar: DEFAULT_VENUE_PHOTO,
  vilarejo: DEFAULT_VENUE_PHOTO,
  custom: DEFAULT_VENUE_PHOTO,
};

const EMPTY_FORM: RestaurantInput = {
  name: '',
  neighborhood: '',
  contactName: '',
  contactPhone: '',
  defaultDays: [5, 6],
  defaultFee: 0,
  accentColor: '#0F766E',
  imageKey: 'custom',
  notes: '',
  active: true,
};

export function RestaurantsView({
  year,
  restaurants,
  bookings,
  photos,
  onCreate,
  onUpdate,
  onDelete,
  onOpenVenueAgenda,
}: RestaurantsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Restaurant | null>(null);
  const [form, setForm] = useState<RestaurantInput>(EMPTY_FORM);
  const [feeText, setFeeText] = useState('');
  const [photoChange, setPhotoChange] = useState<PhotoChange>({ type: 'keep' });
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const statsByVenue = useMemo(() => {
    const map = new Map<string, { spend: number; shows: number }>();
    for (const r of restaurants) {
      map.set(r.id, { spend: 0, shows: 0 });
    }
    for (const b of bookings) {
      if (b.isCanceled || !b.artistName.trim()) continue;
      const cur = map.get(b.restaurantId);
      if (cur) {
        cur.shows += 1;
        cur.spend += getBookingTotal(b);
      }
    }
    return map;
  }, [restaurants, bookings]);

  const openNew = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      accentColor: VENUE_ACCENT_OPTIONS[restaurants.length % VENUE_ACCENT_OPTIONS.length].hex,
    });
    setFeeText('');
    setPhotoChange({ type: 'keep' });
    setProcessingPhoto(false);
    setError('');
    setConfirmDeleteId(null);
    setModalOpen(true);
  };

  const openEdit = (rest: Restaurant) => {
    setEditing(rest);
    setForm({
      name: rest.name,
      neighborhood: rest.neighborhood,
      contactName: rest.contactName,
      contactPhone: rest.contactPhone,
      defaultDays: [...rest.defaultDays],
      defaultFee: rest.defaultFee,
      accentColor: rest.accentColor,
      imageKey: rest.imageKey,
      notes: rest.notes,
      active: rest.active,
    });
    setFeeText(rest.defaultFee > 0 ? String(rest.defaultFee) : '');
    setPhotoChange({ type: 'keep' });
    setProcessingPhoto(false);
    setError('');
    setConfirmDeleteId(null);
    setModalOpen(true);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setProcessingPhoto(true);
    try {
      const dataUrl = await compressImageFile(file);
      setPhotoChange({ type: 'set', dataUrl });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Não foi possível carregar esta foto.';
      setError(msg);
    } finally {
      setProcessingPhoto(false);
    }
  };

  const toggleDay = (day: number) => {
    setForm((prev) => {
      const exists = prev.defaultDays.includes(day);
      return {
        ...prev,
        defaultDays: exists
          ? prev.defaultDays.filter((d) => d !== day)
          : [...prev.defaultDays, day].sort((a, b) => a - b),
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) {
      setError('Informe o nome do restaurante.');
      return;
    }
    const parsedFee = feeText.trim() === '' ? 0 : Number(feeText.replace(',', '.'));
    if (!Number.isFinite(parsedFee) || parsedFee < 0) {
      setError('Informe um cachê base válido.');
      return;
    }

    setSaving(true);
    try {
      const payload: RestaurantInput = { ...form, defaultFee: parsedFee };
      if (editing) {
        await onUpdate(editing.id, payload, photoChange);
        if (photoChange.type !== 'keep') {
          setBrokenImages((prev) => {
            if (!prev[editing.id]) return prev;
            const next = { ...prev };
            delete next[editing.id];
            return next;
          });
        }
      } else {
        await onCreate(
          payload,
          photoChange.type === 'set' ? photoChange.dataUrl : null
        );
      }
      setModalOpen(false);
    } catch (err) {
      console.error('Erro ao salvar restaurante:', err);
      setError('Não foi possível salvar o restaurante.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    setError('');
    try {
      await onDelete(id);
      setModalOpen(false);
    } catch (err) {
      console.error('Erro ao excluir restaurante:', err);
      setError('Não foi possível excluir o restaurante.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-slate-600">
          {restaurants.length}{' '}
          {restaurants.length === 1 ? 'restaurante cadastrado' : 'restaurantes cadastrados'}
        </p>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Novo restaurante
        </button>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6">
        {restaurants.map((rest) => {
          const annualSlots = countAnnualDefaultDates(year, rest.defaultDays);
          const stat = statsByVenue.get(rest.id) || { spend: 0, shows: 0 };
          const customPhoto = photos[rest.id];
          const hasCustomPhoto = Boolean(customPhoto);
          const imgPath = !brokenImages[rest.id]
            ? customPhoto || IMAGE_PATHS[rest.imageKey] || DEFAULT_VENUE_PHOTO
            : null;

          return (
            <article
              key={rest.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="relative h-44 bg-slate-900 overflow-hidden">
                {imgPath ? (
                  <img
                    src={imgPath}
                    alt={`Foto de ${rest.name}`}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [rest.id]: true }))
                    }
                    className={`w-full h-full object-cover ${
                      hasCustomPhoto ? 'object-center' : 'object-[42%_22%]'
                    }`}
                  />
                ) : (
                  <div
                    className="w-full h-full flex items-center justify-center"
                    style={{
                      background: `linear-gradient(135deg, ${rest.accentColor} 0%, #0F172A 100%)`,
                    }}
                  >
                    <div className="w-16 h-16 rounded-2xl liquid-glass-icon-photo flex items-center justify-center">
                      <Music2 className="w-8 h-8 text-white/90 relative z-10" />
                    </div>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-2 text-white">
                  <div>
                    <h3 className="font-display text-xl font-bold leading-tight">{rest.name}</h3>
                    <p className="text-xs text-white/80 mt-0.5">
                      {rest.neighborhood || (rest.active ? 'Ativo na agenda' : 'Pausado')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEdit(rest)}
                    aria-label={`Editar ${rest.name}`}
                    className="w-9 h-9 rounded-[11px] liquid-glass-icon-photo flex items-center justify-center text-white cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4 relative z-10 drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]" />
                  </button>
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500 flex items-center gap-1.5">
                      <CalendarDays className="w-4 h-4" />
                      Dias fixos
                    </span>
                    <span className="font-medium text-slate-900">
                      {formatDaysLabel(rest.defaultDays)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500">Datas em {year}</span>
                    <span className="font-mono tabular-nums text-slate-900">{annualSlots}</span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500">Agendados em {year}</span>
                    <span className="font-mono tabular-nums text-slate-900">{stat.shows}</span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500">Total acumulado</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {formatCurrencyBRL(stat.spend)}
                    </span>
                  </div>

                  {rest.defaultFee > 0 && (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500">Cachê base sugerido</span>
                      <span className="font-mono tabular-nums text-slate-700">
                        {formatCurrencyBRL(rest.defaultFee)}
                      </span>
                    </div>
                  )}

                  {(rest.contactName || rest.contactPhone) && (
                    <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-600">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {[rest.contactName, rest.contactPhone].filter(Boolean).join(' · ')}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenVenueAgenda(rest.id)}
                  className="w-full py-2 px-4 text-sm font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Ver agenda de {rest.name}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rest-modal-title"
        >
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[92vh]"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 id="rest-modal-title" className="font-display text-lg font-semibold text-slate-900">
                {editing ? `Editar ${editing.name}` : 'Novo restaurante'}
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

              {(() => {
                const existingCustom = editing ? photos[editing.id] : undefined;
                const previewSrc =
                  photoChange.type === 'set'
                    ? photoChange.dataUrl
                    : photoChange.type === 'reset'
                    ? DEFAULT_VENUE_PHOTO
                    : existingCustom || DEFAULT_VENUE_PHOTO;
                const isCustomPreview =
                  photoChange.type === 'set' ||
                  (photoChange.type === 'keep' && Boolean(existingCustom));

                return (
                  <div className="space-y-2">
                    <span className="block text-xs font-medium text-slate-700">
                      Foto do restaurante
                    </span>
                    <div className="relative h-36 rounded-lg overflow-hidden bg-slate-900 border border-slate-200">
                      <img
                        src={previewSrc}
                        alt="Pré-visualização do restaurante"
                        className={`w-full h-full object-cover ${
                          isCustomPreview ? 'object-center' : 'object-[42%_22%]'
                        }`}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5" />
                        {processingPhoto ? 'Ajustando foto...' : 'Enviar foto do celular'}
                        <input
                          ref={photoInputRef}
                          type="file"
                          accept="image/*"
                          disabled={processingPhoto || saving}
                          onChange={handlePhotoSelect}
                          className="sr-only"
                        />
                      </label>
                      {isCustomPreview && (
                        <button
                          type="button"
                          disabled={processingPhoto || saving}
                          onClick={() =>
                            setPhotoChange(editing && existingCustom ? { type: 'reset' } : { type: 'keep' })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Usar foto padrão
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="rest-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nome do restaurante
                  </label>
                  <input
                    id="rest-name"
                    type="text"
                    maxLength={80}
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Ex.: Terraço da Vila"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="rest-bairro" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Bairro / Cidade (opcional)
                  </label>
                  <input
                    id="rest-bairro"
                    type="text"
                    maxLength={80}
                    value={form.neighborhood}
                    onChange={(e) => setForm((p) => ({ ...p, neighborhood: e.target.value }))}
                    placeholder="Ex.: Centro"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">
                  Dias fixos de música ao vivo em {year}
                </span>
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEKDAYS_SHORT.map((label, dayIdx) => {
                    const selected = form.defaultDays.includes(dayIdx);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleDay(dayIdx)}
                        className={`h-9 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
                  {countAnnualDefaultDates(year, form.defaultDays)} datas pré-estabelecidas durante todo {year}.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="rest-fee" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Cachê base sugerido (R$)
                  </label>
                  <input
                    id="rest-fee"
                    type="number"
                    min="0"
                    max="500000"
                    step="0.01"
                    value={feeText}
                    onChange={(e) => setFeeText(e.target.value)}
                    placeholder="Opcional"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-700 mb-1.5">
                    Cor na agenda e gráficos
                  </span>
                  <div className="flex items-center gap-2 h-10">
                    {VENUE_ACCENT_OPTIONS.map((opt) => (
                      <button
                        key={opt.hex}
                        type="button"
                        title={opt.label}
                        aria-label={opt.label}
                        onClick={() => setForm((p) => ({ ...p, accentColor: opt.hex }))}
                        className={`w-7 h-7 rounded-lg transition-transform cursor-pointer ${
                          form.accentColor === opt.hex
                            ? 'ring-2 ring-offset-2 ring-slate-900 scale-105'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: opt.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="rest-contact" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Responsável
                  </label>
                  <input
                    id="rest-contact"
                    type="text"
                    maxLength={80}
                    value={form.contactName}
                    onChange={(e) => setForm((p) => ({ ...p, contactName: e.target.value }))}
                    placeholder="Ex.: Ricardo"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="rest-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                    WhatsApp / Telefone
                  </label>
                  <input
                    id="rest-phone"
                    type="text"
                    maxLength={30}
                    value={form.contactPhone}
                    onChange={(e) => setForm((p) => ({ ...p, contactPhone: e.target.value }))}
                    placeholder="(00) 00000-0000"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="rest-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Observações da casa
                </label>
                <textarea
                  id="rest-notes"
                  rows={2}
                  maxLength={500}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Som próprio, estilo preferido, estacionamento..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 resize-none"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                  className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                Exibir na agenda mensal
              </label>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
              {editing ? (
                confirmDeleteId === editing.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-red-700 font-medium">Excluir casa e agenda?</span>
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
                  disabled={saving || processingPhoto}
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
