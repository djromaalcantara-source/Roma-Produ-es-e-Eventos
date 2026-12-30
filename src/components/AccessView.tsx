import React, { useMemo, useState } from 'react';
import { Edit2, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  ACCESS_ROLE_LABELS,
  AccessGrant,
  AccessRole,
  Artist,
  MASTER_ADMIN_EMAIL,
  Restaurant,
} from '../types';
import { AccessGrantInput, isValidEmail, normalizeEmail } from '../services/firestoreService';

interface AccessViewProps {
  grants: AccessGrant[];
  restaurants: Restaurant[];
  artists: Artist[];
  onSave: (existingId: string | null, input: AccessGrantInput) => Promise<void>;
  onDelete: (emailKey: string) => Promise<void>;
}

const EMPTY_FORM: AccessGrantInput = {
  email: '',
  displayName: '',
  role: 'viewer',
  restaurantIds: [],
  artistIds: [],
  active: true,
  notes: '',
};

export function AccessView({ grants, restaurants, artists, onSave, onDelete }: AccessViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AccessGrant | null>(null);
  const [form, setForm] = useState<AccessGrantInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const restaurantMap = useMemo(() => {
    const map = new Map<string, Restaurant>();
    restaurants.forEach((r) => map.set(r.id, r));
    return map;
  }, [restaurants]);

  const artistMap = useMemo(() => {
    const map = new Map<string, Artist>();
    artists.forEach((a) => map.set(a.id, a));
    return map;
  }, [artists]);

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, restaurantIds: [], artistIds: [] });
    setError('');
    setConfirmDeleteId(null);
    setModalOpen(true);
  };

  const openEdit = (grant: AccessGrant) => {
    setEditing(grant);
    setForm({
      email: grant.email,
      displayName: grant.displayName,
      role: grant.role,
      restaurantIds: [...(grant.restaurantIds || [])],
      artistIds: [...(grant.artistIds || [])],
      active: grant.active,
      notes: grant.notes,
    });
    setError('');
    setConfirmDeleteId(null);
    setModalOpen(true);
  };

  const toggleRestaurant = (restId: string) => {
    setForm((prev) => {
      const exists = prev.restaurantIds.includes(restId);
      return {
        ...prev,
        restaurantIds: exists
          ? prev.restaurantIds.filter((id) => id !== restId)
          : [...prev.restaurantIds, restId],
      };
    });
  };

  const toggleArtist = (artId: string) => {
    setForm((prev) => {
      const exists = prev.artistIds.includes(artId);
      return {
        ...prev,
        artistIds: exists
          ? prev.artistIds.filter((id) => id !== artId)
          : [...prev.artistIds, artId],
      };
    });
  };

  const handleToggleActive = async (grant: AccessGrant) => {
    await onSave(grant.id, {
      email: grant.email,
      displayName: grant.displayName,
      role: grant.role,
      restaurantIds: grant.restaurantIds || [],
      artistIds: grant.artistIds || [],
      active: !grant.active,
      notes: grant.notes,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const normalized = normalizeEmail(form.email);

    if (!isValidEmail(normalized)) {
      setError('Informe um e-mail Google válido.');
      return;
    }
    if (normalized === MASTER_ADMIN_EMAIL) {
      setError('Esta já é a conta principal com acesso total.');
      return;
    }
    if (form.restaurantIds.length === 0 && form.artistIds.length === 0) {
      setError('Selecione pelo menos um restaurante ou um artista para liberar.');
      return;
    }
    if (!editing && grants.some((g) => g.email === normalized)) {
      setError('Este e-mail já está na lista. Clique em editar para alterar os acessos.');
      return;
    }

    setSaving(true);
    try {
      await onSave(editing?.id || null, { ...form, email: normalized });
      setModalOpen(false);
    } catch (err) {
      console.error('Erro ao salvar permissão:', err);
      setError('Não foi possível salvar a liberação de acesso.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (emailKey: string) => {
    setSaving(true);
    setError('');
    try {
      await onDelete(emailKey);
      setModalOpen(false);
    } catch (err) {
      console.error('Erro ao remover acesso:', err);
      setError('Não foi possível remover o acesso.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Master account overview */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-[13px] bg-slate-900 flex items-center justify-center shrink-0">
            <div className="w-11 h-11 rounded-[13px] liquid-glass-icon-dark lg-tint-cyan text-[#FFE156] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 relative z-10 drop-shadow-[0_1px_1px_rgba(2,6,23,0.45)]" />
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Conta principal (acesso total)</p>
            <p className="text-xs font-mono text-slate-600 mt-0.5">{MASTER_ADMIN_EMAIL}</p>
            <p className="text-xs text-slate-500 mt-1">
              Qualquer outra conta Google só entra se você liberar abaixo — vendo apenas os restaurantes selecionados.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Liberar nova conta
        </button>
      </div>

      {/* Grants table */}
      {grants.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Nenhuma outra conta liberada
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
            Atualmente apenas a sua conta principal consegue entrar. Adicione o e-mail Google de um gerente ou parceiro para liberar acesso individual por restaurante.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Liberar primeiro acesso
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Conta Google</th>
                  <th className="py-3 px-4">Acessos liberados</th>
                  <th className="py-3 px-4 hidden md:table-cell">Permissão</th>
                  <th className="py-3 px-4 whitespace-nowrap">Situação</th>
                  <th className="py-3 px-4 w-20 text-right" aria-label="Ações" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {grants.map((grant) => {
                  const venueNames = (grant.restaurantIds || [])
                    .map((id) => restaurantMap.get(id)?.name)
                    .filter((name): name is string => Boolean(name));
                  const artistNames = (grant.artistIds || [])
                    .map((id) => artistMap.get(id)?.name)
                    .filter((name): name is string => Boolean(name));

                  return (
                    <tr key={grant.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-slate-900">
                          {grant.displayName || grant.email}
                        </div>
                        {grant.displayName && (
                          <div className="text-xs font-mono text-slate-500 mt-0.5">
                            {grant.email}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-slate-700 space-y-0.5">
                        {venueNames.length > 0 && (
                          <div>
                            <span className="text-xs text-slate-500">Restaurantes: </span>
                            {venueNames.join(' · ')}
                          </div>
                        )}
                        {artistNames.length > 0 && (
                          <div>
                            <span className="text-xs text-slate-500">Artistas: </span>
                            {artistNames.join(' · ')}
                          </div>
                        )}
                        {venueNames.length === 0 && artistNames.length === 0 && (
                          <span className="text-slate-400">Nenhum ativo</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-600 hidden md:table-cell">
                        {ACCESS_ROLE_LABELS[grant.role]}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(grant)}
                          className={`text-xs font-medium underline-offset-2 hover:underline cursor-pointer ${
                            grant.active ? 'text-teal-700' : 'text-slate-500'
                          }`}
                        >
                          {grant.active ? 'Ativo' : 'Bloqueado'}
                        </button>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(grant)}
                          aria-label={`Editar acesso de ${grant.email}`}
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

      {/* Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="access-modal-title"
        >
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[92vh]"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 id="access-modal-title" className="font-display text-lg font-semibold text-slate-900">
                {editing ? 'Editar acesso' : 'Liberar nova conta'}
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
                <label htmlFor="acc-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                  E-mail da conta Google
                </label>
                <input
                  id="acc-email"
                  type="email"
                  required
                  disabled={Boolean(editing)}
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="exemplo@gmail.com"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>

              <div>
                <label htmlFor="acc-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nome ou cargo (opcional)
                </label>
                <input
                  id="acc-name"
                  type="text"
                  maxLength={80}
                  value={form.displayName}
                  onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
                  placeholder="Ex.: Gerente Bombar"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">
                  Quais restaurantes esta conta pode acessar?
                </span>
                {restaurants.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Cadastre pelo menos um restaurante antes de liberar acessos.
                  </p>
                ) : (
                  <div className="space-y-2 border border-slate-200 rounded-lg p-3">
                    {restaurants.map((r) => {
                      const checked = form.restaurantIds.includes(r.id);
                      return (
                        <label
                          key={r.id}
                          className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none"
                        >
                          <span className="flex items-center gap-2.5 text-sm text-slate-800">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleRestaurant(r.id)}
                              className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                            />
                            <span
                              className="w-2 h-3.5 rounded-xs shrink-0"
                              style={{ backgroundColor: r.accentColor }}
                              aria-hidden="true"
                            />
                            {r.name}
                          </span>
                          {r.neighborhood && (
                            <span className="text-xs text-slate-400">{r.neighborhood}</span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">
                  Agendas de artistas liberadas (opcional)
                </span>
                {artists.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Cadastre artistas na aba Artistas para liberar a agenda individual deles.
                  </p>
                ) : (
                  <div className="space-y-2 border border-slate-200 rounded-lg p-3 max-h-44 overflow-y-auto">
                    {artists.map((a) => {
                      const checked = form.artistIds.includes(a.id);
                      return (
                        <label
                          key={a.id}
                          className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none"
                        >
                          <span className="flex items-center gap-2.5 text-sm text-slate-800">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleArtist(a.id)}
                              className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                            />
                            {a.name}
                          </span>
                          {a.genre && (
                            <span className="text-xs text-slate-400">{a.genre}</span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="acc-role" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nível de permissão
                </label>
                <select
                  id="acc-role"
                  value={form.role}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, role: e.target.value as AccessRole }))
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                >
                  <option value="viewer">Somente visualizar e exportar</option>
                  <option value="editor">Visualizar, exportar e editar agenda</option>
                </select>
                <p className="text-xs text-slate-500 mt-1.5">
                  O Banco de Artistas (com telefones e chaves PIX) e esta aba de Acessos ficam sempre exclusivos da conta principal. Na agenda de artistas, apenas a conta principal pode marcar pagamentos como Pago.
                </p>
              </div>

              <div>
                <label htmlFor="acc-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Observação interna (opcional)
                </label>
                <input
                  id="acc-notes"
                  type="text"
                  maxLength={300}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Ex.: Sócio responsável pela programação"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                  className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                Acesso liberado (desmarque para bloquear temporariamente)
              </label>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
              {editing ? (
                confirmDeleteId === editing.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-red-700 font-medium">Revogar acesso?</span>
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
                    Remover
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
