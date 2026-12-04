import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import type { AuthUser } from '../shared/catalog.ts';

interface LogoutConfirmModalProps {
  open: boolean;
  user: AuthUser | null;
  authToken: string | null;
  onClose: () => void;
  onConfirmLoggedOut: () => void;
}

export function LogoutConfirmModal({
  open,
  user,
  authToken,
  onClose,
  onConfirmLoggedOut,
}: LogoutConfirmModalProps) {
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (open) {
      setLoggingOut(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loggingOut) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, loggingOut, onClose]);

  if (!open || !user) return null;

  const handleConfirmYes = async () => {
    setLoggingOut(true);
    try {
      if (authToken) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      }
    } catch {
      // Clear local session cleanly even if the network request fails.
    } finally {
      setLoggingOut(false);
      onConfirmLoggedOut();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/72 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loggingOut) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-2xl border border-[#141413]/15 bg-[#FAF8F3] p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#F6E6DC] text-[#C8521A]">
            <LogOut className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2
            id="logout-confirm-title"
            className="mt-4 font-display text-xl font-semibold text-[#141413]"
          >
            Are you sure you want to log out?
          </h2>
          <p className="mt-1.5 text-xs text-[#524E47]">
            Signed in as <strong className="text-[#141413]">{user.fullName}</strong> (
            <span className="font-mono text-[#141413]">{user.email}</span>)
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={loggingOut}
            onClick={onClose}
            className="min-h-[44px] rounded-full border border-[#141413]/20 bg-white px-5 py-2.5 text-sm font-semibold text-[#141413] transition-colors hover:border-[#141413] disabled:opacity-50 cursor-pointer"
          >
            No
          </button>
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleConfirmYes()}
            className="min-h-[44px] rounded-full bg-[#C8521A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#A84212] disabled:opacity-60 cursor-pointer"
          >
            {loggingOut ? 'Logging out...' : 'Yes'}
          </button>
        </div>
      </div>
    </div>
  );
}
