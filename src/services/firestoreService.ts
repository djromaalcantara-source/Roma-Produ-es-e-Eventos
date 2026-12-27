import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AccessGrant,
  AccessRole,
  Artist,
  ArtistEvent,
  ArtistFormation,
  Booking,
  Restaurant,
  VenueImageKey,
} from '../types';

function clampString(val: string, max: number): string {
  return String(val ?? '').trim().slice(0, max);
}

function clampNumber(val: number, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function sanitizeDays(days: number[]): number[] {
  const unique = Array.from(new Set(days.map((d) => Math.trunc(Number(d))))).filter(
    (d) => Number.isInteger(d) && d >= 0 && d <= 6
  );
  return unique.sort((a, b) => a - b).slice(0, 7);
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function normalizeEmail(email: string): string {
  return String(email ?? '').trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const e = normalizeEmail(email);
  return (
    e.length >= 5 &&
    e.length <= 128 &&
    /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/.test(e) &&
    !e.includes('..')
  );
}

/**
 * Checks whether a non-admin Google account has an explicit active access grant.
 */
export async function fetchMyAccessGrant(email: string): Promise<AccessGrant | null> {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) return null;
  const path = `accessGrants/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'accessGrants', normalized));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<AccessGrant, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchAllAccessGrants(): Promise<AccessGrant[]> {
  const path = 'accessGrants';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AccessGrant, 'id'>) }))
      .sort((a, b) => a.email.localeCompare(b.email, 'pt-BR'));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export interface AccessGrantInput {
  email: string;
  displayName: string;
  role: AccessRole;
  restaurantIds: string[];
  artistIds: string[];
  active: boolean;
  notes: string;
}

export async function saveAccessGrant(
  existingId: string | null,
  input: AccessGrantInput
): Promise<string> {
  const normalized = normalizeEmail(input.email);
  if (!isValidEmail(normalized)) {
    throw new Error('E-mail inválido.');
  }
  const safeIds = Array.from(
    new Set(input.restaurantIds.filter((id) => typeof id === 'string' && id.length >= 1 && id.length <= 128))
  ).slice(0, 50);
  const safeArtistIds = Array.from(
    new Set((input.artistIds || []).filter((id) => typeof id === 'string' && id.length >= 1 && id.length <= 128))
  ).slice(0, 50);

  if (existingId) {
    const path = `accessGrants/${existingId}`;
    try {
      await updateDoc(doc(db, 'accessGrants', existingId), {
        displayName: clampString(input.displayName, 80),
        role: input.role === 'editor' ? 'editor' : 'viewer',
        restaurantIds: safeIds,
        artistIds: safeArtistIds,
        active: Boolean(input.active),
        notes: clampString(input.notes, 300),
        updatedAt: serverTimestamp(),
      });
      return existingId;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  } else {
    const path = `accessGrants/${normalized}`;
    try {
      await setDoc(doc(db, 'accessGrants', normalized), {
        email: normalized,
        displayName: clampString(input.displayName, 80),
        role: input.role === 'editor' ? 'editor' : 'viewer',
        restaurantIds: safeIds,
        artistIds: safeArtistIds,
        active: Boolean(input.active),
        notes: clampString(input.notes, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return normalized;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
}

export async function deleteAccessGrant(emailKey: string): Promise<void> {
  const path = `accessGrants/${emailKey}`;
  try {
    await deleteDoc(doc(db, 'accessGrants', emailKey));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchRestaurants(uid: string): Promise<Restaurant[]> {
  const path = 'restaurants';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Restaurant, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * Fetches only the specific restaurant documents granted to an invited user.
 */
export async function fetchRestaurantsByIds(restaurantIds: string[]): Promise<Restaurant[]> {
  const uniqueIds = Array.from(new Set(restaurantIds.filter(Boolean))).slice(0, 50);
  if (uniqueIds.length === 0) return [];
  const results = await Promise.all(
    uniqueIds.map(async (id) => {
      const path = `restaurants/${id}`;
      try {
        const snap = await getDoc(doc(db, 'restaurants', id));
        if (!snap.exists()) return null;
        return { id: snap.id, ...(snap.data() as Omit<Restaurant, 'id'>) } as Restaurant;
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, path);
      }
    })
  );
  return results
    .filter((r): r is Restaurant => r !== null)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export async function fetchArtists(uid: string): Promise<Artist[]> {
  const path = 'artists';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Artist, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchBookingsForYear(uid: string, year: number): Promise<Booking[]> {
  const path = 'bookings';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      where('year', '==', year),
      limit(1000)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) }))
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * Fetches bookings for a year scoped strictly to each granted restaurantId.
 */
export async function fetchBookingsForRestaurants(
  restaurantIds: string[],
  year: number
): Promise<Booking[]> {
  const uniqueIds = Array.from(new Set(restaurantIds.filter(Boolean))).slice(0, 50);
  if (uniqueIds.length === 0) return [];
  const lists = await Promise.all(
    uniqueIds.map(async (restId) => {
      const path = 'bookings';
      try {
        const q = query(
          collection(db, path),
          where('restaurantId', '==', restId),
          where('year', '==', year),
          limit(400)
        );
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) }));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    })
  );
  return lists.flat().sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Seeds only the 2 starter restaurant docs (Bombar and Vilarejo) via explicit admin action.
 * Both have defaultDays: [5, 6] (Sexta e Sábado) which pre-establishes the entire year 2027.
 */
export async function seedInitialVenues(uid: string): Promise<void> {
  const path = 'restaurants';
  try {
    const batch = writeBatch(db);
    const bombarRef = doc(db, path, `bombar_${uid.slice(0, 12)}`);
    const vilarejoRef = doc(db, path, `vilarejo_${uid.slice(0, 12)}`);

    batch.set(bombarRef, {
      ownerId: uid,
      name: 'Bombar',
      neighborhood: '',
      contactName: '',
      contactPhone: '',
      defaultDays: [5, 6],
      defaultFee: 0,
      accentColor: '#0F766E',
      imageKey: 'bombar',
      notes: 'Música ao vivo todas as sextas e sábados de 2027.',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(vilarejoRef, {
      ownerId: uid,
      name: 'Vilarejo',
      neighborhood: '',
      contactName: '',
      contactPhone: '',
      defaultDays: [5, 6],
      defaultFee: 0,
      accentColor: '#B45309',
      imageKey: 'vilarejo',
      notes: 'Música ao vivo todas as sextas e sábados de 2027.',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export interface RestaurantInput {
  name: string;
  neighborhood: string;
  contactName: string;
  contactPhone: string;
  defaultDays: number[];
  defaultFee: number;
  accentColor: string;
  imageKey: VenueImageKey;
  notes: string;
  active: boolean;
}

export async function createRestaurant(uid: string, input: RestaurantInput): Promise<string> {
  const id = generateId('rest');
  const path = `restaurants/${id}`;
  try {
    await setDoc(doc(db, 'restaurants', id), {
      ownerId: uid,
      name: clampString(input.name, 80) || 'Restaurante',
      neighborhood: clampString(input.neighborhood, 80),
      contactName: clampString(input.contactName, 80),
      contactPhone: clampString(input.contactPhone, 30),
      defaultDays: sanitizeDays(input.defaultDays),
      defaultFee: clampNumber(input.defaultFee, 0, 500000),
      accentColor: /^#[a-fA-F0-9]{6}$/.test(input.accentColor) ? input.accentColor : '#0F766E',
      imageKey: ['bombar', 'vilarejo', 'custom'].includes(input.imageKey)
        ? input.imageKey
        : 'custom',
      notes: clampString(input.notes, 500),
      active: Boolean(input.active),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateRestaurant(id: string, input: RestaurantInput): Promise<void> {
  const path = `restaurants/${id}`;
  try {
    await updateDoc(doc(db, 'restaurants', id), {
      name: clampString(input.name, 80) || 'Restaurante',
      neighborhood: clampString(input.neighborhood, 80),
      contactName: clampString(input.contactName, 80),
      contactPhone: clampString(input.contactPhone, 30),
      defaultDays: sanitizeDays(input.defaultDays),
      defaultFee: clampNumber(input.defaultFee, 0, 500000),
      accentColor: /^#[a-fA-F0-9]{6}$/.test(input.accentColor) ? input.accentColor : '#0F766E',
      imageKey: ['bombar', 'vilarejo', 'custom'].includes(input.imageKey)
        ? input.imageKey
        : 'custom',
      notes: clampString(input.notes, 500),
      active: Boolean(input.active),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchRestaurantPhotos(uid: string): Promise<Record<string, string>> {
  const path = 'restaurantPhotos';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const map: Record<string, string> = {};
    snap.docs.forEach((d) => {
      const data = d.data() as { restaurantId?: string; dataUrl?: string };
      if (typeof data.dataUrl === 'string' && data.dataUrl.startsWith('data:image/')) {
        map[d.id] = data.dataUrl;
      }
    });
    return map;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveRestaurantPhoto(
  uid: string,
  restaurantId: string,
  dataUrl: string
): Promise<void> {
  if (!dataUrl.startsWith('data:image/') || dataUrl.length < 30 || dataUrl.length > 450000) {
    throw new Error('Imagem inválida ou acima do limite permitido.');
  }
  const path = `restaurantPhotos/${restaurantId}`;
  try {
    await setDoc(doc(db, 'restaurantPhotos', restaurantId), {
      restaurantId,
      ownerId: uid,
      dataUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteRestaurantPhoto(restaurantId: string): Promise<void> {
  const path = `restaurantPhotos/${restaurantId}`;
  try {
    await deleteDoc(doc(db, 'restaurantPhotos', restaurantId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deleteRestaurant(
  uid: string,
  restaurantId: string,
  hasCustomPhoto = false
): Promise<void> {
  const path = `restaurants/${restaurantId}`;
  try {
    const bookingsSnap = await getDocs(
      query(
        collection(db, 'bookings'),
        where('ownerId', '==', uid),
        where('restaurantId', '==', restaurantId),
        limit(450)
      )
    );
    const batch = writeBatch(db);
    bookingsSnap.docs.forEach((bDoc) => batch.delete(bDoc.ref));
    if (hasCustomPhoto) {
      batch.delete(doc(db, 'restaurantPhotos', restaurantId));
    }
    batch.delete(doc(db, 'restaurants', restaurantId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface ArtistInput {
  name: string;
  genre: string;
  formation: ArtistFormation;
  defaultFee: number;
  phone: string;
  pixKey: string;
  instagram: string;
  notes: string;
}

export async function createArtist(uid: string, input: ArtistInput): Promise<string> {
  const id = generateId('art');
  const path = `artists/${id}`;
  try {
    await setDoc(doc(db, 'artists', id), {
      ownerId: uid,
      name: clampString(input.name, 80) || 'Artista',
      genre: clampString(input.genre, 60),
      formation: ['solo', 'duo', 'trio', 'banda', 'dj'].includes(input.formation)
        ? input.formation
        : 'solo',
      defaultFee: clampNumber(input.defaultFee, 0, 500000),
      phone: clampString(input.phone, 30),
      pixKey: clampString(input.pixKey, 120),
      instagram: clampString(input.instagram, 60),
      notes: clampString(input.notes, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateArtist(id: string, input: ArtistInput): Promise<void> {
  const path = `artists/${id}`;
  try {
    await updateDoc(doc(db, 'artists', id), {
      name: clampString(input.name, 80) || 'Artista',
      genre: clampString(input.genre, 60),
      formation: ['solo', 'duo', 'trio', 'banda', 'dj'].includes(input.formation)
        ? input.formation
        : 'solo',
      defaultFee: clampNumber(input.defaultFee, 0, 500000),
      phone: clampString(input.phone, 30),
      pixKey: clampString(input.pixKey, 120),
      instagram: clampString(input.instagram, 60),
      notes: clampString(input.notes, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteArtist(id: string): Promise<void> {
  const path = `artists/${id}`;
  try {
    await deleteDoc(doc(db, 'artists', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface BookingInput {
  restaurantId: string;
  artistId: string;
  artistName: string;
  genre: string;
  date: string; // YYYY-MM-DD
  fee: number;
  extraCost: number;
  isCouvert: boolean;
  isCanceled: boolean;
  isExtraDate: boolean;
  notes: string;
}

export async function saveBooking(
  ownerUid: string,
  existingId: string | null,
  input: BookingInput
): Promise<string> {
  const monthKey = input.date.slice(0, 7);
  const year = Number(input.date.slice(0, 4));
  const safeArtistId = /^[a-zA-Z0-9_\-]*$/.test(input.artistId) ? input.artistId : '';

  if (existingId) {
    const path = `bookings/${existingId}`;
    try {
      await updateDoc(doc(db, 'bookings', existingId), {
        artistId: safeArtistId.slice(0, 128),
        artistName: input.isCanceled ? '' : clampString(input.artistName, 80),
        genre: input.isCanceled ? '' : clampString(input.genre, 60),
        fee: input.isCanceled ? 0 : clampNumber(input.fee, 0, 500000),
        extraCost: input.isCanceled ? 0 : clampNumber(input.extraCost, 0, 100000),
        isCouvert: input.isCanceled ? false : Boolean(input.isCouvert),
        isCanceled: Boolean(input.isCanceled),
        notes: clampString(input.notes, 500),
        updatedAt: serverTimestamp(),
      });
      return existingId;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  } else {
    const id = `${input.restaurantId}_${input.date}`;
    const safeId = id.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
    const path = `bookings/${safeId}`;
    try {
      await setDoc(doc(db, 'bookings', safeId), {
        ownerId: ownerUid,
        restaurantId: input.restaurantId,
        artistId: safeArtistId.slice(0, 128),
        artistName: input.isCanceled ? '' : clampString(input.artistName, 80),
        genre: input.isCanceled ? '' : clampString(input.genre, 60),
        date: input.date,
        monthKey,
        year,
        fee: input.isCanceled ? 0 : clampNumber(input.fee, 0, 500000),
        extraCost: input.isCanceled ? 0 : clampNumber(input.extraCost, 0, 100000),
        isCouvert: input.isCanceled ? false : Boolean(input.isCouvert),
        isCanceled: Boolean(input.isCanceled),
        isExtraDate: Boolean(input.isExtraDate),
        notes: clampString(input.notes, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return safeId;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
}

export async function deleteBooking(id: string): Promise<void> {
  const path = `bookings/${id}`;
  try {
    await deleteDoc(doc(db, 'bookings', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

function sanitizeTime(val: string): string {
  const trimmed = String(val ?? '').trim();
  return /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(trimmed) ? trimmed : '';
}

export async function fetchArtistEventsForYear(
  uid: string,
  year: number
): Promise<ArtistEvent[]> {
  const path = 'artistEvents';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      where('year', '==', year),
      limit(1000)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ArtistEvent, 'id'>) }))
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchArtistEventsForArtists(
  artistIds: string[],
  year: number
): Promise<ArtistEvent[]> {
  const uniqueIds = Array.from(new Set(artistIds.filter(Boolean))).slice(0, 50);
  if (uniqueIds.length === 0) return [];
  const lists = await Promise.all(
    uniqueIds.map(async (artistId) => {
      const path = 'artistEvents';
      try {
        const q = query(
          collection(db, path),
          where('artistId', '==', artistId),
          where('year', '==', year),
          limit(400)
        );
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ArtistEvent, 'id'>) }));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    })
  );
  return lists.flat().sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
  });
}

export interface ArtistEventInput {
  artistId: string;
  artistName: string;
  venueName: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  fee: number;
  isPaid: boolean;
  notes: string;
}

export async function saveArtistEvent(
  ownerUid: string,
  existingId: string | null,
  input: ArtistEventInput,
  isAdminUser = true
): Promise<string> {
  const monthKey = input.date.slice(0, 7);
  const year = Number(input.date.slice(0, 4));
  const safeArtistName = clampString(input.artistName, 80) || 'Artista';
  const safeVenueName = clampString(input.venueName, 100) || 'Local';
  const safeStart = sanitizeTime(input.startTime);
  const safeEnd = sanitizeTime(input.endTime);

  if (existingId) {
    const path = `artistEvents/${existingId}`;
    try {
      const updatePayload: Record<string, unknown> = {
        artistName: safeArtistName,
        venueName: safeVenueName,
        date: input.date,
        monthKey,
        year,
        startTime: safeStart,
        endTime: safeEnd,
        fee: clampNumber(input.fee, 0, 500000),
        notes: clampString(input.notes, 500),
        updatedAt: serverTimestamp(),
      };
      if (isAdminUser) {
        updatePayload.isPaid = Boolean(input.isPaid);
      }
      await updateDoc(doc(db, 'artistEvents', existingId), updatePayload);
      return existingId;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  } else {
    const id = generateId('aev');
    const path = `artistEvents/${id}`;
    try {
      await setDoc(doc(db, 'artistEvents', id), {
        ownerId: ownerUid,
        artistId: input.artistId,
        artistName: safeArtistName,
        venueName: safeVenueName,
        date: input.date,
        monthKey,
        year,
        startTime: safeStart,
        endTime: safeEnd,
        fee: clampNumber(input.fee, 0, 500000),
        isPaid: isAdminUser ? Boolean(input.isPaid) : false,
        notes: clampString(input.notes, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
}

export async function toggleArtistEventPaid(eventId: string, isPaid: boolean): Promise<void> {
  const path = `artistEvents/${eventId}`;
  try {
    await updateDoc(doc(db, 'artistEvents', eventId), {
      isPaid: Boolean(isPaid),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteArtistEvent(eventId: string): Promise<void> {
  const path = `artistEvents/${eventId}`;
  try {
    await deleteDoc(doc(db, 'artistEvents', eventId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function getLinkedArtistEventId(bookingId: string): string {
  return `bk_${bookingId}`.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
}

/**
 * Syncs a restaurant booking to the corresponding artist's individual schedule
 * using a deterministic document ID (bk_<bookingId>) while preserving isPaid and show times.
 */
export async function syncBookingToArtistEvent(params: {
  ownerUid: string;
  bookingId: string;
  restaurantName: string;
  artistId: string;
  artistName: string;
  date: string;
  fee: number;
  isCouvert: boolean;
  isCanceled: boolean;
  notes: string;
  existingEvent?: ArtistEvent | null;
}): Promise<'created' | 'updated' | 'deleted' | 'noop'> {
  const eventId = getLinkedArtistEventId(params.bookingId);
  const path = `artistEvents/${eventId}`;

  try {
    let existing = params.existingEvent ?? null;
    if (params.existingEvent === undefined) {
      const snap = await getDoc(doc(db, 'artistEvents', eventId));
      existing = snap.exists()
        ? ({ id: snap.id, ...(snap.data() as Omit<ArtistEvent, 'id'>) } as ArtistEvent)
        : null;
    }

    if (params.isCanceled || !params.artistId) {
      if (existing) {
        await deleteDoc(doc(db, 'artistEvents', eventId));
        return 'deleted';
      }
      return 'noop';
    }

    const monthKey = params.date.slice(0, 7);
    const year = Number(params.date.slice(0, 4));
    const safeArtistName = clampString(params.artistName, 80) || 'Artista';
    const safeVenueName = clampString(params.restaurantName, 100) || 'Restaurante';
    const safeFee = clampNumber(params.fee, 0, 500000);
    const defaultCouvertNote =
      params.isCouvert && safeFee === 0 ? 'Couvert (valor a apurar após o show)' : '';
    const trimmedNotes = clampString(params.notes, 500);
    const nextNotes =
      trimmedNotes ||
      defaultCouvertNote ||
      (existing && existing.artistId === params.artistId ? existing.notes : '');

    if (existing) {
      if (existing.artistId !== params.artistId) {
        await deleteDoc(doc(db, 'artistEvents', eventId));
        await setDoc(doc(db, 'artistEvents', eventId), {
          ownerId: params.ownerUid,
          artistId: params.artistId,
          artistName: safeArtistName,
          venueName: safeVenueName,
          date: params.date,
          monthKey,
          year,
          startTime: '',
          endTime: '',
          fee: safeFee,
          isPaid: false,
          notes: trimmedNotes || defaultCouvertNote,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return 'created';
      }

      await updateDoc(doc(db, 'artistEvents', eventId), {
        artistName: safeArtistName,
        venueName: safeVenueName,
        date: params.date,
        monthKey,
        year,
        fee: safeFee,
        notes: nextNotes,
        updatedAt: serverTimestamp(),
      });
      return 'updated';
    }

    await setDoc(doc(db, 'artistEvents', eventId), {
      ownerId: params.ownerUid,
      artistId: params.artistId,
      artistName: safeArtistName,
      venueName: safeVenueName,
      date: params.date,
      monthKey,
      year,
      startTime: '',
      endTime: '',
      fee: safeFee,
      isPaid: false,
      notes: nextNotes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return 'created';
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Links any previously saved restaurant bookings that match a registered artist
 * and do not yet exist in artistEvents.
 */
export async function syncMissingBookingsToArtistEvents(params: {
  ownerUid: string;
  bookings: Booking[];
  restaurants: Restaurant[];
  artists: Artist[];
  existingEvents: ArtistEvent[];
}): Promise<number> {
  const restMap = new Map(params.restaurants.map((r) => [r.id, r]));
  const artistById = new Map(params.artists.map((a) => [a.id, a]));
  const artistByNormName = new Map(
    params.artists.map((a) => [a.name.trim().toLowerCase(), a])
  );
  const existingIds = new Set(params.existingEvents.map((e) => e.id));

  const toCreate: { eventId: string; payload: Record<string, unknown> }[] = [];

  for (const b of params.bookings) {
    if (b.isCanceled || !b.artistName.trim()) continue;
    const matched =
      (b.artistId ? artistById.get(b.artistId) : undefined) ||
      artistByNormName.get(b.artistName.trim().toLowerCase());
    if (!matched) continue;

    const eventId = getLinkedArtistEventId(b.id);
    if (existingIds.has(eventId)) continue;

    const venueName = restMap.get(b.restaurantId)?.name || 'Restaurante';
    const safeFee = clampNumber(b.fee, 0, 500000);
    const noteFallback =
      b.isCouvert && safeFee === 0 ? 'Couvert (valor a apurar após o show)' : '';

    toCreate.push({
      eventId,
      payload: {
        ownerId: params.ownerUid,
        artistId: matched.id,
        artistName: clampString(matched.name, 80) || 'Artista',
        venueName: clampString(venueName, 100) || 'Restaurante',
        date: b.date,
        monthKey: b.monthKey,
        year: b.year,
        startTime: '',
        endTime: '',
        fee: safeFee,
        isPaid: false,
        notes: clampString(b.notes, 500) || noteFallback,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  if (toCreate.length === 0) return 0;

  // Commit in chunks safely below Firestore's 500-op batch limit
  const path = 'artistEvents';
  try {
    for (let i = 0; i < toCreate.length; i += 400) {
      const batch = writeBatch(db);
      const chunk = toCreate.slice(i, i + 400);
      for (const item of chunk) {
        batch.set(doc(db, 'artistEvents', item.eventId), item.payload);
      }
      await batch.commit();
    }
    return toCreate.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
