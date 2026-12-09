import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import CampusRadarSplash, { WELCOME_SEEN_KEY } from './CampusRadarSplash';

describe('CampusRadarSplash', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('renders CampusFind radar welcome greeting when shown and auto-dismisses after duration', () => {
    render(<CampusRadarSplash forceShow durationMs={1800} />);

    expect(screen.getByTestId('campus-radar-splash')).toBeTruthy();
    expect(screen.getByText(/Selamat Datang di/i)).toBeTruthy();
    expect(screen.getByText(/Terverifikasi Moderator Kampus/i)).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(1800 + 400);
    });

    expect(screen.queryByTestId('campus-radar-splash')).toBeNull();
    expect(sessionStorage.getItem(WELCOME_SEEN_KEY)).toBe('1');
  });

  it('keeps keyboard focus in the welcome dialog and restores focus when closed', () => {
    const opener = document.createElement('button');
    opener.textContent = 'Buka sambutan';
    document.body.appendChild(opener);
    opener.focus();

    render(<CampusRadarSplash forceShow durationMs={5000} />);

    const skipButton = screen.getByRole('button', { name: /Lewati animasi sambutan/i });
    expect(document.activeElement).toBe(skipButton);

    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(skipButton);

    fireEvent.click(skipButton);
    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(screen.queryByTestId('campus-radar-splash')).toBeNull();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('dismisses immediately when the user clicks Lewati', () => {
    render(<CampusRadarSplash forceShow durationMs={5000} />);

    fireEvent.click(screen.getByRole('button', { name: /Lewati animasi sambutan/i }));
    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(screen.queryByTestId('campus-radar-splash')).toBeNull();
  });
});
