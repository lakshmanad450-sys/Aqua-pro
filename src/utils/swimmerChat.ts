export type ChatSender = 'coach' | 'swimmer';

export interface SwimmerChatMessage {
  id: string;
  swimmerId: string;
  sender: ChatSender;
  message: string;
  createdAt: number;
  readBy: ChatSender[];
}

export const STORAGE_SWIMMER_CHAT_KEY =
  'aquapulse_pro_swimmer_chat_v1';

export function loadSwimmerChat(): Record<string, SwimmerChatMessage[]> {
  try {
    const raw = localStorage.getItem(STORAGE_SWIMMER_CHAT_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveSwimmerChat(
  chat: Record<string, SwimmerChatMessage[]>
) {
  localStorage.setItem(STORAGE_SWIMMER_CHAT_KEY, JSON.stringify(chat));
}

export function getSwimmerChatMessages(
  swimmerId: string
): SwimmerChatMessage[] {
  return (loadSwimmerChat()[swimmerId] ?? []).sort(
    (a, b) => a.createdAt - b.createdAt
  );
}

export function addSwimmerChatMessage(
  swimmerId: string,
  sender: ChatSender,
  message: string
) {
  const chat = loadSwimmerChat();
  const next: SwimmerChatMessage = {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    swimmerId,
    sender,
    message: message.trim(),
    createdAt: Date.now(),
    readBy: [sender],
  };
  chat[swimmerId] = [...(chat[swimmerId] ?? []), next].slice(-500);
  saveSwimmerChat(chat);
  return next;
}

export function markSwimmerChatRead(
  swimmerId: string,
  reader: ChatSender
) {
  const chat = loadSwimmerChat();
  chat[swimmerId] = (chat[swimmerId] ?? []).map((message) =>
    message.readBy.includes(reader)
      ? message
      : { ...message, readBy: [...message.readBy, reader] }
  );
  saveSwimmerChat(chat);
}
