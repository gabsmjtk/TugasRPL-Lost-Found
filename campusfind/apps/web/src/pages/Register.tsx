import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import CampusRadarCanvas from '../components/CampusRadarCanvas';
import {
  Mail, Lock, AlertCircle, ArrowRight, User, Hash,
  HeartHandshake, CheckCircle2, Loader2
} from 'lucide-react';

const Register: React.FC = () => {
  const [formData, setFormData] = useState({
    Name: '',
    StudentNumber: '',
    Email: '',
    Password: '',
    PasswordConfirmation: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (formData.Password !== formData.PasswordConfirmation) {
      return setError('Kata sandi tidak cocok');
    }

    setLoading(true);
    try {
      await api.post('/auth/register', formData);
      navigate('/login', { state: { message: 'Pendaftaran berhasil. Silakan masuk.' } });
    } catch (err: any) {
      setError(err.response?.data?.Message || 'Terjadi kesalahan saat mendaftar');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <div className="cf-auth">
      <div className="cf-auth-layout">
        <aside className="cf-auth-aside">
          <CampusRadarCanvas variant="banner" />
          <div className="cf-auth-aside-top">
            <div className="cf-eyebrow">
              <span className="cf-eyebrow-dot" />
              Gabung Komunitas
            </div>
            <h1>
              Jadilah bagian dari <em>cerita baik</em> di kampus.
            </h1>
            <p>
              Buat akun mahasiswa untuk mengirim laporan barang hilang atau temuan, mengajukan klaim kepemilikan, dan memantau progresnya.
            </p>
            <ul className="cf-auth-points">
              <li><CheckCircle2 size={16} /> Laporkan barang lengkap dengan foto</li>
              <li><CheckCircle2 size={16} /> Kelola semua laporan di dashboard pribadi</li>
              <li><CheckCircle2 size={16} /> Ajukan klaim dengan verifikasi transparan</li>
            </ul>
          </div>
          <div className="cf-auth-aside-quote">
            <HeartHandshake size={18} />
            Bantu satu sama lain, mulai dari sini.
          </div>
        </aside>

        <section className="cf-auth-form">
          <span className="cf-kicker">Akun Baru</span>
          <h2>Gabung ke CampusFind.</h2>
          <p>Isi data mahasiswa Anda untuk mulai menggunakan layanan.</p>

          {error && (
            <div className="cf-auth-error" role="alert">
              <AlertCircle size={17} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="cf-auth-grid-2">
              <div className="cf-auth-field">
                <label htmlFor="register-name">Nama Lengkap</label>
                <div className="cf-auth-input-wrap">
                  <User size={17} aria-hidden="true" />
                  <input
                    id="register-name"
                    type="text"
                    name="Name"
                    required
                    value={formData.Name}
                    onChange={handleChange}
                    placeholder="Nama lengkap"
                    autoComplete="name"
                  />
                </div>
              </div>

              <div className="cf-auth-field">
                <label htmlFor="register-student-number">NIM / NPK</label>
                <div className="cf-auth-input-wrap">
                  <Hash size={17} aria-hidden="true" />
                  <input
                    id="register-student-number"
                    type="text"
                    name="StudentNumber"
                    required
                    value={formData.StudentNumber}
                    onChange={handleChange}
                    placeholder="Nomor induk"
                  />
                </div>
              </div>
            </div>

            <div className="cf-auth-field">
              <label htmlFor="register-email">Email Kampus</label>
              <div className="cf-auth-input-wrap">
                <Mail size={17} aria-hidden="true" />
                <input
                  id="register-email"
                  type="email"
                  name="Email"
                  required
                  value={formData.Email}
                  onChange={handleChange}
                  placeholder="anda@student.kampus.ac.id"
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="cf-auth-grid-2">
              <div className="cf-auth-field">
                <label htmlFor="register-password">Kata Sandi</label>
                <div className="cf-auth-input-wrap">
                  <Lock size={17} aria-hidden="true" />
                  <input
                    id="register-password"
                    type="password"
                    name="Password"
                    required
                    value={formData.Password}
                    onChange={handleChange}
                    placeholder="Min. 8 karakter"
                    minLength={8}
                    autoComplete="new-password"
                  />
                </div>
              </div>

              <div className="cf-auth-field">
                <label htmlFor="register-password-confirmation">Konfirmasi Sandi</label>
                <div className="cf-auth-input-wrap">
                  <Lock size={17} aria-hidden="true" />
                  <input
                    id="register-password-confirmation"
                    type="password"
                    name="PasswordConfirmation"
                    required
                    value={formData.PasswordConfirmation}
                    onChange={handleChange}
                    placeholder="Ketik ulang sandi"
                    autoComplete="new-password"
                  />
                </div>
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
                  Buat akun CampusFind
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="cf-auth-bottom">
            Sudah punya akun? <Link to="/login">Masuk di sini</Link>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Register;
