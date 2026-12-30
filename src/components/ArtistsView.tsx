import React, { useMemo, useState } from 'react';
import { Check, Copy, Edit2, Plus, Search, Trash2, Users, X } from 'lucide-react';
import { Artist, ArtistFormation, Booking, FORMATION_LABELS } from '../types';
import { ArtistInput } from '../services/firestoreService';
import { formatCurrencyBRL, getBookingTotal } from '../utils/dates';

interface ArtistsViewProps {
  year: number;
  artists: Artist[];
  bookings: Booking[];
  onCreate: (input: ArtistInput) => Promise<void>;
  onUpdate: (id: string, input: ArtistInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const EMPTY_ARTIST: ArtistInput = {
  name: '',
  genre: '',
  formation: 'solo',
  defaultFee: 0,
  phone: '',
  pixKey: '',
  instagram: '',
  notes: '',
};

export function ArtistsView({
  year,
  artists,
  bookings,
  onCreate,
  onUpdate,
  onDelete,
}: ArtistsViewProps) {
  const [search, setSearch] = useState('');
  const [formationFilter, setFormationFilter] = useState<'all' | ArtistFormation>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Artist | null>(null);
  const [form, setForm] = useState<ArtistInput>(EMPTY_ARTIST);
  const [feeText, setFeeText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedPixId, setCopiedPixId] = useState<string | null>(null);

  const artistStats = useMemo(() => {
    const map = new Map<string, { shows: number; total: number }>();
    for (const b of bookings) {
      if (b.isCanceled || !b.artistName.trim()) continue;
      const key = b.artistId || `name:${b.artistName.trim().toLowerCase()}`;
      const cur = map.get(key) || { shows: 0, total: 0 };
      cur.shows += 1;
      cur.total += getBookingTotal(b);
      map.set(key, cur);
    }
    return map;
  }, [bookings]);

  const filteredArtists = useMemo(() => {
    const q = search.trim().toLowerCase();
    return artists.filter((a) => {
      if (formationFilter !== 'all' && a.formation !== formationFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.genre.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q) ||
        a.instagram.toLowerCase().includes(q)
      );
    });
  }, [artists, search, formationFilter]);

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY_ARTIST);
    setFeeText('');
    setError('');
    setConfirmDeleteId(null);
    setModalOpen(true);
  };

  const openEdit = (artist: Artist) => {
    setEditing(artist);
    setForm({
      name: artist.name,
      genre: artist.genre,
      formation: artist.formation,
      defaultFee: artist.defaultFee,
      phone: artist.phone,
      pixKey: artist.pixKey,
      instagram: artist.instagram,
      notes: artist.notes,
    });
    setFeeText(artist.defaultFee > 0 ? String(artist.defaultFee) : '');
    setError('');
    setConfirmDeleteId(null);
    setModalOpen(true);
  };

  const handleCopyPix = async (artist: Artist) => {
    if (!artist.pixKey) return;
    try {
      await navigator.clipboard.writeText(artist.pixKey);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = artist.pixKey;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedPixId(artist.id);
    window.setTimeout(() => setCopiedPixId(null), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) {
      setError('Informe o nome artístico.');
      return;
    }
    const parsedFee = feeText.trim() === '' ? 0 : Number(feeText.replace(',', '.'));
    if (!Number.isFinite(parsedFee) || parsedFee < 0) {
      setError('Informe um valor de cachê válido.');
      return;
    }
    setSaving(true);
    try {
      const payload: ArtistInput = { ...form, defaultFee: parsedFee };
      if (editing) {
        await onUpdate(editing.id, payload);
      } else {
        await onCreate(payload);
      }
      setModalOpen(false);
    } catch (err) {
      console.error('Erro ao salvar artista:', err);
      setError('Não foi possível salvar o artista.');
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
      console.error('Erro ao excluir artista:', err);
      setError('Não foi possível excluir o artista.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
          {(['all', 'solo', 'duo', 'trio', 'banda', 'dj'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFormationFilter(f)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                formationFilter === f
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f === 'all' ? 'Todos' : FORMATION_LABELS[f]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-60">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar artista ou estilo..."
              className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
            />
          </div>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 h-9 px-4 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Novo artista
          </button>
        </div>
      </div>

      {artists.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl liquid-glass-icon-light lg-light-rose text-rose-700 flex items-center justify-center mb-4">
            <Users className="w-6 h-6 relative z-10" />
          </div>
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Seu banco de artistas está vazio
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
            Cadastre cada artista uma única vez com estilo, WhatsApp, chave PIX e cachê padrão para agendar em segundos na programação de {year}.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Cadastrar primeiro artista
          </button>
        </div>
      ) : filteredArtists.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Nenhum artista corresponde aos filtros atuais.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Artista</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Estilo</th>
                  <th className="py-3 px-4 hidden lg:table-cell">Contato / Instagram</th>
                  <th className="py-3 px-4 hidden md:table-cell">Chave PIX</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Cachê padrão</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap hidden xl:table-cell">
                    Shows {year}
                  </th>
                  <th className="py-3 px-4 w-14 text-right" aria-label="Editar" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredArtists.map((artist) => {
                  const st =
                    artistStats.get(artist.id) ||
                    artistStats.get(`name:${artist.name.trim().toLowerCase()}`) || {
                      shows: 0,
                      total: 0,
                    };

                  return (
                    <tr key={artist.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-slate-900">{artist.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {FORMATION_LABELS[artist.formation]}
                          {artist.genre ? ` · ${artist.genre}` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-slate-600 hidden sm:table-cell">
                        {artist.genre || '—'}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-600 hidden lg:table-cell">
                        <div>{artist.phone || '—'}</div>
                        {artist.instagram && (
                          <div className="text-slate-400 mt-0.5">
                            {artist.instagram.startsWith('@')
                              ? artist.instagram
                              : `@${artist.instagram}`}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 hidden md:table-cell">
                        {artist.pixKey ? (
                          <button
                            type="button"
                            onClick={() => handleCopyPix(artist)}
                            className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-700 hover:text-slate-900 cursor-pointer max-w-[200px]"
                            title="Copiar chave PIX"
                          >
                            <span className="truncate">{artist.pixKey}</span>
                            {copiedPixId === artist.id ? (
                              <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            )}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {artist.defaultFee > 0 ? formatCurrencyBRL(artist.defaultFee) : '—'}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap hidden xl:table-cell">
                        <span>{st.shows}</span>
                        {st.total > 0 && (
                          <span className="block text-[11px] text-slate-400">
                            {formatCurrencyBRL(st.total)}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openEdit(artist)}
                          aria-label={`Editar ${artist.name}`}
                          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Artist Form Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="artist-modal-title"
        >
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[92vh]"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 id="artist-modal-title" className="font-display text-lg font-semibold text-slate-900">
                {editing ? 'Editar artista' : 'Novo artista'}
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

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="art-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nome artístico
                  </label>
                  <input
                    id="art-name"
                    type="text"
                    maxLength={80}
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Ex.: Lucas & Marina"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="art-genre" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Estilo musical
                  </label>
                  <input
                    id="art-genre"
                    type="text"
                    maxLength={60}
                    value={form.genre}
                    onChange={(e) => setForm((p) => ({ ...p, genre: e.target.value }))}
                    placeholder="Ex.: MPB, Samba, Pop Rock"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="art-form" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Formação
                  </label>
                  <select
                    id="art-form"
                    value={form.formation}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, formation: e.target.value as ArtistFormation }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  >
                    {(Object.keys(FORMATION_LABELS) as ArtistFormation[]).map((key) => (
                      <option key={key} value={key}>
                        {FORMATION_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="art-fee" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Cachê padrão (R$)
                  </label>
                  <input
                    id="art-fee"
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
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="art-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                    WhatsApp / Telefone
                  </label>
                  <input
                    id="art-phone"
                    type="text"
                    maxLength={30}
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="(00) 00000-0000"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="art-ig" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Instagram
                  </label>
                  <input
                    id="art-ig"
                    type="text"
                    maxLength={60}
                    value={form.instagram}
                    onChange={(e) => setForm((p) => ({ ...p, instagram: e.target.value }))}
                    placeholder="@usuario"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="art-pix" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Chave PIX
                </label>
                <input
                  id="art-pix"
                  type="text"
                  maxLength={120}
                  value={form.pixKey}
                  onChange={(e) => setForm((p) => ({ ...p, pixKey: e.target.value }))}
                  placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>

              <div>
                <label htmlFor="art-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Observações
                </label>
                <textarea
                  id="art-notes"
                  rows={2}
                  maxLength={500}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Repertório, equipamento de som, restrições..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 resize-none"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
              {editing ? (
                confirmDeleteId === editing.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-red-700 font-medium">Excluir artista?</span>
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
