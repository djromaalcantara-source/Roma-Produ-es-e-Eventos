import { AgendaSlot, Booking, MONTHS_FULL, Restaurant, WEEKDAYS_FULL, WEEKDAYS_SHORT } from '../types';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatMonthKey(year: number, monthIndex: number): string {
  return `${year}-${pad2(monthIndex + 1)}`;
}

export function parseMonthKey(monthKey: string): { year: number; monthIndex: number } {
  const [y, m] = monthKey.split('-').map(Number);
  return { year: y || 2027, monthIndex: Math.max(0, Math.min(11, (m || 1) - 1)) };
}

export function formatDateBR(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function formatDateShortBR(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  if (!m || !d) return isoDate;
  return `${d}/${m}`;
}

export function getDayOfWeek(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1).getDay();
}

export function formatWeekdayShort(isoDate: string): string {
  return WEEKDAYS_SHORT[getDayOfWeek(isoDate)];
}

export function formatWeekdayFull(isoDate: string): string {
  return WEEKDAYS_FULL[getDayOfWeek(isoDate)];
}

export function formatMonthTitle(monthKey: string): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return `${MONTHS_FULL[monthIndex]} de ${year}`;
}

export function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatCurrencyCompact(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatDaysLabel(days: number[]): string {
  if (!days || days.length === 0) return 'Sem dias fixos';
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 7) return 'Todos os dias';
  return sorted.map((d) => WEEKDAYS_SHORT[d]).join(', ');
}

export function getDatesForMonthByWeekdays(
  year: number,
  monthIndex: number,
  weekdays: number[]
): string[] {
  if (!weekdays || weekdays.length === 0) return [];
  const allowed = new Set(weekdays);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const result: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dt = new Date(year, monthIndex, day);
    if (allowed.has(dt.getDay())) {
      result.push(`${year}-${pad2(monthIndex + 1)}-${pad2(day)}`);
    }
  }
  return result;
}

export function countAnnualDefaultDates(year: number, weekdays: number[]): number {
  let count = 0;
  for (let m = 0; m < 12; m++) {
    count += getDatesForMonthByWeekdays(year, m, weekdays).length;
  }
  return count;
}

export function buildMonthlySlots(
  year: number,
  monthIndex: number,
  restaurants: Restaurant[],
  bookings: Booking[],
  selectedRestaurantId: string
): AgendaSlot[] {
  const monthKey = formatMonthKey(year, monthIndex);
  const activeRestaurants =
    selectedRestaurantId === 'all'
      ? restaurants.filter((r) => r.active)
      : restaurants.filter((r) => r.id === selectedRestaurantId);

  const restaurantMap = new Map<string, Restaurant>();
  restaurants.forEach((r) => restaurantMap.set(r.id, r));

  const bookingMap = new Map<string, Booking>();
  bookings
    .filter((b) => b.monthKey === monthKey)
    .forEach((b) => {
      bookingMap.set(`${b.restaurantId}_${b.date}`, b);
    });

  const slotsMap = new Map<string, AgendaSlot>();

  for (const restaurant of activeRestaurants) {
    const defaultDates = getDatesForMonthByWeekdays(year, monthIndex, restaurant.defaultDays);
    for (const date of defaultDates) {
      const key = `${restaurant.id}_${date}`;
      const existing = bookingMap.get(key) || null;
      slotsMap.set(key, {
        key,
        restaurant,
        date,
        dayOfWeek: getDayOfWeek(date),
        monthKey,
        isExtraDate: false,
        booking: existing,
      });
    }
  }

  // Include any extra bookings created outside defaultDays
  for (const b of bookings) {
    if (b.monthKey !== monthKey) continue;
    if (selectedRestaurantId !== 'all' && b.restaurantId !== selectedRestaurantId) continue;
    const key = `${b.restaurantId}_${b.date}`;
    if (!slotsMap.has(key)) {
      const restaurant = restaurantMap.get(b.restaurantId);
      if (!restaurant) continue;
      slotsMap.set(key, {
        key,
        restaurant,
        date: b.date,
        dayOfWeek: getDayOfWeek(b.date),
        monthKey,
        isExtraDate: true,
        booking: b,
      });
    }
  }

  return Array.from(slotsMap.values()).sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.restaurant.name.localeCompare(b.restaurant.name, 'pt-BR');
  });
}

export function getBookingTotal(booking: Booking | null | undefined): number {
  if (!booking || booking.isCanceled) return 0;
  return (Number(booking.fee) || 0) + (Number(booking.extraCost) || 0);
}

export function findArtistConflicts(
  bookings: Booking[],
  date: string,
  artistId: string,
  artistName: string,
  excludeRestaurantId: string
): Booking[] {
  const normName = artistName.trim().toLowerCase();
  if (!artistId && !normName) return [];
  return bookings.filter((b) => {
    if (b.date !== date || b.isCanceled) return false;
    if (b.restaurantId === excludeRestaurantId) return false;
    if (artistId && b.artistId && b.artistId === artistId) return true;
    if (normName && b.artistName.trim().toLowerCase() === normName) return true;
    return false;
  });
}
