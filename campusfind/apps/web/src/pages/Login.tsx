import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import { Mail, Lock, AlertCircle, ArrowRight, ShieldCheck, Search, HeartHandshake } from 'lucide-react';

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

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
          <div>
            <div className="cf-eyebrow"><span className="cf-eyebrow-dot" /> CAMPUSFIND COMMUNITY</div>
            <h1>Barang kembali ke tempat yang tepat.</h1>
            <p>Masuk untuk mengelola laporan, mencari barang, dan membantu komunitas kampus saling menemukan.</p>
          </div>
          <div className="cf-auth-aside-quote"><HeartHandshake size={17} className="inline mr-2" /> Satu komunitas, saling bantu.</div>
        </aside>

        <section className="cf-auth-form">
          <div className="cf-kicker">RUANG ANGGOTA</div>
          <h2>Selamat datang kembali.</h2>
          <p>Masuk menggunakan email kampus yang terdaftar di CampusFind.</p>

          {error && (
            <div className="cf-auth-error" role="alert">
              <AlertCircle size={16} className="inline mr-2" /> {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="cf-auth-field">
              <label htmlFor="login-email">Email Kampus</label>
              <div className="relative">
                <Mail size={17} />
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
              <div className="relative">
                <Lock size={17} />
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
              {loading ? 'Memproses...' : 'Masuk ke CampusFind'}
              {!loading && <ArrowRight size={16} className="inline ml-2" />}
            </button>
          </form>

          <div className="cf-auth-bottom">
            Belum punya akun? <Link to="/register">Daftar sekarang</Link>
          </div>
          <div className="mt-5 flex items-center justify-center gap-2 text-[10px] text-[#91a096]">
            <ShieldCheck size={13} /> Akun dan data laporan dikelola dengan aman
          </div>
        </section>
      </div>
    </div>
  );
};

export default Login;
