import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { Server, type Socket } from 'socket.io';
import { parseGameCode } from '../shared/constants';
import type { HostAction, HostState, PublicState, ServerInfo } from '../shared/types';
import { GameManager, type GameSession } from './games';
import { ROOT_DIR, UPLOAD_DIR, newId } from './persistence';
import { toHost, toPublic } from './projection';
import { gameLinks, printBanner, qrDataUrl, serverInfo } from './network';

const isProd = process.env.NODE_ENV === 'production';
const START_PORT = Number(process.env.PORT) || 3000;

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

let server: ServerInfo = serverInfo(START_PORT);
const hostNs = io.of('/host');
const displayNs = io.of('/');

// ---------------------------------------------------------------------------
// Broadcasting. Every game has its own Socket.IO room, named after its code.
// Updates are coalesced so several changes in one tick send one update.
// ---------------------------------------------------------------------------
const broadcastQueued = new Set<GameSession>();
function broadcast(session: GameSession) {
  if (broadcastQueued.has(session)) return;
  broadcastQueued.add(session);
  setImmediate(() => {
    broadcastQueued.delete(session);
    displayNs.to(session.code).emit('state', publicState(session));
    hostNs.to(session.code).emit('hostState', hostState(session));
  });
}

function connected(ns: typeof hostNs, session: GameSession): number {
  return ns.adapter.rooms.get(session.code)?.size ?? 0;
}

function publicState(session: GameSession): PublicState {
  return toPublic(session.engine.state, connected(hostNs, session) > 0);
}

function hostState(session: GameSession): HostState {
  return toHost(session.engine.state, {
    code: session.code,
    undo: session.engine.undoInfo,
    connections: { hosts: connected(hostNs, session), displays: connected(displayNs, session) },
    network: gameLinks(server, session.code),
  });
}

const games = new GameManager({
  onChange: broadcast,
  onFx: (session, fx) => {
    displayNs.to(session.code).emit('fx', fx);
  },
});
const recovered = games.loadAll();

// ---------------------------------------------------------------------------
// Socket.IO
// ---------------------------------------------------------------------------
function sessionOf(socket: Socket): GameSession | undefined {
  return games.get(socket.handshake.auth?.game);
}

hostNs.use((socket, next) => {
  const session = sessionOf(socket);
  if (!session) return next(new Error('GAME_NOT_FOUND'));
  const result = session.checkPin(socket.handshake.address, socket.handshake.auth?.pin);
  if (result.ok) return next();
  next(new Error(result.error));
});

hostNs.on('connection', (socket) => {
  const session = sessionOf(socket);
  if (!session) return void socket.disconnect();
  void socket.join(session.code);
  socket.emit('hostState', hostState(session));
  broadcast(session);
  socket.on('action', (action: HostAction, ack?: (res: unknown) => void) => {
    const res = session.engine.dispatch(action);
    if (typeof ack === 'function') ack(res);
    // Undo info / connection counts may change even when the game didn't.
    if (res.ok) broadcast(session);
  });
  socket.on('disconnect', () => broadcast(session));
});

displayNs.use((socket, next) => {
  next(sessionOf(socket) ? undefined : new Error('GAME_NOT_FOUND'));
});

displayNs.on('connection', (socket) => {
  const session = sessionOf(socket);
  if (!session) return void socket.disconnect();
  void socket.join(session.code);
  socket.emit('state', publicState(session));
  broadcast(session);
  socket.on('disconnect', () => broadcast(session));
});

// ---------------------------------------------------------------------------
// HTTP API
// ---------------------------------------------------------------------------
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, games: games.all().length });
});

/** Home page info. The game code is only included when there is exactly one game. */
app.get('/api/join', async (_req, res) => {
  const all = games.all();
  res.set('Cache-Control', 'no-store');
  res.json({
    homeUrl: server.homeUrl,
    homeQr: await qrDataUrl(server.homeUrl),
    onlyGame: all.length === 1 ? all[0].code : null,
  });
});

/** Links and QR codes of one game. */
app.get('/api/join/:code', async (req, res) => {
  const session = games.get(req.params.code);
  res.set('Cache-Control', 'no-store');
  if (!session) {
    res.status(404).json({ ok: false, error: 'GAME_NOT_FOUND' });
    return;
  }
  const links = gameLinks(server, session.code);
  res.json({
    ...links,
    code: session.code,
    hostQr: await qrDataUrl(links.hostUrl),
    displayQr: await qrDataUrl(links.displayUrl),
  });
});

app.post('/api/games', (req, res) => {
  const result = games.create(req.body ?? {});
  if (!result.ok) {
    res.status(400).json({ ok: false, error: result.error });
    return;
  }
  const { session } = result;
  console.log(`🎄  New game ${session.code}${session.settings.familyName ? ` — ${session.settings.familyName}` : ''}`);
  res.status(201).json({ ok: true, code: session.code });
});

/** Finds the game in the URL and checks its PIN. The game is passed on in res.locals.session. */
function requirePin(req: Request, res: Response, next: NextFunction) {
  const session = games.get(req.params.code);
  if (!session) {
    res.status(404).json({ ok: false, error: 'GAME_NOT_FOUND' });
    return;
  }
  const result = session.checkPin(req.ip ?? 'unknown', req.get('x-host-pin'));
  if (!result.ok) {
    res.status(401).json({ ok: false, error: result.error });
    return;
  }
  res.locals.session = session;
  next();
}

app.delete('/api/games/:code', requirePin, (_req, res) => {
  const session = res.locals.session as GameSession;
  games.remove(session);
  for (const ns of [displayNs, hostNs]) {
    ns.to(session.code).emit('game:deleted');
    ns.in(session.code).disconnectSockets();
  }
  console.log(`🗑️   Game ${session.code} was deleted by its host`);
  res.json({ ok: true });
});

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.avif', '.bmp']);
const AUDIO_EXT = new Set(['.mp3', '.wav', '.ogg', '.oga', '.m4a', '.aac', '.webm', '.flac']);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    // The game code comes first so a deleted game's uploads can be found and removed.
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${parseGameCode(req.params.code)}-${newId()}${ext}`);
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

app.post('/api/games/:code/upload', requirePin, upload.single('file'), (req, res) => {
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
    server = serverInfo(port);
    void printBanner(server, games.all(), recovered, isProd ? 'production' : 'development');
    for (const session of games.all()) broadcast(session);
  });
}

function shutdown() {
  games.flushAll();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('exit', () => games.flushAll());

await attachFrontend();
listen(START_PORT, 15);
