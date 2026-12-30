import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  BarChart3,
  CalendarClock,
  CalendarDays,
  Download,
  LogOut,
  Plus,
  ShieldCheck,
  Store,
  Users,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import {
  AccessGrant,
  AgendaSlot,
  AppTab,
  Artist,
  ArtistEvent,
  Booking,
  MASTER_ADMIN_EMAIL,
  Restaurant,
} from './types';
import {
  AccessGrantInput,
  ArtistEventInput,
  ArtistInput,
  createArtist,
  createRestaurant,
  deleteAccessGrant,
  deleteArtist,
  deleteArtistEvent,
  deleteBooking,
  deleteRestaurant,
  deleteRestaurantPhoto,
  fetchAllAccessGrants,
  fetchArtistEventsForArtists,
  fetchArtistEventsForYear,
  fetchArtists,
  fetchBookingsForRestaurants,
  fetchBookingsForYear,
  fetchMyAccessGrant,
  fetchRestaurantPhotos,
  fetchRestaurants,
  fetchRestaurantsByIds,
  getLinkedArtistEventId,
  normalizeEmail,
  RestaurantInput,
  saveAccessGrant,
  saveArtistEvent,
  saveBooking,
  saveRestaurantPhoto,
  seedInitialVenues,
  syncBookingToArtistEvent,
  syncMissingBookingsToArtistEvents,
  toggleArtistEventPaid,
  updateArtist,
  updateRestaurant,
} from './services/firestoreService';
import { buildMonthlySlots, formatMonthKey, formatMonthTitle } from './utils/dates';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { AccessDenied } from './components/AccessDenied';
import { AgendaView } from './components/AgendaView';
import { ArtistAgendaView } from './components/ArtistAgendaView';
import { SummaryView } from './components/SummaryView';
import { PhotoChange, RestaurantsView } from './components/RestaurantsView';
import { ArtistsView } from './components/ArtistsView';
import { AccessView } from './components/AccessView';
import { BookingModal } from './components/BookingModal';
import { ExportModal } from './components/ExportModal';
import { RomaLogo } from './components/RomaLogo';

const ALL_NAV_ITEMS: {
  id: AppTab;
  label: string;
  icon: typeof CalendarDays;
  scope: 'restaurant' | 'artist' | 'admin';
  darkTint: string;
  lightTint: string;
  lightIconColor: string;
  darkIconColor: string;
}[] = [
  {
    id: 'agenda',
    label: 'Agenda',
    icon: CalendarDays,
    scope: 'restaurant',
    darkTint: 'lg-tint-sky',
    lightTint: 'lg-light-sky',
    lightIconColor: 'text-sky-700',
    darkIconColor: 'text-sky-200',
  },
  {
    id: 'agendaArtistas',
    label: 'Agenda Artistas',
    icon: CalendarClock,
    scope: 'artist',
    darkTint: 'lg-tint-violet',
    lightTint: 'lg-light-violet',
    lightIconColor: 'text-violet-700',
    darkIconColor: 'text-violet-200',
  },
  {
    id: 'resumo',
    label: 'Gastos Mensais',
    icon: BarChart3,
    scope: 'restaurant',
    darkTint: 'lg-tint-teal',
    lightTint: 'lg-light-teal',
    lightIconColor: 'text-teal-700',
    darkIconColor: 'text-teal-200',
  },
  {
    id: 'restaurantes',
    label: 'Restaurantes',
    icon: Store,
    scope: 'admin',
    darkTint: 'lg-tint-amber',
    lightTint: 'lg-light-amber',
    lightIconColor: 'text-amber-700',
    darkIconColor: 'text-amber-200',
  },
  {
    id: 'artistas',
    label: 'Artistas',
    icon: Users,
    scope: 'admin',
    darkTint: 'lg-tint-rose',
    lightTint: 'lg-light-rose',
    lightIconColor: 'text-rose-700',
    darkIconColor: 'text-rose-200',
  },
  {
    id: 'acessos',
    label: 'Acessos',
    icon: ShieldCheck,
    scope: 'admin',
    darkTint: 'lg-tint-cyan',
    lightTint: 'lg-light-cyan',
    lightIconColor: 'text-cyan-700',
    darkIconColor: 'text-cyan-200',
  },
];

type AccessState =
  | { status: 'checking' }
  | { status: 'admin' }
  | { status: 'granted'; grant: AccessGrant }
  | { status: 'denied'; reason: 'not_granted' | 'inactive' | 'no_venues' };

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [access, setAccess] = useState<AccessState>({ status: 'checking' });

  const [tab, setTab] = useState<AppTab>('agenda');
  const [year, setYear] = useState(2027);
  const [monthIndex, setMonthIndex] = useState(0); // Janeiro 2027
  const [selectedRestaurantId, setSelectedRestaurantId] = useState('all');

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [restaurantPhotos, setRestaurantPhotos] = useState<Record<string, string>>({});
  const [artists, setArtists] = useState<Artist[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [artistEvents, setArtistEvents] = useState<ArtistEvent[]>([]);
  const [grants, setGrants] = useState<AccessGrant[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [editingSlot, setEditingSlot] = useState<AgendaSlot | null>(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [isAddingExtraDate, setIsAddingExtraDate] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const isAdmin = access.status === 'admin';
  const hasRestaurantAccess =
    isAdmin ||
    (access.status === 'granted' && (access.grant.restaurantIds?.length || 0) > 0);
  const hasArtistAccess =
    isAdmin ||
    (access.status === 'granted' && (access.grant.artistIds?.length || 0) > 0);
  const canEditAgenda =
    access.status === 'admin' ||
    (access.status === 'granted' && access.grant.role === 'editor');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Resolve user access level strictly on login
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setAccess({ status: 'checking' });
      setRestaurants([]);
      setRestaurantPhotos({});
      setArtists([]);
      setBookings([]);
      setArtistEvents([]);
      setGrants([]);
      return;
    }

    const email = normalizeEmail(user.email || '');
    if (email === MASTER_ADMIN_EMAIL && user.emailVerified) {
      setAccess({ status: 'admin' });
      return;
    }

    let cancelled = false;
    setAccess({ status: 'checking' });
    void (async () => {
      if (!user.emailVerified) {
        if (!cancelled) setAccess({ status: 'denied', reason: 'not_granted' });
        return;
      }
      const grant = await fetchMyAccessGrant(email);
      if (cancelled) return;
      const restCount = grant?.restaurantIds?.length || 0;
      const artCount = grant?.artistIds?.length || 0;
      if (!grant) {
        setAccess({ status: 'denied', reason: 'not_granted' });
      } else if (!grant.active) {
        setAccess({ status: 'denied', reason: 'inactive' });
      } else if (restCount === 0 && artCount === 0) {
        setAccess({ status: 'denied', reason: 'no_venues' });
      } else {
        setAccess({ status: 'granted', grant });
        setTab(restCount > 0 ? 'agenda' : 'agendaArtistas');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Load workspace data based on resolved access
  const loadData = useCallback(
    async (currentUser: User, currentAccess: AccessState, targetYear: number) => {
      if (currentAccess.status === 'admin') {
        setDataLoading(true);
        try {
          const [rList, aList, bList, aeList, gList, pMap] = await Promise.all([
            fetchRestaurants(currentUser.uid),
            fetchArtists(currentUser.uid),
            fetchBookingsForYear(currentUser.uid, targetYear),
            fetchArtistEventsForYear(currentUser.uid, targetYear),
            fetchAllAccessGrants(),
            fetchRestaurantPhotos(currentUser.uid),
          ]);
          setRestaurants(rList);
          setArtists(aList);
          setBookings(bList);
          setArtistEvents(aeList);
          setGrants(gList);
          setRestaurantPhotos(pMap);
        } finally {
          setDataLoading(false);
        }
      } else if (currentAccess.status === 'granted') {
        setDataLoading(true);
        try {
          const allowedRestIds = currentAccess.grant.restaurantIds || [];
          const allowedArtIds = currentAccess.grant.artistIds || [];
          const [rList, bList, aeList] = await Promise.all([
            allowedRestIds.length > 0 ? fetchRestaurantsByIds(allowedRestIds) : Promise.resolve([]),
            allowedRestIds.length > 0
              ? fetchBookingsForRestaurants(allowedRestIds, targetYear)
              : Promise.resolve([]),
            allowedArtIds.length > 0
              ? fetchArtistEventsForArtists(allowedArtIds, targetYear)
              : Promise.resolve([]),
          ]);
          setRestaurants(rList);
          setArtists([]);
          setBookings(bList);
          setArtistEvents(aeList);
          setGrants([]);
          if (rList.length === 1) {
            setSelectedRestaurantId(rList[0].id);
          }
        } finally {
          setDataLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!authReady || !user) return;
    if (access.status !== 'admin' && access.status !== 'granted') return;
    void loadData(user, access, year);
  }, [authReady, user, access, year, loadData]);

  // Ensure non-admin never sits on an unauthorized tab
  useEffect(() => {
    if (access.status !== 'granted') return;
    const isAdminTab = tab === 'restaurantes' || tab === 'artistas' || tab === 'acessos';
    const isRestTab = tab === 'agenda' || tab === 'resumo';
    const isArtistTab = tab === 'agendaArtistas';
    if (isAdminTab || (isRestTab && !hasRestaurantAccess) || (isArtistTab && !hasArtistAccess)) {
      setTab(hasRestaurantAccess ? 'agenda' : 'agendaArtistas');
    }
  }, [access.status, tab, hasRestaurantAccess, hasArtistAccess]);

  const monthKey = useMemo(() => formatMonthKey(year, monthIndex), [year, monthIndex]);

  const monthlySlots = useMemo(
    () => buildMonthlySlots(year, monthIndex, restaurants, bookings, selectedRestaurantId),
    [year, monthIndex, restaurants, bookings, selectedRestaurantId]
  );

  const allMonthSlotsForExport = useMemo(
    () => buildMonthlySlots(year, monthIndex, restaurants, bookings, 'all'),
    [year, monthIndex, restaurants, bookings]
  );

  const visibleNavItems = useMemo(
    () =>
      ALL_NAV_ITEMS.filter((item) => {
        if (item.scope === 'admin') return isAdmin;
        if (item.scope === 'restaurant') return hasRestaurantAccess;
        return hasArtistAccess;
      }),
    [isAdmin, hasRestaurantAccess, hasArtistAccess]
  );

  const handleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSeedInitial = async () => {
    if (!user || !isAdmin) return;
    setSeeding(true);
    try {
      await seedInitialVenues(user.uid);
      const updated = await fetchRestaurants(user.uid);
      setRestaurants(updated);
      showToast('Bombar e Vilarejo configurados com sextas e sábados de 2027.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveBooking = async (payload: {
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
  }) => {
    if (!user || !canEditAgenda) return;
    const targetRest = restaurants.find((r) => r.id === payload.restaurantId);
    const ownerUid = targetRest?.ownerId || user.uid;

    // For admin, also match by artist name if typed manually without selecting dropdown
    const matchedArtist = isAdmin
      ? (payload.artistId ? artists.find((a) => a.id === payload.artistId) : undefined) ||
        (!payload.isCanceled && payload.artistName.trim()
          ? artists.find(
              (a) => a.name.trim().toLowerCase() === payload.artistName.trim().toLowerCase()
            )
          : undefined)
      : undefined;

    const resolvedArtistId = isAdmin && matchedArtist ? matchedArtist.id : payload.artistId;
    const resolvedArtistName =
      isAdmin && matchedArtist ? matchedArtist.name : payload.artistName;

    const savedBookingId = await saveBooking(ownerUid, payload.existingId, {
      restaurantId: payload.restaurantId,
      artistId: resolvedArtistId,
      artistName: resolvedArtistName,
      genre: payload.genre,
      date: payload.date,
      fee: payload.fee,
      extraCost: payload.extraCost,
      isCouvert: payload.isCouvert,
      isCanceled: payload.isCanceled,
      isExtraDate: payload.isExtraDate,
      notes: payload.notes,
    });

    const bookingYear = Number(payload.date.slice(0, 4));
    let syncedToArtist = false;

    if (isAdmin) {
      const linkedId = getLinkedArtistEventId(savedBookingId);
      const existingLinked =
        bookingYear === year
          ? artistEvents.find((ev) => ev.id === linkedId) || null
          : undefined;
      const syncResult = await syncBookingToArtistEvent({
        ownerUid: user.uid,
        bookingId: savedBookingId,
        restaurantName: targetRest?.name || 'Restaurante',
        artistId: matchedArtist ? matchedArtist.id : '',
        artistName: matchedArtist ? matchedArtist.name : resolvedArtistName,
        date: payload.date,
        fee: payload.fee,
        isCouvert: payload.isCouvert,
        isCanceled: payload.isCanceled,
        notes: payload.notes,
        existingEvent: existingLinked,
      });
      syncedToArtist = syncResult === 'created' || syncResult === 'updated';
    }

    if (bookingYear !== year) {
      setYear(bookingYear);
    } else if (access.status === 'admin') {
      const [updatedBookings, updatedEvents] = await Promise.all([
        fetchBookingsForYear(user.uid, year),
        fetchArtistEventsForYear(user.uid, year),
      ]);
      setBookings(updatedBookings);
      setArtistEvents(updatedEvents);
    } else if (access.status === 'granted') {
      const updated = await fetchBookingsForRestaurants(access.grant.restaurantIds, year);
      setBookings(updated);
    }

    if (payload.isCanceled) {
      showToast('Data marcada como sem música.');
    } else if (syncedToArtist && matchedArtist) {
      showToast(`Salvo e sincronizado com a agenda de ${matchedArtist.name}.`);
    } else {
      showToast('Apresentação salva.');
    }
  };

  const handleDeleteBooking = async (bookingId: string) => {
    if (!user || !canEditAgenda) return;
    await deleteBooking(bookingId);
    setBookings((prev) => prev.filter((b) => b.id !== bookingId));
    if (isAdmin) {
      const linkedId = getLinkedArtistEventId(bookingId);
      if (artistEvents.some((ev) => ev.id === linkedId)) {
        await deleteArtistEvent(linkedId);
        setArtistEvents((prev) => prev.filter((ev) => ev.id !== linkedId));
      }
    }
    showToast('Data liberada.');
  };

  const handleCreateRestaurant = async (
    input: RestaurantInput,
    photoDataUrl?: string | null
  ) => {
    if (!user || !isAdmin) return;
    const newId = await createRestaurant(user.uid, input);
    if (photoDataUrl) {
      await saveRestaurantPhoto(user.uid, newId, photoDataUrl);
      setRestaurantPhotos((prev) => ({ ...prev, [newId]: photoDataUrl }));
    }
    const updated = await fetchRestaurants(user.uid);
    setRestaurants(updated);
    showToast('Restaurante cadastrado.');
  };

  const handleUpdateRestaurant = async (
    id: string,
    input: RestaurantInput,
    photoChange: PhotoChange
  ) => {
    if (!user || !isAdmin) return;
    await updateRestaurant(id, input);
    if (photoChange.type === 'set') {
      await saveRestaurantPhoto(user.uid, id, photoChange.dataUrl);
      setRestaurantPhotos((prev) => ({ ...prev, [id]: photoChange.dataUrl }));
    } else if (photoChange.type === 'reset' && restaurantPhotos[id]) {
      await deleteRestaurantPhoto(id);
      setRestaurantPhotos((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
    const updated = await fetchRestaurants(user.uid);
    setRestaurants(updated);
    showToast('Restaurante atualizado.');
  };

  const handleDeleteRestaurant = async (id: string) => {
    if (!user || !isAdmin) return;
    const hasCustomPhoto = Boolean(restaurantPhotos[id]);
    const linkedIdsToRemove = bookings
      .filter((b) => b.restaurantId === id)
      .map((b) => getLinkedArtistEventId(b.id))
      .filter((evId) => artistEvents.some((ev) => ev.id === evId));

    await deleteRestaurant(user.uid, id, hasCustomPhoto);
    if (linkedIdsToRemove.length > 0) {
      await Promise.all(linkedIdsToRemove.map((evId) => deleteArtistEvent(evId)));
      const removedSet = new Set(linkedIdsToRemove);
      setArtistEvents((prev) => prev.filter((ev) => !removedSet.has(ev.id)));
    }

    const [rList, bList] = await Promise.all([
      fetchRestaurants(user.uid),
      fetchBookingsForYear(user.uid, year),
    ]);
    setRestaurants(rList);
    setBookings(bList);
    if (hasCustomPhoto) {
      setRestaurantPhotos((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
    if (selectedRestaurantId === id) setSelectedRestaurantId('all');
    showToast('Restaurante removido.');
  };

  const handleCreateArtist = async (input: ArtistInput) => {
    if (!user || !isAdmin) return;
    await createArtist(user.uid, input);
    const updated = await fetchArtists(user.uid);
    setArtists(updated);
    showToast('Artista salvo no banco.');
  };

  const handleUpdateArtist = async (id: string, input: ArtistInput) => {
    if (!user || !isAdmin) return;
    await updateArtist(id, input);
    const updated = await fetchArtists(user.uid);
    setArtists(updated);
    showToast('Artista atualizado.');
  };

  const handleDeleteArtist = async (id: string) => {
    if (!user || !isAdmin) return;
    await deleteArtist(id);
    setArtists((prev) => prev.filter((a) => a.id !== id));
    showToast('Artista removido.');
  };

  const handleSaveArtistEvent = async (
    existingId: string | null,
    input: ArtistEventInput,
    ownerUid?: string
  ) => {
    if (!user || !canEditAgenda) return;
    const resolvedOwner = ownerUid || user.uid;
    await saveArtistEvent(resolvedOwner, existingId, input, isAdmin);
    const evYear = Number(input.date.slice(0, 4));
    if (evYear !== year) {
      setYear(evYear);
    } else if (access.status === 'admin') {
      const updated = await fetchArtistEventsForYear(user.uid, year);
      setArtistEvents(updated);
    } else if (access.status === 'granted') {
      const updated = await fetchArtistEventsForArtists(access.grant.artistIds || [], year);
      setArtistEvents(updated);
    }
    showToast(existingId ? 'Apresentação atualizada.' : 'Apresentação adicionada.');
  };

  const handleToggleArtistEventPaid = async (eventId: string, nextPaid: boolean) => {
    if (!isAdmin) return;
    await toggleArtistEventPaid(eventId, nextPaid);
    setArtistEvents((prev) =>
      prev.map((ev) => (ev.id === eventId ? { ...ev, isPaid: nextPaid } : ev))
    );
    showToast(nextPaid ? 'Marcado como pago.' : 'Marcado como pendente.');
  };

  const handleDeleteArtistEvent = async (eventId: string) => {
    if (!user || !canEditAgenda) return;
    await deleteArtistEvent(eventId);
    setArtistEvents((prev) => prev.filter((ev) => ev.id !== eventId));
    showToast('Apresentação removida.');
  };

  const handleSyncFromRestaurants = async () => {
    if (!user || !isAdmin) return;
    const count = await syncMissingBookingsToArtistEvents({
      ownerUid: user.uid,
      bookings,
      restaurants,
      artists,
      existingEvents: artistEvents,
    });
    if (count > 0) {
      const updated = await fetchArtistEventsForYear(user.uid, year);
      setArtistEvents(updated);
      showToast(
        count === 1
          ? '1 show importado da agenda dos restaurantes.'
          : `${count} shows importados da agenda dos restaurantes.`
      );
    } else {
      showToast('Todos os shows já estão sincronizados.');
    }
  };

  const handleSaveAccessGrant = async (existingId: string | null, input: AccessGrantInput) => {
    if (!isAdmin) return;
    await saveAccessGrant(existingId, input);
    const updated = await fetchAllAccessGrants();
    setGrants(updated);
    showToast(existingId ? 'Permissão atualizada.' : 'Acesso liberado.');
  };

  const handleDeleteAccessGrant = async (emailKey: string) => {
    if (!isAdmin) return;
    await deleteAccessGrant(emailKey);
    setGrants((prev) => prev.filter((g) => g.id !== emailKey));
    showToast('Acesso revogado.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9]">
        <div className="text-sm text-slate-500">Carregando...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate onSignIn={handleSignIn} />;
  }

  if (access.status === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9]">
        <div className="text-sm text-slate-500">Verificando acesso...</div>
      </div>
    );
  }

  if (access.status === 'denied') {
    return (
      <AccessDenied
        email={user.email || ''}
        reason={access.reason}
        onSignOut={handleSignOut}
      />
    );
  }

  const pageTitle =
    tab === 'agenda'
      ? `Agenda · ${formatMonthTitle(monthKey)}`
      : tab === 'agendaArtistas'
      ? `Agenda Artistas · ${formatMonthTitle(monthKey)}`
      : tab === 'resumo'
      ? `Gastos Mensais · ${year}`
      : tab === 'restaurantes'
      ? 'Restaurantes'
      : tab === 'artistas'
      ? 'Banco de Artistas'
      : 'Controle de Acessos';

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-[256px] shrink-0 liquid-glass-sidebar text-slate-100 sticky top-0 h-screen print:hidden">
        <div className="px-5 py-4 flex items-center gap-3 border-b border-white/10">
          <div className="w-10 h-10 rounded-[12px] liquid-glass-logo-dark p-1 flex items-center justify-center shrink-0">
            <RomaLogo variant="mark" className="w-full h-full relative z-10" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="font-display text-sm font-extrabold tracking-tight text-[#FFE156] truncate">
              ROMA
            </div>
            <div className="text-[10px] font-medium text-slate-300/90 truncate">
              Produções &amp; Eventos
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`group w-full flex items-center gap-3 px-2.5 py-2 rounded-[14px] text-sm font-medium cursor-pointer whitespace-nowrap ${
                  active
                    ? 'liquid-glass-nav-active text-white'
                    : 'liquid-glass-nav-item text-slate-300 hover:text-white'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 liquid-glass-icon-dark ${item.darkTint} ${
                    active ? 'liquid-glass-icon-dark-active text-white' : item.darkIconColor
                  }`}
                >
                  <Icon className="w-4 h-4 relative z-10 drop-shadow-[0_1px_1px_rgba(2,6,23,0.45)]" strokeWidth={active ? 2.2 : 1.9} />
                </span>
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-4 py-4 border-t border-white/10 space-y-4">
          <div>
            <label htmlFor="sidebar-year" className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Ano da agenda
            </label>
            <select
              id="sidebar-year"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-[10px] bg-white/8 border border-white/15 backdrop-blur-md text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-white/25"
            >
              {[2026, 2027, 2028, 2029].map((y) => (
                <option key={y} value={y} className="bg-slate-900 text-white">
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
            <div className="min-w-0">
              <p className="text-xs font-medium text-white truncate">
                {user.displayName || (isAdmin ? 'Admin' : 'Convidado')}
              </p>
              <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sair"
              aria-label="Sair da conta"
              className="w-8 h-8 rounded-[10px] liquid-glass-icon-dark flex items-center justify-center text-slate-200 hover:text-white cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 relative z-10" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-16 liquid-glass-header px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden w-9 h-9 rounded-[11px] liquid-glass-icon-light p-0.5 flex items-center justify-center shrink-0">
              <RomaLogo variant="mark" className="w-full h-full relative z-10" />
            </div>
            <h1 className="font-display text-base sm:text-lg font-semibold text-slate-900 truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Selecionar ano"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="lg:hidden h-9 px-2.5 rounded-[10px] liquid-glass-btn-light text-xs font-mono text-slate-900"
            >
              {[2026, 2027, 2028, 2029].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            {restaurants.length > 0 && (tab === 'agenda' || tab === 'resumo') && (
              <button
                type="button"
                onClick={() => setExportOpen(true)}
                className="inline-flex items-center gap-2 h-9 px-3.5 text-sm font-medium liquid-glass-btn-light text-slate-800 rounded-[11px] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Exportar</span>
              </button>
            )}

            {tab === 'agenda' && restaurants.length > 0 && canEditAgenda && (
              <button
                type="button"
                onClick={() => {
                  setEditingSlot(null);
                  setIsAddingExtraDate(true);
                  setBookingModalOpen(true);
                }}
                className="inline-flex items-center gap-2 h-9 px-3.5 text-sm font-medium bg-slate-900 text-white rounded-[11px] hover:bg-slate-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_12px_-2px_rgba(15,23,42,0.3)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Data extra</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sair"
              className="lg:hidden w-9 h-9 rounded-[11px] liquid-glass-icon-light flex items-center justify-center text-slate-700 cursor-pointer"
            >
              <LogOut className="w-4 h-4 relative z-10" />
            </button>
          </div>
        </header>

        {/* Mobile navigation strip with Liquid Glass icons */}
        <nav className="lg:hidden liquid-glass-pill-bar px-3 py-2 flex items-center gap-2 overflow-x-auto print:hidden">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`group inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-[12px] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  active
                    ? 'bg-slate-900 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_14px_-4px_rgba(15,23,42,0.38)]'
                    : 'liquid-glass-btn-light text-slate-700 hover:text-slate-900'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-[8px] flex items-center justify-center shrink-0 ${
                    active
                      ? `liquid-glass-icon-dark ${item.darkTint} ${item.darkIconColor}`
                      : `liquid-glass-icon-light ${item.lightTint} ${item.lightIconColor}`
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 relative z-10" strokeWidth={active ? 2.2 : 1.9} />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Content Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1360px] w-full mx-auto">
          {dataLoading ? (
            <div className="space-y-4">
              <div className="h-14 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : restaurants.length === 0 && (tab === 'agenda' || tab === 'resumo') ? (
            isAdmin ? (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-5 relative min-h-[240px] bg-slate-900">
                  <img
                    src="/assets/aistudio/IMG_3554_0e0e47ed.jpeg"
                    alt="Apresentação de música ao vivo"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover object-[42%_22%]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
                </div>
                <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
                  <h2 className="font-display text-2xl font-bold text-slate-900 mb-2 text-balance">
                    Pronto para montar sua agenda de {year}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed max-w-xl mb-6">
                    Comece criando <strong>Bombar</strong> e <strong>Vilarejo</strong> com todas as sextas e sábados de {year} já pré-estabelecidos (105 datas por restaurante). Depois, você pode adicionar outros restaurantes e ajustar os dias da semana quando quiser.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={handleSeedInitial}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      {seeding ? 'Configurando...' : 'Iniciar com Bombar e Vilarejo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('restaurantes')}
                      className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Cadastrar outro restaurante
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-600">
                Nenhum restaurante disponível para a sua conta no momento.
              </div>
            )
          ) : tab === 'agenda' ? (
            <AgendaView
              year={year}
              monthIndex={monthIndex}
              monthKey={monthKey}
              onSelectMonth={setMonthIndex}
              restaurants={restaurants}
              selectedRestaurantId={selectedRestaurantId}
              onSelectRestaurant={setSelectedRestaurantId}
              slots={monthlySlots}
              allBookings={bookings}
              canEdit={canEditAgenda}
              onEditSlot={(slot) => {
                if (!canEditAgenda) return;
                setEditingSlot(slot);
                setIsAddingExtraDate(false);
                setBookingModalOpen(true);
              }}
              onAddExtraDate={() => {
                if (!canEditAgenda) return;
                setEditingSlot(null);
                setIsAddingExtraDate(true);
                setBookingModalOpen(true);
              }}
            />
          ) : tab === 'agendaArtistas' && hasArtistAccess ? (
            <ArtistAgendaView
              year={year}
              monthIndex={monthIndex}
              monthKey={monthKey}
              onSelectMonth={setMonthIndex}
              events={artistEvents}
              artists={isAdmin ? artists : []}
              restaurants={restaurants}
              isAdmin={isAdmin}
              canEdit={canEditAgenda}
              onSaveEvent={handleSaveArtistEvent}
              onTogglePaid={handleToggleArtistEventPaid}
              onDeleteEvent={handleDeleteArtistEvent}
              onSyncFromRestaurants={isAdmin ? handleSyncFromRestaurants : undefined}
              onGoToArtists={isAdmin ? () => setTab('artistas') : undefined}
            />
          ) : tab === 'resumo' ? (
            <SummaryView
              year={year}
              restaurants={restaurants}
              bookings={bookings}
              onJumpToMonth={(idx) => {
                setMonthIndex(idx);
                setTab('agenda');
              }}
            />
          ) : tab === 'restaurantes' && isAdmin ? (
            <RestaurantsView
              year={year}
              restaurants={restaurants}
              bookings={bookings}
              photos={restaurantPhotos}
              onCreate={handleCreateRestaurant}
              onUpdate={handleUpdateRestaurant}
              onDelete={handleDeleteRestaurant}
              onOpenVenueAgenda={(id) => {
                setSelectedRestaurantId(id);
                setTab('agenda');
              }}
            />
          ) : tab === 'artistas' && isAdmin ? (
            <ArtistsView
              year={year}
              artists={artists}
              bookings={bookings}
              onCreate={handleCreateArtist}
              onUpdate={handleUpdateArtist}
              onDelete={handleDeleteArtist}
            />
          ) : tab === 'acessos' && isAdmin ? (
            <AccessView
              grants={grants}
              restaurants={restaurants}
              artists={artists}
              onSave={handleSaveAccessGrant}
              onDelete={handleDeleteAccessGrant}
            />
          ) : null}
        </main>
      </div>

      {/* Modals */}
      {canEditAgenda && (
        <BookingModal
          open={bookingModalOpen}
          onClose={() => setBookingModalOpen(false)}
          slot={editingSlot}
          isAddingExtraDate={isAddingExtraDate}
          defaultRestaurantId={selectedRestaurantId}
          defaultMonthKey={monthKey}
          restaurants={restaurants}
          artists={isAdmin ? artists : []}
          allBookings={bookings}
          onSave={handleSaveBooking}
          onDelete={handleDeleteBooking}
        />
      )}

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        monthKey={monthKey}
        slots={allMonthSlotsForExport}
        restaurants={restaurants}
        initialRestaurantId={selectedRestaurantId}
      />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm shadow-lg print:hidden"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
