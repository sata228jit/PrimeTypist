import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ScoreEntry {
  id?: string;
  wpm: number;
  accuracy: number;
  testType: string;
  durationSeconds: number;
  date: string;
  errors?: number;
}

interface StoredAccount {
  id: string;
  uniqueId?: string;
  name: string;
  age?: number;
  playerName: string;
  password?: string;
  passwordHash?: string;
  avatar: string;
  currentLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  wpm: number;
  accuracy: number;
  streak: number;
  totalPracticeTimeMinutes: number;
  lessonsCompleted: number;
  testsCompleted: number;
  gamesPlayed: number;
  apkDownloaded: boolean;
  topScores: ScoreEntry[];
  allScores: ScoreEntry[];
  createdAt: string;
  updatedAt: string;
}

// Persistent Storage setup
const DATA_DIR = path.resolve(__dirname, 'server_data');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'accounts.json');
const ROOMS_FILE = path.resolve(DATA_DIR, 'rooms.json');

function ensureDataStorage(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(ACCOUNTS_FILE)) {
      fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify([], null, 2), 'utf-8');
    }
    if (!fs.existsSync(ROOMS_FILE)) {
      fs.writeFileSync(ROOMS_FILE, JSON.stringify([], null, 2), 'utf-8');
    }
  } catch (err) {
    console.error('Error creating data storage directory:', err);
  }
}

const MAX_ACCOUNTS = 10000;
let accountsCache: StoredAccount[] | null = null;
let accountsWriteInFlight = false;
let accountsWritePending = false;

function flushAccountsQueue(): void {
  if (accountsWriteInFlight || !accountsWritePending) return;
  accountsWritePending = false;
  accountsWriteInFlight = true;
  const payload = JSON.stringify(accountsCache ?? []);
  const tempFile = `${ACCOUNTS_FILE}.tmp`;
  fs.promises
    .writeFile(tempFile, payload, 'utf-8')
    .then(() => fs.promises.rename(tempFile, ACCOUNTS_FILE))
    .catch((err) => {
      console.error('Error writing accounts to disk:', err);
    })
    .finally(() => {
      accountsWriteInFlight = false;
      if (accountsWritePending) {
        flushAccountsQueue();
      }
    });
}

function loadAccounts(): StoredAccount[] {
  if (accountsCache !== null) {
    return accountsCache;
  }
  ensureDataStorage();
  try {
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    accountsCache = Array.isArray(parsed) ? parsed : [];
    return accountsCache;
  } catch (err) {
    console.error('Error reading accounts from disk:', err);
    accountsCache = [];
    return accountsCache;
  }
}

function saveAccounts(accounts: StoredAccount[]): boolean {
  ensureDataStorage();
  accountsCache = accounts;
  accountsWritePending = true;
  flushAccountsQueue();
  return true;
}

function hashAccountPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyAccountPassword(account: StoredAccount, candidate: string): boolean {
  if (account.passwordHash) {
    const parts = account.passwordHash.split(':');
    if (parts.length !== 2) return false;
    const [salt, storedHex] = parts;
    if (!salt || !storedHex) return false;
    try {
      const derived = crypto.scryptSync(candidate, salt, 64);
      const storedBuf = Buffer.from(storedHex, 'hex');
      if (derived.length !== storedBuf.length) return false;
      return crypto.timingSafeEqual(derived, storedBuf);
    } catch {
      return false;
    }
  }
  if (account.password) {
    const a = Buffer.from(account.password, 'utf-8');
    const b = Buffer.from(candidate, 'utf-8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  return true;
}

function accountHasPassword(account: StoredAccount): boolean {
  return Boolean(account.passwordHash || account.password);
}

function sanitizeAccount(account: StoredAccount) {
  const { password: _pw, passwordHash: _pwh, ...safe } = account as StoredAccount & {
    phone?: string;
    normalizedPhone?: string;
  };
  delete safe.phone;
  delete safe.normalizedPhone;
  return {
    ...safe,
    hasPassword: accountHasPassword(account),
  };
}

// ----------------------------------------------------
// Authoritative Real-Time Multiplayer Rooms Registry
// ----------------------------------------------------
type ServerRoomRole = 'player' | 'enemy';
type ServerOpponentMode = 'auto' | 'players' | 'ai';

interface ServerCombatLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: ServerRoomRole;
  actionType: 'attack' | 'shield' | 'ultimate';
  amount: number;
  word: string;
  timestamp: number;
}

interface ServerParticipant {
  id: string;
  name: string;
  avatar: string;
  isHost: boolean;
  isBot?: boolean;
  role?: ServerRoomRole;
  targetWpm?: number;
  progress: number;
  typedChars: number;
  errors: number;
  currentWpm: number;
  accuracy: number;
  finished: boolean;
  finishTimeSeconds?: number;
  formatChoice?: 'normal' | 'game';
  gameChoice?: string;
  gameScore?: number;
  damageDealt?: number;
  finalResult?: {
    netWpm: number;
    rawWpm: number;
    accuracy: number;
    correctChars: number;
    errors: number;
    durationSeconds: number;
    gameScore?: number;
    gameName?: string;
    role?: ServerRoomRole;
  };
}

interface ServerLudoSeat {
  seatIndex: number;
  colorId: 'red' | 'green' | 'amber' | 'blue';
  colorIndex: 0 | 1 | 2 | 3;
  label: string;
  participantId: string;
  name: string;
  avatar: string;
  isBot: boolean;
  tokens: [number, number, number, number];
  captures: number;
  lossesToCapture: number;
  homesCount: number;
  rollsCount: number;
  sixesRolled: number;
}

interface ServerLudoLastEvent {
  id: string;
  seatIndex: number;
  actorName: string;
  kind: 'roll' | 'move' | 'capture' | 'home' | 'forfeit' | 'no_moves' | 'win' | 'start';
  dice?: number;
  tokenIdx?: number;
  fromStep?: number;
  toStep?: number;
  capturedCount?: number;
  message: string;
  timestamp: number;
}

interface ServerLudoState {
  playerCount: 2 | 3 | 4;
  variant: 'classic' | 'quick_start';
  safeStacksRule: boolean;
  difficulty: 'beginner' | 'intermediate' | 'advanced' | 'professional';
  seats: ServerLudoSeat[];
  currentSeatIdx: number;
  turnPhase: 'ROLL' | 'MOVE' | 'FINISHED';
  rolledDice: number;
  consecutiveSixes: number;
  turnNumber: number;
  winnerSeatIdx: number | null;
  actionSeq: number;
  lastEvent?: ServerLudoLastEvent;
}

interface ServerRoom {
  id: string;
  code: string;
  name: string;
  createdAt: number;
  hostId: string;
  hostName: string;
  paragraph: string;
  topicTitle?: string;
  venueType?: 'school' | 'college' | 'club' | 'coaching' | 'office' | 'open';
  organizationName?: string;
  minPassWpm?: number;
  minPassAccuracy?: number;
  durationSeconds: number;
  status: 'lobby' | 'countdown' | 'in_progress' | 'finished';
  testFormat: 'normal' | 'game';
  selectedGame?: string;
  opponentMode?: ServerOpponentMode;
  isPrivate?: boolean;
  maxPlayers?: number;
  participants: ServerParticipant[];
  countdownSeconds?: number;
  intervalSeconds?: number;
  roundsCount?: number;
  currentRound?: number;
  startTime?: number;
  teamHp?: {
    player: number;
    enemy: number;
    maxHp: number;
  };
  combatLog?: ServerCombatLogEntry[];
  winningSide?: ServerRoomRole | 'draw';
  ludoState?: ServerLudoState;
}

const DEFAULT_ROOM_PARAGRAPH =
  'Touch typing is not merely about pressing keys rapidly; it is an art of muscle memory, posture, and uninterrupted flow. When your fingers glide across the keyboard naturally, your thoughts translate directly into digital language without friction.';

const activeRoomsMap = new Map<string, ServerRoom>();
const processedActionIds = new Set<string>();

function generateServerRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'ROOM-';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function createServerAiBot(
  role: ServerRoomRole,
  tier: 'beginner' | 'skilled' | 'grandmaster',
  index: number
): ServerParticipant {
  const isEnemy = role === 'enemy';
  let name = isEnemy ? `AI Raider #${index}` : `AI Vanguard #${index}`;
  let targetWpm = 62;
  let avatar = isEnemy ? '😈' : '🛡️';

  if (tier === 'beginner') {
    name = isEnemy ? `AI Scout #${index}` : `AI Rookie #${index}`;
    targetWpm = 44;
    avatar = isEnemy ? '👾' : '🌱';
  } else if (tier === 'skilled') {
    name = isEnemy ? `AI Boss Hunter #${index}` : `AI Striker #${index}`;
    targetWpm = 68;
    avatar = isEnemy ? '😈' : '⚔️';
  } else {
    name = isEnemy ? `AI Cyber Overlord #${index}` : `AI Grandmaster #${index}`;
    targetWpm = 96;
    avatar = isEnemy ? '💀' : '🚀';
  }

  return {
    id: `bot_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name,
    avatar,
    isHost: false,
    isBot: true,
    role,
    targetWpm,
    progress: 0,
    typedChars: 0,
    errors: 0,
    currentWpm: 0,
    accuracy: Math.round(93 + Math.random() * 6),
    finished: false,
    damageDealt: 0,
  };
}

function pruneStaleRooms(): ServerRoom[] {
  const now = Date.now();
  for (const [id, room] of activeRoomsMap.entries()) {
    if (now - room.createdAt > 6 * 60 * 60 * 1000) {
      activeRoomsMap.delete(id);
    }
  }
  return Array.from(activeRoomsMap.values()).sort((a, b) => b.createdAt - a.createdAt);
}

function findRoomByCodeOrId(codeOrId: string): ServerRoom | undefined {
  const needle = (codeOrId || '').trim().toUpperCase();
  if (!needle) return undefined;
  if (activeRoomsMap.has(codeOrId)) return activeRoomsMap.get(codeOrId);
  for (const room of activeRoomsMap.values()) {
    if (room.code.toUpperCase() === needle || room.id === codeOrId) {
      return room;
    }
  }
  return undefined;
}

function sanitizeRoomConfig(room: ServerRoom): ServerRoom {
  const allowedVenues = ['school', 'college', 'club', 'coaching', 'office', 'open'] as const;
  const venue = allowedVenues.includes(room.venueType as any) ? room.venueType : undefined;
  return {
    ...room,
    name: String(room.name || 'Typing Room').trim().slice(0, 80) || 'Typing Room',
    topicTitle: room.topicTitle ? String(room.topicTitle).trim().slice(0, 100) : undefined,
    venueType: venue,
    organizationName: room.organizationName ? String(room.organizationName).trim().slice(0, 90) : undefined,
    minPassWpm:
      typeof room.minPassWpm === 'number'
        ? Math.max(0, Math.min(200, Math.round(room.minPassWpm)))
        : undefined,
    minPassAccuracy:
      typeof room.minPassAccuracy === 'number'
        ? Math.max(0, Math.min(100, Math.round(room.minPassAccuracy)))
        : undefined,
    paragraph: String(room.paragraph || DEFAULT_ROOM_PARAGRAPH).trim().slice(0, 15000) || DEFAULT_ROOM_PARAGRAPH,
    durationSeconds: Math.max(10, Math.min(3600, Math.round(Number(room.durationSeconds) || 60))),
    countdownSeconds: Math.max(0, Math.min(60, Math.round(Number(room.countdownSeconds ?? 3)))),
    intervalSeconds: Math.max(0, Math.min(300, Math.round(Number(room.intervalSeconds ?? 10)))),
    roundsCount: Math.max(1, Math.min(10, Math.round(Number(room.roundsCount ?? 1)))),
    currentRound: Math.max(1, Math.min(10, Math.round(Number(room.currentRound ?? 1)))),
  };
}

let persistRoomsTimer: ReturnType<typeof setTimeout> | null = null;
let roomsWriteInFlight = false;
let roomsWritePending = false;

function flushRoomsWrite(): void {
  if (roomsWriteInFlight || !roomsWritePending) return;
  roomsWritePending = false;
  roomsWriteInFlight = true;
  ensureDataStorage();
  const snapshot = pruneStaleRooms();
  const tempFile = `${ROOMS_FILE}.tmp`;
  fs.promises
    .writeFile(tempFile, JSON.stringify(snapshot), 'utf-8')
    .then(() => fs.promises.rename(tempFile, ROOMS_FILE))
    .catch((err) => {
      console.error('Error persisting rooms to disk:', err);
    })
    .finally(() => {
      roomsWriteInFlight = false;
      if (roomsWritePending) {
        flushRoomsWrite();
      }
    });
}

function persistRoomsSoon(): void {
  roomsWritePending = true;
  if (persistRoomsTimer) return;
  persistRoomsTimer = setTimeout(() => {
    persistRoomsTimer = null;
    flushRoomsWrite();
  }, 500);
}

function loadPersistedRooms(): void {
  ensureDataStorage();
  try {
    const raw = fs.readFileSync(ROOMS_FILE, 'utf-8');
    const list = JSON.parse(raw);
    if (Array.isArray(list)) {
      const now = Date.now();
      list.forEach((r: ServerRoom) => {
        if (r && r.id && r.code && now - (r.createdAt || 0) <= 6 * 60 * 60 * 1000) {
          activeRoomsMap.set(r.id, sanitizeRoomConfig(r));
        }
      });
    }
  } catch (err) {
    console.error('Error loading persisted rooms from disk:', err);
  }
}

async function startServer() {
  ensureDataStorage();
  loadPersistedRooms();

  const app = express();
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  // Baseline security headers (omitting X-Frame-Options so iframe preview works cleanly)
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Bounded in-memory rate limiter with periodic cleanup to prevent memory growth under traffic
  const RATE_LIMIT_MAX_KEYS = 10000;
  function createRateLimiter(maxRequests: number, windowMs: number) {
    const hits = new Map<string, { count: number; resetAt: number }>();
    const cleanupTimer = setInterval(() => {
      const now = Date.now();
      for (const [k, v] of hits.entries()) {
        if (now >= v.resetAt) hits.delete(k);
      }
    }, 60 * 1000);
    cleanupTimer.unref();

    return (req: Request, res: Response, next: () => void) => {
      const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      const key = forwarded || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      let entry = hits.get(key);
      if (!entry || now >= entry.resetAt) {
        if (!entry && hits.size >= RATE_LIMIT_MAX_KEYS) {
          const oldestKey = hits.keys().next().value;
          if (oldestKey !== undefined) hits.delete(oldestKey);
        }
        entry = { count: 0, resetAt: now + windowMs };
        hits.set(key, entry);
      }
      entry.count += 1;
      if (entry.count > maxRequests) {
        return res.status(429).json({
          success: false,
          message: 'Too many requests. Please wait a moment and try again.',
        });
      }
      next();
    };
  }

  const MAX_ACTIVE_ROOMS = 200;
  const MAX_WS_CONNECTIONS = 1000;
  const WS_MAX_BUFFERED_BYTES = 256 * 1024;
  const SAFE_ROOM_ID_RE = /^[A-Za-z0-9_-]{4,64}$/;
  const apiGlobalRateLimit = createRateLimiter(240, 60 * 1000);
  const accountRateLimit = createRateLimiter(20, 10 * 60 * 1000);
  const loginRateLimit = createRateLimiter(15, 10 * 60 * 1000);
  const lookupRateLimit = createRateLimiter(25, 10 * 60 * 1000);
  const scoreRateLimit = createRateLimiter(60, 5 * 60 * 1000);
  const roomCreateRateLimit = createRateLimiter(20, 5 * 60 * 1000);

  // Periodically clear expired rooms even during quiet periods
  const roomPruneTimer = setInterval(() => {
    pruneStaleRooms();
  }, 5 * 60 * 1000);
  roomPruneTimer.unref();

  app.use('/api', apiGlobalRateLimit);
  app.use(express.json({ limit: '100kb' }));

  // ----------------------------------------------------
  // Backend API Routes
  // ----------------------------------------------------

  // Health check
  app.get('/api/health', (req: Request, res: Response) => {
    const accounts = loadAccounts();
    res.json({
      status: 'ok',
      service: 'PrimeTypist Backend API',
      totalAccounts: accounts.length,
      serverTime: new Date().toISOString(),
    });
  });

  // Create or Update Account
  app.post('/api/account', accountRateLimit, (req: Request, res: Response) => {
    try {
      const {
        id,
        uniqueId,
        name,
        age,
        playerName,
        password,
        avatar,
        currentLevel,
        wpm,
        accuracy,
        streak,
        totalPracticeTimeMinutes,
        lessonsCompleted,
        testsCompleted,
        gamesPlayed,
        apkDownloaded,
      } = req.body || {};

      if (!name || typeof name !== 'string' || !name.trim() || name.trim().length > 80) {
        return res.status(400).json({ success: false, message: 'Please provide a valid name (1–80 characters).' });
      }

      if (password !== undefined && password !== null && String(password).trim() !== '') {
        const pwLen = String(password).trim().length;
        if (pwLen < 4 || pwLen > 128) {
          return res.status(400).json({
            success: false,
            message: 'Password must be between 4 and 128 characters.',
          });
        }
      }

      // Parse & clamp numeric inputs
      const rawAge = typeof age === 'number' ? age : (age ? parseInt(String(age), 10) : undefined);
      const parsedAge = rawAge !== undefined && Number.isFinite(rawAge) && rawAge >= 1 && rawAge <= 120 ? Math.round(rawAge) : undefined;
      const clampNum = (v: unknown, min: number, max: number) =>
        typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : undefined;
      const safeWpm = clampNum(wpm, 0, 350);
      const safeAcc = clampNum(accuracy, 0, 100);
      const safeStreak = clampNum(streak, 0, 3650);
      const safeMinutes = clampNum(totalPracticeTimeMinutes, 0, 500000);
      const safeLessons = clampNum(lessonsCompleted, 0, 100);
      const safeTests = clampNum(testsCompleted, 0, 100000);
      const safeGames = clampNum(gamesPlayed, 0, 100000);
      const safeAvatar = typeof avatar === 'string' && avatar.trim() ? avatar.trim().slice(0, 8) : undefined;
      const safeLevel =
        currentLevel === 'Beginner' || currentLevel === 'Intermediate' || currentLevel === 'Advanced'
          ? currentLevel
          : undefined;

      // Generate player name if empty
      let finalPlayerName = typeof playerName === 'string' ? playerName.trim().slice(0, 40) : '';
      if (!finalPlayerName) {
        const cleanName = name.trim().split(' ')[0].replace(/[^a-zA-Z0-9]/g, '');
        const randomNum = Math.floor(10 + Math.random() * 89);
        finalPlayerName = cleanName ? `${cleanName}_Typer_${randomNum}` : `Player_${randomNum}`;
      }

      const accounts = loadAccounts();
      const lowerPlayerName = finalPlayerName.toLowerCase();
      const cleanUniqueId = typeof uniqueId === 'string' && uniqueId.trim() ? uniqueId.trim().slice(0, 40) : undefined;
      const existingIndex = accounts.findIndex((a) => {
        if (typeof id === 'string' && id && a.id === id) return true;
        if (cleanUniqueId && a.uniqueId && a.uniqueId === cleanUniqueId) return true;
        return a.playerName.toLowerCase() === lowerPlayerName;
      });

      const now = new Date().toISOString();

      if (existingIndex !== -1) {
        // Update existing account
        const existing = accounts[existingIndex];

        // If existing account has a password, require matching password to update
        if (accountHasPassword(existing)) {
          if (!password || typeof password !== 'string' || !password.trim()) {
            return res.status(401).json({
              success: false,
              message: 'Password is required to update this protected account.',
            });
          }
          if (!verifyAccountPassword(existing, password.trim())) {
            return res.status(401).json({
              success: false,
              message: 'Incorrect password for this account.',
            });
          }
        } else if (!id || id !== existing.id) {
          // Do not allow random callers to claim or overwrite an existing unprotected account
          return res.status(403).json({
            success: false,
            message: 'An account with this player name already exists.',
          });
        }

        const nextPasswordHash =
          password && typeof password === 'string' && password.trim()
            ? hashAccountPassword(password.trim())
            : existing.passwordHash;

        const updated: StoredAccount = {
          ...existing,
          uniqueId: cleanUniqueId || existing.uniqueId,
          name: name.trim(),
          age: parsedAge !== undefined ? parsedAge : existing.age,
          playerName: finalPlayerName,
          password: undefined,
          passwordHash: nextPasswordHash,
          avatar: safeAvatar || existing.avatar || '⚡',
          currentLevel: safeLevel || existing.currentLevel || 'Beginner',
          wpm: safeWpm !== undefined ? Math.max(safeWpm, existing.wpm) : existing.wpm,
          accuracy: safeAcc !== undefined ? safeAcc : existing.accuracy,
          streak: safeStreak !== undefined ? safeStreak : existing.streak,
          totalPracticeTimeMinutes:
            safeMinutes !== undefined
              ? Math.max(safeMinutes, existing.totalPracticeTimeMinutes)
              : existing.totalPracticeTimeMinutes,
          lessonsCompleted:
            safeLessons !== undefined
              ? Math.max(safeLessons, existing.lessonsCompleted)
              : existing.lessonsCompleted,
          testsCompleted:
            safeTests !== undefined
              ? Math.max(safeTests, existing.testsCompleted)
              : existing.testsCompleted,
          gamesPlayed:
            safeGames !== undefined
              ? Math.max(safeGames, existing.gamesPlayed)
              : existing.gamesPlayed,
          apkDownloaded:
            typeof apkDownloaded === 'boolean'
              ? (apkDownloaded || existing.apkDownloaded)
              : existing.apkDownloaded,
          updatedAt: now,
        };

        accounts[existingIndex] = updated;
        saveAccounts(accounts);

        return res.json({
          success: true,
          isNew: false,
          message: 'Account updated successfully on backend',
          account: sanitizeAccount(updated),
        });
      } else {
        if (accounts.length >= MAX_ACCOUNTS) {
          return res.status(503).json({
            success: false,
            message: 'Account registration is temporarily full. Please try again later.',
          });
        }
        // Create new account (assign server-generated id)
        const newId = `user_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        const newPasswordHash =
          password && typeof password === 'string' && password.trim()
            ? hashAccountPassword(password.trim())
            : undefined;
        const newAccount: StoredAccount = {
          id: newId,
          uniqueId: cleanUniqueId,
          name: name.trim(),
          age: parsedAge,
          playerName: finalPlayerName,
          passwordHash: newPasswordHash,
          avatar: safeAvatar || '⚡',
          currentLevel: safeLevel || 'Beginner',
          wpm: safeWpm ?? 0,
          accuracy: safeAcc ?? 100,
          streak: safeStreak ?? 1,
          totalPracticeTimeMinutes: safeMinutes ?? 0,
          lessonsCompleted: safeLessons ?? 0,
          testsCompleted: safeTests ?? 0,
          gamesPlayed: safeGames ?? 0,
          apkDownloaded: Boolean(apkDownloaded),
          topScores: [],
          allScores: [],
          createdAt: now,
          updatedAt: now,
        };

        accounts.push(newAccount);
        saveAccounts(accounts);

        return res.json({
          success: true,
          isNew: true,
          message: 'Account created and saved to backend database',
          account: sanitizeAccount(newAccount),
        });
      }
    } catch {
      return res.status(500).json({ success: false, message: 'Could not save account right now.' });
    }
  });

  // Lookup Account existence (returns only non-sensitive public summary)
  app.get('/api/account/lookup', lookupRateLimit, (req: Request, res: Response) => {
    try {
      const playerQuery = typeof req.query.playerName === 'string' ? req.query.playerName.trim().slice(0, 40) : '';
      const uniqueIdQuery = typeof req.query.uniqueId === 'string' ? req.query.uniqueId.trim().slice(0, 40) : '';

      if (!playerQuery && !uniqueIdQuery) {
        return res.status(400).json({ found: false, message: 'Player Name or Unique ID query required' });
      }

      const accounts = loadAccounts();
      const match = accounts.find((a) => {
        if (uniqueIdQuery && a.uniqueId === uniqueIdQuery) return true;
        if (playerQuery && a.playerName.toLowerCase() === playerQuery.toLowerCase()) return true;
        return false;
      });

      if (match) {
        return res.json({
          found: true,
          account: {
            playerName: match.playerName,
            avatar: match.avatar,
            hasPassword: accountHasPassword(match),
          },
        });
      }

      return res.json({
        found: false,
        message: 'No account found matching this player name or unique ID.',
      });
    } catch {
      return res.status(500).json({ found: false, message: 'Could not check account right now.' });
    }
  });

  // Login with Player Name (or Unique ID) and Password
  app.post('/api/account/login', loginRateLimit, (req: Request, res: Response) => {
    try {
      const { playerName, uniqueId, password } = req.body || {};
      const cleanName = typeof playerName === 'string' ? playerName.trim().slice(0, 40) : '';
      const cleanUid = typeof uniqueId === 'string' ? uniqueId.trim().slice(0, 40) : '';

      if (!cleanName && !cleanUid) {
        return res.status(400).json({ success: false, message: 'Player name or unique ID is required' });
      }

      if (!password || typeof password !== 'string' || !password.trim() || password.trim().length > 128) {
        return res.status(400).json({ success: false, message: 'Password is required' });
      }

      const accounts = loadAccounts();
      const match = accounts.find((a) => {
        if (cleanUid && a.uniqueId === cleanUid) return true;
        if (cleanName && a.playerName.toLowerCase() === cleanName.toLowerCase()) return true;
        return false;
      });

      if (!match || !accountHasPassword(match)) {
        return res.status(401).json({
          success: false,
          message: 'Incorrect player name or password.',
        });
      }

      if (!verifyAccountPassword(match, password.trim())) {
        return res.status(401).json({
          success: false,
          message: 'Incorrect player name or password.',
        });
      }

      // Automatically migrate legacy plaintext password to scrypt hash
      if (match.password && !match.passwordHash) {
        match.passwordHash = hashAccountPassword(password.trim());
        match.password = undefined;
        saveAccounts(accounts);
      }

      return res.json({
        success: true,
        message: 'Login successful',
        account: sanitizeAccount(match),
      });
    } catch {
      return res.status(500).json({ success: false, message: 'Server error during login.' });
    }
  });

  // Store Test / Game Score to Account (strict bounds validation)
  app.post('/api/account/score', scoreRateLimit, (req: Request, res: Response) => {
    try {
      const { userId, score } = req.body || {};

      if (!score || typeof score.wpm !== 'number' || !Number.isFinite(score.wpm)) {
        return res.status(400).json({ success: false, message: 'Valid score object required' });
      }

      const safeWpm = Math.max(0, Math.min(350, Math.round(score.wpm)));
      const rawAcc = typeof score.accuracy === 'number' && Number.isFinite(score.accuracy) ? score.accuracy : 100;
      const safeAcc = Math.max(0, Math.min(100, Math.round(rawAcc)));
      const rawDur = typeof score.durationSeconds === 'number' && Number.isFinite(score.durationSeconds) ? score.durationSeconds : 60;
      const safeDur = Math.max(1, Math.min(7200, Math.round(rawDur)));
      const rawErr = typeof score.errors === 'number' && Number.isFinite(score.errors) ? score.errors : 0;
      const safeErr = Math.max(0, Math.min(50000, Math.round(rawErr)));

      const accounts = loadAccounts();
      const accountIndex = accounts.findIndex((a) => typeof userId === 'string' && userId && a.id === userId);

      const scoreEntry: ScoreEntry = {
        id: typeof score.id === 'string' ? score.id.slice(0, 64) : `sc_${Date.now()}`,
        wpm: safeWpm,
        accuracy: safeAcc,
        testType: typeof score.testType === 'string' ? score.testType.trim().slice(0, 80) || 'Typing Drill' : 'Typing Drill',
        durationSeconds: safeDur,
        date: typeof score.date === 'string' ? score.date.trim().slice(0, 40) : new Date().toLocaleDateString(),
        errors: safeErr,
      };

      if (accountIndex !== -1) {
        const account = accounts[accountIndex];
        if (!account.allScores) account.allScores = [];
        account.allScores.unshift(scoreEntry);
        if (account.allScores.length > 50) {
          account.allScores = account.allScores.slice(0, 50);
        }

        const sorted = [...account.allScores].sort((a, b) => b.wpm - a.wpm);
        account.topScores = sorted.slice(0, 3);

        account.testsCompleted = (account.testsCompleted || 0) + 1;
        account.wpm = Math.round(account.wpm === 0 ? safeWpm : (account.wpm + safeWpm) / 2);
        account.accuracy = Math.round(account.accuracy === 100 ? safeAcc : (account.accuracy + safeAcc) / 2);
        account.updatedAt = new Date().toISOString();

        accounts[accountIndex] = account;
        saveAccounts(accounts);

        return res.json({
          success: true,
          topScores: account.topScores,
          account: sanitizeAccount(account),
        });
      } else {
        return res.json({
          success: true,
          guestRecorded: true,
          topScores: [scoreEntry],
        });
      }
    } catch {
      return res.status(500).json({ success: false, message: 'Could not save score right now.' });
    }
  });

  // Top Players Leaderboard (public non-sensitive fields only)
  app.get('/api/leaderboard', (_req: Request, res: Response) => {
    try {
      const accounts = loadAccounts();
      const leaderboard = accounts
        .map((a) => ({
          playerName: a.playerName,
          avatar: a.avatar,
          wpm: a.wpm,
          accuracy: a.accuracy,
          testsCompleted: a.testsCompleted,
          topScores: (a.topScores || []).slice(0, 3),
        }))
        .sort((a, b) => b.wpm - a.wpm)
        .slice(0, 10);

      res.json({ success: true, leaderboard });
    } catch {
      res.status(500).json({ success: false, message: 'Could not load leaderboard.' });
    }
  });

  // ----------------------------------------------------
  // Official Android APK & Desktop Suite Download Routes
  // ----------------------------------------------------
  app.get(['/api/download/apk', '/TypePro-v2.0.4.apk'], (_req: Request, res: Response) => {
    const apkPath = path.resolve(__dirname, 'public', 'TypePro-v2.0.4.apk');
    if (fs.existsSync(apkPath)) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', 'attachment; filename="PrimeTypist-v2.0.4.apk"');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.sendFile(apkPath);
    }
    return res.status(404).json({ success: false, message: 'APK package not found' });
  });

  // Desktop Suite Package (.zip) for Windows / Mac / Linux / Emulators
  app.get(['/api/download/desktop', '/TypePro-Desktop-Suite-v2.0.4.zip'], (_req: Request, res: Response) => {
    const zipPath = path.resolve(__dirname, 'public', 'TypePro-Desktop-Suite-v2.0.4.zip');
    if (fs.existsSync(zipPath)) {
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="PrimeTypist-Desktop-Suite-v2.0.4.zip"');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.sendFile(zipPath);
    }
    return res.status(404).json({ success: false, message: 'Desktop suite package not found' });
  });

  // Direct Windows Standalone App Launcher (.bat)
  app.get(['/api/download/windows-launcher', '/TypePro-Windows-App.bat'], (_req: Request, res: Response) => {
    const batPath = path.resolve(__dirname, 'public', 'TypePro-Windows-App.bat');
    if (fs.existsSync(batPath)) {
      res.setHeader('Content-Type', 'application/x-bat');
      res.setHeader('Content-Disposition', 'attachment; filename="PrimeTypist-Windows-App.bat"');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.sendFile(batPath);
    }
    return res.status(404).json({ success: false, message: 'Windows launcher not found' });
  });

  // Direct Standalone Offline Master App (.html)
  app.get(['/api/download/offline-html', '/TypePro-Offline-Master.html'], (_req: Request, res: Response) => {
    const htmlPath = path.resolve(__dirname, 'public', 'TypePro-Offline-Master.html');
    if (fs.existsSync(htmlPath)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="PrimeTypist-Offline-Master.html"');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.sendFile(htmlPath);
    }
    return res.status(404).json({ success: false, message: 'Offline master app not found' });
  });

  // ----------------------------------------------------
  // Google AdSense & Partner Ad Networks Config, /ads.txt & Integration Status
  // ----------------------------------------------------
  type AdNetworkId =
    | 'hilltopads'
    | 'adsterra'
    | 'monetag'
    | 'propellerads'
    | 'evadav'
    | 'exoclick';

  interface PartnerAdNetworkConfig {
    id: AdNetworkId;
    name: string;
    configured: boolean;
    scriptUrl: string;
    bannerScriptUrl?: string;
    zoneId: string;
    containerId?: string;
    verificationMetaName: string;
    verificationContent: string;
  }

  function isDisallowedAdHost(hostname: string): boolean {
    const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (!h || !h.includes('.') || h === 'localhost' || h === '::1') return true;
    if (h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
    if (h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) return true;
    const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const a = Number(ipv4[1]);
      const b = Number(ipv4[2]);
      if (a === 0 || a === 10 || a === 127) return true;
      if (a === 169 && b === 254) return true;
      if (a === 192 && b === 168) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
    }
    return false;
  }

  function sanitizeHttpsScriptUrl(raw?: string): string {
    if (!raw) return '';
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 512) return '';
    if (/[\s"'<>`\\\u0000-\u001f\u007f]/.test(trimmed)) return '';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') return '';
      if (parsed.username || parsed.password) return '';
      if (isDisallowedAdHost(parsed.hostname)) return '';
      return parsed.toString();
    } catch {
      return '';
    }
  }

  function sanitizeSafeToken(raw: string | undefined, pattern: RegExp): string {
    if (!raw) return '';
    const trimmed = raw.trim();
    return pattern.test(trimmed) ? trimmed : '';
  }

  function escapeHtmlAttr(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  const SAFE_ZONE_RE = /^[A-Za-z0-9_-]{3,64}$/;
  const SAFE_EXOCLICK_ZONE_RE = /^\d{4,16}$/;
  const SAFE_CONTAINER_RE = /^[A-Za-z0-9_-]{3,100}$/;
  const SAFE_META_NAME_RE = /^[A-Za-z0-9_.:-]{2,80}$/;
  const SAFE_META_CONTENT_RE = /^[A-Za-z0-9_.=:/+-]{2,200}$/;

  function buildPartnerNetwork(input: {
    id: AdNetworkId;
    name: string;
    scriptUrl?: string;
    bannerScriptUrl?: string;
    zoneId?: string;
    zonePattern?: RegExp;
    containerId?: string;
    verificationMetaName?: string;
    verificationContent?: string;
    defaultScriptUrlWhenZoneSet?: string;
  }): PartnerAdNetworkConfig {
    const zoneId = sanitizeSafeToken(input.zoneId, input.zonePattern || SAFE_ZONE_RE);
    const scriptUrl =
      sanitizeHttpsScriptUrl(input.scriptUrl) ||
      (zoneId && input.defaultScriptUrlWhenZoneSet
        ? sanitizeHttpsScriptUrl(input.defaultScriptUrlWhenZoneSet)
        : '');
    const bannerScriptUrl = sanitizeHttpsScriptUrl(input.bannerScriptUrl);
    const containerId = sanitizeSafeToken(input.containerId, SAFE_CONTAINER_RE);
    const rawMetaName = sanitizeSafeToken(input.verificationMetaName, SAFE_META_NAME_RE);
    const rawMetaContent = sanitizeSafeToken(input.verificationContent, SAFE_META_CONTENT_RE);
    const hasMeta = Boolean(rawMetaName && rawMetaContent);
    const configured = Boolean(
      scriptUrl || bannerScriptUrl || (input.id === 'exoclick' && zoneId) || hasMeta
    );
    return {
      id: input.id,
      name: input.name,
      configured,
      scriptUrl,
      ...(bannerScriptUrl ? { bannerScriptUrl } : {}),
      zoneId,
      ...(containerId ? { containerId } : {}),
      verificationMetaName: hasMeta ? rawMetaName : '',
      verificationContent: hasMeta ? rawMetaContent : '',
    };
  }

  function getValidatedPartnerAdNetworks(): Record<AdNetworkId, PartnerAdNetworkConfig> {
    return {
      hilltopads: buildPartnerNetwork({
        id: 'hilltopads',
        name: 'HilltopAds',
        scriptUrl: process.env.HILLTOPADS_SCRIPT_URL,
        zoneId: process.env.HILLTOPADS_ZONE_ID,
        verificationMetaName: process.env.HILLTOPADS_VERIFICATION_META,
        verificationContent: process.env.HILLTOPADS_VERIFICATION_CONTENT,
      }),
      adsterra: buildPartnerNetwork({
        id: 'adsterra',
        name: 'Adsterra',
        scriptUrl: process.env.ADSTERRA_SCRIPT_URL,
        bannerScriptUrl: process.env.ADSTERRA_BANNER_SCRIPT_URL,
        containerId: process.env.ADSTERRA_CONTAINER_ID,
        verificationMetaName: process.env.ADSTERRA_VERIFICATION_META,
        verificationContent: process.env.ADSTERRA_VERIFICATION_CONTENT,
      }),
      monetag: buildPartnerNetwork({
        id: 'monetag',
        name: 'Monetag',
        scriptUrl: process.env.MONETAG_SCRIPT_URL,
        zoneId: process.env.MONETAG_ZONE_ID,
        verificationMetaName: process.env.MONETAG_VERIFICATION_META,
        verificationContent: process.env.MONETAG_VERIFICATION_CONTENT,
      }),
      propellerads: buildPartnerNetwork({
        id: 'propellerads',
        name: 'PropellerAds',
        scriptUrl: process.env.PROPELLERADS_SCRIPT_URL,
        zoneId: process.env.PROPELLERADS_ZONE_ID,
        verificationMetaName: process.env.PROPELLERADS_VERIFICATION_META,
        verificationContent: process.env.PROPELLERADS_VERIFICATION_CONTENT,
      }),
      evadav: buildPartnerNetwork({
        id: 'evadav',
        name: 'EvaDav',
        scriptUrl: process.env.EVADAV_SCRIPT_URL,
        zoneId: process.env.EVADAV_ZONE_ID,
        verificationMetaName: process.env.EVADAV_VERIFICATION_META,
        verificationContent: process.env.EVADAV_VERIFICATION_CONTENT,
      }),
      exoclick: buildPartnerNetwork({
        id: 'exoclick',
        name: 'ExoClick',
        scriptUrl: process.env.EXOCLICK_SCRIPT_URL,
        zoneId: process.env.EXOCLICK_ZONE_ID,
        zonePattern: SAFE_EXOCLICK_ZONE_RE,
        verificationMetaName: process.env.EXOCLICK_VERIFICATION_META,
        verificationContent: process.env.EXOCLICK_VERIFICATION_CONTENT,
        defaultScriptUrlWhenZoneSet: 'https://a.magsrv.com/ad-provider.js',
      }),
    };
  }

  function getValidatedAdsenseConfig() {
    const rawClient = (
      process.env.GOOGLE_ADSENSE_CLIENT_ID ||
      process.env.VITE_GOOGLE_ADSENSE_CLIENT_ID ||
      ''
    ).trim();
    const clientId = /^ca-pub-\d{10,20}$/.test(rawClient) ? rawClient : '';

    const rawBanner = (
      process.env.GOOGLE_ADSENSE_SLOT_BANNER ||
      process.env.VITE_GOOGLE_ADSENSE_SLOT_BANNER ||
      ''
    ).trim();
    const bannerSlot = /^\d{6,16}$/.test(rawBanner) ? rawBanner : '';

    const rawRect = (
      process.env.GOOGLE_ADSENSE_SLOT_RECTANGLE ||
      process.env.VITE_GOOGLE_ADSENSE_SLOT_RECTANGLE ||
      ''
    ).trim();
    const rectangleSlot = /^\d{6,16}$/.test(rawRect) ? rawRect : '';

    const rawPub = (process.env.ADSENSE_PUBLISHER_ID || '').trim();
    const derivedPub = clientId ? clientId.replace(/^ca-/, '') : '';
    const publisherId = /^pub-\d{10,20}$/.test(rawPub) ? rawPub : derivedPub;

    return {
      adsConfigured: Boolean(clientId),
      clientId,
      slots: {
        banner: bannerSlot,
        rectangle: rectangleSlot,
      },
      publisherId,
      adsTxtReady: Boolean(publisherId),
    };
  }

  app.get('/api/monetization/config', (_req: Request, res: Response) => {
    const cfg = getValidatedAdsenseConfig();
    const networks = getValidatedPartnerAdNetworks();
    const anyPartnerConfigured = Object.values(networks).some((n) => n.configured);
    res.json({
      success: true,
      adsConfigured: cfg.adsConfigured || anyPartnerConfigured,
      clientId: cfg.clientId,
      slots: cfg.slots,
      adsTxtReady: cfg.adsTxtReady,
      adsTxtPath: '/ads.txt',
      networks,
    });
  });

  app.get('/ads.txt', (_req: Request, res: Response) => {
    const cfg = getValidatedAdsenseConfig();
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    if (!cfg.publisherId) {
      return res
        .status(404)
        .send('# Google AdSense publisher ID is not configured on this server yet.\n');
    }
    return res.send(`google.com, ${cfg.publisherId}, DIRECT, f08c47fec0942fa0\n`);
  });

  // Ad network verification file handler (.html and .txt)
  app.get(/^\/[a-f0-9]{16,64}\.html$/, (req: Request, res: Response) => {
    const filename = path.basename(req.path);
    const filePath = path.resolve(__dirname, 'public', filename);
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.sendFile(filePath);
    }
    return res.status(404).send('Verification file not found');
  });

  app.get(/^\/[a-f0-9]{16,64}\.txt$/, (req: Request, res: Response) => {
    const filename = path.basename(req.path);
    const filePath = path.resolve(__dirname, 'public', filename);
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.sendFile(filePath);
    }
    return res.status(404).send('Verification file not found');
  });

  app.get('/api/integrations/status', async (_req: Request, res: Response) => {
    const adCfg = getValidatedAdsenseConfig();
    const networks = getValidatedPartnerAdNetworks();
    res.json({
      success: true,
      ads: {
        adsenseConfigured: adCfg.adsConfigured,
        bannerSlotConfigured: Boolean(adCfg.slots.banner),
        rectangleSlotConfigured: Boolean(adCfg.slots.rectangle),
        adsTxtReady: adCfg.adsTxtReady,
        partnerNetworks: {
          hilltopads: networks.hilltopads.configured,
          adsterra: networks.adsterra.configured,
          monetag: networks.monetag.configured,
          propellerads: networks.propellerads.configured,
          evadav: networks.evadav.configured,
          exoclick: networks.exoclick.configured,
        },
      },
    });
  });

  // ----------------------------------------------------
  // Real-Time WebSocket Hub (/ws/rooms) + REST Endpoints
  // ----------------------------------------------------
  interface ConnectedSocketMeta {
    clientId: string;
    ws: WebSocket;
    roomId: string | null;
    participantId: string | null;
    playerName: string;
    msgCount: number;
    msgResetAt: number;
    isAlive: boolean;
  }

  const connectedClients = new Map<string, ConnectedSocketMeta>();
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws/rooms',
    maxPayload: 64 * 1024,
  });

  function sendEncoded(ws: WebSocket, encoded: string): void {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (ws.bufferedAmount > WS_MAX_BUFFERED_BYTES) return;
    try {
      ws.send(encoded);
    } catch {
      // Socket closed mid-send
    }
  }

  function safeSend(ws: WebSocket, payload: unknown): void {
    if (ws.readyState !== WebSocket.OPEN) return;
    sendEncoded(ws, JSON.stringify(payload));
  }

  function broadcastAll(payload: unknown): void {
    if (connectedClients.size === 0) return;
    const encoded = JSON.stringify(payload);
    for (const client of connectedClients.values()) {
      sendEncoded(client.ws, encoded);
    }
  }

  function broadcastRoom(roomId: string, payload: unknown): void {
    if (connectedClients.size === 0) return;
    const encoded = JSON.stringify(payload);
    for (const client of connectedClients.values()) {
      if (client.roomId === roomId) {
        sendEncoded(client.ws, encoded);
      }
    }
  }

  function getPublicRooms(): ServerRoom[] {
    return pruneStaleRooms().filter((r) => !r.isPrivate);
  }

  // Coalesce high-frequency list/presence broadcasts to prevent O(N^2) storms
  let roomsBroadcastTimer: ReturnType<typeof setTimeout> | null = null;
  function broadcastRoomsSnapshot(): void {
    if (roomsBroadcastTimer) return;
    roomsBroadcastTimer = setTimeout(() => {
      roomsBroadcastTimer = null;
      const rooms = getPublicRooms();
      broadcastAll({
        type: 'rooms:list',
        rooms,
        onlineCount: Math.max(1, connectedClients.size),
      });
    }, 250);
  }

  let presenceBroadcastTimer: ReturnType<typeof setTimeout> | null = null;
  function broadcastPresenceUpdate(): void {
    if (presenceBroadcastTimer) return;
    presenceBroadcastTimer = setTimeout(() => {
      presenceBroadcastTimer = null;
      broadcastAll({
        type: 'presence:update',
        onlineCount: connectedClients.size,
      });
    }, 300);
  }

  // Heartbeat to drop dead/disconnected sockets automatically
  const wsHeartbeatTimer = setInterval(() => {
    for (const [cid, client] of connectedClients.entries()) {
      if (!client.isAlive) {
        connectedClients.delete(cid);
        try {
          client.ws.terminate();
        } catch {
          // ignore
        }
        continue;
      }
      client.isAlive = false;
      try {
        client.ws.ping();
      } catch {
        connectedClients.delete(cid);
      }
    }
  }, 30 * 1000);
  wsHeartbeatTimer.unref();

  function applyCombatActionToRoom(
    room: ServerRoom,
    action: {
      actionId?: string;
      actorId: string;
      actorName: string;
      actorRole: ServerRoomRole;
      actionType: 'attack' | 'shield' | 'ultimate';
      amount: number;
      word: string;
      wpm?: number;
      accuracy?: number;
      score?: number;
    }
  ): ServerRoom {
    if (action.actionId) {
      if (processedActionIds.has(action.actionId)) {
        return room;
      }
      processedActionIds.add(action.actionId);
      if (processedActionIds.size > 2000) {
        const firstKey = processedActionIds.values().next().value;
        if (firstKey) processedActionIds.delete(firstKey);
      }
    }

    const rawAmount = Number(action.amount);
    const safeAmount = Number.isFinite(rawAmount) ? Math.max(0, Math.min(250, Math.round(rawAmount))) : 0;
    const rawMaxHp = room.teamHp?.maxHp || 1000;
    const maxHp = Math.max(100, Math.min(50000, Math.round(rawMaxHp)));
    let playerHp = room.teamHp?.player ?? maxHp;
    let enemyHp = room.teamHp?.enemy ?? maxHp;

    if (action.actionType === 'shield') {
      if (action.actorRole === 'player') {
        playerHp = Math.min(maxHp, playerHp + safeAmount);
      } else {
        enemyHp = Math.min(maxHp, enemyHp + safeAmount);
      }
    } else {
      if (action.actorRole === 'player') {
        enemyHp = Math.max(0, enemyHp - safeAmount);
      } else {
        playerHp = Math.min(maxHp, Math.max(0, playerHp - safeAmount));
      }
    }

    const entry: ServerCombatLogEntry = {
      id: action.actionId || `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actorId: action.actorId,
      actorName: action.actorName,
      actorRole: action.actorRole,
      actionType: action.actionType,
      amount: safeAmount,
      word: action.word,
      timestamp: Date.now(),
    };

    const updatedParticipants = room.participants.map((p) => {
      if (p.id !== action.actorId) return p;
      const nextDamage =
        (p.damageDealt || 0) + (action.actionType === 'shield' ? 0 : safeAmount);
      return {
        ...p,
        damageDealt: nextDamage,
        currentWpm: typeof action.wpm === 'number' ? action.wpm : p.currentWpm,
        accuracy: typeof action.accuracy === 'number' ? action.accuracy : p.accuracy,
        gameScore:
          typeof action.score === 'number'
            ? action.score
            : (p.gameScore || 0) + safeAmount * 5,
        progress: Math.min(
          100,
          Math.round(
            ((maxHp - (action.actorRole === 'player' ? enemyHp : playerHp)) / maxHp) * 100
          )
        ),
      };
    });

    let winningSide = room.winningSide;
    if (!winningSide) {
      if (enemyHp <= 0) winningSide = 'player';
      else if (playerHp <= 0) winningSide = 'enemy';
    }

    const nextLog = [entry, ...(room.combatLog || [])].slice(0, 14);
    const updated: ServerRoom = {
      ...room,
      participants: updatedParticipants,
      teamHp: { player: playerHp, enemy: enemyHp, maxHp },
      combatLog: nextLog,
      winningSide,
    };

    activeRoomsMap.set(updated.id, updated);
    return updated;
  }

  wss.on('connection', (ws: WebSocket) => {
    if (connectedClients.size >= MAX_WS_CONNECTIONS) {
      try {
        ws.close(1013, 'Server busy. Please try again shortly.');
      } catch {
        // ignore
      }
      return;
    }

    const clientId = `ws_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const meta: ConnectedSocketMeta = {
      clientId,
      ws,
      roomId: null,
      participantId: null,
      playerName: 'Typist',
      msgCount: 0,
      msgResetAt: Date.now() + 5000,
      isAlive: true,
    };
    connectedClients.set(clientId, meta);

    ws.on('pong', () => {
      meta.isAlive = true;
    });
    ws.on('error', () => {
      connectedClients.delete(clientId);
    });

    safeSend(ws, {
      type: 'rooms:init',
      clientId,
      rooms: getPublicRooms(),
      onlineCount: connectedClients.size,
    });
    broadcastPresenceUpdate();

    ws.on('message', (rawData) => {
      try {
        const now = Date.now();
        if (now >= meta.msgResetAt) {
          meta.msgCount = 0;
          meta.msgResetAt = now + 5000;
        }
        meta.msgCount += 1;
        if (meta.msgCount > 30) {
          return;
        }

        const msg = JSON.parse(String(rawData));
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'room:subscribe' && msg.roomId) {
          const rid = String(msg.roomId).slice(0, 64);
          if (!SAFE_ROOM_ID_RE.test(rid)) return;
          meta.roomId = rid;
          if (msg.participantId) meta.participantId = String(msg.participantId).slice(0, 64);
          if (msg.playerName) meta.playerName = String(msg.playerName).slice(0, 40);
          const room = activeRoomsMap.get(meta.roomId);
          if (room) {
            safeSend(ws, { type: 'room:updated', room });
          }
        } else if (msg.type === 'room:unsubscribe') {
          meta.roomId = null;
        } else if (msg.type === 'room:sync' && msg.room && typeof msg.room.id === 'string') {
          if (!SAFE_ROOM_ID_RE.test(msg.room.id)) return;
          const incoming: ServerRoom = sanitizeRoomConfig(msg.room);
          if (Array.isArray(incoming.participants) && incoming.participants.length > 24) return;
          const existing = activeRoomsMap.get(incoming.id);
          if (existing) {
            if (existing.hostId && incoming.hostId !== existing.hostId) return;
          } else {
            pruneStaleRooms();
            if (activeRoomsMap.size >= MAX_ACTIVE_ROOMS) return;
          }
          activeRoomsMap.set(incoming.id, incoming);
          meta.roomId = incoming.id;
          persistRoomsSoon();
          broadcastRoom(incoming.id, { type: 'room:updated', room: incoming });
          broadcastRoomsSnapshot();
        } else if (msg.type === 'room:combat_action' && msg.roomId && msg.action) {
          const room = activeRoomsMap.get(String(msg.roomId));
          if (!room) return;
          const updated = applyCombatActionToRoom(room, msg.action);
          broadcastRoom(updated.id, { type: 'room:updated', room: updated });
        } else if (msg.type === 'ludo:action' && msg.roomId && msg.action) {
          const result = processServerLudoAction(String(msg.roomId), msg.action);
          if (result.ok && result.room) {
            broadcastRoom(result.room.id, { type: 'room:updated', room: result.room });
          } else if (result.error) {
            safeSend(ws, { type: 'ludo:error', message: result.error });
          }
        }
      } catch {
        // Ignore malformed socket frames
      }
    });

    ws.on('close', () => {
      connectedClients.delete(clientId);
      broadcastPresenceUpdate();
    });
  });

  // GET /api/rooms — List public active player rooms & online player count
  app.get('/api/rooms', (_req: Request, res: Response) => {
    const rooms = getPublicRooms();
    res.json({
      success: true,
      onlineCount: Math.max(1, connectedClients.size),
      rooms,
    });
  });

  // GET /api/rooms/:codeOrId — Fetch a single room by invite code or ID
  app.get('/api/rooms/:codeOrId', (req: Request, res: Response) => {
    const room = findRoomByCodeOrId(String(req.params.codeOrId || '').slice(0, 64));
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }
    return res.json({ success: true, room });
  });

  // POST /api/rooms/create — Create an authoritative multiplayer room
  app.post('/api/rooms/create', roomCreateRateLimit, (req: Request, res: Response) => {
    try {
      pruneStaleRooms();
      if (activeRoomsMap.size >= MAX_ACTIVE_ROOMS) {
        return res.status(429).json({
          success: false,
          message: 'Maximum active rooms reached. Please try again shortly.',
        });
      }
      const {
        name,
        hostName,
        hostAvatar,
        hostRole = 'player',
        paragraph,
        topicTitle,
        venueType,
        organizationName,
        minPassWpm,
        minPassAccuracy,
        durationSeconds = 60,
        countdownSeconds = 3,
        intervalSeconds = 10,
        roundsCount = 1,
        testFormat = 'game',
        selectedGame = 'arena_clash',
        opponentMode = 'auto',
        isPrivate = false,
      } = req.body || {};

      const isSpeedCompetition = testFormat === 'normal';
      const roomId = `room_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const code = generateServerRoomCode();
      const hostId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const role: ServerRoomRole = isSpeedCompetition ? 'player' : hostRole === 'enemy' ? 'enemy' : 'player';
      const mode: ServerOpponentMode =
        opponentMode === 'players' || opponentMode === 'ai' ? opponentMode : isSpeedCompetition ? 'players' : 'auto';

      const cleanHostName = String(hostName || (isSpeedCompetition ? 'Organizer' : 'Host Typist')).trim().slice(0, 40) || 'Host Typist';

      const hostParticipant: ServerParticipant = {
        id: hostId,
        name: cleanHostName,
        avatar: hostAvatar || (isSpeedCompetition ? '🎓' : role === 'enemy' ? '😈' : '⚡'),
        isHost: true,
        isBot: false,
        role,
        progress: 0,
        typedChars: 0,
        errors: 0,
        currentWpm: 0,
        accuracy: 100,
        finished: false,
        formatChoice: isSpeedCompetition ? 'normal' : 'game',
        gameChoice: isSpeedCompetition ? undefined : selectedGame,
        damageDealt: 0,
      };

      const participants: ServerParticipant[] = [hostParticipant];

      if (mode === 'ai' || mode === 'auto') {
        if (isSpeedCompetition) {
          participants.push({
            id: `bot_${Date.now()}_b1`,
            name: 'Pace Benchmark (65 WPM)',
            avatar: '⏱️',
            isHost: false,
            isBot: true,
            role: 'player',
            targetWpm: 65,
            progress: 0,
            typedChars: 0,
            errors: 0,
            currentWpm: 0,
            accuracy: 97,
            finished: false,
            damageDealt: 0,
          });
          participants.push({
            id: `bot_${Date.now()}_b2`,
            name: 'Pace Benchmark (45 WPM)',
            avatar: '📘',
            isHost: false,
            isBot: true,
            role: 'player',
            targetWpm: 45,
            progress: 0,
            typedChars: 0,
            errors: 0,
            currentWpm: 0,
            accuracy: 95,
            finished: false,
            damageDealt: 0,
          });
        } else {
          const opposingRole: ServerRoomRole = role === 'player' ? 'enemy' : 'player';
          participants.push(createServerAiBot(opposingRole, 'skilled', 1));
          participants.push(createServerAiBot(opposingRole, 'beginner', 2));
        }
      }

      const newRoom: ServerRoom = sanitizeRoomConfig({
        id: roomId,
        code,
        name: String(name || `${hostParticipant.name}'s Room`).trim(),
        topicTitle: topicTitle ? String(topicTitle).trim() : undefined,
        venueType: isSpeedCompetition ? (venueType || 'school') : undefined,
        organizationName: isSpeedCompetition && organizationName ? String(organizationName).trim() : undefined,
        minPassWpm: isSpeedCompetition && typeof minPassWpm === 'number' ? minPassWpm : undefined,
        minPassAccuracy: isSpeedCompetition && typeof minPassAccuracy === 'number' ? minPassAccuracy : undefined,
        createdAt: Date.now(),
        hostId,
        hostName: hostParticipant.name,
        paragraph: String(paragraph || DEFAULT_ROOM_PARAGRAPH).trim(),
        durationSeconds: Number(durationSeconds) || 60,
        countdownSeconds: Number(countdownSeconds ?? 3),
        intervalSeconds: Number(intervalSeconds ?? 10),
        roundsCount: Number(roundsCount ?? 1),
        currentRound: 1,
        status: 'lobby',
        testFormat: isSpeedCompetition ? 'normal' : 'game',
        selectedGame: isSpeedCompetition ? undefined : selectedGame,
        opponentMode: mode,
        isPrivate: Boolean(isPrivate),
        participants,
        teamHp: { player: 1000, enemy: 1000, maxHp: 1000 },
        combatLog: [],
      });

      activeRoomsMap.set(roomId, newRoom);
      persistRoomsSoon();
      broadcastRoomsSnapshot();

      return res.json({
        success: true,
        room: newRoom,
        participantId: hostId,
      });
    } catch (err) {
      console.error('[rooms/create] error:', err);
      return res.status(500).json({ success: false, message: 'Unable to create room right now.' });
    }
  });

  // POST /api/rooms/join — Join a specific player room by code or room ID
  app.post('/api/rooms/join', (req: Request, res: Response) => {
    try {
      const { codeOrId, participantName, avatar, role = 'player', existingParticipantId } =
        req.body || {};
      const room = findRoomByCodeOrId(String(codeOrId || ''));
      if (!room) {
        return res.status(404).json({
          success: false,
          message: `Room "${codeOrId}" was not found. Check the code or pick an active room from Join Player Rooms.`,
        });
      }

      const chosenRole: ServerRoomRole = role === 'enemy' ? 'enemy' : 'player';

      if (existingParticipantId) {
        const existing = room.participants.find((p) => p.id === existingParticipantId);
        if (existing) {
          existing.role = chosenRole;
          activeRoomsMap.set(room.id, room);
          broadcastRoom(room.id, { type: 'room:updated', room });
          broadcastRoomsSnapshot();
          return res.json({ success: true, room, participantId: existing.id });
        }
      }

      const participantId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const cleanParticipantName =
        String(participantName || `Player ${room.participants.length + 1}`)
          .trim()
          .slice(0, 40) || `Player ${room.participants.length + 1}`;
      const newParticipant: ServerParticipant = {
        id: participantId,
        name: cleanParticipantName,
        avatar: avatar || (chosenRole === 'enemy' ? '😈' : '⚡'),
        isHost: false,
        isBot: false,
        role: chosenRole,
        progress: 0,
        typedChars: 0,
        errors: 0,
        currentWpm: 0,
        accuracy: 100,
        finished: false,
        formatChoice: room.testFormat,
        gameChoice: room.selectedGame,
        damageDealt: 0,
      };

      const nextParticipants = [...room.participants];
      if (room.opponentMode === 'auto') {
        const sameRoleBotIdx = nextParticipants.findIndex(
          (p) => p.isBot && p.role === chosenRole
        );
        if (sameRoleBotIdx !== -1) {
          nextParticipants.splice(sameRoleBotIdx, 1);
        }
      }
      nextParticipants.push(newParticipant);

      const updatedRoom: ServerRoom = {
        ...room,
        participants: nextParticipants,
      };

      activeRoomsMap.set(updatedRoom.id, updatedRoom);
      persistRoomsSoon();
      broadcastRoom(updatedRoom.id, { type: 'room:updated', room: updatedRoom });
      broadcastRoomsSnapshot();

      return res.json({
        success: true,
        room: updatedRoom,
        participantId,
      });
    } catch (err) {
      console.error('[rooms/join] error:', err);
      return res.status(500).json({ success: false, message: 'Unable to join room right now.' });
    }
  });

  // POST /api/rooms/quick-match — Connect to available real players first; else fall back to AI players!
  app.post('/api/rooms/quick-match', (req: Request, res: Response) => {
    try {
      const {
        playerName = 'Typist',
        avatar = '⚡',
        role = 'player',
        selectedGame = 'arena_clash',
        opponentMode = 'auto',
        durationSeconds = 60,
        paragraph,
      } = req.body || {};

      const chosenRole: ServerRoomRole = role === 'enemy' ? 'enemy' : 'player';
      const opposingRole: ServerRoomRole = chosenRole === 'player' ? 'enemy' : 'player';
      const mode: ServerOpponentMode =
        opponentMode === 'players' || opponentMode === 'ai' ? opponentMode : 'auto';

      const rooms = pruneStaleRooms();

      if (mode !== 'ai') {
        const openPlayerRooms = rooms.filter(
          (r) =>
            r.status === 'lobby' &&
            r.opponentMode !== 'ai' &&
            r.participants.some((p) => !p.isBot) &&
            r.participants.filter((p) => !p.isBot).length < 8
        );

        const exactGameMatch = openPlayerRooms.find((r) => r.selectedGame === selectedGame);
        const targetRoom = exactGameMatch || openPlayerRooms[0];

        if (targetRoom) {
          const participantId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
          const joiner: ServerParticipant = {
            id: participantId,
            name: String(playerName).trim() || 'Online Challenger',
            avatar: avatar || (chosenRole === 'enemy' ? '😈' : '⚡'),
            isHost: false,
            isBot: false,
            role: chosenRole,
            progress: 0,
            typedChars: 0,
            errors: 0,
            currentWpm: 0,
            accuracy: 100,
            finished: false,
            formatChoice: targetRoom.testFormat,
            gameChoice: targetRoom.selectedGame,
            damageDealt: 0,
          };

          const filtered = [...targetRoom.participants];
          const botIdx = filtered.findIndex((p) => p.isBot && p.role === chosenRole);
          if (botIdx !== -1) filtered.splice(botIdx, 1);
          filtered.push(joiner);

          const updated: ServerRoom = {
            ...targetRoom,
            participants: filtered,
          };
          activeRoomsMap.set(updated.id, updated);
          broadcastRoom(updated.id, { type: 'room:updated', room: updated });
          broadcastRoomsSnapshot();

          return res.json({
            success: true,
            matchedWith: 'players',
            message: `Connected to live player room "${updated.name}" (${updated.code})!`,
            room: updated,
            participantId,
          });
        }
      }

      const roomId = `room_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const code = generateServerRoomCode();
      const hostId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      const hostParticipant: ServerParticipant = {
        id: hostId,
        name: String(playerName).trim() || 'Host Challenger',
        avatar: avatar || (chosenRole === 'enemy' ? '😈' : '⚡'),
        isHost: true,
        isBot: false,
        role: chosenRole,
        progress: 0,
        typedChars: 0,
        errors: 0,
        currentWpm: 0,
        accuracy: 100,
        finished: false,
        formatChoice: 'game',
        gameChoice: selectedGame,
        damageDealt: 0,
      };

      const participants: ServerParticipant[] = [hostParticipant];
      if (mode === 'auto' || mode === 'ai') {
        participants.push(createServerAiBot(opposingRole, 'skilled', 1));
        participants.push(createServerAiBot(opposingRole, 'beginner', 2));
      }

      const createdRoom: ServerRoom = {
        id: roomId,
        code,
        name: `${hostParticipant.name}'s ${chosenRole === 'enemy' ? 'Boss Raid' : 'Battle'} Room`,
        createdAt: Date.now(),
        hostId,
        hostName: hostParticipant.name,
        paragraph: (paragraph || DEFAULT_ROOM_PARAGRAPH).trim(),
        durationSeconds: Math.max(15, Number(durationSeconds) || 60),
        status: 'lobby',
        testFormat: 'game',
        selectedGame,
        opponentMode: mode,
        participants,
        teamHp: { player: 1000, enemy: 1000, maxHp: 1000 },
        combatLog: [],
      };

      activeRoomsMap.set(roomId, createdRoom);
      broadcastRoomsSnapshot();

      return res.json({
        success: true,
        matchedWith: mode === 'players' ? 'waiting_for_players' : 'ai',
        message:
          mode === 'players'
            ? `Created open player room ${code} — waiting for online players to join!`
            : 'No open online player rooms available right now — connected AI opponents automatically (real players can still join)!',
        room: createdRoom,
        participantId: hostId,
      });
    } catch (err) {
      console.error('[rooms/quick] error:', err);
      return res.status(500).json({ success: false, message: 'Unable to start match right now.' });
    }
  });

  // POST /api/rooms/sync — Update authoritative room state & broadcast
  app.post('/api/rooms/sync', (req: Request, res: Response) => {
    try {
      const { room } = req.body || {};
      if (!room || typeof room.id !== 'string' || !SAFE_ROOM_ID_RE.test(room.id)) {
        return res.status(400).json({ success: false, message: 'Valid room object required' });
      }
      const cleanRoom = sanitizeRoomConfig(room);
      if (Array.isArray(cleanRoom.participants) && cleanRoom.participants.length > 24) {
        return res.status(400).json({ success: false, message: 'Too many participants in room.' });
      }
      const existing = activeRoomsMap.get(cleanRoom.id);
      if (existing) {
        if (existing.hostId && cleanRoom.hostId !== existing.hostId) {
          return res.status(403).json({ success: false, message: 'Only the room host can update this room.' });
        }
      } else {
        pruneStaleRooms();
        if (activeRoomsMap.size >= MAX_ACTIVE_ROOMS) {
          return res.status(429).json({ success: false, message: 'Maximum active rooms reached.' });
        }
      }
      activeRoomsMap.set(cleanRoom.id, cleanRoom);
      persistRoomsSoon();
      broadcastRoom(cleanRoom.id, { type: 'room:updated', room: cleanRoom });
      broadcastRoomsSnapshot();
      return res.json({ success: true, room: cleanRoom });
    } catch {
      return res.status(500).json({ success: false, message: 'Server error' });
    }
  });

  // POST /api/rooms/combat — Record real-time Player vs Enemy combat action
  app.post('/api/rooms/combat', (req: Request, res: Response) => {
    try {
      const { roomId, action } = req.body || {};
      const room = activeRoomsMap.get(String(roomId || '').slice(0, 64));
      if (!room || !action || typeof action !== 'object') {
        return res.status(404).json({ success: false, message: 'Room not found' });
      }
      const updated = applyCombatActionToRoom(room, action);
      broadcastRoom(updated.id, { type: 'room:updated', room: updated });
      return res.json({ success: true, room: updated });
    } catch {
      return res.status(500).json({ success: false, message: 'Server error' });
    }
  });

  // ----------------------------------------------------
  // Server-Authoritative Online Multiplayer Ludo Engine
  // ----------------------------------------------------
  const LUDO_SRV_OFFSETS: Record<0 | 1 | 2 | 3, number> = { 0: 0, 1: 13, 2: 26, 3: 39 };
  const LUDO_SRV_SAFE = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
  const LUDO_SRV_META: Record<0 | 1 | 2 | 3, { colorId: 'red' | 'green' | 'amber' | 'blue'; label: string }> = {
    0: { colorId: 'red', label: 'Crimson Red' },
    1: { colorId: 'green', label: 'Emerald Green' },
    2: { colorId: 'amber', label: 'Solar Amber' },
    3: { colorId: 'blue', label: 'Royal Blue' },
  };
  const ludoBotTimers = new Map<string, ReturnType<typeof setTimeout>>();

  function serverLudoColors(count: 2 | 3 | 4): (0 | 1 | 2 | 3)[] {
    if (count === 2) return [0, 2];
    if (count === 3) return [0, 1, 2];
    return [0, 1, 2, 3];
  }

  function serverLudoRingCell(colorIndex: 0 | 1 | 2 | 3, step: number): number | null {
    if (step < 0 || step >= 51) return null;
    return (LUDO_SRV_OFFSETS[colorIndex] + step) % 52;
  }

  function serverLudoLegalMoves(
    seats: ServerLudoSeat[],
    seatIdx: number,
    dice: number,
    safeStacksRule: boolean
  ): {
    tokenIdx: number;
    fromStep: number;
    toStep: number;
    captures: { seatIdx: number; tokenIdx: number }[];
    reachesHome: boolean;
  }[] {
    const seat = seats[seatIdx];
    if (!seat || dice < 1 || dice > 6) return [];
    const legal: {
      tokenIdx: number;
      fromStep: number;
      toStep: number;
      captures: { seatIdx: number; tokenIdx: number }[];
      reachesHome: boolean;
    }[] = [];

    for (let i = 0; i < 4; i++) {
      const cur = seat.tokens[i];
      if (cur === 56) continue;
      if (cur === -1) {
        if (dice === 6) {
          legal.push({ tokenIdx: i, fromStep: -1, toStep: 0, captures: [], reachesHome: false });
        }
        continue;
      }
      const next = cur + dice;
      if (next > 56) continue;
      const reachesHome = next === 56;
      const destRing = serverLudoRingCell(seat.colorIndex, next);
      const captures: { seatIdx: number; tokenIdx: number }[] = [];

      if (destRing !== null && !LUDO_SRV_SAFE.has(destRing)) {
        for (let o = 0; o < seats.length; o++) {
          if (o === seatIdx) continue;
          const opp = seats[o];
          const matched: number[] = [];
          opp.tokens.forEach((ot, otIdx) => {
            if (serverLudoRingCell(opp.colorIndex, ot) === destRing) matched.push(otIdx);
          });
          if (matched.length > 0 && (!safeStacksRule || matched.length === 1)) {
            matched.forEach((otIdx) => captures.push({ seatIdx: o, tokenIdx: otIdx }));
          }
        }
      }

      legal.push({ tokenIdx: i, fromStep: cur, toStep: next, captures, reachesHome });
    }
    return legal;
  }

  function serverPickLudoBotMove(
    seats: ServerLudoSeat[],
    seatIdx: number,
    dice: number,
    safeStacksRule: boolean
  ) {
    const legal = serverLudoLegalMoves(seats, seatIdx, dice, safeStacksRule);
    if (legal.length === 0) return null;
    const seat = seats[seatIdx];
    const scored = legal.map((m) => {
      let s = 0;
      if (m.reachesHome) s += 500;
      if (m.captures.length > 0) s += 360;
      if (m.fromStep === -1) s += 260;
      const destRing = serverLudoRingCell(seat.colorIndex, m.toStep);
      if (m.toStep >= 51 || (destRing !== null && LUDO_SRV_SAFE.has(destRing))) s += 150;
      s += Math.max(0, m.toStep) * 1.3;
      return { m, s };
    });
    scored.sort((a, b) => b.s - a.s);
    return scored[0].m;
  }

  function scheduleServerLudoBotTurn(roomId: string): void {
    const existingTimer = ludoBotTimers.get(roomId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      ludoBotTimers.delete(roomId);
    }

    const room = activeRoomsMap.get(roomId);
    if (!room || room.status !== 'in_progress' || !room.ludoState) return;
    const ls = room.ludoState;
    if (ls.turnPhase === 'FINISHED') return;
    const activeSeat = ls.seats[ls.currentSeatIdx];
    if (!activeSeat || !activeSeat.isBot) return;

    const timer = setTimeout(() => {
      ludoBotTimers.delete(roomId);
      const latest = activeRoomsMap.get(roomId);
      if (!latest || latest.status !== 'in_progress' || !latest.ludoState) return;
      const state = latest.ludoState;
      const bot = state.seats[state.currentSeatIdx];
      if (!bot || !bot.isBot || state.turnPhase === 'FINISHED') return;

      if (state.turnPhase === 'ROLL') {
        processServerLudoAction(roomId, {
          type: 'roll',
          participantId: bot.participantId,
          actionId: `bot_roll_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        });
      } else if (state.turnPhase === 'MOVE') {
        const picked = serverPickLudoBotMove(
          state.seats,
          state.currentSeatIdx,
          state.rolledDice,
          state.safeStacksRule
        );
        if (picked) {
          processServerLudoAction(roomId, {
            type: 'move',
            participantId: bot.participantId,
            tokenIdx: picked.tokenIdx,
            actionId: `bot_move_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          });
        }
      }
      const after = activeRoomsMap.get(roomId);
      if (after) {
        broadcastRoom(after.id, { type: 'room:updated', room: after });
      }
    }, 680);

    ludoBotTimers.set(roomId, timer);
  }

  function makeServerLudoSeat(
    seatIndex: number,
    colorIndex: 0 | 1 | 2 | 3,
    variant: 'classic' | 'quick_start',
    participant: { id: string; name: string; avatar: string; isBot: boolean }
  ): ServerLudoSeat {
    const meta = LUDO_SRV_META[colorIndex];
    const startTokens: [number, number, number, number] =
      variant === 'quick_start' ? [0, -1, -1, -1] : [-1, -1, -1, -1];
    return {
      seatIndex,
      colorId: meta.colorId,
      colorIndex,
      label: meta.label,
      participantId: participant.id,
      name: participant.name,
      avatar: participant.avatar,
      isBot: participant.isBot,
      tokens: startTokens,
      captures: 0,
      lossesToCapture: 0,
      homesCount: 0,
      rollsCount: 0,
      sixesRolled: 0,
    };
  }

  function processServerLudoAction(
    roomId: string,
    action: {
      actionId?: string;
      type: 'roll' | 'move' | 'start' | 'start_with_bots' | 'rematch';
      participantId: string;
      tokenIdx?: number;
    }
  ): { ok: boolean; room?: ServerRoom; error?: string } {
    const room = activeRoomsMap.get(roomId);
    if (!room || !room.ludoState) {
      return { ok: false, error: 'Ludo room not found.' };
    }

    if (action.actionId) {
      if (processedActionIds.has(action.actionId)) {
        return { ok: true, room };
      }
      processedActionIds.add(action.actionId);
      if (processedActionIds.size > 2500) {
        const firstKey = processedActionIds.values().next().value;
        if (firstKey) processedActionIds.delete(firstKey);
      }
    }

    const ls = room.ludoState;
    const now = Date.now();

    if (action.type === 'start' || action.type === 'start_with_bots') {
      if (action.participantId !== room.hostId) {
        return { ok: false, error: 'Only the room host can start the Ludo match.' };
      }
      if (room.status !== 'lobby') {
        return { ok: true, room };
      }
      const colors = serverLudoColors(ls.playerCount);
      const botNames = ['AI Aria', 'AI Leo', 'AI Nova', 'AI Zane'];
      const botAvatars = ['🤖', '🦊', '🦁', '🦉'];
      const filledSeats: ServerLudoSeat[] = [...ls.seats];

      if (action.type === 'start_with_bots') {
        for (let idx = filledSeats.length; idx < ls.playerCount; idx++) {
          filledSeats.push(
            makeServerLudoSeat(idx, colors[idx], ls.variant, {
              id: `bot_ludo_${idx}_${now}`,
              name: botNames[idx % botNames.length],
              avatar: botAvatars[idx % botAvatars.length],
              isBot: true,
            })
          );
        }
      }

      if (filledSeats.length < 2) {
        return { ok: false, error: 'At least 2 players are required to start Ludo.' };
      }

      const updated: ServerRoom = {
        ...room,
        status: 'in_progress',
        startTime: now,
        ludoState: {
          ...ls,
          playerCount: filledSeats.length as 2 | 3 | 4,
          seats: filledSeats,
          currentSeatIdx: 0,
          turnPhase: 'ROLL',
          rolledDice: 0,
          consecutiveSixes: 0,
          turnNumber: 1,
          winnerSeatIdx: null,
          actionSeq: ls.actionSeq + 1,
          lastEvent: {
            id: `ev_${now}`,
            seatIndex: 0,
            actorName: filledSeats[0].name,
            kind: 'start',
            message: `${filledSeats[0].name} leads off! Type ROLL to start.`,
            timestamp: now,
          },
        },
      };

      activeRoomsMap.set(updated.id, updated);
      persistRoomsSoon();
      broadcastRoomsSnapshot();
      scheduleServerLudoBotTurn(updated.id);
      return { ok: true, room: updated };
    }

    if (action.type === 'rematch') {
      if (action.participantId !== room.hostId) {
        return { ok: false, error: 'Only the room host can start a rematch.' };
      }
      const startTokens: [number, number, number, number] =
        ls.variant === 'quick_start' ? [0, -1, -1, -1] : [-1, -1, -1, -1];
      const resetSeats = ls.seats.map((s) => ({
        ...s,
        tokens: [...startTokens] as [number, number, number, number],
        captures: 0,
        lossesToCapture: 0,
        homesCount: 0,
        rollsCount: 0,
        sixesRolled: 0,
      }));
      const updated: ServerRoom = {
        ...room,
        status: 'in_progress',
        startTime: now,
        ludoState: {
          ...ls,
          seats: resetSeats,
          currentSeatIdx: 0,
          turnPhase: 'ROLL',
          rolledDice: 0,
          consecutiveSixes: 0,
          turnNumber: 1,
          winnerSeatIdx: null,
          actionSeq: ls.actionSeq + 1,
          lastEvent: {
            id: `ev_${now}`,
            seatIndex: 0,
            actorName: resetSeats[0].name,
            kind: 'start',
            message: `Rematch started! ${resetSeats[0].name} rolls first.`,
            timestamp: now,
          },
        },
      };
      activeRoomsMap.set(updated.id, updated);
      persistRoomsSoon();
      scheduleServerLudoBotTurn(updated.id);
      return { ok: true, room: updated };
    }

    if (room.status !== 'in_progress' || ls.turnPhase === 'FINISHED') {
      return { ok: false, error: 'Match is not currently active.' };
    }

    const activeSeat = ls.seats[ls.currentSeatIdx];
    if (!activeSeat || activeSeat.participantId !== action.participantId) {
      return { ok: false, error: `It is ${activeSeat?.name || 'another player'}'s turn.` };
    }

    if (action.type === 'roll') {
      if (ls.turnPhase !== 'ROLL') {
        return { ok: false, error: 'Already rolled this turn — move a token.' };
      }
      // Tamper-proof server-side cryptographic dice roll (1..6)
      const rolled = crypto.randomInt(1, 7);
      const nextSeats = ls.seats.map((s, idx) =>
        idx === ls.currentSeatIdx
          ? {
              ...s,
              rollsCount: s.rollsCount + 1,
              sixesRolled: s.sixesRolled + (rolled === 6 ? 1 : 0),
            }
          : s
      );

      let nextSixes = rolled === 6 ? ls.consecutiveSixes + 1 : 0;
      if (nextSixes >= 3) {
        const nextIdx = (ls.currentSeatIdx + 1) % nextSeats.length;
        const updated: ServerRoom = {
          ...room,
          ludoState: {
            ...ls,
            seats: nextSeats,
            currentSeatIdx: nextIdx,
            turnPhase: 'ROLL',
            rolledDice: rolled,
            consecutiveSixes: 0,
            turnNumber: ls.turnNumber + 1,
            actionSeq: ls.actionSeq + 1,
            lastEvent: {
              id: `ev_${now}`,
              seatIndex: ls.currentSeatIdx,
              actorName: activeSeat.name,
              kind: 'forfeit',
              dice: rolled,
              message: `${activeSeat.name} rolled three 6s in a row — turn forfeited!`,
              timestamp: now,
            },
          },
        };
        activeRoomsMap.set(updated.id, updated);
        persistRoomsSoon();
        scheduleServerLudoBotTurn(updated.id);
        return { ok: true, room: updated };
      }

      const legal = serverLudoLegalMoves(nextSeats, ls.currentSeatIdx, rolled, ls.safeStacksRule);
      if (legal.length === 0) {
        const nextIdx = (ls.currentSeatIdx + 1) % nextSeats.length;
        const updated: ServerRoom = {
          ...room,
          ludoState: {
            ...ls,
            seats: nextSeats,
            currentSeatIdx: nextIdx,
            turnPhase: 'ROLL',
            rolledDice: rolled,
            consecutiveSixes: 0,
            turnNumber: ls.turnNumber + 1,
            actionSeq: ls.actionSeq + 1,
            lastEvent: {
              id: `ev_${now}`,
              seatIndex: ls.currentSeatIdx,
              actorName: activeSeat.name,
              kind: 'no_moves',
              dice: rolled,
              message: `${activeSeat.name} rolled ${rolled} — no legal moves.`,
              timestamp: now,
            },
          },
        };
        activeRoomsMap.set(updated.id, updated);
        persistRoomsSoon();
        scheduleServerLudoBotTurn(updated.id);
        return { ok: true, room: updated };
      }

      const updated: ServerRoom = {
        ...room,
        ludoState: {
          ...ls,
          seats: nextSeats,
          turnPhase: 'MOVE',
          rolledDice: rolled,
          consecutiveSixes: nextSixes,
          actionSeq: ls.actionSeq + 1,
          lastEvent: {
            id: `ev_${now}`,
            seatIndex: ls.currentSeatIdx,
            actorName: activeSeat.name,
            kind: 'roll',
            dice: rolled,
            message: `${activeSeat.name} rolled ${rolled}! Choose a legal token to move.`,
            timestamp: now,
          },
        },
      };
      activeRoomsMap.set(updated.id, updated);
      persistRoomsSoon();
      scheduleServerLudoBotTurn(updated.id);
      return { ok: true, room: updated };
    }

    if (action.type === 'move') {
      if (ls.turnPhase !== 'MOVE') {
        return { ok: false, error: 'Roll the dice before moving a token.' };
      }
      const tokenIdx = Number(action.tokenIdx);
      const legal = serverLudoLegalMoves(ls.seats, ls.currentSeatIdx, ls.rolledDice, ls.safeStacksRule);
      const chosen = legal.find((m) => m.tokenIdx === tokenIdx);
      if (!chosen) {
        return { ok: false, error: `Illegal move for Token #${tokenIdx + 1} with dice ${ls.rolledDice}.` };
      }

      const nextSeats = ls.seats.map((s) => ({
        ...s,
        tokens: [...s.tokens] as [number, number, number, number],
      }));
      const mover = nextSeats[ls.currentSeatIdx];
      mover.tokens[chosen.tokenIdx] = chosen.toStep;
      mover.homesCount = mover.tokens.filter((t) => t === 56).length;

      for (const cap of chosen.captures) {
        const opp = nextSeats[cap.seatIdx];
        if (opp && opp.tokens[cap.tokenIdx] !== -1) {
          opp.tokens[cap.tokenIdx] = -1;
          opp.lossesToCapture += 1;
          mover.captures += 1;
        }
      }

      const won = mover.tokens.every((t) => t === 56);
      const bonusRoll =
        !won && (ls.rolledDice === 6 || chosen.captures.length > 0 || chosen.reachesHome);
      const nextSeatIdx = won
        ? ls.currentSeatIdx
        : bonusRoll
        ? ls.currentSeatIdx
        : (ls.currentSeatIdx + 1) % nextSeats.length;

      const evKind: ServerLudoLastEvent['kind'] = won
        ? 'win'
        : chosen.reachesHome
        ? 'home'
        : chosen.captures.length > 0
        ? 'capture'
        : 'move';

      const evMessage = won
        ? `${mover.name} crowned all 4 tokens Home and WON!`
        : chosen.reachesHome
        ? `${mover.name} sent Token #${chosen.tokenIdx + 1} Home (+Bonus Roll)!`
        : chosen.captures.length > 0
        ? `${mover.name} captured ${chosen.captures.length} token(s) with #${chosen.tokenIdx + 1} (+Bonus Roll)!`
        : chosen.fromStep === -1
        ? `${mover.name} opened Token #${chosen.tokenIdx + 1} (+Bonus Roll)!`
        : `${mover.name} moved Token #${chosen.tokenIdx + 1} to ${chosen.toStep}${bonusRoll ? ' (+Bonus Roll)' : ''}.`;

      const updated: ServerRoom = {
        ...room,
        status: won ? 'finished' : 'in_progress',
        ludoState: {
          ...ls,
          seats: nextSeats,
          currentSeatIdx: nextSeatIdx,
          turnPhase: won ? 'FINISHED' : 'ROLL',
          rolledDice: ls.rolledDice,
          consecutiveSixes: bonusRoll && ls.rolledDice === 6 ? ls.consecutiveSixes : 0,
          turnNumber: bonusRoll ? ls.turnNumber : ls.turnNumber + 1,
          winnerSeatIdx: won ? ls.currentSeatIdx : null,
          actionSeq: ls.actionSeq + 1,
          lastEvent: {
            id: `ev_${now}`,
            seatIndex: ls.currentSeatIdx,
            actorName: mover.name,
            kind: evKind,
            dice: ls.rolledDice,
            tokenIdx: chosen.tokenIdx,
            fromStep: chosen.fromStep,
            toStep: chosen.toStep,
            capturedCount: chosen.captures.length,
            message: evMessage,
            timestamp: now,
          },
        },
      };

      activeRoomsMap.set(updated.id, updated);
      persistRoomsSoon();
      if (won) broadcastRoomsSnapshot();
      else scheduleServerLudoBotTurn(updated.id);
      return { ok: true, room: updated };
    }

    return { ok: false, error: 'Unknown Ludo action.' };
  }

  app.post('/api/ludo/create', roomCreateRateLimit, (req: Request, res: Response) => {
    try {
      pruneStaleRooms();
      if (activeRoomsMap.size >= MAX_ACTIVE_ROOMS) {
        return res.status(429).json({
          success: false,
          message: 'Maximum active rooms reached. Please try again shortly.',
        });
      }
      const {
        hostName = 'Host Player',
        hostAvatar = '⚡',
        playerCount = 4,
        variant = 'classic',
        safeStacksRule = false,
        difficulty = 'intermediate',
        isPrivate = false,
        roomName,
      } = req.body || {};

      const validCount: 2 | 3 | 4 = playerCount === 2 ? 2 : playerCount === 3 ? 3 : 4;
      const validVariant: 'classic' | 'quick_start' = variant === 'quick_start' ? 'quick_start' : 'classic';
      const validDiff =
        difficulty === 'beginner' || difficulty === 'advanced' || difficulty === 'professional'
          ? difficulty
          : 'intermediate';

      const roomId = `ludo_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const code = generateServerRoomCode().replace('ROOM-', 'LUDO-');
      const hostId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const cleanHost = String(hostName || 'Host Player').trim().slice(0, 32) || 'Host Player';
      const colors = serverLudoColors(validCount);

      const hostSeat = makeServerLudoSeat(0, colors[0], validVariant, {
        id: hostId,
        name: cleanHost,
        avatar: String(hostAvatar || '⚡'),
        isBot: false,
      });

      const hostParticipant: ServerParticipant = {
        id: hostId,
        name: cleanHost,
        avatar: String(hostAvatar || '⚡'),
        isHost: true,
        isBot: false,
        role: 'player',
        progress: 0,
        typedChars: 0,
        errors: 0,
        currentWpm: 0,
        accuracy: 100,
        finished: false,
        formatChoice: 'game',
        gameChoice: 'ludo_typing_quest',
      };

      const newRoom: ServerRoom = sanitizeRoomConfig({
        id: roomId,
        code,
        name: String(roomName || `${cleanHost}'s Ludo Table`).trim(),
        createdAt: Date.now(),
        hostId,
        hostName: cleanHost,
        paragraph: DEFAULT_ROOM_PARAGRAPH,
        durationSeconds: 300,
        status: 'lobby',
        testFormat: 'game',
        selectedGame: 'ludo_typing_quest',
        opponentMode: 'players',
        isPrivate: Boolean(isPrivate),
        maxPlayers: validCount,
        participants: [hostParticipant],
        ludoState: {
          playerCount: validCount,
          variant: validVariant,
          safeStacksRule: Boolean(safeStacksRule),
          difficulty: validDiff,
          seats: [hostSeat],
          currentSeatIdx: 0,
          turnPhase: 'ROLL',
          rolledDice: 0,
          consecutiveSixes: 0,
          turnNumber: 1,
          winnerSeatIdx: null,
          actionSeq: 1,
        },
      });

      activeRoomsMap.set(roomId, newRoom);
      persistRoomsSoon();
      broadcastRoomsSnapshot();
      return res.json({ success: true, room: newRoom, participantId: hostId });
    } catch (err) {
      console.error('[ludo/create] error:', err);
      return res.status(500).json({ success: false, message: 'Unable to create Ludo room right now.' });
    }
  });

  app.post('/api/ludo/join', (req: Request, res: Response) => {
    try {
      const { codeOrId, playerName = 'Challenger', avatar = '⚡' } = req.body || {};
      const room = findRoomByCodeOrId(String(codeOrId || ''));
      if (!room || !room.ludoState) {
        return res.status(404).json({
          success: false,
          message: `Ludo room "${codeOrId}" was not found. Check the room code and try again.`,
        });
      }
      const ls = room.ludoState;
      if (room.status !== 'lobby') {
        return res.status(400).json({
          success: false,
          message: 'This Ludo match has already started.',
        });
      }
      if (ls.seats.length >= ls.playerCount) {
        return res.status(400).json({
          success: false,
          message: `Room ${room.code} is already full (${ls.playerCount}/${ls.playerCount}).`,
        });
      }

      const participantId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const cleanName = String(playerName || `Player ${ls.seats.length + 1}`).trim().slice(0, 32);
      const colors = serverLudoColors(ls.playerCount);
      const seatIdx = ls.seats.length;
      const newSeat = makeServerLudoSeat(seatIdx, colors[seatIdx], ls.variant, {
        id: participantId,
        name: cleanName,
        avatar: String(avatar || '⚡'),
        isBot: false,
      });

      const newParticipant: ServerParticipant = {
        id: participantId,
        name: cleanName,
        avatar: String(avatar || '⚡'),
        isHost: false,
        isBot: false,
        role: 'player',
        progress: 0,
        typedChars: 0,
        errors: 0,
        currentWpm: 0,
        accuracy: 100,
        finished: false,
        formatChoice: 'game',
        gameChoice: 'ludo_typing_quest',
      };

      const nextSeats = [...ls.seats, newSeat];
      const autoStart = nextSeats.length >= ls.playerCount;

      const updated: ServerRoom = {
        ...room,
        status: autoStart ? 'in_progress' : 'lobby',
        startTime: autoStart ? Date.now() : room.startTime,
        participants: [...room.participants, newParticipant],
        ludoState: {
          ...ls,
          seats: nextSeats,
          actionSeq: ls.actionSeq + 1,
          lastEvent: {
            id: `ev_${Date.now()}`,
            seatIndex: seatIdx,
            actorName: cleanName,
            kind: 'start',
            message: autoStart
              ? `${cleanName} joined! Table full — ${nextSeats[0].name} rolls first.`
              : `${cleanName} joined Seat ${seatIdx + 1}.`,
            timestamp: Date.now(),
          },
        },
      };

      activeRoomsMap.set(updated.id, updated);
      persistRoomsSoon();
      broadcastRoom(updated.id, { type: 'room:updated', room: updated });
      broadcastRoomsSnapshot();
      return res.json({ success: true, room: updated, participantId });
    } catch (err) {
      console.error('[ludo/join] error:', err);
      return res.status(500).json({ success: false, message: 'Unable to join Ludo room right now.' });
    }
  });

  app.post('/api/ludo/quick-match', (req: Request, res: Response) => {
    try {
      const {
        playerName = 'Online Player',
        avatar = '⚡',
        playerCount = 4,
        variant = 'classic',
        difficulty = 'intermediate',
      } = req.body || {};

      const validCount: 2 | 3 | 4 = playerCount === 2 ? 2 : playerCount === 3 ? 3 : 4;
      const openRoom = pruneStaleRooms().find(
        (r) =>
          r.selectedGame === 'ludo_typing_quest' &&
          Boolean(r.ludoState) &&
          !r.isPrivate &&
          r.status === 'lobby' &&
          (r.ludoState?.seats.length || 0) < (r.ludoState?.playerCount || 4)
      );

      if (openRoom && openRoom.ludoState) {
        const ls = openRoom.ludoState;
        const participantId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const cleanName = String(playerName || `Player ${ls.seats.length + 1}`).trim().slice(0, 32);
        const colors = serverLudoColors(ls.playerCount);
        const seatIdx = ls.seats.length;
        const newSeat = makeServerLudoSeat(seatIdx, colors[seatIdx], ls.variant, {
          id: participantId,
          name: cleanName,
          avatar: String(avatar || '⚡'),
          isBot: false,
        });
        const newParticipant: ServerParticipant = {
          id: participantId,
          name: cleanName,
          avatar: String(avatar || '⚡'),
          isHost: false,
          isBot: false,
          role: 'player',
          progress: 0,
          typedChars: 0,
          errors: 0,
          currentWpm: 0,
          accuracy: 100,
          finished: false,
          formatChoice: 'game',
          gameChoice: 'ludo_typing_quest',
        };
        const nextSeats = [...ls.seats, newSeat];
        const autoStart = nextSeats.length >= ls.playerCount;
        const updated: ServerRoom = {
          ...openRoom,
          status: autoStart ? 'in_progress' : 'lobby',
          startTime: autoStart ? Date.now() : openRoom.startTime,
          participants: [...openRoom.participants, newParticipant],
          ludoState: {
            ...ls,
            seats: nextSeats,
            actionSeq: ls.actionSeq + 1,
            lastEvent: {
              id: `ev_${Date.now()}`,
              seatIndex: seatIdx,
              actorName: cleanName,
              kind: 'start',
              message: autoStart
                ? `${cleanName} matched! Table full — ${nextSeats[0].name} rolls first.`
                : `${cleanName} joined matchmaking table.`,
              timestamp: Date.now(),
            },
          },
        };
        activeRoomsMap.set(updated.id, updated);
        persistRoomsSoon();
        broadcastRoom(updated.id, { type: 'room:updated', room: updated });
        broadcastRoomsSnapshot();
        return res.json({
          success: true,
          matched: 'joined_existing',
          room: updated,
          participantId,
        });
      }

      // No waiting room found — create public matchmaking room
      const roomId = `ludo_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const code = generateServerRoomCode().replace('ROOM-', 'LUDO-');
      const hostId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const cleanHost = String(playerName || 'Host Player').trim().slice(0, 32) || 'Host Player';
      const validVariant: 'classic' | 'quick_start' = variant === 'quick_start' ? 'quick_start' : 'classic';
      const validDiff =
        difficulty === 'beginner' || difficulty === 'advanced' || difficulty === 'professional'
          ? difficulty
          : 'intermediate';
      const colors = serverLudoColors(validCount);
      const hostSeat = makeServerLudoSeat(0, colors[0], validVariant, {
        id: hostId,
        name: cleanHost,
        avatar: String(avatar || '⚡'),
        isBot: false,
      });

      const created: ServerRoom = sanitizeRoomConfig({
        id: roomId,
        code,
        name: `${cleanHost}'s Public Ludo Match`,
        createdAt: Date.now(),
        hostId,
        hostName: cleanHost,
        paragraph: DEFAULT_ROOM_PARAGRAPH,
        durationSeconds: 300,
        status: 'lobby',
        testFormat: 'game',
        selectedGame: 'ludo_typing_quest',
        opponentMode: 'players',
        isPrivate: false,
        maxPlayers: validCount,
        participants: [
          {
            id: hostId,
            name: cleanHost,
            avatar: String(avatar || '⚡'),
            isHost: true,
            isBot: false,
            role: 'player',
            progress: 0,
            typedChars: 0,
            errors: 0,
            currentWpm: 0,
            accuracy: 100,
            finished: false,
            formatChoice: 'game',
            gameChoice: 'ludo_typing_quest',
          },
        ],
        ludoState: {
          playerCount: validCount,
          variant: validVariant,
          safeStacksRule: false,
          difficulty: validDiff,
          seats: [hostSeat],
          currentSeatIdx: 0,
          turnPhase: 'ROLL',
          rolledDice: 0,
          consecutiveSixes: 0,
          turnNumber: 1,
          winnerSeatIdx: null,
          actionSeq: 1,
        },
      });

      activeRoomsMap.set(roomId, created);
      persistRoomsSoon();
      broadcastRoomsSnapshot();
      return res.json({
        success: true,
        matched: 'created_waiting',
        room: created,
        participantId: hostId,
      });
    } catch {
      return res.status(500).json({ success: false, message: 'Server error' });
    }
  });

  app.post('/api/ludo/action', (req: Request, res: Response) => {
    try {
      const { roomId, action } = req.body || {};
      if (!roomId || !action) {
        return res.status(400).json({ success: false, message: 'roomId and action are required.' });
      }
      const result = processServerLudoAction(String(roomId).slice(0, 64), action);
      if (!result.ok || !result.room) {
        return res.status(400).json({ success: false, message: result.error || 'Action rejected.' });
      }
      broadcastRoom(result.room.id, { type: 'room:updated', room: result.room });
      return res.json({ success: true, room: result.room });
    } catch {
      return res.status(500).json({ success: false, message: 'Server error' });
    }
  });

  // DELETE /api/rooms/:id — Delete / disband room (host verified when hostId is present)
  app.delete('/api/rooms/:id', (req: Request, res: Response) => {
    const roomId = String(req.params.id || '').slice(0, 64);
    const existing = activeRoomsMap.get(roomId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }
    const providedHostId = String(
      req.headers['x-room-host-id'] || (req.query.hostId as string) || ''
    ).trim();
    if (existing.hostId && providedHostId !== existing.hostId) {
      return res.status(403).json({
        success: false,
        message: 'Only the room host can delete this room.',
      });
    }
    const t = ludoBotTimers.get(roomId);
    if (t) {
      clearTimeout(t);
      ludoBotTimers.delete(roomId);
    }
    activeRoomsMap.delete(roomId);
    persistRoomsSoon();
    broadcastRoom(roomId, { type: 'room:deleted', roomId });
    broadcastRoomsSnapshot();
    return res.json({ success: true });
  });

  // ----------------------------------------------------
  // Frontend Serving (Vite dev middlewares or static production)
  // ----------------------------------------------------
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    const distIndexPath = path.resolve(distPath, 'index.html');
    app.use(express.static(distPath, { index: false }));
    app.get('*', (_req: Request, res: Response) => {
      const adCfg = getValidatedAdsenseConfig();
      const partnerNetworks = getValidatedPartnerAdNetworks();
      const partnerMetaTags = Object.values(partnerNetworks)
        .filter((net) => net.verificationMetaName && net.verificationContent)
        .map(
          (net) =>
            `    <meta name="${escapeHtmlAttr(net.verificationMetaName)}" content="${escapeHtmlAttr(
              net.verificationContent
            )}" />\n`
        )
        .join('');

      if ((adCfg.clientId || partnerMetaTags) && fs.existsSync(distIndexPath)) {
        try {
          const rawHtml = fs.readFileSync(distIndexPath, 'utf-8');
          let adTags = partnerMetaTags;
          if (adCfg.clientId) {
            const safeClient = escapeHtmlAttr(adCfg.clientId);
            adTags =
              `    <meta name="google-adsense-account" content="${safeClient}" />\n` +
              `    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
                adCfg.clientId
              )}" crossorigin="anonymous"></script>\n` +
              adTags;
          }
          return res.type('html').send(rawHtml.replace('</head>', `${adTags}  </head>`));
        } catch {
          // fallback to direct sendFile
        }
      }
      res.sendFile(distIndexPath);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  // Safe Express error handler (prevents malformed requests or oversized bodies from crashing or leaking stack traces)
  app.use((err: any, _req: Request, res: Response, _next: (e?: any) => void) => {
    if (res.headersSent) return;
    if (err && err.type === 'entity.too.large') {
      return res.status(413).json({
        success: false,
        message: 'Request payload is too large.',
      });
    }
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({
        success: false,
        message: 'Invalid JSON request body.',
      });
    }
    console.error('[server] unhandled request error:', err);
    return res.status(500).json({
      success: false,
      message: 'Something went wrong on the server. Please try again.',
    });
  });

  // Guard HTTP timeouts so slow/stalled clients cannot hold server sockets open forever
  httpServer.requestTimeout = 30000;
  httpServer.headersTimeout = 35000;
  httpServer.keepAliveTimeout = 10000;

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`PrimeTypist Full-Stack Server listening on http://0.0.0.0:${PORT}`);
  });
}

process.on('unhandledRejection', (reason) => {
  console.error('[server] unhandledRejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[server] uncaughtException:', err);
});

startServer();
