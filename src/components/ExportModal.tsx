import { useMemo, useState } from 'react';
import { Check, Copy, Download, Printer, X } from 'lucide-react';
import { AgendaSlot, Restaurant } from '../types';
import { formatMonthTitle } from '../utils/dates';
import { buildWhatsAppText, exportSlotsToCSV } from '../utils/export';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  monthKey: string;
  slots: AgendaSlot[];
  restaurants: Restaurant[];
  initialRestaurantId: string;
}

export function ExportModal({
  open,
  onClose,
  monthKey,
  slots,
  restaurants,
  initialRestaurantId,
}: ExportModalProps) {
  const [venueFilter, setVenueFilter] = useState(initialRestaurantId);
  const [includeFees, setIncludeFees] = useState(true);
  const [copied, setCopied] = useState(false);

  const filteredSlots = useMemo(() => {
    if (venueFilter === 'all') return slots;
    return slots.filter((s) => s.restaurant.id === venueFilter);
  }, [slots, venueFilter]);

  const selectedRestaurant = useMemo(
    () => (venueFilter === 'all' ? null : restaurants.find((r) => r.id === venueFilter) || null),
    [restaurants, venueFilter]
  );

  const whatsappText = useMemo(
    () => buildWhatsAppText(monthKey, filteredSlots, selectedRestaurant, includeFees),
    [monthKey, filteredSlots, selectedRestaurant, includeFees]
  );

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = whatsappText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownloadCSV = () => {
    const prefix = selectedRestaurant
      ? selectedRestaurant.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
      : 'agenda-completa';
    exportSlotsToCSV(monthKey, filteredSlots, prefix);
  };

  const handlePrint = () => {
    onClose();
    window.setTimeout(() => window.print(), 150);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="export-modal-title" className="font-display text-lg font-semibold text-slate-900">
              Exportar agenda
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{formatMonthTitle(monthKey)}</p>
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

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="export-venue"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Restaurante
              </label>
              <select
                id="export-venue"
                value={venueFilter}
                onChange={(e) => setVenueFilter(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              >
                <option value="all">Todos os restaurantes</option>
                {restaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end pb-1.5">
              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeFees}
                  onChange={(e) => setIncludeFees(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                Incluir valores de cachê no texto
              </label>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-700">
                Prévia para WhatsApp
              </span>
              <span className="text-xs text-slate-500 tabular-nums">
                {filteredSlots.length} {filteredSlots.length === 1 ? 'data' : 'datas'}
              </span>
            </div>
            <pre className="w-full max-h-64 overflow-y-auto whitespace-pre-wrap font-mono text-xs leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-4 text-slate-800">
              {whatsappText || 'Nenhuma data encontrada para este filtro.'}
            </pre>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCSV}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium bg-white border border-slate-300 text-slate-800 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Baixar CSV
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium bg-white border border-slate-300 text-slate-800 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Imprimir / PDF
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copiar texto
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
