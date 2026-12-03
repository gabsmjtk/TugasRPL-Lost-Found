import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  Menu, X, Search, LogOut, Shield, LayoutDashboard, Plus, ArrowUpRight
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

  const desktopLink = ({ isActive }: { isActive: boolean }) =>
    `cf-nav-link ${isActive ? 'active' : ''}`;

  const mobileLink = ({ isActive }: { isActive: boolean }) =>
    `cf-nav-link ${isActive ? 'active' : ''}`;

  const initials = user?.Name?.trim()?.charAt(0)?.toUpperCase() || 'U';

  return (
    <nav aria-label="Navigasi utama" className="cf-nav">
      <div className="cf-nav-inner">
        <Link to="/" onClick={() => setMobileOpen(false)} className="cf-brand">
          <span className="cf-brand-mark">C.</span>
          <span className="cf-brand-name">Campus<span>Find</span></span>
        </Link>

        <div className="cf-nav-links">
          <NavLink to="/reports" className={desktopLink}>
            <Search size={15} /> Cari barang
          </NavLink>
          {user && (user.Role === 'ADMIN' ? (
            <NavLink to="/admin" className={desktopLink}>
              <Shield size={15} /> Panel admin
            </NavLink>
          ) : (
            <>
              <NavLink to="/dashboard" className={desktopLink}>
                <LayoutDashboard size={15} /> Dashboard
              </NavLink>
              <Link to="/reports/create" className="cf-nav-cta">
                <Plus size={15} /> Buat laporan
              </Link>
            </>
          ))}
        </div>

        <div className="cf-nav-actions">
          {user ? (
            <>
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
              <Link to="/register" className="cf-nav-cta">Daftar akun <ArrowUpRight size={15} /></Link>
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
          {mobileOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>

      {mobileOpen && (
        <div id="campusfind-mobile-menu" className="cf-mobile-menu">
          <div className="cf-mobile-menu-inner">
            <NavLink to="/reports" onClick={() => setMobileOpen(false)} className={mobileLink}>
              <Search size={16} /> Cari barang
            </NavLink>
            {user && (user.Role === 'ADMIN' ? (
              <NavLink to="/admin" onClick={() => setMobileOpen(false)} className={mobileLink}>
                <Shield size={16} /> Panel admin
              </NavLink>
            ) : (
              <>
                <NavLink to="/dashboard" onClick={() => setMobileOpen(false)} className={mobileLink}>
                  <LayoutDashboard size={16} /> Dashboard saya
                </NavLink>
                <Link to="/reports/create" onClick={() => setMobileOpen(false)} className="cf-mobile-primary">
                  <Plus size={16} /> Buat laporan
                </Link>
              </>
            ))}

            {user ? (
              <div className="flex items-center justify-between gap-3 border-t border-[#e4e8df] pt-3 mt-2">
                <div className="flex min-w-0 items-center gap-3 px-2">
                  <span className="cf-user-avatar">{initials}</span>
                  <span className="min-w-0">
                    <span className="cf-user-name">{user.Name}</span>
                    <span className="cf-user-role">{user.Role === 'ADMIN' ? 'Administrator' : 'Mahasiswa'}</span>
                  </span>
                </div>
                <button type="button" onClick={handleLogout}>
                  <LogOut size={16} /> Keluar
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 border-t border-[#e4e8df] pt-3 mt-2">
                <Link to="/login" onClick={() => setMobileOpen(false)}>Masuk</Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="cf-mobile-primary">Daftar akun</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
