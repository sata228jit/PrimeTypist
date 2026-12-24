import { TypistMeeting, MeetingChatMessage } from '../types';

const INITIAL_MEETINGS: TypistMeeting[] = [
  {
    id: 'meet_community_sprint',
    code: 'MEET-7710',
    title: 'Global 80+ WPM Speed Sprint & Grammar Q&A',
    agenda: 'Live group typing sprints, keyboard switch discussion, and grammar accuracy drills.',
    hostId: 'host_alex',
    hostName: 'Alex Mercer',
    createdAt: Date.now() - 15 * 60 * 1000,
    isLive: true,
    participants: [
      {
        id: 'host_alex',
        name: 'Alex Mercer (Host)',
        avatar: '🎙️',
        isHost: true,
        audioMuted: false,
        videoOff: false,
        isSpeaking: true,
        wpm: 88,
      },
      {
        id: 'user_sarah',
        name: 'Sarah Chen',
        avatar: '👩‍💻',
        isHost: false,
        audioMuted: true,
        videoOff: false,
        wpm: 76,
      },
      {
        id: 'user_marcus',
        name: 'Marcus Vance',
        avatar: '⚡',
        isHost: false,
        audioMuted: false,
        videoOff: true,
        wpm: 94,
      },
    ],
    chatMessages: [
      {
        id: 'msg_1',
        senderId: 'host_alex',
        senderName: 'Alex Mercer',
        text: 'Welcome everyone! In this sprint we are aiming for 85+ WPM with clean grammar and zero typos.',
        timestamp: 'Just now',
      },
      {
        id: 'user_sarah',
        senderId: 'user_sarah',
        senderName: 'Sarah Chen',
        text: 'Ready! Testing my tactile keyboard switches.',
        timestamp: '1m ago',
      },
    ],
    scratchpadText:
      '=== PrimeTypist Sprint Scratchpad ===\nTopic: High-Accuracy Grammar Speed Practice\nNotes:\n- Home row accuracy directly improves net WPM.\n- Target: 98.5% precision minimum on the 10 Crore grammar word stream.\n- Sprint 1 starts at the top of the hour.',
  },
  {
    id: 'meet_grammar_marathon',
    code: 'MEET-3204',
    title: '10 Crore Word Grammar Marathon',
    agenda: 'Peer practice for endurance typing across structured English sentences and clauses.',
    hostId: 'host_elena',
    hostName: 'Elena Rostova',
    createdAt: Date.now() - 35 * 60 * 1000,
    isLive: true,
    participants: [
      {
        id: 'host_elena',
        name: 'Elena Rostova',
        avatar: '🎧',
        isHost: true,
        audioMuted: false,
        videoOff: false,
        isSpeaking: false,
        wpm: 82,
      },
      {
        id: 'user_dev',
        name: 'David Kim',
        avatar: '🚀',
        isHost: false,
        audioMuted: true,
        videoOff: false,
        wpm: 79,
      },
    ],
    chatMessages: [
      {
        id: 'm1',
        senderId: 'host_elena',
        senderName: 'Elena Rostova',
        text: 'Feel free to paste your current WPM scores in the scratchpad to track our 10 Crore word milestone.',
        timestamp: '2m ago',
      },
    ],
    scratchpadText:
      '=== 10 Crore Grammar Word Challenge ===\nFocus: Subject-verb agreement, articles (a/an), and tense flow\nTarget: 10,00,00,000 structured English words\nStatus: Endurance sprint live with 2 verified typists.',
  },
];

// In-memory client mirror with BroadcastChannel sync
let cachedMeetings: TypistMeeting[] = [...INITIAL_MEETINGS];
let meetingListeners = new Set<(meetings: TypistMeeting[]) => void>();
const meetingUpdateListeners = new Map<string, Set<(meeting: TypistMeeting) => void>>();

let meetingChannel: BroadcastChannel | null = null;
try {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    meetingChannel = new BroadcastChannel('typemeet_broadcast_channel');
    meetingChannel.onmessage = (e) => {
      if (e.data?.type === 'MEETING_UPDATED' && e.data.meeting) {
        upsertMeeting(e.data.meeting);
      }
    };
  }
} catch {
  // Ignore
}

function notifyMeetingListeners() {
  meetingListeners.forEach((cb) => cb([...cachedMeetings]));
}

function upsertMeeting(meeting: TypistMeeting) {
  const idx = cachedMeetings.findIndex((m) => m.id === meeting.id);
  if (idx >= 0) {
    cachedMeetings[idx] = meeting;
  } else {
    cachedMeetings.unshift(meeting);
  }
  notifyMeetingListeners();
  const subs = meetingUpdateListeners.get(meeting.id);
  if (subs) {
    subs.forEach((cb) => cb(meeting));
  }
}

export function generateMeetingCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `MEET-${num}`;
}

export function getActiveMeetings(): TypistMeeting[] {
  return [...cachedMeetings];
}

export function subscribeToMeetings(callback: (meetings: TypistMeeting[]) => void): () => void {
  meetingListeners.add(callback);
  callback(getActiveMeetings());
  return () => {
    meetingListeners.delete(callback);
  };
}

export function getMeeting(codeOrId: string): TypistMeeting | null {
  const clean = codeOrId.trim().toUpperCase();
  return cachedMeetings.find((m) => m.id === codeOrId || m.code.toUpperCase() === clean) || null;
}

export function createMeeting(params: {
  title: string;
  agenda?: string;
  hostName: string;
  hostAvatar?: string;
  userWpm?: number;
}): TypistMeeting {
  const id = `meet_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const code = generateMeetingCode();

  const hostParticipant = {
    id: `user_${Date.now()}`,
    name: params.hostName.trim() || 'Host Typist',
    avatar: params.hostAvatar || '🎙️',
    isHost: true,
    audioMuted: false,
    videoOff: false,
    isSpeaking: true,
    wpm: params.userWpm || 65,
  };

  const newMeeting: TypistMeeting = {
    id,
    code,
    title: params.title.trim() || `Typist Meet ${code}`,
    agenda: params.agenda?.trim() || 'Real-time collaborative typing and audio meeting.',
    hostId: hostParticipant.id,
    hostName: hostParticipant.name,
    createdAt: Date.now(),
    participants: [hostParticipant],
    chatMessages: [
      {
        id: `msg_${Date.now()}`,
        senderId: hostParticipant.id,
        senderName: hostParticipant.name,
        text: `Welcome to ${params.title}! Feel free to unmute or collaborate in the shared scratchpad.`,
        timestamp: 'Just now',
      },
    ],
    scratchpadText: `=== ${params.title} ===\nAgenda: ${params.agenda || 'Live typing & voice collaboration'}\nNotes:\n- Host: ${hostParticipant.name}\n- Live participants can type together here in real time.`,
    isLive: true,
  };

  upsertMeeting(newMeeting);
  if (meetingChannel) {
    meetingChannel.postMessage({ type: 'MEETING_UPDATED', meeting: newMeeting });
  }

  return newMeeting;
}

export function joinMeeting(
  codeOrId: string,
  participantName: string,
  avatar = '💻',
  userWpm = 60
): { meeting: TypistMeeting; participantId: string } | null {
  const meeting = getMeeting(codeOrId);
  if (!meeting) return null;

  const participantId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const newParticipant = {
    id: participantId,
    name: participantName.trim() || `Typist ${meeting.participants.length + 1}`,
    avatar,
    isHost: false,
    audioMuted: true,
    videoOff: false,
    wpm: userWpm,
  };

  const joinMsg: MeetingChatMessage = {
    id: `msg_${Date.now()}`,
    senderId: participantId,
    senderName: newParticipant.name,
    text: `${newParticipant.name} has joined the meeting.`,
    timestamp: 'Just now',
  };

  const updated: TypistMeeting = {
    ...meeting,
    participants: [...meeting.participants, newParticipant],
    chatMessages: [...meeting.chatMessages, joinMsg],
  };

  upsertMeeting(updated);
  if (meetingChannel) {
    meetingChannel.postMessage({ type: 'MEETING_UPDATED', meeting: updated });
  }

  return { meeting: updated, participantId };
}

export function sendMeetingChatMessage(
  meetingId: string,
  senderId: string,
  senderName: string,
  text: string
): void {
  const meeting = getMeeting(meetingId);
  if (!meeting || !text.trim()) return;

  const newMsg: MeetingChatMessage = {
    id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
    senderId,
    senderName,
    text: text.trim(),
    timestamp: 'Just now',
  };

  const updated: TypistMeeting = {
    ...meeting,
    chatMessages: [...meeting.chatMessages, newMsg],
  };

  upsertMeeting(updated);
  if (meetingChannel) {
    meetingChannel.postMessage({ type: 'MEETING_UPDATED', meeting: updated });
  }
}

export function updateMeetingScratchpad(meetingId: string, scratchpadText: string): void {
  const meeting = getMeeting(meetingId);
  if (!meeting) return;

  const updated: TypistMeeting = {
    ...meeting,
    scratchpadText,
  };

  upsertMeeting(updated);
  if (meetingChannel) {
    meetingChannel.postMessage({ type: 'MEETING_UPDATED', meeting: updated });
  }
}

export function toggleMeetingMedia(
  meetingId: string,
  participantId: string,
  kind: 'audio' | 'video'
): void {
  const meeting = getMeeting(meetingId);
  if (!meeting) return;

  const updatedParticipants = meeting.participants.map((p) => {
    if (p.id !== participantId) return p;
    if (kind === 'audio') {
      return { ...p, audioMuted: !p.audioMuted };
    }
    return { ...p, videoOff: !p.videoOff };
  });

  const updated: TypistMeeting = {
    ...meeting,
    participants: updatedParticipants,
  };

  upsertMeeting(updated);
  if (meetingChannel) {
    meetingChannel.postMessage({ type: 'MEETING_UPDATED', meeting: updated });
  }
}

export function toggleRaiseHand(meetingId: string, participantId: string): boolean {
  const meeting = getMeeting(meetingId);
  if (!meeting) return false;

  let handState = false;
  const updatedParticipants = meeting.participants.map((p) => {
    if (p.id !== participantId) return p;
    handState = !p.handRaised;
    return { ...p, handRaised: handState };
  });

  const updated: TypistMeeting = {
    ...meeting,
    participants: updatedParticipants,
  };

  upsertMeeting(updated);
  if (meetingChannel) {
    meetingChannel.postMessage({ type: 'MEETING_UPDATED', meeting: updated });
  }
  return handState;
}

export function sendMeetingReaction(
  meetingId: string,
  participantId: string,
  reactionEmoji: string
): void {
  const meeting = getMeeting(meetingId);
  if (!meeting) return;

  const updatedParticipants = meeting.participants.map((p) => {
    if (p.id !== participantId) return p;
    return { ...p, reaction: reactionEmoji };
  });

  const updated: TypistMeeting = {
    ...meeting,
    participants: updatedParticipants,
  };

  upsertMeeting(updated);
  if (meetingChannel) {
    meetingChannel.postMessage({ type: 'MEETING_UPDATED', meeting: updated });
  }

  // Clear reaction after 4 seconds
  setTimeout(() => {
    const fresh = getMeeting(meetingId);
    if (!fresh) return;
    const clearedParticipants = fresh.participants.map((p) => {
      if (p.id !== participantId || p.reaction !== reactionEmoji) return p;
      return { ...p, reaction: undefined };
    });
    upsertMeeting({ ...fresh, participants: clearedParticipants });
  }, 4000);
}

export function toggleScreenShare(
  meetingId: string,
  participantId: string,
  isSharing: boolean
): void {
  const meeting = getMeeting(meetingId);
  if (!meeting) return;

  const updatedParticipants = meeting.participants.map((p) => {
    if (p.id !== participantId) return p;
    return { ...p, isScreenSharing: isSharing };
  });

  const updated: TypistMeeting = {
    ...meeting,
    participants: updatedParticipants,
  };

  upsertMeeting(updated);
  if (meetingChannel) {
    meetingChannel.postMessage({ type: 'MEETING_UPDATED', meeting: updated });
  }
}

export function toggleCaptions(meetingId: string, enabled: boolean): void {
  const meeting = getMeeting(meetingId);
  if (!meeting) return;

  const updated: TypistMeeting = {
    ...meeting,
    captionsEnabled: enabled,
  };

  upsertMeeting(updated);
  if (meetingChannel) {
    meetingChannel.postMessage({ type: 'MEETING_UPDATED', meeting: updated });
  }
}

export function addMeetingCaption(
  meetingId: string,
  speakerName: string,
  text: string
): void {
  const meeting = getMeeting(meetingId);
  if (!meeting || !text.trim()) return;

  const newCaption = {
    id: `cap_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
    speakerName,
    text: text.trim(),
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };

  const existing = meeting.recentCaptions || [];
  const updatedCaptions = [...existing.slice(-4), newCaption];

  const updated: TypistMeeting = {
    ...meeting,
    recentCaptions: updatedCaptions,
  };

  upsertMeeting(updated);
  if (meetingChannel) {
    meetingChannel.postMessage({ type: 'MEETING_UPDATED', meeting: updated });
  }
}

export function subscribeToMeetingEvents(
  meetingId: string,
  callback: (meeting: TypistMeeting) => void
): () => void {
  if (!meetingUpdateListeners.has(meetingId)) {
    meetingUpdateListeners.set(meetingId, new Set());
  }
  meetingUpdateListeners.get(meetingId)!.add(callback);

  const current = getMeeting(meetingId);
  if (current) callback(current);

  return () => {
    meetingUpdateListeners.get(meetingId)?.delete(callback);
  };
}
