'use client';

import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Ticket, Order, Beneficiary, CartItem } from '@/types';
import {
  ApiError,
  hasAuthenticatedSession,
  markSessionAuthenticated,
  mediaUrl,
  purgeLegacyStoredTokens,
} from '@/lib/api';
import { clearWebActivity, isWebSessionIdleExpired, touchWebActivity } from '@/lib/webSession';
import {
  AuthResponse,
  confirmPhoneChange,
  fetchMyProfile,
  loginRequest,
  logoutRequest,
  requestPhoneChange,
  UserResponse,
} from '@/lib/authApi';
import { resolveNotificationTokenForAuth, syncNotificationTokenWithBackend } from '@/lib/notificationsApi';
import {
  addCartLine,
  cartSessionKey,
  createBeneficiary,
  deleteBeneficiary,
  ensureCart,
  fetchMyBeneficiaries,
  fetchMyCart,
  fetchMyOrders,
  fetchMyTickets,
  fetchPayment,
  fetchRawCommandeById,
  fetchSessionCart,
  initPayment,
  LAST_CHECKOUT_KEY,
  persistPaymentReturn,
  mapPanier,
  mergeAnonymousCart,
  checkoutOrder,
  recalculateCart,
  refreshPayment,
  removeCartLine,
  requestTransfer,
  setLineHolder,
  updateBeneficiary,
  updateCartLineQuantity,
  updateMyNotificationConsents,
  updateMyProfile,
} from '@/lib/commerceApi';
export type { Beneficiary, CartItem };

interface AppContextType {
  // Cart
  cart: CartItem[];
  addToCart: (item: CartItem) => Promise<void>;
  updateCartQuantity: (lineOrCategoryId: string, quantity: number) => Promise<void>;
  removeFromCart: (lineOrCategoryId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  assignHolders: (type: 'MOI' | 'TIERS', name: string, phone: string) => Promise<void>;
  assignLineHolder: (
    lineOrCategoryId: string,
    type: 'MOI' | 'TIERS',
    name?: string,
    phone?: string
  ) => Promise<void>;
  recalculateActiveCart: () => Promise<void>;
  checkoutCart: (
    existingCommandeId?: string
  ) => Promise<{
    paymentUrl?: string | null;
    statut?: string | null;
    commandeId?: string;
    reference?: string | null;
    paiementId?: string;
    transactionId?: string | null;
  }>;
  cartTotal: number;
  cartFees: number;
  cartCountdown: number;
  cartExpired: boolean;
  dismissCartExpired: () => void;

  // Langue de l'interface (FR / EN)
  lang: 'FR' | 'EN';
  setLang: (lang: 'FR' | 'EN') => void;

  // Tickets & Transfer
  tickets: Ticket[];
  orders: Order[];
  beneficiaries: Beneficiary[];
  addBeneficiary: (name: string, phone: string, email?: string, favori?: boolean) => Promise<void>;
  editBeneficiary: (
    id: string,
    input: {
      name?: string;
      firstname?: string;
      lastname?: string;
      phone: string;
      indicatif?: string;
      email?: string;
      favori?: boolean;
    }
  ) => Promise<void>;
  removeBeneficiary: (id: string) => Promise<void>;
  refreshAccount: (customerName?: string) => Promise<void>;
  transferTicket: (
    ticketId: string,
    recipientName: string,
    recipientPhone: string,
    recipientEmail?: string
  ) => Promise<boolean>;

  // User auth — invité par défaut, session uniquement après connexion
  authReady: boolean;
  user: {
    isLoggedIn: boolean;
    id: string;
    name: string;
    phone: string;
    email: string;
    avatar: string;
    bio?: string;
    location?: string;
    birthdate?: string;
    consentementPush: boolean;
    consentementSms: boolean;
    consentementPushAt?: string | null;
    consentementSmsAt?: string | null;
  };
  login: (phoneOrEmail: string, extras?: { name?: string; email?: string; phone?: string; password?: string }) => Promise<void>;
  acceptAuth: (auth: AuthResponse, extras?: { name?: string; email?: string; phone?: string }) => Promise<void>;
  updateProfile: (data: {
    name: string;
    phone: string;
    email: string;
    bio?: string;
    location?: string;
    birthdate?: string;
    profilePicture?: File | null;
  }) => Promise<{ phoneChangePending: boolean }>;
  updateNotificationConsents: (input: {
    consentementPush?: boolean;
    consentementSms?: boolean;
  }) => Promise<void>;
  confirmPhone: (phone: string, code: string) => Promise<void>;
  logout: () => void;
}

const SESSION_KEY = 'ngticket-fo-session';
const CART_HINTS_KEY = 'ngticket-cart-hints';
const CART_DEADLINE_KEY = 'ngticket-cart-deadline';
const LANG_KEY = 'ngticket-lang';

function readCartHints(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(CART_HINTS_KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function writeCartHints(items: CartItem[]) {
  try {
    sessionStorage.setItem(CART_HINTS_KEY, JSON.stringify(items));
  } catch (_ignored) {
    // SessionStorage non disponible en navigation privée
  }
}

function readCartDeadline(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = Number(sessionStorage.getItem(CART_DEADLINE_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeCartDeadline(deadline: number | null) {
  try {
    if (deadline == null) sessionStorage.removeItem(CART_DEADLINE_KEY);
    else sessionStorage.setItem(CART_DEADLINE_KEY, String(deadline));
  } catch {
    // SessionStorage non disponible en navigation privée
  }
}

function remainingSeconds(deadline: number) {
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

/** Heure locale du lieu sans fuseau = Africa/Abidjan (UTC+0). */
function parseHoldInstant(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const parsed = Date.parse(hasZone ? trimmed : `${trimmed}Z`);
  return Number.isNaN(parsed) ? null : parsed;
}

function deadlineFromPanier(panier: {
  expiresAt?: string | null;
  ttlRestantSecondes?: number | null;
  statut?: string | null;
}): number | null {
  if (panier.statut === 'EXPIRE') {
    return Date.now();
  }
  if (
    typeof panier.ttlRestantSecondes === 'number' &&
    Number.isFinite(panier.ttlRestantSecondes) &&
    panier.ttlRestantSecondes > 0
  ) {
    return Date.now() + panier.ttlRestantSecondes * 1000;
  }
  if (panier.expiresAt) {
    const parsed = parseHoldInstant(panier.expiresAt);
    // Protège contre un décalage d'horloge / fuseau entre client et serveur sur un panier ACTIF
    if (parsed != null && parsed > Date.now()) {
      return parsed;
    }
  }
  return null;
}

const GUEST_USER = {
  isLoggedIn: false,
  id: '',
  name: '',
  phone: '',
  email: '',
  avatar: '',
  bio: '',
  location: '',
  birthdate: '',
  consentementPush: false,
  consentementSms: false,
  consentementPushAt: null as string | null,
  consentementSmsAt: null as string | null,
};

function formatUserPhone(profile: UserResponse | null, fallbackPhone?: string) {
  const rawPhone = (profile?.phone || '').trim();
  const rawIndicatif = (profile?.indicatif || '').trim();
  if (rawPhone) {
    if (rawPhone.startsWith('+') || !rawIndicatif) return rawPhone;
    return `${rawIndicatif} ${rawPhone}`.trim();
  }
  return fallbackPhone || '';
}

function profileFromUser(profile: UserResponse | null, fallback?: { name?: string; email?: string; phone?: string }) {
  const name = [profile?.info?.firstname, profile?.info?.lastname].filter(Boolean).join(' ').trim()
    || fallback?.name?.trim()
    || 'Client';
  const rawPic = profile?.info?.profilePicture;
  const avatar = rawPic
    ? mediaUrl(rawPic)
    : `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1E3A8A&color=fff`;
  return {
    isLoggedIn: true,
    id: profile?.id || '',
    name,
    phone: formatUserPhone(profile, fallback?.phone),
    email: profile?.email || fallback?.email || '',
    avatar,
    bio: profile?.info?.bio || '',
    location: profile?.info?.location || '',
    birthdate: profile?.info?.birthdate || '',
    consentementPush: Boolean(profile?.consentementPush),
    consentementSms: Boolean(profile?.consentementSms),
    consentementPushAt: profile?.consentementPushAt ?? null,
    consentementSmsAt: profile?.consentementSmsAt ?? null,
  };
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartCountdown, setCartCountdown] = useState<number>(600);
  const [cartExpired, setCartExpired] = useState<boolean>(false);
  const [lang, setLangState] = useState<'FR' | 'EN'>('FR');
  const [serverFees, setServerFees] = useState<number | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const cartRef = useRef<CartItem[]>([]);
  cartRef.current = cart;
  const cartDeadlineRef = useRef<number | null>(null);
  const cartExpiryHandled = useRef(false);

  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [user, setUser] = useState(GUEST_USER);

  const setLang = useCallback((nextLang: 'FR' | 'EN') => {
    setLangState(nextLang);
    try {
      localStorage.setItem(LANG_KEY, nextLang);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = nextLang.toLowerCase();
      }
    } catch (_ignored) {
      // Stockage langue ignoré
    }
  }, []);

  const dismissCartExpired = useCallback(() => {
    setCartExpired(false);
  }, []);

  const adoptCartDeadline = useCallback((panier: {
    expiresAt?: string | null;
    ttlRestantSecondes?: number | null;
    statut?: string | null;
    lignes?: unknown[] | null;
  }, options?: { resetIfMissing?: boolean }) => {
    const hasLines = Array.isArray(panier.lignes) ? panier.lignes.length > 0 : cartRef.current.length > 0;
    if (panier.statut === 'EXPIRE') {
      const expiredAt = Date.now();
      cartExpiryHandled.current = false;
      cartDeadlineRef.current = expiredAt;
      writeCartDeadline(expiredAt);
      setCartCountdown(0);
      return;
    }
    const existingDeadline = cartDeadlineRef.current ?? readCartDeadline();
    const existingValid = existingDeadline != null && existingDeadline > Date.now() ? existingDeadline : null;
    const serverDeadline = deadlineFromPanier(panier);
    const deadline =
      serverDeadline ??
      (options?.resetIfMissing ? Date.now() + 600_000 : existingValid ?? (hasLines ? Date.now() + 600_000 : null));
    if (deadline == null) return;
    cartExpiryHandled.current = false;
    cartDeadlineRef.current = deadline;
    writeCartDeadline(deadline);
    setCartCountdown(remainingSeconds(deadline));
  }, []);

  useLayoutEffect(() => {
    const stored = readCartDeadline();
    if (stored == null) return;
    cartDeadlineRef.current = stored;
    setCartCountdown(remainingSeconds(stored));
  }, []);

  const refreshAccount = useCallback(async (customerName?: string) => {
    const [nextTickets, nextOrders, nextBeneficiaries, panier] = await Promise.all([
      fetchMyTickets().catch(() => [] as Ticket[]),
      fetchMyOrders(customerName).catch(() => [] as Order[]),
      fetchMyBeneficiaries().catch(() => [] as Beneficiary[]),
      fetchMyCart().catch(() => null),
    ]);
    setTickets(nextTickets);
    setOrders(nextOrders);
    setBeneficiaries(nextBeneficiaries);
    if (panier?.id) {
      setCart((prev) => {
        const mapped = mapPanier(panier, prev.length ? prev : readCartHints());
        writeCartHints(mapped);
        return mapped;
      });
      setServerFees(Number(panier.fraisService || 0));
      adoptCartDeadline(panier);
    }
  }, [adoptCartDeadline]);

  useEffect(() => {
    let cancelled = false;

    const bootAuth = async () => {
      try {
        const savedLang = localStorage.getItem(LANG_KEY);
        if (savedLang === 'EN' || savedLang === 'FR') {
          setLangState(savedLang);
          document.documentElement.lang = savedLang.toLowerCase();
        }
      } catch (_ignored) {
        // Lecture langue ignorée
      }

      // Purge systématique de tout jeton historique en localStorage (remédiation NGT-016)
      purgeLegacyStoredTokens();

      // Vérification expiration de session Web après 24 heures d'inactivité (Scénario 5.2 #4)
      let expiredByIdle = false;
      if (isWebSessionIdleExpired()) {
        expiredByIdle = true;
        markSessionAuthenticated(false);
        try {
          localStorage.removeItem(SESSION_KEY);
        } catch (_ignored) {
          // Nettoyage local ignoré
        }
        clearWebActivity();
        void logoutRequest().catch(() => undefined);
      }

      if (!expiredByIdle) {
        try {
          const raw = localStorage.getItem(SESSION_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as typeof GUEST_USER;
            if (parsed?.isLoggedIn) {
              setUser({ ...GUEST_USER, ...parsed });
            }
          }
        } catch (_ignored) {
          // Session locale invalide, ignorée
        }
      }

      const sessionActive = !expiredByIdle && hasAuthenticatedSession();
      if (sessionActive) {
        try {
          const profile = await fetchMyProfile();
          if (cancelled) return;
          markSessionAuthenticated(true);
          const nextUser = profileFromUser(profile);
          setUser(nextUser);
          touchWebActivity();
          await refreshAccount(nextUser.name);
        } catch {
          if (cancelled) return;
          markSessionAuthenticated(false);
          setUser(GUEST_USER);
          try {
            localStorage.removeItem(SESSION_KEY);
          } catch (_ignored) {
            // Nettoyage de session locale échoué
          }
        }
      } else {
        try {
          const sessionPanier = await fetchSessionCart();
          if (!cancelled && sessionPanier?.id) {
            const mapped = mapPanier(sessionPanier, readCartHints());
            writeCartHints(mapped);
            setCart(mapped);
            setServerFees(Number(sessionPanier.fraisService || 0));
            adoptCartDeadline(sessionPanier);
          }
        } catch (_ignored) {
          // Pas de panier anonyme actif
        }
      }

      if (!cancelled) setAuthReady(true);
    };

    void bootAuth();
    return () => {
      cancelled = true;
    };
  }, [refreshAccount, adoptCartDeadline]);

  useEffect(() => {
    if (!authReady) return;
    try {
      if (user.isLoggedIn) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      else localStorage.removeItem(SESSION_KEY);
    } catch (_ignored) {
      // Écriture locale ignorée
    }
  }, [user, authReady]);

  // Suivi d'activité utilisateur pour l'expiration de session web après 24 heures
  useEffect(() => {
    if (!user.isLoggedIn) return;
    const touchActivity = () => {
      if (isWebSessionIdleExpired()) {
        logout();
        return;
      }
      touchWebActivity();
    };
    touchActivity();
    const events: (keyof WindowEventMap)[] = ['click', 'keydown', 'focus', 'scroll', 'mousemove'];
    events.forEach((ev) => window.addEventListener(ev, touchActivity, { passive: true }));
    const onVisibility = () => {
      if (document.visibilityState === 'visible') touchActivity();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const idleWatch = window.setInterval(() => {
      if (isWebSessionIdleExpired()) logout();
    }, 60_000);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, touchActivity));
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(idleWatch);
    };
  }, [user.isLoggedIn]);

  // Le délai est une heure de fin, pas un compteur qui se met en pause hors de la page.
  useEffect(() => {
    if (cart.length === 0) return;

    const releaseExpiredCart = () => {
      if (cartExpiryHandled.current) return;
      cartExpiryHandled.current = true;
      const expiredLines = [...cartRef.current];
      cartDeadlineRef.current = null;
      writeCartDeadline(null);
      setCart([]);
      setServerFees(0);
      writeCartHints([]);
      setCartCountdown(0);
      setCartExpired(true);
      const panierId = expiredLines.find((item) => item.panierId)?.panierId;
      if (!panierId) return;
      void (async () => {
        for (const line of expiredLines) {
          if (line.ligneId) {
            await removeCartLine(panierId, line.ligneId).catch(() => undefined);
          }
        }
      })();
    };

    const tick = () => {
      let deadline = cartDeadlineRef.current ?? readCartDeadline();
      if (deadline == null) {
        deadline = Date.now() + 600_000;
        writeCartDeadline(deadline);
      }
      cartDeadlineRef.current = deadline;
      const left = remainingSeconds(deadline);
      setCartCountdown(left);
      if (left <= 0) releaseExpiredCart();
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    const onWake = () => tick();
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onWake);
    window.addEventListener('pageshow', onWake);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('focus', onWake);
      window.removeEventListener('pageshow', onWake);
    };
  }, [cart]);

  const applyPanier = (
    panier: Awaited<ReturnType<typeof addCartLine>>,
    hints: CartItem[],
    options?: { allowEmptyLines?: boolean; resetDeadlineIfMissing?: boolean }
  ) => {
    const hasServerLinesArray = Array.isArray(panier.lignes);
    if (!hasServerLinesArray && !options?.allowEmptyLines) {
      // Réponse partielle (ex: recalculer sans lignes) : conserver les lignes locales
      setServerFees(Number(panier.fraisService ?? serverFees ?? 0));
      adoptCartDeadline(panier, { resetIfMissing: options?.resetDeadlineIfMissing });
      return;
    }
    const mapped = mapPanier(panier, hints);
    if (mapped.length === 0 && !options?.allowEmptyLines && hints.length > 0 && panier.statut !== 'EXPIRE') {
      // Sécurité : ne pas vider un panier actif si une réponse intermédiaire omet les lignes
      setServerFees(Number(panier.fraisService ?? serverFees ?? 0));
      adoptCartDeadline(panier, { resetIfMissing: options?.resetDeadlineIfMissing });
      return;
    }
    writeCartHints(mapped);
    setCart(mapped);
    setServerFees(Number(panier.fraisService || 0));
    if (mapped.length === 0) {
      cartDeadlineRef.current = null;
      writeCartDeadline(null);
      cartExpiryHandled.current = false;
      setCartCountdown(600);
      return;
    }
    setCartExpired(false);
    adoptCartDeadline(panier, { resetIfMissing: options?.resetDeadlineIfMissing });
  };

  const addToCart = async (newItem: CartItem) => {
    const panier = await ensureCart(user.isLoggedIn);
    const updated = await addCartLine(panier.id, newItem.categoryId, newItem.quantity, {
      siegeId: newItem.siegeId,
      type: newItem.porteurType || 'MOI',
      nom: newItem.beneficiaryName || user.name || undefined,
      phone: newItem.beneficiaryPhone || user.phone || undefined,
    });
    applyPanier(updated, [...cartRef.current, newItem], { resetDeadlineIfMissing: true });
  };

  const updateCartQuantity = async (lineOrCategoryId: string, quantity: number) => {
    const current =
      cartRef.current.find((item) => item.ligneId === lineOrCategoryId) ||
      cartRef.current.find(
        (item) => !item.ligneId && item.categoryId === lineOrCategoryId
      );
    if (current?.panierId && current.ligneId) {
      const updated = await updateCartLineQuantity(current.panierId, current.ligneId, quantity);
      applyPanier(updated, cartRef.current);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.ligneId === lineOrCategoryId || item.categoryId === lineOrCategoryId
          ? { ...item, quantity }
          : item
      )
    );
  };

  const removeFromCart = async (lineOrCategoryId: string) => {
    const current =
      cartRef.current.find((item) => item.ligneId === lineOrCategoryId) ||
      cartRef.current.find(
        (item) =>
          !item.ligneId &&
          (item.categoryId === lineOrCategoryId ||
            `${item.categoryId}:${item.siegeId ?? 'libre'}` === lineOrCategoryId)
      );
    if (current?.panierId && current.ligneId) {
      const updated = await removeCartLine(current.panierId, current.ligneId);
      applyPanier(updated, cartRef.current, { allowEmptyLines: true });
      return;
    }
    setCart((prev) =>
      prev.filter((item) => {
        if (item.ligneId) return item.ligneId !== lineOrCategoryId;
        const key = item.siegeId
          ? `${item.categoryId}:${item.siegeId}`
          : item.categoryId;
        return key !== lineOrCategoryId;
      })
    );
  };

  const resetLocalCart = () => {
    setCart([]);
    setServerFees(0);
    writeCartHints([]);
    cartDeadlineRef.current = null;
    writeCartDeadline(null);
    cartExpiryHandled.current = false;
    setCartCountdown(600);
  };

  const clearCart = async () => {
    const lines = cartRef.current.filter((item) => item.panierId && item.ligneId);
    const panierId = lines[0]?.panierId;
    if (panierId) {
      for (const line of lines) {
        if (!line.ligneId) continue;
        await removeCartLine(panierId, line.ligneId);
      }
    }
    resetLocalCart();
  };

  const recalculateActiveCart = async () => {
    const panierId = cartRef.current.find((item) => item.panierId)?.panierId;
    if (!panierId) return;
    const recalculated = await recalculateCart(panierId);
    applyPanier(recalculated, cartRef.current, { allowEmptyLines: false, resetDeadlineIfMissing: true });
  };

  const assignLineHolder = async (
    lineOrCategoryId: string,
    type: 'MOI' | 'TIERS',
    name?: string,
    phone?: string
  ) => {
    const target = cartRef.current.find(
      (item) => item.ligneId === lineOrCategoryId || item.categoryId === lineOrCategoryId
    );
    const holderName = type === 'TIERS' ? name || '' : name || user.name;
    const holderPhone = type === 'TIERS' ? phone || '' : phone || user.phone;
    if (target?.panierId && target.ligneId) {
      await setLineHolder(target.panierId, target.ligneId, type, holderName, holderPhone);
    }
    setCart((prev) => {
      const next = prev.map((item) =>
        item.ligneId === lineOrCategoryId || item.categoryId === lineOrCategoryId
          ? {
              ...item,
              porteurType: type,
              beneficiaryName: holderName,
              beneficiaryPhone: holderPhone,
            }
          : item
      );
      writeCartHints(next);
      return next;
    });
  };

  const assignHolders = async (type: 'MOI' | 'TIERS', name: string, phone: string) => {
    const lines = cartRef.current.filter((item) => item.panierId && item.ligneId);
    const panierId = lines[0]?.panierId;
    const holderName = type === 'TIERS' ? name : name || user.name;
    const holderPhone = type === 'TIERS' ? phone : phone || user.phone;
    for (const line of lines) {
      if (!line.panierId || !line.ligneId) continue;
      await setLineHolder(line.panierId, line.ligneId, type, holderName, holderPhone);
    }
    if (panierId) {
      const recalculated = await recalculateCart(panierId).catch(() => null);
      if (recalculated) {
        setServerFees(Number(recalculated.fraisService || 0));
        adoptCartDeadline(recalculated);
      }
    }
    setCart((prev) =>
      prev.map((item) => ({
        ...item,
        porteurType: type,
        beneficiaryName: holderName,
        beneficiaryPhone: holderPhone,
      }))
    );
  };

  const checkoutCart = async (existingCommandeId?: string) => {
    const commande = existingCommandeId
      ? await fetchRawCommandeById(existingCommandeId)
      : await (async () => {
          const activePanierId = cartRef.current.find((item) => item.panierId)?.panierId;
          const panierId = activePanierId || (await ensureCart(true)).id;
          return checkoutOrder(panierId);
        })();

    const alreadyPaid =
      commande.statut === 'PAYEE' || commande.paiement?.statut === 'REUSSI';
    let paiement = commande.paiement ?? null;

    if (alreadyPaid && !paiement) {
      paiement = {
        id: '',
        commandeId: commande.id,
        commandeReference: commande.reference,
        montant: Number(commande.montantTtc || 0),
        statut: 'REUSSI',
      };
    } else if (!alreadyPaid) {
      const openSession = paiement?.statut === 'INITIE' && Boolean(paiement.id);
      if (openSession && paiement?.id) {
        if (!paiement.paymentUrl) {
          const paiementId = paiement.id;
          paiement = await refreshPayment(paiementId).catch(() => fetchPayment(paiementId));
        }
        if (paiement.statut === 'ECHOUE') {
          paiement = await initPayment(commande.id);
        }
      } else {
        paiement = await initPayment(commande.id);
      }
    }

    if (!paiement) {
      throw Object.assign(new Error('Le paiement n’a pas pu être ouvert.'), {
        commandeId: commande.id,
        reference: commande.reference || commande.id,
      });
    }

    const snapshot = {
      ...paiement,
      commandeId: paiement.commandeId ?? commande.id,
      commandeReference: paiement.commandeReference ?? commande.reference ?? undefined,
      montant: paiement.montant ?? Number(commande.montantTtc || 0),
      statut: alreadyPaid ? 'REUSSI' : paiement.statut,
    };
    persistPaymentReturn(snapshot);

    if (!alreadyPaid && paiement.statut === 'ECHOUE') {
      throw Object.assign(
        new Error(
          'Le paiement a échoué. Vous pouvez relancer un paiement sur cette commande.'
        ),
        {
          commandeId: commande.id,
          reference: snapshot.commandeReference || commande.id,
          transactionId: paiement.transactionId || paiement.orderId || paiement.id,
        }
      );
    }

    if (alreadyPaid || paiement.statut === 'REUSSI') {
      resetLocalCart();
    }
    await refreshAccount(user.name);
    return {
      paymentUrl: alreadyPaid ? null : paiement.paymentUrl,
      statut: alreadyPaid ? 'REUSSI' : paiement.statut,
      commandeId: commande.id,
      reference: snapshot.commandeReference ?? commande.id,
      paiementId: paiement.id,
      transactionId: paiement.transactionId ?? paiement.orderId ?? null,
    };
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartFees = serverFees ?? 0;

  const addBeneficiary = async (name: string, phone: string, email?: string, favori?: boolean) => {
    const created = await createBeneficiary(name, phone, { email, favori });
    setBeneficiaries((prev) => {
      const next = favori ? prev.map((b) => ({ ...b, favori: false })) : prev;
      if (next.some((item) => item.id === created.id || item.phone === created.phone)) return next;
      return [...next, created];
    });
  };

  const editBeneficiary = async (
    id: string,
    input: {
      name?: string;
      firstname?: string;
      lastname?: string;
      phone: string;
      indicatif?: string;
      email?: string;
      favori?: boolean;
    }
  ) => {
    const updated = await updateBeneficiary(id, input);
    setBeneficiaries((prev) =>
      prev.map((item) => {
        if (item.id === id) return updated;
        if (input.favori) return { ...item, favori: false };
        return item;
      })
    );
  };

  const removeBeneficiary = async (id: string) => {
    await deleteBeneficiary(id);
    setBeneficiaries((prev) => prev.filter((item) => item.id !== id));
  };

  const transferTicket = async (
    ticketId: string,
    recipientName: string,
    recipientPhone: string,
    recipientEmail?: string
  ) => {
    const current = tickets.find((item) => item.id === ticketId);
    if (!current || current.status !== 'active' || (current.transferCount ?? 0) >= 1) return false;
    try {
      await requestTransfer(ticketId, recipientPhone, recipientEmail);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      return false;
    }
    const cleanName = recipientName.trim();
    setTickets((prev) =>
      prev.map((item) =>
        item.id === ticketId
          ? {
              ...item,
              status: 'transferred',
              transferCount: 1,
              transferredTo: {
                name: cleanName || 'Proche',
                phone: recipientPhone,
                date: new Date().toISOString().replace('T', ' ').substring(0, 16),
              },
            }
          : item
      )
    );
    if (cleanName) {
      await addBeneficiary(cleanName, recipientPhone, recipientEmail).catch(() => undefined);
    }
    return true;
  };

  const acceptAuth = async (auth: AuthResponse, extras?: { name?: string; email?: string; phone?: string }) => {
    if ((auth.mfaRequired || auth.otpRequired) && !auth.token) {
      const error = new Error('Un code de vérification est requis.');
      (error as Error & { code?: string }).code = auth.otpRequired ? 'ACTIVATION' : 'MFA';
      throw error;
    }
    purgeLegacyStoredTokens();
    if (auth.token) {
      markSessionAuthenticated(true);
    }
    let profile: UserResponse | null = null;
    if (auth.token) {
      try {
        profile = await fetchMyProfile();
      } catch {
        profile = null;
      }
    }
    touchWebActivity();
    const nextUser = profileFromUser(profile, extras);
    setUser(nextUser);
    await mergeAnonymousCart().catch(() => undefined);
    await refreshAccount(nextUser.name);
    await syncNotificationTokenWithBackend().catch(() => undefined);
  };

  const login = async (phoneOrEmail: string, extras?: { name?: string; email?: string; phone?: string; password?: string }) => {
    if (!extras?.password) {
      throw new Error('Mot de passe requis.');
    }
    const notificationToken = await resolveNotificationTokenForAuth().catch(() => null);
    const auth = await loginRequest(phoneOrEmail, extras.password, notificationToken, cartSessionKey());
    const isEmail = phoneOrEmail.includes('@');
    await acceptAuth(auth, {
      name: extras.name,
      email: extras.email || (isEmail ? phoneOrEmail : ''),
      phone: extras.phone || (isEmail ? '' : phoneOrEmail),
    });
  };

  const updateProfile = async (data: {
    name: string;
    phone: string;
    email: string;
    bio?: string;
    location?: string;
    birthdate?: string;
    profilePicture?: File | null;
  }) => {
    const name = data.name.trim();
    const email = data.email.trim();
    const phone = data.phone.trim();
    const updatedUser = await updateMyProfile({
      name,
      email,
      bio: data.bio,
      location: data.location,
      birthdate: data.birthdate,
      profilePicture: data.profilePicture,
    });
    const phoneChangePending = Boolean(phone) && phone !== user.phone;
    if (phoneChangePending) await requestPhoneChange(phone);
    const nextProfile = profileFromUser(updatedUser, { name, email, phone: user.phone });
    setUser((prev) => ({
      ...prev,
      name: nextProfile.name || name,
      email: nextProfile.email || email,
      avatar: nextProfile.avatar,
      bio: nextProfile.bio ?? prev.bio,
      location: nextProfile.location ?? prev.location,
      birthdate: nextProfile.birthdate ?? prev.birthdate,
    }));
    return { phoneChangePending };
  };

  const updateNotificationConsents = async (input: {
    consentementPush?: boolean;
    consentementSms?: boolean;
  }) => {
    const updated = await updateMyNotificationConsents(input);
    setUser((prev) => ({
      ...prev,
      consentementPush: Boolean(updated.consentementPush),
      consentementSms: Boolean(updated.consentementSms),
      consentementPushAt: updated.consentementPushAt ?? prev.consentementPushAt ?? null,
      consentementSmsAt: updated.consentementSmsAt ?? prev.consentementSmsAt ?? null,
    }));
  };

  const confirmPhone = async (phone: string, code: string) => {
    const profile = await confirmPhoneChange(phone, code);
    setUser((prev) => ({
      ...prev,
      phone: formatUserPhone(profile, phone.trim()),
    }));
  };

  const logout = () => {
    markSessionAuthenticated(false);
    logoutRequest().catch(() => undefined);
    purgeLegacyStoredTokens();
    try {
      localStorage.removeItem(SESSION_KEY);
      clearWebActivity();
    } catch (_ignored) {
      // Déconnexion locale: suppression session
    }
    setUser(GUEST_USER);
    setTickets([]);
    setOrders([]);
    setBeneficiaries([]);
    setCart([]);
    cartDeadlineRef.current = null;
    writeCartDeadline(null);
    cartExpiryHandled.current = false;
    setCartCountdown(600);
  };

  return (
    <AppContext.Provider
      value={{
        cart,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        assignHolders,
        assignLineHolder,
        recalculateActiveCart,
        checkoutCart,
        cartTotal,
        cartFees,
        cartCountdown,
        cartExpired,
        dismissCartExpired,
        lang,
        setLang,
        tickets,
        orders,
        beneficiaries,
        addBeneficiary,
        editBeneficiary,
        removeBeneficiary,
        refreshAccount,
        transferTicket,
        authReady,
        user,
        login,
        acceptAuth,
        updateProfile,
        updateNotificationConsents,
        confirmPhone,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
