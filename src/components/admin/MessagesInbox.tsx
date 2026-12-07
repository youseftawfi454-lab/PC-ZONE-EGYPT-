import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { apiFetch, type ChatMessage, type ChatRoom } from '../../lib/api.ts';

interface MessagesInboxProps {
  staffDisplayName?: string;
  initialRoomCode?: string;
  onRefreshOverview?: () => Promise<void> | void;
  onAuthError?: (err: any, fallbackMessage: string) => Promise<void> | void;
}

export const MessagesInbox: React.FC<MessagesInboxProps> = ({
  staffDisplayName,
  initialRoomCode,
  onRefreshOverview,
  onAuthError,
}) => {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoomCode, setSelectedRoomCode] = useState(initialRoomCode || '');
  const [roomMessages, setRoomMessages] = useState<ChatMessage[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'closed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [staffReply, setStaffReply] = useState('');
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (initialRoomCode) {
      setSelectedRoomCode(initialRoomCode);
    }
  }, [initialRoomCode]);

  const loadChatRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const res = await apiFetch<{ rooms: ChatRoom[] }>('/api/chat/rooms');
      const list = Array.isArray(res?.rooms) ? res.rooms : [];
      setRooms(list);
      setSelectedRoomCode((prev) => prev || list[0]?.room_code || '');
    } catch (err: any) {
      if (onAuthError && err?.status === 401) {
        await onAuthError(err, 'انتهت الجلسة.');
        return;
      }
      setErrorMsg(err?.message || 'تعذر تحميل صندوق الرسائل والمحادثات.');
    } finally {
      setLoadingRooms(false);
    }
  }, [onAuthError]);

  const loadRoomMessages = useCallback(
    async (code: string) => {
      if (!code) return;
      try {
        const res = await apiFetch<{ messages: ChatMessage[] }>(
          `/api/chat/messages?roomCode=${encodeURIComponent(code)}`
        );
        setRoomMessages(Array.isArray(res?.messages) ? res.messages : []);
      } catch (err: any) {
        if (onAuthError && err?.status === 401) {
          await onAuthError(err, 'انتهت الجلسة.');
        }
      }
    },
    [onAuthError]
  );

  useEffect(() => {
    void loadChatRooms();
  }, [loadChatRooms]);

  useEffect(() => {
    if (selectedRoomCode) {
      void loadRoomMessages(selectedRoomCode);
    }
  }, [selectedRoomCode, loadRoomMessages]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadChatRooms();
      if (selectedRoomCode) void loadRoomMessages(selectedRoomCode);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [selectedRoomCode, loadChatRooms, loadRoomMessages]);

  const handleSendStaffReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffReply.trim() || !selectedRoomCode || sendingReply) return;
    setSendingReply(true);
    setErrorMsg('');
    try {
      const res = await apiFetch<{ message: ChatMessage }>('/api/chat/send', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: selectedRoomCode,
          senderType: 'staff',
          senderName: staffDisplayName || 'دعم PC Zone Store',
          messageText: staffReply.trim(),
        }),
      });
      setStaffReply('');
      if (res?.message) {
        setRoomMessages((prev) =>
          prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
        );
      }
      await loadRoomMessages(selectedRoomCode);
      await loadChatRooms();
    } catch (err: any) {
      if (onAuthError && err?.status === 401) {
        await onAuthError(err, 'انتهت الجلسة.');
        return;
      }
      setErrorMsg(err?.message || 'فشل إرسال الرد.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleToggleRoomStatus = async (room: ChatRoom) => {
    const nextStatus = room.status === 'closed' ? 'open' : 'closed';
    setErrorMsg('');
    try {
      await apiFetch(`/api/admin/chat/rooms/${encodeURIComponent(room.room_code)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadChatRooms();
      await onRefreshOverview?.();
    } catch (err: any) {
      if (onAuthError && err?.status === 401) {
        await onAuthError(err, 'انتهت الجلسة.');
        return;
      }
      setErrorMsg(err?.message || 'فشل تحديث حالة المحادثة.');
    }
  };

  const openCount = useMemo(
    () => rooms.filter((r) => r.status !== 'closed').length,
    [rooms]
  );
  const closedCount = useMemo(
    () => rooms.filter((r) => r.status === 'closed').length,
    [rooms]
  );

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooms.filter((r) => {
      if (statusFilter === 'open' && r.status === 'closed') return false;
      if (statusFilter === 'closed' && r.status !== 'closed') return false;
      if (!q) return true;
      return (
        String(r.customer_name || '').toLowerCase().includes(q) ||
        String(r.customer_phone || '').toLowerCase().includes(q) ||
        String(r.customer_email || '').toLowerCase().includes(q) ||
        String(r.room_code || '').toLowerCase().includes(q)
      );
    });
  }, [rooms, statusFilter, searchQuery]);

  const activeRoom = rooms.find((r) => r.room_code === selectedRoomCode);

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </span>
          <button type="button" onClick={() => setErrorMsg('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-[#162A45] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            الكل (<span className="font-mono-num">{rooms.length}</span>)
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('open')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              statusFilter === 'open'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            مفتوحة (<span className="font-mono-num">{openCount}</span>)
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('closed')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              statusFilter === 'closed'
                ? 'bg-slate-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            مغلقة (<span className="font-mono-num">{closedCount}</span>)
          </button>
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم العميل أو الهاتف أو كود المحادثة..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 ps-9 pe-3 py-1.5 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={loadChatRooms}
            aria-label="تحديث المحادثات"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0099E5] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loadingRooms ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Inbox Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 min-h-[480px]">
        <div className="md:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2 overflow-y-auto max-h-[540px]">
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-xs font-extrabold text-slate-500 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#0099E5]" />
              <span>صندوق المحادثات ({filteredRooms.length})</span>
            </span>
          </div>
          {filteredRooms.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-8">
              لا توجد رسائل عملاء مطابقة للتصفية الحالية.
            </p>
          ) : (
            filteredRooms.map((r) => (
              <button
                key={r.room_code}
                type="button"
                onClick={() => setSelectedRoomCode(r.room_code)}
                className={`w-full text-start p-3 rounded-xl border transition-colors cursor-pointer ${
                  selectedRoomCode === r.room_code
                    ? 'border-[#0099E5] bg-sky-50 dark:bg-sky-950/40'
                    : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {r.customer_name}
                  </span>
                  <span
                    className={`text-[11px] font-extrabold ${
                      r.status === 'closed'
                        ? 'text-slate-500'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {r.status === 'closed' ? 'مغلق' : 'مفتوح'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 mt-0.5">
                  <span className="truncate font-mono-num">
                    {r.customer_email || r.customer_phone || r.room_code}
                  </span>
                  {typeof r.messageCount === 'number' && (
                    <span className="font-mono-num font-bold">{r.messageCount}</span>
                  )}
                </div>
                {r.lastMessage && (
                  <p className="text-xs text-slate-500 truncate mt-1">
                    {r.lastMessage.sender_type === 'staff' ? '↪ ' : ''}
                    {r.lastMessage.message_text}
                  </p>
                )}
              </button>
            ))
          )}
        </div>

        <div className="md:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden max-h-[540px]">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
            <div>
              <div className="font-bold text-sm text-slate-900 dark:text-white">
                {activeRoom?.customer_name || 'اختر محادثة لعرض الرسائل'}
              </div>
              {activeRoom && (
                <div className="text-[11px] text-slate-500 font-mono-num">
                  {activeRoom.room_code}
                  {activeRoom.customer_phone ? ` · ${activeRoom.customer_phone}` : ''}
                  {activeRoom.customer_email ? ` · ${activeRoom.customer_email}` : ''}
                </div>
              )}
            </div>

            {activeRoom && (
              <button
                type="button"
                onClick={() => handleToggleRoomStatus(activeRoom)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#0099E5] cursor-pointer"
              >
                {activeRoom.status === 'closed' ? 'إعادة فتح المحادثة' : 'إغلاق المحادثة'}
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50 dark:bg-slate-950">
            {!activeRoom ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                اختر محادثة من القائمة لعرض الرسائل والرد على العميل.
              </div>
            ) : roomMessages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                لا توجد رسائل في هذه المحادثة بعد.
              </div>
            ) : (
              roomMessages.map((msg) => {
                const isStaff = msg.sender_type === 'staff';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isStaff ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[10px] font-semibold text-slate-400 mb-0.5 px-1">
                      {msg.sender_name}
                    </span>
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs sm:text-sm ${
                        isStaff
                          ? 'bg-[#162A45] text-white'
                          : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
                      }`}
                    >
                      {msg.message_text}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSendStaffReply}
            className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={staffReply}
              onChange={(e) => setStaffReply(e.target.value)}
              placeholder="اكتب رد فريق الدعم..."
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={sendingReply || !staffReply.trim() || !selectedRoomCode}
              className="px-4 py-2.5 rounded-xl bg-[#0099E5] hover:bg-[#162A45] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>إرسال</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
