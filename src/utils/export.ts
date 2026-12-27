import { AgendaSlot, Restaurant } from '../types';
import {
  formatCurrencyBRL,
  formatDateShortBR,
  formatMonthTitle,
  formatWeekdayShort,
  getBookingTotal,
} from './dates';

export function buildWhatsAppText(
  monthKey: string,
  slots: AgendaSlot[],
  selectedRestaurant: Restaurant | null,
  includeFees: boolean
): string {
  const title = selectedRestaurant
    ? `Roma Produções e Eventos · ${selectedRestaurant.name} (${formatMonthTitle(monthKey)})`
    : `Roma Produções e Eventos · Agenda ${formatMonthTitle(monthKey)}`;

  const lines: string[] = [`*${title}*`, ''];

  const grouped = new Map<string, AgendaSlot[]>();
  for (const slot of slots) {
    const venueName = slot.restaurant.name;
    const list = grouped.get(venueName) || [];
    list.push(slot);
    grouped.set(venueName, list);
  }

  let grandTotal = 0;

  for (const [venueName, venueSlots] of grouped.entries()) {
    if (!selectedRestaurant) {
      lines.push(`*${venueName}*`);
    }
    let venueTotal = 0;
    for (const slot of venueSlots) {
      const dateStr = `${formatWeekdayShort(slot.date)} ${formatDateShortBR(slot.date)}`;
      if (slot.booking?.isCanceled) {
        lines.push(`• ${dateStr}: Sem música`);
      } else if (slot.booking && slot.booking.artistName.trim()) {
        const genrePart = slot.booking.genre ? ` (${slot.booking.genre})` : '';
        const total = getBookingTotal(slot.booking);
        venueTotal += total;
        grandTotal += total;
        const feePart = includeFees
          ? slot.booking.isCouvert
            ? total > 0
              ? ` — ${formatCurrencyBRL(total)} (Couvert)`
              : ' — Couvert'
            : ` — ${formatCurrencyBRL(total)}`
          : '';
        lines.push(`• ${dateStr}: ${slot.booking.artistName}${genrePart}${feePart}`);
      } else {
        lines.push(`• ${dateStr}: Em aberto`);
      }
    }
    if (includeFees) {
      lines.push(`Subtotal ${venueName}: ${formatCurrencyBRL(venueTotal)}`);
    }
    lines.push('');
  }

  if (includeFees && !selectedRestaurant && grouped.size > 1) {
    lines.push(`*Total do mês: ${formatCurrencyBRL(grandTotal)}*`);
  }

  return lines.join('\n').trim();
}

function escapeCSV(val: string | number): string {
  const s = String(val ?? '');
  if (s.includes(';') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportSlotsToCSV(monthKey: string, slots: AgendaSlot[], filenamePrefix: string): void {
  const headers = [
    'Data',
    'Dia',
    'Restaurante',
    'Situação',
    'Artista',
    'Estilo',
    'Modalidade',
    'Cachê (R$)',
    'Custos Extras (R$)',
    'Total (R$)',
    'Observações',
  ];

  const rows = slots.map((slot) => {
    const b = slot.booking;
    const isCanceled = b?.isCanceled ?? false;
    const hasArtist = Boolean(b && b.artistName.trim());
    const statusLabel = isCanceled ? 'Sem música' : hasArtist ? 'Agendado' : 'Em aberto';
    const modeLabel = isCanceled || !hasArtist ? '' : b?.isCouvert ? 'Couvert' : 'Fixo';
    const fee = isCanceled ? 0 : b?.fee ?? 0;
    const extra = isCanceled ? 0 : b?.extraCost ?? 0;
    const total = fee + extra;

    return [
      slot.date.split('-').reverse().join('/'),
      formatWeekdayShort(slot.date),
      slot.restaurant.name,
      statusLabel,
      isCanceled ? '' : b?.artistName ?? '',
      isCanceled ? '' : b?.genre ?? '',
      modeLabel,
      fee.toFixed(2).replace('.', ','),
      extra.toFixed(2).replace('.', ','),
      total.toFixed(2).replace('.', ','),
      b?.notes ?? '',
    ]
      .map(escapeCSV)
      .join(';');
  });

  const bom = '\uFEFF';
  const csvContent = bom + [headers.join(';'), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filenamePrefix}-${monthKey}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
