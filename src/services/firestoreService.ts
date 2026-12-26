import {
  collection,
  deleteDoc,
  doc,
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
import { Artist, ArtistFormation, Booking, Restaurant, VenueImageKey } from '../types';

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
 * Seeds only the 2 starter restaurant docs (Bombar and Vilarejo) via explicit user action.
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

export async function deleteRestaurant(uid: string, restaurantId: string): Promise<void> {
  const path = `restaurants/${restaurantId}`;
  try {
    // Clean up associated bookings in the same user scope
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
  isCanceled: boolean;
  isExtraDate: boolean;
  notes: string;
}

export async function saveBooking(
  uid: string,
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
        ownerId: uid,
        restaurantId: input.restaurantId,
        artistId: safeArtistId.slice(0, 128),
        artistName: input.isCanceled ? '' : clampString(input.artistName, 80),
        genre: input.isCanceled ? '' : clampString(input.genre, 60),
        date: input.date,
        monthKey,
        year,
        fee: input.isCanceled ? 0 : clampNumber(input.fee, 0, 500000),
        extraCost: input.isCanceled ? 0 : clampNumber(input.extraCost, 0, 100000),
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
