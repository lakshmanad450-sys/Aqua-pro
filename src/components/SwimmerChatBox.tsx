import { useEffect, useMemo, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import {
  addSwimmerChatMessage,
  ChatSender,
  getSwimmerChatMessages,
  markSwimmerChatRead,
  SwimmerChatMessage,
} from '../utils/swimmerChat';
import {
  loadChatsFromGoogleSheet,
  sendChatToGoogleSheet,
} from '../utils/googleSheetsData';

interface SwimmerChatBoxProps {
  swimmerId: string;
  swimmerName: string;
  sender: ChatSender;
  compact?: boolean;
  username?: string;
  password?: string;
}

export function SwimmerChatBox({
  swimmerId,
  swimmerName,
  sender,
  compact = false,
  username = '',
  password = '',
}: SwimmerChatBoxProps) {
  const [messages, setMessages] = useState<SwimmerChatMessage[]>([]);
  const [draft, setDraft] = useState('');

  const refresh = async () => {
    const localMessages = getSwimmerChatMessages(swimmerId);
    setMessages(localMessages);
    if (!username || !password) return;
    try {
      const result = await loadChatsFromGoogleSheet(
        swimmerId,
        username,
        password
      );
      if (result.success && result.messages) {
        setMessages(result.messages);
      }
    } catch {
      // Keep local messages if the sheet API is temporarily unavailable.
    }
  };

  useEffect(() => {
    void refresh();
    markSwimmerChatRead(swimmerId, sender);
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(timer);
  }, [swimmerId, sender]);

  const unreadCount = useMemo(
    () =>
      messages.filter(
        (message) =>
          message.sender !== sender && !message.readBy.includes(sender)
      ).length,
    [messages, sender]
  );

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const local = addSwimmerChatMessage(swimmerId, sender, text);
    setDraft('');
    if (username && password) {
      try {
        await sendChatToGoogleSheet(
          swimmerId,
          username,
          password,
          sender,
          text,
          local.id
        );
      } catch {
        // Message remains available locally and can be retried after reconnect.
      }
    }
    await refresh();
  };

  return (
    <section
      className={`bg-white border border-slate-200 rounded-2xl overflow-hidden ${
        compact ? '' : 'shadow-xs'
      }`}
    >
      <header className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-aqua-700" />
          <div>
            <h3 className="text-sm font-bold text-navy-900">
              Messages with {swimmerName}
            </h3>
            {unreadCount > 0 && (
              <p className="text-[11px] text-sky-700 font-semibold">
                {unreadCount} unread message{unreadCount === 1 ? '' : 's'}
              </p>
            )}
          </div>
        </div>
      </header>

      <div
        className={`overflow-y-auto space-y-2 p-3 bg-white ${
          compact ? 'h-64' : 'h-72'
        }`}
      >
        {messages.length === 0 ? (
          <p className="h-full flex items-center justify-center text-xs text-slate-500 text-center px-6">
            No messages yet. Start a conversation with {swimmerName}.
          </p>
        ) : (
          messages.map((message) => {
            const isMine = message.sender === sender;
            return (
              <div
                key={message.id}
                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-3 py-2 ${
                    isMine
                      ? 'bg-navy-900 text-white rounded-br-md'
                      : 'bg-sky-50 text-slate-900 border border-sky-100 rounded-bl-md'
                  }`}
                >
                  <p className="text-xs whitespace-pre-wrap break-words">
                    {message.message}
                  </p>
                  <p
                    className={`text-[10px] mt-1 ${
                      isMine ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {isMine
                      ? sender === 'coach'
                        ? 'Coach'
                        : 'You'
                      : sender === 'coach'
                        ? 'Swimmer'
                        : 'Coach'}
                    {' · '}
                    {new Date(message.createdAt).toLocaleString([], {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form
        onSubmit={handleSend}
        className="p-3 border-t border-slate-200 flex gap-2"
      >
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={`Message ${swimmerName}`}
          className="flex-1 h-10 rounded-lg border border-slate-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-aqua-500"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="h-10 w-10 shrink-0 rounded-lg bg-aqua-500 hover:bg-aqua-400 disabled:opacity-50 text-navy-950 flex items-center justify-center"
          aria-label="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </section>
  );
}
