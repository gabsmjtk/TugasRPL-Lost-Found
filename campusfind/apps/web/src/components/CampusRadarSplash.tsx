import React, { useEffect, useState, useCallback, useRef } from 'react';
import { KeyRound, Laptop, Wallet, ShieldCheck, X } from 'lucide-react';

export const WELCOME_SEEN_KEY = 'campusfind_welcome_seen_v2';

interface CampusRadarSplashProps {
  forceShow?: boolean;
  durationMs?: number;
}

const CampusRadarSplash: React.FC<CampusRadarSplashProps> = ({
  forceShow = false,
  durationMs = 2100,
}) => {
  const [visible, setVisible] = useState<boolean>(() => {
    if (forceShow) return true;
    if (typeof window === 'undefined') return false;
    if (import.meta.env.MODE === 'test') return false;
    if (window.location.search.includes('noSplash=1')) return false;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return false;
    try {
      return sessionStorage.getItem(WELCOME_SEEN_KEY) !== '1';
    } catch {
      return true;
    }
  });

  const [exiting, setExiting] = useState(false);
  const skipButtonRef = useRef<HTMLButtonElement>(null);

  const dismiss = useCallback(() => {
    setExiting(true);
    try {
      sessionStorage.setItem(WELCOME_SEEN_KEY, '1');
    } catch {
      // Ignore storage failures
    }
    window.setTimeout(() => {
      setVisible(false);
      setExiting(false);
    }, 380);
  }, []);

  useEffect(() => {
    const handleReplay = () => {
      setExiting(false);
      setVisible(true);
    };
    window.addEventListener('campusfind:replay-welcome', handleReplay);
    return () => window.removeEventListener('campusfind:replay-welcome', handleReplay);
  }, []);

  useEffect(() => {
    if (!visible) return undefined;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    skipButtonRef.current?.focus();

    return () => {
      // Restore the element that opened the splash, including when the app unmounts.
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [visible]);

  useEffect(() => {
    if (!visible || exiting) return undefined;

    const timer = window.setTimeout(() => {
      dismiss();
    }, durationMs);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismiss();
      } else if (e.key === 'Tab') {
        // The skip control is the only focusable element inside this welcome dialog.
        // Keep keyboard focus inside the modal instead of allowing background controls.
        e.preventDefault();
        skipButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [visible, exiting, durationMs, dismiss]);

  if (!visible) return null;

  return (
    <div
      className={`cw-splash ${exiting ? 'is-exiting' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Sambutan selamat datang CampusFind"
      data-testid="campus-radar-splash"
    >
      <button
        ref={skipButtonRef}
        type="button"
        onClick={dismiss}
        className="cw-splash-skip"
        aria-label="Lewati animasi sambutan"
      >
        Lewati <X size={14} aria-hidden="true" />
      </button>

      <div className="cw-splash-center">
        <div className="cw-radar-stage" aria-hidden="true">
          <span className="cw-radar-ring r1" />
          <span className="cw-radar-ring r2" />
          <span className="cw-radar-ring r3" />
          <span className="cw-radar-sweep" />

          <span className="cw-radar-pin pin-lost" title="Barang Hilang">
            <KeyRound size={15} />
          </span>
          <span className="cw-radar-pin pin-found" title="Barang Ditemukan">
            <Wallet size={15} />
          </span>
          <span className="cw-radar-pin pin-verified" title="Terverifikasi">
            <Laptop size={15} />
          </span>

          <div className="cw-radar-core">
            <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
              <circle cx="18" cy="18" r="14" stroke="#FFFFFF" strokeWidth="2" />
              <circle cx="18" cy="18" r="7.5" stroke="#F4C430" strokeWidth="2" strokeDasharray="3 3" />
              <circle cx="18" cy="18" r="3" fill="#F4C430" />
            </svg>
          </div>
        </div>

        <h1 className="cw-splash-title">
          Selamat Datang di <span>CampusFind</span>
        </h1>
        <p className="cw-splash-copy">
          Melacak barang hilang &amp; mempertemukan kembali di seluruh area kampus.
        </p>
        <div className="cw-splash-badge">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>Terverifikasi Moderator Kampus</span>
        </div>
      </div>
    </div>
  );
};

export default CampusRadarSplash;
