import { io, Socket } from 'socket.io-client';
import type { RoomState, TeamLogo } from '@shared/types';

const PLAYER_ID_KEY = 'wm_player_id';
const PLAYER_NAME_KEY = 'wm_player_name';
const TEAM_IDENTITY_KEY = 'wm_team_identity';
const ACTION_TIMEOUT_MS = 12000;

export interface SavedTeamIdentity {
  teamName?: string;
  tag?: string;
  managerName?: string;
  logo?: TeamLogo;
}

export function getSavedTeamIdentity(): SavedTeamIdentity | null {
  try {
    const raw = window.localStorage.getItem(TEAM_IDENTITY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedTeamIdentity;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveTeamIdentity(identity: SavedTeamIdentity): void {
  try {
    window.localStorage.setItem(TEAM_IDENTITY_KEY, JSON.stringify(identity));
  } catch {
    // Ignore storage errors
  }
}

function generatePlayerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreatePlayerId(): string {
  try {
    const existing = window.localStorage.getItem(PLAYER_ID_KEY);
    if (existing && existing.trim().length > 0) {
      return existing;
    }
    const created = generatePlayerId();
    window.localStorage.setItem(PLAYER_ID_KEY, created);
    return created;
  } catch {
    return generatePlayerId();
  }
}

export function getSavedPlayerName(): string {
  try {
    return window.localStorage.getItem(PLAYER_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): void {
  try {
    const trimmed = name.trim();
    if (trimmed) {
      window.localStorage.setItem(PLAYER_NAME_KEY, trimmed);
    } else {
      window.localStorage.removeItem(PLAYER_NAME_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export const socket: Socket = io({
  autoConnect: true,
  transports: ['websocket', 'polling'],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 800,
  reconnectionDelayMax: 4000,
});

export type ActionResponse<T = any> = {
  ok: boolean;
  room?: RoomState;
  error?: string;
  errorCode?: string;
} & T;

export function emitAction<T = any>(
  event: string,
  payload: Record<string, unknown> = {}
): Promise<ActionResponse<T>> {
  return new Promise((resolve) => {
    let settled = false;

    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({
          ok: false,
          error: 'Server request timed out. Please check your connection and try again.',
        } as ActionResponse<T>);
      }
    }, ACTION_TIMEOUT_MS);

    try {
      socket.emit(event, payload, (response: ActionResponse<T> | undefined) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        if (!response || typeof response !== 'object') {
          resolve({
            ok: false,
            error: 'Unexpected empty response from server.',
          } as ActionResponse<T>);
          return;
        }
        resolve(response);
      });
    } catch (err) {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to emit socket event.',
      } as ActionResponse<T>);
    }
  });
}
