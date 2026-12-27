import { Timestamp } from 'firebase/firestore';

export type VenueImageKey = 'bombar' | 'vilarejo' | 'custom';
export type ArtistFormation = 'solo' | 'duo' | 'trio' | 'banda' | 'dj';

export interface Restaurant {
  id: string;
  ownerId: string;
  name: string;
  neighborhood: string;
  contactName: string;
  contactPhone: string;
  defaultDays: number[]; // 0 = Dom, 1 = Seg, ..., 5 = Sex, 6 = Sáb
  defaultFee: number;
  accentColor: string;
  imageKey: VenueImageKey;
  notes: string;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Artist {
  id: string;
  ownerId: string;
  name: string;
  genre: string;
  formation: ArtistFormation;
  defaultFee: number;
  phone: string;
  pixKey: string;
  instagram: string;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Booking {
  id: string;
  ownerId: string;
  restaurantId: string;
  artistId: string;
  artistName: string;
  genre: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  year: number;
  fee: number;
  extraCost: number;
  isCouvert?: boolean;
  isCanceled: boolean;
  isExtraDate: boolean;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ArtistEvent {
  id: string;
  ownerId: string;
  artistId: string;
  artistName: string;
  venueName: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  year: number;
  startTime: string; // HH:MM or ''
  endTime: string; // HH:MM or ''
  fee: number;
  isPaid: boolean;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AgendaSlot {
  key: string; // `${restaurantId}_${date}`
  restaurant: Restaurant;
  date: string; // YYYY-MM-DD
  dayOfWeek: number;
  monthKey: string;
  isExtraDate: boolean;
  booking: Booking | null;
}

export type AppTab =
  | 'agenda'
  | 'agendaArtistas'
  | 'resumo'
  | 'restaurantes'
  | 'artistas'
  | 'acessos';

export type AccessRole = 'viewer' | 'editor';

export interface AccessGrant {
  id: string; // normalized lowercase email
  email: string;
  displayName: string;
  role: AccessRole;
  restaurantIds: string[];
  artistIds?: string[];
  active: boolean;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const MASTER_ADMIN_EMAIL = 'djromaalcantara@gmail.com';

export const ACCESS_ROLE_LABELS: Record<AccessRole, string> = {
  viewer: 'Somente visualizar',
  editor: 'Visualizar e editar agenda',
};

export const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
export const WEEKDAYS_FULL = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const;

export const MONTHS_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const MONTHS_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const;

export const FORMATION_LABELS: Record<ArtistFormation, string> = {
  solo: 'Solo',
  duo: 'Duo',
  trio: 'Trio',
  banda: 'Banda',
  dj: 'DJ',
};

export const VENUE_ACCENT_OPTIONS = [
  { hex: '#0F766E', label: 'Verde Petróleo' },
  { hex: '#B45309', label: 'Âmbar' },
  { hex: '#1D4ED8', label: 'Azul Royal' },
  { hex: '#9F1239', label: 'Vinho' },
  { hex: '#4338CA', label: 'Índigo' },
  { hex: '#334155', label: 'Grafite' },
];
