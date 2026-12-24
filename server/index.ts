import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { Server } from 'socket.io';
import type { HostAction, NetworkInfo } from '../shared/types';
import { GameEngine } from './game';
import { ROOT_DIR, UPLOAD_DIR, flushState, loadState, newId } from './persistence';
import { toHost, toPublic } from './projection';
import { networkInfo, printBanner, qrDataUrl } from './network';

const isProd = process.env.NODE_ENV === 'production';
const START_PORT = Number(process.env.PORT) || 3000;

const { state, restored } = loadState();

const app = express();
app.disable('x-powered-by');
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  // Let Vite's HMR websocket share this HTTP server in development.
  destroyUpgrade: false,
  pingInterval: 8000,
  pingTimeout: 6000,
  maxHttpBufferSize: 1e6,
});

let network: NetworkInfo = networkInfo(START_PORT);
const hostNs = io.of('/host');
const displayNs = io.of('/');

// ---------------------------------------------------------------------------
// Broadcasting (coalesced so several changes in one tick send one update)
// ---------------------------------------------------------------------------
let broadcastQueued = false;
function broadcast() {
  if (broadcastQueued) return;
  broadcastQueued = true;
  setImmediate(() => {
    broadcastQueued = false;
    displayNs.emit('state', toPublic(engine.state, hostNs.sockets.size > 0));
    hostNs.emit('hostState', hostStatePayload());
  });
}

function hostStatePayload() {
  return toHost(engine.state, {
    undo: engine.undoInfo,
    connections: { hosts: hostNs.sockets.size, displays: displayNs.sockets.size },
    network,
  });
}

const engine = new GameEngine(state, {
  onChange: broadcast,
  onFx: (fx) => {
    displayNs.emit('fx', fx);
  },
});

// ---------------------------------------------------------------------------
// PIN checks with simple brute-force protection
// ---------------------------------------------------------------------------
const failures = new Map<string, { count: number; until: number }>();

function pinMatches(candidate: unknown): boolean {
  const a = Buffer.from(String(candidate ?? ''));
  const b = Buffer.from(engine.state.settings.pin);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function checkPin(ip: string, candidate: unknown): { ok: true } | { ok: false; error: string } {
  const now = Date.now();
  const f = failures.get(ip);
  if (f && f.until > now) {
    return { ok: false, error: `LOCKED:${Math.ceil((f.until - now) / 1000)}` };
  }
  if (pinMatches(candidate)) {
    failures.delete(ip);
    return { ok: true };
  }
  const count = (f?.count ?? 0) + 1;
  const until = count >= 5 ? now + Math.min(5 * 60_000, 15_000 * 2 ** (count - 5)) : 0;
  failures.set(ip, { count, until });
  return { ok: false, error: 'INVALID_PIN' };
}

// ---------------------------------------------------------------------------
// Socket.IO
// ---------------------------------------------------------------------------
hostNs.use((socket, next) => {
  const result = checkPin(socket.handshake.address, socket.handshake.auth?.pin);
  if (result.ok) return next();
  next(new Error(result.error));
});

hostNs.on('connection', (socket) => {
  socket.emit('hostState', hostStatePayload());
  broadcast();
  socket.on('action', (action: HostAction, ack?: (res: unknown) => void) => {
    const res = engine.dispatch(action);
    if (typeof ack === 'function') ack(res);
    // Undo info / connection counts may change even when the game didn't.
    if (res.ok) broadcast();
  });
  socket.on('disconnect', () => broadcast());
});

displayNs.on('connection', (socket) => {
  socket.emit('state', toPublic(engine.state, hostNs.sockets.size > 0));
  broadcast();
  socket.on('disconnect', () => broadcast());
});

// ---------------------------------------------------------------------------
// HTTP API
// ---------------------------------------------------------------------------
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, phase: engine.state.game.phase });
});

app.get('/api/join', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    ...network,
    hostQr: await qrDataUrl(network.hostUrl),
    displayQr: await qrDataUrl(network.displayUrl),
  });
});

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.avif', '.bmp']);
const AUDIO_EXT = new Set(['.mp3', '.wav', '.ogg', '.oga', '.m4a', '.aac', '.webm', '.flac']);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${newId()}${ext}`);
    },
  }),
  limits: { fileSize: 20 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const ok =
      (file.mimetype.startsWith('image/') && IMAGE_EXT.has(ext)) ||
      ((file.mimetype.startsWith('audio/') || file.mimetype === 'video/webm' || file.mimetype === 'application/octet-stream') &&
        AUDIO_EXT.has(ext));
    if (ok) cb(null, true);
    else cb(new Error('Only image (PNG, JPG, GIF, WEBP, SVG) or audio (MP3, WAV, OGG, M4A) files are allowed.'));
  },
});

function requirePin(req: Request, res: Response, next: NextFunction) {
  const result = checkPin(req.ip ?? 'unknown', req.get('x-host-pin'));
  if (result.ok) return next();
  res.status(401).json({ ok: false, error: result.error });
}

app.post('/api/upload', requirePin, upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ ok: false, error: 'No file received.' });
    return;
  }
  res.json({ ok: true, url: `/uploads/${req.file.filename}` });
});

app.use(
  '/uploads',
  express.static(UPLOAD_DIR, { maxAge: '7d', immutable: true, index: false, dotfiles: 'deny' }),
);

app.use('/api', (err: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(400).json({ ok: false, error: err.message || 'Upload failed.' });
});

// ---------------------------------------------------------------------------
// Front-end: Vite dev middleware or the production build
// ---------------------------------------------------------------------------
async function attachFrontend() {
  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      root: ROOT_DIR,
      configFile: path.join(ROOT_DIR, 'vite.config.ts'),
      server: { middlewareMode: true, hmr: { server: httpServer } },
      appType: 'spa',
      logLevel: 'warn',
    });
    app.use(vite.middlewares);
    return;
  }
  const dist = path.join(ROOT_DIR, 'dist');
  const indexHtml = path.join(dist, 'index.html');
  if (!fs.existsSync(indexHtml)) {
    console.error('\n❌  No production build found. Run "npm run build" first (or just use "npm run dev").\n');
    process.exit(1);
  }
  app.use(express.static(dist, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
    res.sendFile(indexHtml);
  });
}

function listen(port: number, attemptsLeft: number) {
  const onError = (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
      console.warn(`Port ${port} is busy, trying ${port + 1}…`);
      setTimeout(() => listen(port + 1, attemptsLeft - 1), 200);
    } else {
      console.error(err);
      process.exit(1);
    }
  };
  httpServer.once('error', onError);
  httpServer.listen(port, '0.0.0.0', () => {
    httpServer.off('error', onError);
    network = networkInfo(port);
    void printBanner(network, engine.state.settings.pin, restored, isProd ? 'production' : 'development');
    broadcast();
  });
}

function shutdown() {
  flushState();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('exit', () => flushState());

await attachFrontend();
listen(START_PORT, 15);
