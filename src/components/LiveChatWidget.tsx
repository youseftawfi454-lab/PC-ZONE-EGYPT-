import React, { useEffect, useRef, useState } from 'react';
import { Home, MessageSquare, Send, User, X } from 'lucide-react';
import { TEXT, type Lang } from '../i18n/translations.ts';
import { apiFetch, type ApiUser, type ChatMessage } from '../lib/api.ts';

interface LiveChatWidgetProps {
  lang: Lang;
  user: ApiUser | null;
  openSignal?: number;
}

const CHAT_ROOM_STORAGE_KEY = 'betar_chat_room_code';

export const LiveChatWidget: React.FC<LiveChatWidgetProps> = ({ lang, user, openSignal = 0 }) => {
  const t = TEXT[lang];
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'home' | 'chat'>('chat');
  const [roomCode, setRoomCode] = useState<string>(() => {
    try {
      return window.localStorage.getItem(CHAT_ROOM_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const prevUserIdRef = useRef<number | null>(user?.id ?? null);

  useEffect(() => {
    if (openSignal > 0) {
      setOpen(true);
      setActiveTab('chat');
    }
  }, [openSignal]);

  const persistRoomCode = (code: string) => {
    setRoomCode(code);
    try {
      if (code) window.localStorage.setItem(CHAT_ROOM_STORAGE_KEY, code);
      else window.localStorage.removeItem(CHAT_ROOM_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const sendPresence = (targetRoomCode: string, isOnline: boolean, useBeacon = false) => {
    if (!targetRoomCode) return;
    const payload = JSON.stringify({ roomCode: targetRoomCode, online: isOnline });
    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        const blob = new Blob([payload], { type: 'application/json' });
        if (navigator.sendBeacon('/api/chat/presence', blob)) {
          return;
        }
      } catch {
        // fallback to fetch keepalive
      }
    }
    fetch('/api/chat/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: !isOnline,
    }).catch(() => {});
  };

  // Sync chat room with customer account on login/logout
  useEffect(() => {
    const prevId = prevUserIdRef.current;
    const nextId = user?.id ?? null;
    prevUserIdRef.current = nextId;

    if (prevId && !nextId) {
      if (roomCode) {
        sendPresence(roomCode, false, true);
      }
      persistRoomCode('');
      setMessages([]);
      return;
    }

    if (!nextId) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch<{ room: { room_code: string } | null; messages: ChatMessage[] }>(
          '/api/chat/messages'
        );
        if (cancelled) return;
        if (res.room?.room_code) {
          persistRoomCode(res.room.room_code);
          setMessages(res.messages || []);
          return;
        }
        const storedGuestCode = (() => {
          try {
            return window.localStorage.getItem(CHAT_ROOM_STORAGE_KEY) || '';
          } catch {
            return '';
          }
        })();
        if (storedGuestCode) {
          const claimed = await apiFetch<{ room: { room_code: string } | null; messages: ChatMessage[] }>(
            '/api/chat/claim',
            {
              method: 'POST',
              body: JSON.stringify({ roomCode: storedGuestCode }),
            }
          );
          if (!cancelled && claimed.room?.room_code) {
            persistRoomCode(claimed.room.room_code);
            setMessages(claimed.messages || []);
          }
        }
      } catch {
        // silent fallback
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const loadMessages = async () => {
    if (!roomCode && !user) return;
    try {
      const qs = !user && roomCode ? `?roomCode=${encodeURIComponent(roomCode)}` : roomCode ? `?roomCode=${encodeURIComponent(roomCode)}` : '';
      const res = await apiFetch<{ room: { room_code: string } | null; messages: ChatMessage[] }>(
        `/api/chat/messages${qs}`
      );
      if (res.room?.room_code && res.room.room_code !== roomCode) {
        persistRoomCode(res.room.room_code);
      }
      setMessages(res.messages || []);
      setErrorMsg('');
    } catch {
      // silent polling retry
    }
  };

  useEffect(() => {
    if (!open) return;
    loadMessages();
    const timer = window.setInterval(loadMessages, 3000);
    return () => window.clearInterval(timer);
  }, [open, roomCode, user?.id]);

  // Live customer presence heartbeat for Admin Inbox Eye indicator
  useEffect(() => {
    if (!roomCode) return;
    const isVisible = () =>
      typeof document === 'undefined' || document.visibilityState !== 'hidden';

    sendPresence(roomCode, isVisible());

    const heartbeat = window.setInterval(() => {
      if (isVisible()) {
        sendPresence(roomCode, true);
      }
    }, 10000);

    const handleVisibilityChange = () => {
      sendPresence(roomCode, isVisible(), !isVisible());
    };

    const handleUnload = () => {
      sendPresence(roomCode, false, true);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      window.clearInterval(heartbeat);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [roomCode]);

  useEffect(() => {
    if (open && activeTab === 'chat') {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, open, activeTab]);

  const sendMessage = async (textToSend?: string) => {
    const cleanText = (textToSend ?? draft).trim();
    if (!cleanText || sending) return;

    setErrorMsg('');
    setSending(true);
    try {
      const res = await apiFetch<{ roomCode: string; message: ChatMessage }>('/api/chat/send', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: roomCode || undefined,
          customerName: user?.name || guestName.trim() || (lang === 'ar' ? 'زائر' : 'Guest Customer'),
          customerPhone: user?.phone || guestPhone.trim(),
          senderType: 'customer',
          messageText: cleanText,
        }),
      });

      if (res.roomCode && res.roomCode !== roomCode) {
        persistRoomCode(res.roomCode);
      }

      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      if (!textToSend) setDraft('');
      setActiveTab('chat');
    } catch (err: any) {
      setErrorMsg(err.message || (lang === 'ar' ? 'تعذر إرسال الرسالة' : 'Could not send message'));
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  return (
    <>
      {/* Floating Circular Chat Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={lang === 'ar' ? 'فتح الدردشة المباشرة' : 'Open live chat'}
          className="fixed bottom-4 sm:bottom-5 end-4 sm:end-5 z-40 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#162A45] hover:bg-[#1CA3EC] text-white shadow-xl flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
        >
          <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>
      )}

      {/* Persistent Chat Drawer */}
      {open && (
        <div
          className="fixed bottom-4 end-4 z-50 w-[calc(100vw-2rem)] sm:w-[370px] h-[520px] max-h-[85vh] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
          role="dialog"
          aria-modal="false"
          aria-label={t.chatTabChat}
        >
          {/* Navy/Blue Header */}
          <div className="bg-gradient-to-br from-[#162A45] to-[#1CA3EC] text-white px-5 pt-4 pb-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex -space-x-2 rtl:space-x-reverse">
                <span className="w-8 h-8 rounded-full bg-white/25 border-2 border-[#0f3860] flex items-center justify-center">
                  <User className="w-4 h-4 text-white" />
                </span>
                <span className="w-8 h-8 rounded-full bg-white/25 border-2 border-[#0f3860] flex items-center justify-center text-xs font-bold">
                  PZ
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={lang === 'ar' ? 'إغلاق الدردشة' : 'Close chat'}
                className="p-1.5 rounded-xl text-white/90 hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <h3 className="text-xl font-extrabold">{t.chatWelcomeTitle}</h3>
            <p className="text-xs sm:text-sm text-sky-100 mt-0.5">
              {user
                ? lang === 'ar'
                  ? `متصل بحسابك (${user.name}) — يتم حفظ المحادثة تلقائياً`
                  : `Synced to ${user.name}'s account — history saved`
                : t.chatWelcomeSub}
            </p>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
            {activeTab === 'home' ? (
              <div className="space-y-3">
                {!user && (
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {lang === 'ar' ? 'بياناتك للتواصل السريع (اختياري)' : 'Your contact info (optional)'}
                    </div>
                    <input
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder={lang === 'ar' ? 'الاسم' : 'Your Name'}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                    />
                    <input
                      type="tel"
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder={lang === 'ar' ? 'رقم الهاتف (010...)' : 'Phone (010...)'}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono-num"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-500">
                    {lang === 'ar' ? 'أسئلة سريعة' : 'Quick Questions'}
                  </div>
                  {[
                    lang === 'ar'
                      ? 'هل الشحن متاح لجميع محافظات مصر؟'
                      : 'Do you deliver across all Egyptian governorates?',
                    lang === 'ar'
                      ? 'ما هي مدة الضمان على أجهزة اللابتوب والاستيراد؟'
                      : 'What warranty is included on new & used laptops?',
                    lang === 'ar'
                      ? 'أحتاج ترشيح جهاز مناسب لعملي وميزانيتي'
                      : 'I need help choosing a PC for my budget',
                  ].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="w-full text-start px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-sky-500 transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.length === 0 ? (
                  <div className="text-center py-8 space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'ar'
                        ? 'ابدأ المحادثة وسيرد عليك فريق الدعم فوراً.'
                        : 'Start a conversation and our team will reply promptly.'}
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isCustomer = msg.sender_type === 'customer';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                      >
                        <span className="text-[10px] font-semibold text-slate-400 mb-0.5 px-1">
                          {msg.sender_name}
                        </span>
                        <div
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs sm:text-sm leading-relaxed ${
                            isCustomer
                              ? 'bg-sky-700 text-white rounded-ee-xs'
                              : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-es-xs'
                          }`}
                        >
                          {msg.message_text}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={listEndRef} />
              </>
            )}

            {errorMsg && (
              <p className="text-xs text-rose-600 font-semibold text-center">{errorMsg}</p>
            )}
          </div>

          {/* Chat Input Box */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t.chatInputPlaceholder}
              aria-label={t.chatInputPlaceholder}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-sky-600"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label={lang === 'ar' ? 'إرسال' : 'Send'}
              className="p-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          {/* Bottom Tabs (Matches Screenshot 1) */}
          <div className="grid grid-cols-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className={`py-2.5 flex flex-col items-center gap-0.5 cursor-pointer ${
                activeTab === 'home' ? 'text-sky-700 dark:text-sky-400' : 'text-slate-500'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>{t.chatTabHome}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`py-2.5 flex flex-col items-center gap-0.5 cursor-pointer ${
                activeTab === 'chat' ? 'text-sky-700 dark:text-sky-400' : 'text-slate-500'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>{t.chatTabChat}</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
