import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import CampusRadarCanvas from '../components/CampusRadarCanvas';
import {
  Mail, Lock, AlertCircle, ArrowRight, ShieldCheck,
  HeartHandshake, CheckCircle2, Loader2
} from 'lucide-react';

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const stateMessage = (location.state as { message?: string } | null)?.message;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await api.post('/auth/login', { Email: email, Password: password });
      login(response.data.Token, response.data.User);
      navigate(response.data.User.Role === 'ADMIN' ? '/admin' : '/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.Message || 'Terjadi kesalahan saat masuk');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cf-auth">
      <div className="cf-auth-layout">
        <aside className="cf-auth-aside">
          <CampusRadarCanvas variant="banner" />
          <div className="cf-auth-aside-top">
            <div className="cf-eyebrow">
              <span className="cf-eyebrow-dot" />
              CampusFind Community
            </div>
            <h1>
              Barang kembali ke <em>tempat yang tepat.</em>
            </h1>
            <p>
              Masuk untuk membuat laporan baru, memantau klaim kepemilikan, dan membantu komunitas kampus saling menemukan.
            </p>
            <ul className="cf-auth-points">
              <li><CheckCircle2 size={16} /> Laporan diverifikasi moderator kampus</li>
              <li><CheckCircle2 size={16} /> Proses klaim &amp; serah terima tercatat rapi</li>
              <li><CheckCircle2 size={16} /> Pencarian cepat lintas kategori &amp; lokasi</li>
            </ul>
          </div>
          <div className="cf-auth-aside-quote">
            <HeartHandshake size={18} />
            Satu komunitas kampus, saling menjaga.
          </div>
        </aside>

        <section className="cf-auth-form">
          <span className="cf-kicker">Ruang Anggota</span>
          <h2>Selamat datang kembali.</h2>
          <p>Masuk menggunakan email kampus yang sudah terdaftar di CampusFind.</p>

          {stateMessage && !error && (
            <div className="cf-auth-success" role="status">
              <CheckCircle2 size={17} className="shrink-0 mt-0.5" />
              <span>{stateMessage}</span>
            </div>
          )}

          {error && (
            <div className="cf-auth-error" role="alert">
              <AlertCircle size={17} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="cf-auth-field">
              <label htmlFor="login-email">Email Kampus</label>
              <div className="cf-auth-input-wrap">
                <Mail size={17} aria-hidden="true" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="anda@student.kampus.ac.id"
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="cf-auth-field">
              <label htmlFor="login-password">Kata Sandi</label>
              <div className="cf-auth-input-wrap">
                <Lock size={17} aria-hidden="true" />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  autoComplete="current-password"
                />
              </div>
            </div>

            <button type="submit" disabled={loading} className="cf-auth-submit">
              {loading ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Memproses...
                </>
              ) : (
                <>
                  Masuk ke CampusFind
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="cf-auth-bottom">
            Belum punya akun? <Link to="/register">Daftar sekarang</Link>
          </div>
          <div className="mt-5 flex items-center justify-center gap-2 text-xs font-medium text-[#647087]">
            <ShieldCheck size={14} className="text-[#1438B8]" />
            Akun dan data laporan dikelola dengan aman
          </div>
        </section>
      </div>
    </div>
  );
};

export default Login;
