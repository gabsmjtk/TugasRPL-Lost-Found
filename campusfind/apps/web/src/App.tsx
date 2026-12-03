import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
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

// Protected Route Component
const ProtectedRoute = ({ children, requireAdmin }: { children: React.ReactNode; requireAdmin?: boolean }) => {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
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
            <div className="flex items-center gap-2.5">
              <div className="cf-footer-mark">
                C
              </div>
              <span className="font-extrabold tracking-tight text-white">CampusFind</span>
              <span className="text-xs pl-2 border-l border-white/20 text-white/50">
                Sistem Informasi Kehilangan & Temuan Kampus
              </span>
            </div>
            <p className="cf-footer-copy text-center md:text-right">
              &copy; {new Date().getFullYear()} CampusFind. Seluruh hak cipta dilindungi undang-undang.
            </p>
          </div>
        </footer>
      </div>
    </AuthProvider>
  );
}

export default App;