import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import NotificationBell from './NotificationBell';
import {
  Menu, X, Search, LogOut, Shield, LayoutDashboard, Plus, ArrowUpRight, Home as HomeIcon, Activity
} from 'lucide-react';

const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `cf-nav-link ${isActive ? 'active' : ''}`;

  const initials = user?.Name?.trim()?.charAt(0)?.toUpperCase() || 'U';

  return (
    <nav aria-label="Navigasi utama" className="cf-nav">
      <div className="cf-nav-inner">
        <Link to="/" onClick={() => setMobileOpen(false)} className="cf-brand">
          <span className="cf-brand-mark" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 36 36" fill="none">
              <circle cx="18" cy="18" r="13" stroke="#FFFFFF" strokeWidth="2.2" />
              <circle cx="18" cy="18" r="6.5" stroke="#F4C430" strokeWidth="2" strokeDasharray="3 3" />
              <circle cx="18" cy="18" r="3" fill="#F4C430" />
            </svg>
          </span>
          <span className="cf-brand-text">
            <span className="cf-brand-name">Campus<span>Find</span></span>
            <span className="cf-brand-sub">Lost &amp; Found</span>
          </span>
        </Link>

        <div className="cf-nav-links">
          <NavLink to="/" end className={navLinkClass}>
            <HomeIcon size={15} /> Beranda
          </NavLink>
          <NavLink to="/reports" className={navLinkClass}>
            <Search size={15} /> Cari barang
          </NavLink>
          <NavLink to="/activities" className={navLinkClass}>
            <Activity size={15} /> Aktivitas
          </NavLink>
          {user && (user.Role === 'ADMIN' ? (
            <NavLink to="/admin" className={navLinkClass}>
              <Shield size={15} /> Panel admin
            </NavLink>
          ) : (
            <NavLink to="/dashboard" className={navLinkClass}>
              <LayoutDashboard size={15} /> Dashboard
            </NavLink>
          ))}
        </div>

        <div className="cf-nav-actions">
          {user ? (
            <>
              {user.Role !== 'ADMIN' && (
                <Link to="/reports/create" className="cf-nav-cta cf-nav-cta-lime">
                  <Plus size={15} /> Buat laporan
                </Link>
              )}
              <NotificationBell />
              <div className="cf-user-pill">
                <span className="cf-user-avatar">{initials}</span>
                <span>
                  <span className="cf-user-name">{user.Name}</span>
                  <span className="cf-user-role">{user.Role === 'ADMIN' ? 'Administrator' : 'Mahasiswa'}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Keluar dari akun"
                title="Keluar"
                className="cf-icon-button"
              >
                <LogOut size={17} />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="cf-nav-quiet">Masuk</Link>
              <Link to="/register" className="cf-nav-cta">
                Daftar akun <ArrowUpRight size={15} />
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="cf-icon-button cf-mobile-toggle"
          onClick={() => setMobileOpen((open) => !open)}
          aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={mobileOpen}
          aria-controls="campusfind-mobile-menu"
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {mobileOpen && (
        <div id="campusfind-mobile-menu" className="cf-mobile-menu">
          <div className="cf-mobile-menu-inner">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <HomeIcon size={16} /> Beranda
            </NavLink>
            <NavLink to="/reports" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <Search size={16} /> Cari barang
            </NavLink>
            <NavLink to="/activities" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <Activity size={16} /> Aktivitas
            </NavLink>
            {user && (user.Role === 'ADMIN' ? (
              <NavLink to="/admin" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                <Shield size={16} /> Panel admin
              </NavLink>
            ) : (
              <>
                <NavLink to="/dashboard" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  <LayoutDashboard size={16} /> Dashboard saya
                </NavLink>
                <Link to="/reports/create" onClick={() => setMobileOpen(false)} className="cf-mobile-primary">
                  <Plus size={16} /> Buat laporan
                </Link>
              </>
            ))}

            {user ? (
              <div className="flex items-center justify-between gap-3 border-t border-[#D5DCE8] pt-3 mt-2">
                <div className="flex min-w-0 items-center gap-3 px-1">
                  <span className="cf-user-avatar">{initials}</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-[#111622] truncate">{user.Name}</span>
                    <span className="block text-[11px] font-semibold uppercase text-[#4B566B]">{user.Role === 'ADMIN' ? 'Administrator' : 'Mahasiswa'}</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="!w-auto shrink-0 !px-3.5 text-[#E84E1B] hover:!bg-[#FFF1EC]"
                >
                  <LogOut size={16} /> Keluar
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 border-t border-[#D5DCE8] pt-3 mt-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="justify-center border border-[#B9C5D9] !bg-white !text-[#111622]"
                >
                  Masuk
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="cf-mobile-primary">
                  Daftar akun
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
