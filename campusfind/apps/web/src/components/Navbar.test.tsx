import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Navbar from './Navbar';
import { useAuth } from '../contexts/AuthContext';

vi.mock('../contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: { Data: [], UnreadCount: 0 } }),
    patch: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

const renderNavbar = () => render(
  <MemoryRouter>
    <Navbar />
  </MemoryRouter>
);

describe('Navbar', () => {
  const logout = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => cleanup());

  it('opens the mobile menu and closes it after selecting a route', () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { Name: 'Gabriel Benny', Role: 'STUDENT' } as any,
      token: 'test-token',
      login: vi.fn(),
      logout,
      isLoading: false,
    });

    renderNavbar();

    const menuButton = screen.getByRole('button', { name: 'Buka menu' });
    fireEvent.click(menuButton);

    expect(screen.getByRole('button', { name: 'Tutup menu' }).getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByRole('link', { name: 'Dashboard saya' }));

    expect(screen.getByRole('button', { name: 'Buka menu' }).getAttribute('aria-expanded')).toBe('false');
  });

  it('shows the correct administrative link for an admin account', () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { Name: 'Admin CampusFind', Role: 'ADMIN' } as any,
      token: 'test-token',
      login: vi.fn(),
      logout,
      isLoading: false,
    });

    renderNavbar();
    fireEvent.click(screen.getByRole('button', { name: 'Buka menu' }));

    expect(screen.getAllByRole('link', { name: 'Panel admin' })).toHaveLength(2);
    expect(screen.queryByRole('link', { name: 'Dashboard saya' })).toBeNull();
  });

  it('offers sign-in and registration links to guests', () => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      token: null,
      login: vi.fn(),
      logout,
      isLoading: false,
    });

    renderNavbar();
    fireEvent.click(screen.getByRole('button', { name: 'Buka menu' }));

    expect(screen.getAllByRole('link', { name: 'Masuk' }).some((link) => link.getAttribute('href') === '/login')).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Daftar akun' }).some((link) => link.getAttribute('href') === '/register')).toBe(true);
  });
});
