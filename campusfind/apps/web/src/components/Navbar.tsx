import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Menu, X, Search, LogOut, Shield, LayoutDashboard, Plus } from 'lucide-react';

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
    `inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
      isActive ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
    }`;

  const mobileLink = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
      isActive ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-50'
    }`;

  const initials = user?.Name?.trim()?.charAt(0)?.toUpperCase() || 'U';

  return (
    <nav aria-label="Navigasi utama" className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 shadow-sm shadow-slate-900/[0.03] backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-[68px] items-center justify-between gap-4">
          <Link to="/" onClick={() => setMobileOpen(false)} className="group inline-flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-sm font-black text-white shadow-md shadow-emerald-700/15 transition group-hover:-rotate-3 group-hover:scale-105">
              C
            </span>
            <span className="truncate text-lg font-extrabold tracking-tight text-slate-900">
              Campus<span className="text-emerald-600">Find</span>
            </span>
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            <NavLink to="/reports" className={desktopLink}>
              <Search size={16} /> Cari barang
            </NavLink>
            {user && (user.Role === 'ADMIN' ? (
              <NavLink to="/admin" className={desktopLink}>
                <Shield size={16} /> Panel admin
              </NavLink>
            ) : (
              <>
                <NavLink to="/dashboard" className={desktopLink}>
                  <LayoutDashboard size={16} /> Dashboard
                </NavLink>
                <Link to="/reports/create" className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-700/15 transition hover:bg-emerald-700">
                  <Plus size={16} /> Buat laporan
                </Link>
              </>
            ))}
          </div>

          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <>
                <div className="flex max-w-[190px] items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
                    {initials}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-slate-800">{user.Name}</span>
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400">
                      {user.Role === 'ADMIN' ? 'Administrator' : 'Mahasiswa'}
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Keluar dari akun"
                  title="Keluar"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  <LogOut size={18} />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-emerald-700">
                  Masuk
                </Link>
                <Link to="/register" className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700">
                  Daftar akun
                </Link>
              </div>
            )}
          </div>

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 md:hidden"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={mobileOpen}
            aria-controls="campusfind-mobile-menu"
          >
            {mobileOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div id="campusfind-mobile-menu" className="border-t border-slate-100 bg-white px-4 pb-4 pt-3 shadow-lg shadow-slate-900/5 md:hidden">
          <div className="mx-auto max-w-7xl space-y-1">
            <NavLink to="/reports" onClick={() => setMobileOpen(false)} className={mobileLink}>
              <Search size={17} /> Cari barang
            </NavLink>
            {user && (user.Role === 'ADMIN' ? (
              <NavLink to="/admin" onClick={() => setMobileOpen(false)} className={mobileLink}>
                <Shield size={17} /> Panel admin
              </NavLink>
            ) : (
              <>
                <NavLink to="/dashboard" onClick={() => setMobileOpen(false)} className={mobileLink}>
                  <LayoutDashboard size={17} /> Dashboard saya
                </NavLink>
                <Link to="/reports/create" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700">
                  <Plus size={17} /> Buat laporan
                </Link>
              </>
            ))}

            {user ? (
              <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <div className="flex min-w-0 items-center gap-3 px-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">{initials}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-800">{user.Name}</span>
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400">{user.Role === 'ADMIN' ? 'Administrator' : 'Mahasiswa'}</span>
                  </span>
                </div>
                <button type="button" onClick={handleLogout} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50">
                  <LogOut size={16} /> Keluar
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                <Link to="/login" onClick={() => setMobileOpen(false)} className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                  Masuk
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="rounded-xl bg-emerald-600 px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-emerald-700">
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
