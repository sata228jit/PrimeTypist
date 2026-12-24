import {
  TypingRoom,
  RoomParticipant,
  RoomTestFormat,
  RoomGameChoice,
  RoomRole,
  RoomOpponentMode,
  RoomVenueType,
} from '../types';

const CHANNEL_NAME = 'typepro_rooms_broadcast';

let channel: BroadcastChannel | null = null;
try {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    channel = new BroadcastChannel(CHANNEL_NAME);
  }
} catch {
  // Ignore if BroadcastChannel is unavailable
}

// Local mirror synced from WebSocket & REST server
let cachedRooms: TypingRoom[] = [];
let onlinePlayersCount = 1;
let isSocketConnected = false;
let wsInstance: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let activeSubscribedRoomId: string | null = null;
let activeParticipantId: string | null = null;
let activePlayerName: string = 'Typist';

type DirectoryListener = (rooms: TypingRoom[], onlineCount: number, wsOnline: boolean) => void;
type RoomUpdateListener = (room: TypingRoom) => void;
type RoomDeletedListener = () => void;

const directoryListeners = new Set<DirectoryListener>();
const roomUpdateListeners = new Map<string, Set<RoomUpdateListener>>();
const roomDeletedListeners = new Map<string, Set<RoomDeletedListener>>();

function notifyDirectoryListeners(): void {
  const snapshot = getActiveRooms();
  directoryListeners.forEach((cb) => cb(snapshot, onlinePlayersCount, isSocketConnected));
}

function notifyRoomUpdated(room: TypingRoom): void {
  upsertCachedRoom(room);
  const subs = roomUpdateListeners.get(room.id);
  if (subs) {
    subs.forEach((cb) => cb(room));
  }
  notifyDirectoryListeners();
}

function upsertCachedRoom(room: TypingRoom): void {
  const idx = cachedRooms.findIndex((r) => r.id === room.id);
  if (idx >= 0) {
    cachedRooms[idx] = room;
  } else {
    cachedRooms.unshift(room);
  }
}

function ensureWebSocketConnection(): void {
  if (typeof window === 'undefined') return;
  if (
    wsInstance &&
    (wsInstance.readyState === WebSocket.OPEN || wsInstance.readyState === WebSocket.CONNECTING)
  ) {
    return;
  }

  try {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/rooms`;
    const socket = new WebSocket(wsUrl);
    wsInstance = socket;

    socket.onopen = () => {
      isSocketConnected = true;
      if (activeSubscribedRoomId) {
        socket.send(
          JSON.stringify({
            type: 'room:subscribe',
            roomId: activeSubscribedRoomId,
            participantId: activeParticipantId,
            playerName: activePlayerName,
          })
        );
      }
      notifyDirectoryListeners();
    };

    socket.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data));
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'rooms:init' || msg.type === 'rooms:list') {
          if (Array.isArray(msg.rooms)) {
            cachedRooms = msg.rooms;
          }
          if (typeof msg.onlineCount === 'number') {
            onlinePlayersCount = Math.max(1, msg.onlineCount);
          }
          notifyDirectoryListeners();
        } else if (msg.type === 'presence:update') {
          if (typeof msg.onlineCount === 'number') {
            onlinePlayersCount = Math.max(1, msg.onlineCount);
            notifyDirectoryListeners();
          }
        } else if (msg.type === 'room:updated' && msg.room) {
          notifyRoomUpdated(msg.room as TypingRoom);
        } else if (msg.type === 'room:deleted' && msg.roomId) {
          const rid = String(msg.roomId);
          cachedRooms = cachedRooms.filter((r) => r.id !== rid);
          const delSubs = roomDeletedListeners.get(rid);
          if (delSubs) delSubs.forEach((cb) => cb());
          notifyDirectoryListeners();
        }
      } catch {
        // Ignore invalid frame
      }
    };

    socket.onclose = () => {
      isSocketConnected = false;
      wsInstance = null;
      notifyDirectoryListeners();
      if (!reconnectTimer) {
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          ensureWebSocketConnection();
        }, 2500);
      }
    };

    socket.onerror = () => {
      // Handled cleanly in onclose
    };
  } catch {
    // Fallback to HTTP polling if WebSocket blocked
  }
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'ROOM-';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export function getActiveRooms(): TypingRoom[] {
  const now = Date.now();
  return cachedRooms.filter((r) => now - r.createdAt < 6 * 60 * 60 * 1000);
}

export function getOnlinePlayersCount(): number {
  return Math.max(1, onlinePlayersCount);
}

export function isLiveSocketConnected(): boolean {
  return isSocketConnected;
}

export async function fetchActiveRooms(): Promise<{
  rooms: TypingRoom[];
  onlineCount: number;
}> {
  ensureWebSocketConnection();
  try {
    const res = await fetch('/api/rooms');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.rooms)) {
        cachedRooms = data.rooms;
      }
      if (typeof data.onlineCount === 'number') {
        onlinePlayersCount = Math.max(1, data.onlineCount);
      }
      notifyDirectoryListeners();
    }
  } catch {
    // Keep cachedRooms
  }
  return { rooms: getActiveRooms(), onlineCount: onlinePlayersCount };
}

export function subscribeToRoomDirectory(listener: DirectoryListener): () => void {
  ensureWebSocketConnection();
  directoryListeners.add(listener);
  listener(getActiveRooms(), onlinePlayersCount, isSocketConnected);
  fetchActiveRooms();
  return () => {
    directoryListeners.delete(listener);
  };
}

export function getRoom(codeOrId: string): TypingRoom | null {
  const rooms = getActiveRooms();
  const search = codeOrId.trim().toUpperCase();
  return rooms.find((r) => r.code.toUpperCase() === search || r.id === codeOrId) || null;
}

export function saveRoom(room: TypingRoom): void {
  upsertCachedRoom(room);
  broadcastRoomEvent({ type: 'ROOM_UPDATED', roomId: room.id, room });
  notifyDirectoryListeners();

  ensureWebSocketConnection();
  if (wsInstance && wsInstance.readyState === WebSocket.OPEN) {
    wsInstance.send(JSON.stringify({ type: 'room:sync', room }));
  } else {
    fetch('/api/rooms/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room }),
    }).catch(() => {});
  }
}

export function deleteRoom(roomId: string, hostId?: string): void {
  const cachedHostId =
    hostId || cachedRooms.find((r) => r.id === roomId)?.hostId || '';
  cachedRooms = cachedRooms.filter((r) => r.id !== roomId);
  broadcastRoomEvent({ type: 'ROOM_DELETED', roomId, room: null });
  notifyDirectoryListeners();

  fetch(`/api/rooms/${encodeURIComponent(roomId)}`, {
    method: 'DELETE',
    headers: cachedHostId ? { 'x-room-host-id': cachedHostId } : undefined,
  }).catch(() => {});
}

export interface CreateRoomParams {
  name: string;
  hostName: string;
  hostAvatar?: string;
  hostRole?: RoomRole;
  paragraph: string;
  topicTitle?: string;
  venueType?: RoomVenueType;
  organizationName?: string;
  minPassWpm?: number;
  minPassAccuracy?: number;
  durationSeconds: number;
  countdownSeconds?: number;
  intervalSeconds?: number;
  roundsCount?: number;
  testFormat?: RoomTestFormat;
  selectedGame?: RoomGameChoice;
  opponentMode?: RoomOpponentMode;
}

export async function createServerRoom(
  params: CreateRoomParams
): Promise<{ room: TypingRoom; participantId: string }> {
  ensureWebSocketConnection();
  try {
    const res = await fetch('/api/rooms/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.success && data.room) {
        upsertCachedRoom(data.room);
        notifyDirectoryListeners();
        return { room: data.room as TypingRoom, participantId: String(data.participantId) };
      }
    }
  } catch {
    // Fallback below
  }

  const localRoom = createRoom(params);
  return { room: localRoom, participantId: localRoom.participants[0].id };
}

export function createRoom(params: CreateRoomParams): TypingRoom {
  const roomId = 'room_' + Date.now();
  const code = generateRoomCode();
  const hostId = 'user_' + Math.random().toString(36).substring(2, 9);
  const testFormat = params.testFormat || 'game';
  const selectedGame = params.selectedGame || 'arena_clash';
  const role: RoomRole = testFormat === 'normal' ? 'player' : params.hostRole || 'player';
  const opponentMode: RoomOpponentMode = params.opponentMode || (testFormat === 'normal' ? 'players' : 'auto');

  const hostParticipant: RoomParticipant = {
    id: hostId,
    name: params.hostName.trim() || (testFormat === 'normal' ? 'Organizer' : 'Host Typist'),
    avatar: params.hostAvatar || (testFormat === 'normal' ? '🎓' : role === 'enemy' ? '😈' : '⚡'),
    isHost: true,
    role,
    progress: 0,
    typedChars: 0,
    errors: 0,
    currentWpm: 0,
    accuracy: 100,
    finished: false,
    formatChoice: testFormat,
    gameChoice: testFormat === 'normal' ? undefined : selectedGame,
    damageDealt: 0,
  };

  const participants: RoomParticipant[] = [hostParticipant];
  if (opponentMode === 'auto' || opponentMode === 'ai') {
    if (testFormat === 'normal') {
      participants.push(
        createBotContestant('Pace Benchmark (65 WPM)', 65, '⏱️', 'player'),
        createBotContestant('Pace Benchmark (45 WPM)', 45, '📘', 'player')
      );
    } else {
      const opposing: RoomRole = role === 'player' ? 'enemy' : 'player';
      participants.push(
        createBotContestant(
          opposing === 'enemy' ? 'AI Boss Hunter #1' : 'AI Striker #1',
          68,
          opposing === 'enemy' ? '😈' : '⚔️',
          opposing
        ),
        createBotContestant(
          opposing === 'enemy' ? 'AI Scout #2' : 'AI Rookie #2',
          46,
          opposing === 'enemy' ? '👾' : '🌱',
          opposing
        )
      );
    }
  }

  const newRoom: TypingRoom = {
    id: roomId,
    code,
    name: params.name.trim() || (testFormat === 'normal' ? `Speed Competition ${code}` : `Gaming Room ${code}`),
    createdAt: Date.now(),
    hostId,
    hostName: hostParticipant.name,
    paragraph: params.paragraph.trim(),
    topicTitle: params.topicTitle?.trim() || undefined,
    venueType: testFormat === 'normal' ? (params.venueType || 'school') : undefined,
    organizationName: testFormat === 'normal' ? (params.organizationName?.trim() || undefined) : undefined,
    minPassWpm: testFormat === 'normal' ? Math.max(0, Math.min(200, params.minPassWpm ?? 0)) : undefined,
    minPassAccuracy: testFormat === 'normal' ? Math.max(0, Math.min(100, params.minPassAccuracy ?? 0)) : undefined,
    durationSeconds: Math.max(10, Math.min(3600, params.durationSeconds || 60)),
    countdownSeconds: Math.max(0, Math.min(60, params.countdownSeconds ?? 3)),
    intervalSeconds: Math.max(0, Math.min(300, params.intervalSeconds ?? 10)),
    roundsCount: Math.max(1, Math.min(10, params.roundsCount ?? 1)),
    currentRound: 1,
    status: 'lobby',
    testFormat,
    selectedGame: testFormat === 'normal' ? undefined : selectedGame,
    opponentMode,
    participants,
    teamHp: { player: 1000, enemy: 1000, maxHp: 1000 },
    combatLog: [],
  };

  saveRoom(newRoom);
  return newRoom;
}

export async function joinServerRoom(
  codeOrId: string,
  participantName: string,
  avatar = '⚡',
  role: RoomRole = 'player'
): Promise<{ room: TypingRoom; participantId: string; error?: string } | null> {
  ensureWebSocketConnection();
  try {
    const res = await fetch('/api/rooms/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        codeOrId,
        participantName,
        avatar,
        role,
      }),
    });
    const data = await res.json();
    if (res.ok && data?.success && data.room) {
      upsertCachedRoom(data.room);
      notifyDirectoryListeners();
      return {
        room: data.room as TypingRoom,
        participantId: String(data.participantId),
      };
    }
    return {
      room: null as unknown as TypingRoom,
      participantId: '',
      error: data?.message || `Room "${codeOrId}" not found.`,
    };
  } catch {
    const fallback = joinRoom(codeOrId, participantName, avatar, role);
    return fallback;
  }
}

export function joinRoom(
  codeOrId: string,
  participantName: string,
  avatar = '⚡',
  role: RoomRole = 'player'
): { room: TypingRoom; participantId: string } | null {
  const room = getRoom(codeOrId);
  if (!room) return null;

  const participantId = 'user_' + Math.random().toString(36).substring(2, 9);
  const newParticipant: RoomParticipant = {
    id: participantId,
    name: participantName.trim() || `Contestant ${room.participants.length + 1}`,
    avatar,
    isHost: false,
    role,
    progress: 0,
    typedChars: 0,
    errors: 0,
    currentWpm: 0,
    accuracy: 100,
    finished: false,
    formatChoice: room.testFormat || 'game',
    gameChoice: room.selectedGame || 'arena_clash',
    damageDealt: 0,
  };

  const updatedRoom: TypingRoom = {
    ...room,
    participants: [...room.participants, newParticipant],
  };

  saveRoom(updatedRoom);
  return { room: updatedRoom, participantId };
}

export async function quickMatchServerRoom(params: {
  playerName: string;
  avatar?: string;
  role: RoomRole;
  selectedGame: RoomGameChoice;
  opponentMode: RoomOpponentMode;
  durationSeconds?: number;
  paragraph?: string;
}): Promise<{
  room: TypingRoom;
  participantId: string;
  matchedWith: 'players' | 'ai' | 'waiting_for_players';
  message: string;
}> {
  ensureWebSocketConnection();
  try {
    const res = await fetch('/api/rooms/quick-match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.success && data.room) {
        upsertCachedRoom(data.room);
        notifyDirectoryListeners();
        return {
          room: data.room as TypingRoom,
          participantId: String(data.participantId),
          matchedWith: data.matchedWith || 'ai',
          message: data.message || 'Connected to room!',
        };
      }
    }
  } catch {
    // Fallback if offline
  }

  const fallbackRoom = createRoom({
    name: `${params.playerName}'s Battle Room`,
    hostName: params.playerName,
    hostAvatar: params.avatar,
    hostRole: params.role,
    paragraph: params.paragraph || SAMPLE_ROOM_PARAGRAPHS[0],
    durationSeconds: params.durationSeconds || 60,
    testFormat: 'game',
    selectedGame: params.selectedGame,
    opponentMode: params.opponentMode,
  });

  return {
    room: fallbackRoom,
    participantId: fallbackRoom.participants[0].id,
    matchedWith: 'ai',
    message: 'Connected AI opponents automatically!',
  };
}

export function sendRoomCombatAction(
  roomId: string,
  action: {
    actionId: string;
    actorId: string;
    actorName: string;
    actorRole: RoomRole;
    actionType: 'attack' | 'shield' | 'ultimate';
    amount: number;
    word: string;
    wpm?: number;
    accuracy?: number;
    score?: number;
  }
): void {
  ensureWebSocketConnection();
  if (wsInstance && wsInstance.readyState === WebSocket.OPEN) {
    wsInstance.send(
      JSON.stringify({
        type: 'room:combat_action',
        roomId,
        action,
      })
    );
  } else {
    fetch('/api/rooms/combat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomId, action }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.room) notifyRoomUpdated(data.room);
      })
      .catch(() => {});
  }
}

export function createBotContestant(
  name: string,
  targetWpm: number,
  avatar = '🤖',
  role: RoomRole = 'enemy'
): RoomParticipant {
  return {
    id: 'bot_' + Math.random().toString(36).substring(2, 8),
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
    accuracy: Math.round(92 + Math.random() * 7),
    finished: false,
    damageDealt: 0,
  };
}

export function broadcastRoomEvent(payload: unknown): void {
  if (channel) {
    try {
      channel.postMessage(payload);
    } catch {
      // ignore
    }
  }
}

export function subscribeToRoomEvents(
  roomId: string,
  onUpdate: (updatedRoom: TypingRoom) => void,
  options?: {
    participantId?: string;
    playerName?: string;
    onDeleted?: () => void;
  }
): () => void {
  ensureWebSocketConnection();
  activeSubscribedRoomId = roomId;
  if (options?.participantId) activeParticipantId = options.participantId;
  if (options?.playerName) activePlayerName = options.playerName;

  if (wsInstance && wsInstance.readyState === WebSocket.OPEN) {
    wsInstance.send(
      JSON.stringify({
        type: 'room:subscribe',
        roomId,
        participantId: activeParticipantId,
        playerName: activePlayerName,
      })
    );
  }

  if (!roomUpdateListeners.has(roomId)) {
    roomUpdateListeners.set(roomId, new Set());
  }
  roomUpdateListeners.get(roomId)!.add(onUpdate);

  if (options?.onDeleted) {
    if (!roomDeletedListeners.has(roomId)) {
      roomDeletedListeners.set(roomId, new Set());
    }
    roomDeletedListeners.get(roomId)!.add(options.onDeleted);
  }

  const handleMessage = (e: MessageEvent) => {
    if (e.data && e.data.roomId === roomId && e.data.room) {
      onUpdate(e.data.room);
    }
  };

  if (channel) {
    channel.addEventListener('message', handleMessage);
  }

  return () => {
    roomUpdateListeners.get(roomId)?.delete(onUpdate);
    if (options?.onDeleted) {
      roomDeletedListeners.get(roomId)?.delete(options.onDeleted);
    }
    if (activeSubscribedRoomId === roomId) {
      activeSubscribedRoomId = null;
      if (wsInstance && wsInstance.readyState === WebSocket.OPEN) {
        wsInstance.send(JSON.stringify({ type: 'room:unsubscribe' }));
      }
    }
    if (channel) {
      channel.removeEventListener('message', handleMessage);
    }
  };
}

export const SAMPLE_ROOM_PARAGRAPHS = [
  `Touch typing is not merely about pressing keys rapidly; it is an art of muscle memory, steady posture, and uninterrupted flow across long documents.\n\nWhen your fingers glide smoothly over the home row without glancing down, your ideas translate directly into digital language at remarkable speed and precision.\n\nCompete with focus: read one word ahead of the cursor, maintain clean punctuation, and finish strong across every line.`,
  `In high-velocity software engineering and technical writing, speed and accuracy are inseparable companions that reinforce one another every single day.\n\nWriting expressive code, technical specifications, and detailed documentation requires tactile fluency and complete confidence across symbols, brackets, and multi-line structure.\n\nSustained focus beats frantic bursts—stay calm, hold your rhythm, and let accuracy carry your words per minute upward.`,
  `Great achievements in communication are forged through deliberate daily practice and calm concentration under pressure.\n\nJust ten minutes of focused long-sheet typing each day refines your finger cadence, reduces hesitation errors, and builds lasting endurance for real-world exams and competitions.\n\nEvery clean paragraph strengthens your neural pathways until effortless fluency becomes second nature.`,
  `High above the quiet coastal cliffs, a cool evening breeze swept across the lighthouse lantern room as ships charted their paths across the horizon.\n\nInside the signal station, every log entry was recorded with brisk accuracy, preserving weather readings, tidal shifts, and maritime dispatches through the night.\n\nThe quick brown fox jumped over the sleeping hound while bright stars shimmered across the dark ocean sky.`,
];

// ----------------------------------------------------
// Authoritative Online Ludo Multiplayer Client Helpers
// ----------------------------------------------------

export async function createLudoOnlineRoom(params: {
  hostName: string;
  hostAvatar?: string;
  playerCount: 2 | 3 | 4;
  variant: 'classic' | 'quick_start';
  safeStacksRule: boolean;
  difficulty: 'beginner' | 'intermediate' | 'advanced' | 'professional';
  isPrivate: boolean;
  roomName?: string;
}): Promise<{ room: TypingRoom; participantId: string } | { error: string }> {
  ensureWebSocketConnection();
  try {
    const res = await fetch('/api/ludo/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (res.ok && data?.success && data.room) {
      upsertCachedRoom(data.room);
      notifyDirectoryListeners();
      return { room: data.room as TypingRoom, participantId: String(data.participantId) };
    }
    return { error: data?.message || 'Unable to create online Ludo room.' };
  } catch {
    return { error: 'Network error connecting to multiplayer server.' };
  }
}

export async function joinLudoOnlineRoom(params: {
  codeOrId: string;
  playerName: string;
  avatar?: string;
}): Promise<{ room: TypingRoom; participantId: string } | { error: string }> {
  ensureWebSocketConnection();
  try {
    const res = await fetch('/api/ludo/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (res.ok && data?.success && data.room) {
      upsertCachedRoom(data.room);
      notifyDirectoryListeners();
      return { room: data.room as TypingRoom, participantId: String(data.participantId) };
    }
    return { error: data?.message || `Room "${params.codeOrId}" not found.` };
  } catch {
    return { error: 'Network error connecting to multiplayer server.' };
  }
}

export async function quickMatchLudoOnline(params: {
  playerName: string;
  avatar?: string;
  playerCount: 2 | 3 | 4;
  variant: 'classic' | 'quick_start';
  difficulty: 'beginner' | 'intermediate' | 'advanced' | 'professional';
}): Promise<
  | { room: TypingRoom; participantId: string; matched: 'joined_existing' | 'created_waiting' }
  | { error: string }
> {
  ensureWebSocketConnection();
  try {
    const res = await fetch('/api/ludo/quick-match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (res.ok && data?.success && data.room) {
      upsertCachedRoom(data.room);
      notifyDirectoryListeners();
      return {
        room: data.room as TypingRoom,
        participantId: String(data.participantId),
        matched: data.matched === 'joined_existing' ? 'joined_existing' : 'created_waiting',
      };
    }
    return { error: data?.message || 'Unable to match into Ludo room.' };
  } catch {
    return { error: 'Network error connecting to multiplayer server.' };
  }
}

export async function sendLudoServerAction(
  roomId: string,
  action: {
    actionId: string;
    type: 'roll' | 'move' | 'start' | 'start_with_bots' | 'rematch';
    participantId: string;
    tokenIdx?: number;
  }
): Promise<{ ok: boolean; room?: TypingRoom; error?: string }> {
  ensureWebSocketConnection();
  if (wsInstance && wsInstance.readyState === WebSocket.OPEN) {
    wsInstance.send(
      JSON.stringify({
        type: 'ludo:action',
        roomId,
        action,
      })
    );
    return { ok: true };
  }

  try {
    const res = await fetch('/api/ludo/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomId, action }),
    });
    const data = await res.json();
    if (res.ok && data?.success && data.room) {
      notifyRoomUpdated(data.room as TypingRoom);
      return { ok: true, room: data.room as TypingRoom };
    }
    return { ok: false, error: data?.message || 'Action rejected by server.' };
  } catch {
    return { ok: false, error: 'Connection lost during action.' };
  }
}
