import { useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Package,
  Sparkles,
  Trash2,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import type { AuthUser, UserNotification } from '../shared/catalog.ts';

interface NotificationsPanelProps {
  open: boolean;
  user: AuthUser | null;
  notifications: UserNotification[];
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDismiss: (id: string) => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onInspectOrder: (orderNumber: string) => void;
}

function getNotificationIcon(category: UserNotification['category']) {
  switch (category) {
    case 'order':
      return <Package className="h-4 w-4 text-[#C8521A]" aria-hidden="true" />;
    case 'freight':
      return <Truck className="h-4 w-4 text-[#C8521A]" aria-hidden="true" />;
    case 'account':
      return <UserCheck className="h-4 w-4 text-[#C8521A]" aria-hidden="true" />;
    default:
      return <Sparkles className="h-4 w-4 text-[#C8521A]" aria-hidden="true" />;
  }
}

export function NotificationsPanel({
  open,
  user,
  notifications,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onDismiss,
  onOpenAuth,
  onInspectOrder,
}: NotificationsPanelProps) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visible =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/60"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-md flex-col border-l border-[#141413]/15 bg-[#FAF8F3] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#141413]/10 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-[#C8521A]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#141413]">
                Notifications
              </h2>
              <p className="text-[11px] text-[#6B655C]">
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#141413] hover:bg-[#EDE6D8] sm:h-9 sm:w-9 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filter & Mark All Bar */}
        <div className="flex items-center justify-between border-b border-[#141413]/10 bg-[#F2ECE1] px-4 py-3 sm:px-6">
          <div className="inline-flex rounded-full bg-[#E5DDD0] p-0.5">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                filter === 'all'
                  ? 'bg-[#141413] text-[#FAF8F3]'
                  : 'text-[#3F3B35] hover:text-[#141413]'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                filter === 'unread'
                  ? 'bg-[#141413] text-[#FAF8F3]'
                  : 'text-[#3F3B35] hover:text-[#141413]'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex min-h-[34px] items-center gap-1 text-xs font-semibold text-[#C8521A] hover:text-[#A84212] cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mark all read</span>
            </button>
          )}
        </div>

        {/* Guest Account Prompt */}
        {!user && (
          <div className="border-b border-[#141413]/10 bg-[#EFE6D8] px-4 py-3.5 sm:px-6">
            <p className="text-xs leading-relaxed text-[#242321]">
              Sign in or create an account to save order confirmations and freight updates across
              sessions.
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth('login');
                }}
                className="min-h-[40px] rounded-full border border-[#141413]/20 bg-white px-4 py-1.5 text-xs font-semibold text-[#141413] hover:border-[#141413] cursor-pointer"
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth('signup');
                }}
                className="min-h-[40px] rounded-full bg-[#C8521A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#A84212] cursor-pointer"
              >
                Sign Up
              </button>
            </div>
          </div>
        )}

        {/* Notification List */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {visible.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Bell className="h-10 w-10 text-[#6B655C]/50" aria-hidden="true" />
              <p className="mt-4 font-display text-lg font-semibold text-[#141413]">
                {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
              </p>
              <p className="mt-1.5 max-w-xs text-sm text-[#6B655C]">
                {filter === 'unread'
                  ? 'Switch to All to review earlier order and freight updates.'
                  : 'Order confirmations, free-freight milestones, and account alerts appear here.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {visible.map((notif) => (
                <li
                  key={notif.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    notif.read
                      ? 'border-[#141413]/10 bg-white/75'
                      : 'border-[#C8521A]/35 bg-white shadow-xs'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F6E6DC]">
                      {getNotificationIcon(notif.category)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-[#141413]">
                          {notif.title}
                        </p>
                        {!notif.read && (
                          <span
                            className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#C8521A]"
                            aria-label="Unread"
                          />
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#524E47]">
                        {notif.message}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-[#6B655C]">
                          {new Date(notif.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>

                        <div className="flex items-center gap-2">
                          {notif.orderNumber && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onInspectOrder(notif.orderNumber!);
                              }}
                              className="text-xs font-semibold text-[#C8521A] hover:underline cursor-pointer"
                            >
                              View {notif.orderNumber} →
                            </button>
                          )}
                          {!notif.read && (
                            <button
                              type="button"
                              onClick={() => onMarkRead(notif.id)}
                              aria-label={`Mark "${notif.title}" as read`}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#141413]/15 px-3 py-1 text-[11px] font-medium text-[#141413] hover:border-[#C8521A] hover:text-[#C8521A] cursor-pointer"
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>Read</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDismiss(notif.id)}
                            aria-label={`Dismiss "${notif.title}"`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#6B655C] hover:bg-[#EDE6D8] hover:text-[#141413] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
