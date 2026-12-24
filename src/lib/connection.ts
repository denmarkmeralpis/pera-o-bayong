import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { ActionResult, FxEvent, HostAction, HostState, PublicState } from '../../shared/types';
import { clock } from './clock';
import { storePin } from './pin';

/** Audience connection: receives only the public, spoiler-free state. */
export function usePublicState(code: string, onFx?: (fx: FxEvent) => void) {
  const [state, setState] = useState<PublicState | null>(null);
  const [connected, setConnected] = useState(false);
  const [missing, setMissing] = useState(false);
  const fxRef = useRef(onFx);
  fxRef.current = onFx;

  useEffect(() => {
    const socket = io({ auth: { game: code }, reconnectionDelayMax: 2000, timeout: 5000 });
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', (err: Error) => {
      if (err.message === 'GAME_NOT_FOUND') setMissing(true);
    });
    socket.on('game:deleted', () => setMissing(true));
    socket.on('state', (s: PublicState) => {
      clock.sync(s.serverTime);
      setState(s);
    });
    socket.on('fx', (fx: FxEvent) => fxRef.current?.(fx));
    return () => {
      socket.disconnect();
    };
  }, [code]);

  return { state, connected, missing };
}

export type HostStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'denied' | 'locked' | 'missing';

/** Statuses that stay until the user does something. */
const FINAL: HostStatus[] = ['denied', 'locked', 'missing'];

/** Authenticated host connection: full state + actions. Reconnects automatically. */
export function useHostConnection(code: string, pin: string | null) {
  const [state, setState] = useState<HostState | null>(null);
  const [status, setStatus] = useState<HostStatus>('idle');
  const [lockSeconds, setLockSeconds] = useState(0);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!pin) {
      setStatus('idle');
      return;
    }
    setStatus('connecting');
    const socket = io('/host', { auth: { game: code, pin }, reconnectionDelayMax: 2000, timeout: 5000 });
    socketRef.current = socket;
    socket.on('connect', () => {
      setStatus('connected');
      storePin(code, String((socket.auth as { pin?: string }).pin ?? pin));
    });
    socket.on('disconnect', () => setStatus((s) => (FINAL.includes(s) ? s : 'reconnecting')));
    socket.on('connect_error', (err: Error) => {
      if (err.message === 'INVALID_PIN') {
        setStatus('denied');
        storePin(code, null);
      } else if (err.message === 'GAME_NOT_FOUND') {
        setStatus('missing');
        storePin(code, null);
      } else if (err.message.startsWith('LOCKED:')) {
        setLockSeconds(Number(err.message.split(':')[1]) || 30);
        setStatus('locked');
      } else {
        setStatus('reconnecting');
      }
    });
    socket.on('game:deleted', () => {
      setStatus('missing');
      storePin(code, null);
    });
    socket.on('hostState', (s: HostState) => {
      clock.sync(s.serverTime);
      setState(s);
    });
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [code, pin]);

  const send = useCallback(
    (action: HostAction) =>
      new Promise<ActionResult>((resolve) => {
        const socket = socketRef.current;
        if (!socket || !socket.connected) {
          resolve({ ok: false, error: 'Not connected to the game server. Reconnecting…' });
          return;
        }
        socket.timeout(6000).emit('action', action, (err: Error | null, res: ActionResult) => {
          if (err) resolve({ ok: false, error: 'The game server did not respond.' });
          else resolve(res);
        });
      }),
    [],
  );

  /** After changing the PIN in settings, keep this controller logged in. */
  const adoptPin = useCallback(
    (newPin: string) => {
      const socket = socketRef.current;
      if (socket) socket.auth = { game: code, pin: newPin };
      storePin(code, newPin);
    },
    [code],
  );

  return { state, status, lockSeconds, send, adoptPin };
}

async function errorFrom(res: Response, fallback: string): Promise<Error> {
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  return new Error(data.error || fallback);
}

export async function gameExists(code: string): Promise<boolean> {
  const res = await fetch(`/api/join/${code}`);
  if (res.status === 404) return false;
  if (!res.ok) throw await errorFrom(res, 'The game server did not respond.');
  return true;
}

/** Creates a new game and returns its code. */
export async function createGame(familyName: string, pin: string): Promise<string> {
  const res = await fetch('/api/games', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ familyName, pin }),
  });
  if (!res.ok) throw await errorFrom(res, 'Could not create the game.');
  return ((await res.json()) as { code: string }).code;
}

export async function deleteGame(code: string, pin: string): Promise<void> {
  const res = await fetch(`/api/games/${code}`, { method: 'DELETE', headers: { 'x-host-pin': pin } });
  if (!res.ok) throw await errorFrom(res, 'Could not delete the game.');
}

export async function uploadFile(file: File, code: string, pin: string): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`/api/games/${code}/upload`, { method: 'POST', body: form, headers: { 'x-host-pin': pin } });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error || 'Upload failed.');
  return data.url;
}
