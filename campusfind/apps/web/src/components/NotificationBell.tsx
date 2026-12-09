import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Bell, Check, CheckCheck, Loader2 } from 'lucide-react';

export interface NotificationItem {
  Id: string;
  Type: string;
  Title: string;
  Message: string;
  Link?: string | null;
  EntityType?: string | null;
  EntityId?: string | null;
  IsRead: boolean;
  ReadAt?: string | null;
  CreatedAt: string;
}

const formatNotifTime = (iso: string) =>
  new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/me/notifications');
      setItems(Array.isArray(res.data?.Data) ? res.data.Data : []);
      setUnreadCount(typeof res.data?.UnreadCount === 'number' ? res.data.UnreadCount : 0);
    } catch {
      // Non-blocking in navbar
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const toggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      void fetchNotifications();
    }
  };

  const handleMarkRead = async (notifId: string) => {
    try {
      await api.patch(`/me/notifications/${notifId}/read`);
      setItems((prev) =>
        prev.map((n) => (n.Id === notifId ? { ...n, IsRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignore transient error
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/me/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, IsRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore transient error
    }
  };

  const handleOpenNotification = async (item: NotificationItem) => {
    if (!item.IsRead) {
      await handleMarkRead(item.Id);
    }
    setOpen(false);
    if (item.Link) {
      navigate(item.Link);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={
          unreadCount > 0 ? `Notifikasi (${unreadCount} belum dibaca)` : 'Notifikasi'
        }
        aria-expanded={open}
        aria-haspopup="true"
        className="cf-icon-button relative"
      >
        <Bell size={17} />
        {unreadCount > 0 && (
          <span
            aria-label={`${unreadCount} notifikasi belum dibaca`}
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF6B6B] text-[#0F1113] text-[10px] font-extrabold leading-[18px] text-center shadow-sm"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Daftar notifikasi"
          className="absolute right-0 mt-2 w-[320px] sm:w-[360px] max-w-[calc(100vw-24px)] rounded-2xl bg-[#252F2C] border border-[#E7E8E2]/20 shadow-2xl overflow-hidden z-50"
        >
          <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#151C1A] border-b border-[#E7E8E2]/12">
            <div className="flex items-center gap-2">
              <strong className="text-sm font-bold text-[#E7E8E2]">Notifikasi</strong>
              {unreadCount > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6AA7FF]/20 text-[#A7CCFF] border border-[#6AA7FF]/35">
                  {unreadCount} baru
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6AA7FF] hover:underline bg-transparent border-0 cursor-pointer"
              >
                <CheckCheck size={13} /> Tandai semua dibaca
              </button>
            )}
          </div>

          <div className="max-h-[380px] overflow-y-auto divide-y divide-[#E7E8E2]/10">
            {loading && items.length === 0 ? (
              <div className="p-6 flex items-center justify-center gap-2 text-xs text-[#B6BBB7]">
                <Loader2 size={15} className="animate-spin" /> Memuat notifikasi...
              </div>
            ) : items.length === 0 ? (
              <div className="p-7 text-center text-xs text-[#B6BBB7]">
                Belum ada notifikasi saat ini.
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.Id}
                  className={`px-4 py-3 transition-colors ${
                    item.IsRead ? 'bg-[#252F2C]' : 'bg-[#2D3935]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpenNotification(item)}
                      className="text-left flex-1 min-w-0 bg-transparent border-0 p-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        {!item.IsRead && (
                          <span
                            aria-hidden="true"
                            className="w-2 h-2 rounded-full bg-[#FF6B6B] shrink-0"
                          />
                        )}
                        <span className="text-xs font-bold text-[#E7E8E2] line-clamp-1">
                          {item.Title}
                        </span>
                      </div>
                      <p className="m-0 mt-1 text-xs leading-relaxed text-[#B6BBB7]">
                        {item.Message}
                      </p>
                      <span className="block mt-1.5 text-[10.5px] font-semibold text-[#8DA38D]">
                        {formatNotifTime(item.CreatedAt)}
                      </span>
                    </button>
                    {!item.IsRead && (
                      <button
                        type="button"
                        onClick={() => void handleMarkRead(item.Id)}
                        title="Tandai sudah dibaca"
                        aria-label={`Tandai dibaca: ${item.Title}`}
                        className="shrink-0 w-7 h-7 rounded-full grid place-items-center bg-[#151C1A] border border-[#E7E8E2]/20 text-[#6AA7FF] hover:bg-[#6AA7FF]/15 cursor-pointer"
                      >
                        <Check size={13} />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
