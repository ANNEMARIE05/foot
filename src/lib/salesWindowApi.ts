import { Event } from '@/types';
import { apiFetch } from '@/lib/api';
import { cartSessionKey } from '@/lib/commerceApi';

export type SalesWindowStatus = 'PROGRAMMEE' | 'OUVERTE' | 'FERMEE';

export interface SalesWindow {
  id: string;
  code?: string | null;
  evenementId?: string | null;
  matchId?: string | null;
  dateDebut: string;
  dateFin: string;
  fileAttente?: boolean;
  admissionBatchSize?: number | null;
  admissionTtlMinutes?: number | null;
  statut?: SalesWindowStatus | null;
  status?: boolean | null;
}

export interface QueueStatus {
  position?: number;
  taille?: number;
  jetonAdmission?: string | null;
  admis?: boolean;
  [key: string]: unknown;
}

function offerQuery(event: Pick<Event, 'id' | 'offerType'>) {
  return event.offerType === 'MATCH' ? { matchId: event.id } : { evenementId: event.id };
}

export async function listSalesWindows(event: Pick<Event, 'id' | 'offerType'>) {
  const params = new URLSearchParams();
  const q = offerQuery(event);
  if (q.evenementId) params.set('evenementId', q.evenementId);
  if (q.matchId) params.set('matchId', q.matchId);
  const qs = params.toString();
  return apiFetch<SalesWindow[]>(`/fenetres-vente${qs ? `?${qs}` : ''}`);
}

function pickActiveWindow(windows: SalesWindow[]) {
  const active = windows.filter((row) => row.status !== false);
  if (!active.length) return null;
  const open = active.find((row) => row.statut === 'OUVERTE');
  if (open) return open;
  return active.sort((a, b) => a.dateDebut.localeCompare(b.dateDebut))[0];
}

function isWithinWindow(window: SalesWindow) {
  const now = Date.now();
  const start = new Date(window.dateDebut).getTime();
  const end = new Date(window.dateFin).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return true;
  return now >= start && now <= end;
}

export async function joinSalesQueue(windowId: string, sessionKey = cartSessionKey()) {
  const qs = new URLSearchParams({ sessionKey });
  return apiFetch<QueueStatus>(`/fenetres-vente/${encodeURIComponent(windowId)}/file-attente/rejoindre?${qs}`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function fetchQueueStatus(windowId: string, sessionKey = cartSessionKey()) {
  const qs = new URLSearchParams({ sessionKey });
  return apiFetch<QueueStatus>(`/fenetres-vente/${encodeURIComponent(windowId)}/file-attente/statut?${qs}`);
}

export async function fetchQueuePosition(windowId: string, sessionKey = cartSessionKey()) {
  const qs = new URLSearchParams({ sessionKey });
  return apiFetch<QueueStatus>(`/fenetres-vente/${encodeURIComponent(windowId)}/file-attente/position?${qs}`);
}

function isAdmitted(status: QueueStatus) {
  if (status.admis === true) return true;
  if (status.jetonAdmission) return true;
  const position = Number(status.position ?? 0);
  return position > 0 && position <= 1;
}

async function waitForQueueAdmission(
  windowId: string,
  sessionKey: string,
  onProgress?: (status: QueueStatus) => void,
  maxAttempts = 40
) {
  const initial = await joinSalesQueue(windowId, sessionKey).catch(() => null);
  if (initial && onProgress) onProgress(initial);
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const status = await fetchQueueStatus(windowId, sessionKey);
    if (onProgress) onProgress(status);
    if (isAdmitted(status)) return status;
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw new Error('File d’attente : temps d’attente dépassé. Réessayez dans quelques instants.');
}

export interface SaleAccessResult {
  allowed: boolean;
  message?: string;
  window?: SalesWindow;
  queue?: QueueStatus;
}

/** Vérifie fenêtre ouverte et file d’attente avant achat. Sans fenêtre paramétrée, l’achat reste autorisé. */
export async function ensureSaleAccess(
  event: Pick<Event, 'id' | 'offerType'>,
  onQueueProgress?: (status: QueueStatus, window: SalesWindow) => void
): Promise<SaleAccessResult> {
  let windows: SalesWindow[] = [];
  try {
    windows = await listSalesWindows(event);
  } catch {
    return { allowed: true };
  }
  if (!windows.length) return { allowed: true };

  const window = pickActiveWindow(windows);
  if (!window) {
    return { allowed: false, message: 'Aucune fenêtre de vente active pour cet événement.' };
  }
  if (window.statut === 'FERMEE') {
    return { allowed: false, message: 'La billetterie est fermée pour cet événement.', window };
  }
  if (window.statut === 'PROGRAMMEE' || !isWithinWindow(window)) {
    return { allowed: false, message: 'La vente n’est pas encore ouverte.', window };
  }

  if (!window.fileAttente) {
    return { allowed: true, window };
  }

  const sessionKey = cartSessionKey();
  let status = await fetchQueueStatus(window.id, sessionKey).catch(() => null);
  if (status && onQueueProgress) onQueueProgress(status, window);
  if (!status || !isAdmitted(status)) {
    status = await waitForQueueAdmission(window.id, sessionKey, (s) => {
      if (onQueueProgress) onQueueProgress(s, window);
    });
  }
  return { allowed: true, window, queue: status || undefined };
}
