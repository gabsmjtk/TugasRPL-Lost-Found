import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import { Mail, Lock, AlertCircle, ArrowRight, User, Hash, HeartHandshake } from 'lucide-react';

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
          <div>
            <div className="cf-eyebrow"><span className="cf-eyebrow-dot" /> JOIN THE NETWORK</div>
            <h1>Jadilah bagian dari cerita baik di kampus.</h1>
            <p>Buat akun untuk mengirim laporan, mengajukan klaim kepemilikan, dan mengikuti perkembangan barang yang kamu cari.</p>
          </div>
          <div className="cf-auth-aside-quote"><HeartHandshake size={17} className="inline mr-2" /> Bantu satu sama lain, mulai dari sini.</div>
        </aside>

        <section className="cf-auth-form">
          <div className="cf-kicker">AKUN BARU</div>
          <h2>Gabung ke CampusFind.</h2>
          <p>Isi data kampusmu untuk mulai menggunakan layanan.</p>

          {error && (
            <div className="cf-auth-error" role="alert">
              <AlertCircle size={16} className="inline mr-2" /> {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="cf-auth-field">
              <label htmlFor="register-name">Nama Lengkap</label>
              <div className="relative">
                <User size={17} />
                <input id="register-name" type="text" name="Name" required value={formData.Name} onChange={handleChange} placeholder="Nama lengkap" autoComplete="name" />
              </div>
            </div>

            <div className="cf-auth-field">
              <label htmlFor="register-student-number">NIM / NPK</label>
              <div className="relative">
                <Hash size={17} />
                <input id="register-student-number" type="text" name="StudentNumber" required value={formData.StudentNumber} onChange={handleChange} placeholder="Nomor induk mahasiswa" />
              </div>
            </div>

            <div className="cf-auth-field">
              <label htmlFor="register-email">Email Kampus</label>
              <div className="relative">
                <Mail size={17} />
                <input id="register-email" type="email" name="Email" required value={formData.Email} onChange={handleChange} placeholder="anda@student.kampus.ac.id" autoComplete="email" />
              </div>
            </div>

            <div className="cf-auth-field">
              <label htmlFor="register-password">Kata Sandi</label>
              <div className="relative">
                <Lock size={17} />
                <input id="register-password" type="password" name="Password" required value={formData.Password} onChange={handleChange} placeholder="Minimal 8 karakter" minLength={8} autoComplete="new-password" />
              </div>
            </div>

            <div className="cf-auth-field">
              <label htmlFor="register-password-confirmation">Konfirmasi Kata Sandi</label>
              <div className="relative">
                <Lock size={17} />
                <input id="register-password-confirmation" type="password" name="PasswordConfirmation" required value={formData.PasswordConfirmation} onChange={handleChange} placeholder="Ketik ulang kata sandi" autoComplete="new-password" />
              </div>
            </div>

            <button type="submit" disabled={loading} className="cf-auth-submit">
              {loading ? 'Memproses...' : 'Buat akun CampusFind'}
              {!loading && <ArrowRight size={16} className="inline ml-2" />}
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
