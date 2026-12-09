import React from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import Navbar from './components/Navbar';
import CampusRadarSplash from './components/CampusRadarSplash';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Reports from './pages/Reports';
import ReportDetailPage from './pages/ReportDetail';
import CreateReport from './pages/CreateReport';
import EditReport from './pages/EditReport';
import MyReports from './pages/MyReports';
import StudentDashboard from './pages/StudentDashboard';
import AdminDashboard from './pages/AdminDashboard';
import CommunityActivity from './pages/CommunityActivity';

// Protected Route Component
const ProtectedRoute = ({ children, requireAdmin }: { children: React.ReactNode; requireAdmin?: boolean }) => {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#1438B8]"></div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (requireAdmin && user.Role !== 'ADMIN') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

function App() {
  return (
    <AuthProvider>
      <CampusRadarSplash />
      <div className="cf-app-shell min-h-screen flex flex-col">
        <Navbar />
        
        <main className="flex-grow">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            
            {/* Public report catalog and details */}
            <Route path="/reports" element={<Reports />} />
            <Route path="/reports/:id" element={<ReportDetailPage />} />
            <Route path="/activities" element={<CommunityActivity />} />
            
            {/* Protected Student & General creation routes */}
            <Route
              path="/reports/create"
              element={
                <ProtectedRoute>
                  <CreateReport />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports/edit/:id"
              element={
                <ProtectedRoute>
                  <EditReport />
                </ProtectedRoute>
              }
            />
            <Route
              path="/me/reports"
              element={
                <ProtectedRoute>
                  <MyReports />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            
            {/* Protected Admin routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <footer className="cf-footer">
          <div className="cf-footer-inner">
            <div className="cf-footer-grid">
              <div className="cf-footer-brand-col">
                <Link to="/" className="cf-footer-brand">
                  <span className="cf-footer-mark" aria-hidden="true">
                    <svg width="24" height="24" viewBox="0 0 36 36" fill="none">
                      <circle cx="18" cy="18" r="13" stroke="#FFFFFF" strokeWidth="2.2" />
                      <circle cx="18" cy="18" r="6.5" stroke="#F4C430" strokeWidth="2" strokeDasharray="3 3" />
                      <circle cx="18" cy="18" r="2.8" fill="#F4C430" />
                    </svg>
                  </span>
                  <span className="cf-footer-wordmark">Campus<span>Find</span></span>
                </Link>
                <p className="cf-footer-tagline">
                  Platform kehilangan &amp; penemuan barang resmi untuk komunitas kampus.
                  Dirancang agar setiap barang penting bisa kembali ke pemiliknya dengan aman.
                </p>
              </div>

              <div className="cf-footer-col">
                <h4>Eksplorasi</h4>
                <ul>
                  <li><Link to="/">Beranda</Link></li>
                  <li><Link to="/reports">Katalog Laporan</Link></li>
                  <li><Link to="/activities">Aktivitas Komunitas</Link></li>
                  <li><Link to="/reports?Type=LOST">Barang Hilang</Link></li>
                  <li><Link to="/reports?Type=FOUND">Barang Ditemukan</Link></li>
                </ul>
              </div>

              <div className="cf-footer-col">
                <h4>Akun &amp; Layanan</h4>
                <ul>
                  <li><Link to="/reports/create">Buat Laporan Baru</Link></li>
                  <li><Link to="/dashboard">Dashboard Pengguna</Link></li>
                  <li><Link to="/me/reports">Laporan Saya</Link></li>
                  <li><Link to="/login">Masuk / Daftar</Link></li>
                </ul>
              </div>
            </div>

            <div className="cf-footer-bottom">
              <p className="cf-footer-copy">
                &copy; {new Date().getFullYear()} CampusFind. Sistem Informasi Kehilangan &amp; Temuan Kampus.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event('campusfind:replay-welcome'))}
                  className="cw-replay-btn"
                >
                  Putar sambutan
                </button>
                <span className="cf-footer-badge">Moderasi Terverifikasi · Privasi Terjaga</span>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </AuthProvider>
  );
}

export default App;