import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import { getImageUrl } from '../utils/imageUrl';
import StatusBadge from '../components/StatusBadge';
import {
  Search, MapPin, AlertTriangle, CheckCircle2, PackageCheck,
  ArrowRight, ChevronRight, Loader2, FileText, Sparkles,
  ShieldCheck, HeartHandshake, ArrowUpRight
} from 'lucide-react';

interface Stats {
  OpenLostReports: number;
  OpenFoundReports: number;
  CompletedHandovers: number;
}

interface Report {
  Id: string;
  Type: string;
  Status: string;
  Title: string;
  CategoryName: string;
  Location: string;
  EventAt: string;
  CreatedAt: string;
  ImageUrl?: string;
  ReporterName: string;
}

const Home: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentReports, setRecentReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/reports/stats'),
      api.get('/reports?PageSize=6'),
    ]).then(([statsRes, reportsRes]) => {
      if (!active) return;
      setStats(statsRes.data);
      setRecentReports(reportsRes.data.Data || []);
    }).catch(console.error).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/reports?Search=${encodeURIComponent(searchQuery.trim())}`);
  };

  const handleCTA = (type: 'lost' | 'found') => {
    if (!user) {
      navigate('/login');
      return;
    }
    navigate(`/reports/create?type=${type}`);
  };

  const featuredReport = recentReports[0];

  return (
    <div className="cf-home">
      <section className="cf-hero">
        <div className="cf-hero-inner">
          <div>
            <div className="cf-eyebrow"><span className="cf-eyebrow-dot" /> CAMPUS LOST &amp; FOUND NETWORK</div>
            <h1>Barang hilang?<br />Bantu temukan <em>pulangnya.</em></h1>
            <p className="cf-hero-copy">
              Satu tempat untuk melaporkan, mencari, dan mengembalikan barang di lingkungan kampus.
              Karena hal kecil bisa berarti besar bagi pemiliknya.
            </p>

            <form onSubmit={handleSearch} className="cf-search" role="search" aria-label="Cari laporan barang">
              <div className="cf-search-field">
                <Search size={19} aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari barang, lokasi, atau kategori..."
                  aria-label="Kata kunci pencarian"
                />
              </div>
              <button type="submit">Cari barang <ArrowUpRight size={16} /></button>
            </form>

            <div className="cf-hero-actions">
              <button type="button" onClick={() => handleCTA('lost')} className="cf-button cf-button-coral">
                <AlertTriangle size={16} /> Laporkan barang hilang
              </button>
              <button type="button" onClick={() => handleCTA('found')} className="cf-button cf-button-glass">
                <PackageCheck size={16} /> Saya menemukan barang
              </button>
            </div>
            <div className="cf-hero-note">
              <ShieldCheck size={14} /> Laporan ditinjau admin sebelum ditampilkan ke publik
            </div>
          </div>

          <div className="cf-hero-art" aria-label="Ilustrasi kartu laporan terbaru">
            <div className="cf-art-orbit" />
            <div className="cf-art-panel">
              <div className="cf-art-top">
                <span className="cf-art-label">Dari sekitar kampus</span>
                <span className="cf-art-stamp">Community board</span>
              </div>
              <div className="cf-art-photo">
                {featuredReport?.ImageUrl ? (
                  <img src={getImageUrl(featuredReport.ImageUrl)} alt={featuredReport.Title} />
                ) : (
                  <div className="cf-art-photo-placeholder">
                    <PackageCheck size={70} strokeWidth={1.1} />
                  </div>
                )}
                <span className="cf-art-photo-tag">
                  {featuredReport ? (featuredReport.Type === 'LOST' ? 'DICARI PEMILIKNYA' : 'MENUNGGU PEMILIK') : 'SALING BANTU, SALING TEMUKAN'}
                </span>
              </div>
              <div className="cf-art-copy">
                <div>
                  <h3>{featuredReport?.Title || 'Setiap barang punya cerita.'}</h3>
                  <p>{featuredReport?.Location || 'Mulai dari satu laporan sederhana.'}</p>
                </div>
                <span className="cf-art-arrow"><ArrowUpRight size={19} /></span>
              </div>
            </div>
            <div className="cf-floating-note">
              <span className="cf-floating-icon"><HeartHandshake size={19} /></span>
              <span><strong>Temukan. Hubungkan.</strong><span>Kembalikan ke pemiliknya.</span></span>
            </div>
          </div>
        </div>
      </section>

      <section className="cf-stat-strip" aria-label="Statistik laporan CampusFind">
        <div className="cf-stat">
          <span className="cf-stat-icon lost"><AlertTriangle size={19} /></span>
          <div><strong>{loading ? '—' : (stats?.OpenLostReports ?? 0)}</strong><span>Laporan hilang aktif</span></div>
        </div>
        <div className="cf-stat">
          <span className="cf-stat-icon found"><PackageCheck size={19} /></span>
          <div><strong>{loading ? '—' : (stats?.OpenFoundReports ?? 0)}</strong><span>Barang ditemukan</span></div>
        </div>
        <div className="cf-stat">
          <span className="cf-stat-icon returned"><CheckCircle2 size={19} /></span>
          <div><strong>{loading ? '—' : (stats?.CompletedHandovers ?? 0)}</strong><span>Barang kembali ke pemilik</span></div>
        </div>
      </section>

      <section className="cf-section cf-section-pad">
        <div className="cf-section-head">
          <div>
            <div className="cf-kicker">Dari komunitas kampus</div>
            <h2 className="cf-section-title">Laporan yang baru masuk.</h2>
            <p className="cf-section-subtitle">Lihat informasi terbaru dari mahasiswa. Mungkin salah satunya adalah barang yang sedang kamu cari.</p>
          </div>
          <Link to="/reports" className="cf-text-link">Jelajahi semua laporan <ArrowRight size={16} /></Link>
        </div>

        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="animate-spin text-emerald-700" size={32} /></div>
        ) : recentReports.length === 0 ? (
          <div className="cf-catalog-empty">
            <FileText size={35} />
            <h3>Belum ada laporan terbaru</h3>
            <p>Laporan yang sudah diverifikasi akan muncul di sini.</p>
          </div>
        ) : (
          <div className="cf-report-grid">
            {recentReports.map((report) => (
              <Link key={report.Id} to={`/reports/${report.Id}`} className="cf-report-card">
                <div className="cf-report-image">
                  {report.ImageUrl ? (
                    <img src={getImageUrl(report.ImageUrl)} alt={report.Title} />
                  ) : (
                    <div className="cf-report-image-placeholder"><FileText size={42} strokeWidth={1.2} /></div>
                  )}
                  <span className={`cf-report-type ${report.Type === 'LOST' ? 'lost' : 'found'}`}>
                    {report.Type === 'LOST' ? 'Barang hilang' : 'Barang ditemukan'}
                  </span>
                </div>
                <div className="cf-report-body">
                  <div className="cf-report-meta">
                    <span>{report.CategoryName}</span>
                    <StatusBadge status={report.Status} size="sm" />
                  </div>
                  <h3>{report.Title}</h3>
                  <div className="cf-report-location"><MapPin size={13} /> {report.Location}</div>
                  <div className="cf-report-bottom">
                    <span>{new Date(report.CreatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    <strong>Lihat detail <ArrowUpRight size={13} /></strong>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        <div className="cf-privacy">
          <ShieldCheck size={18} />
          <p><strong>Jaga informasi pribadimu.</strong> Jangan cantumkan nomor identitas, PIN, kata sandi, atau informasi sensitif lain di deskripsi laporan publik.</p>
        </div>
      </section>

      <section className="cf-how">
        <div className="cf-section cf-section-pad">
          <div className="cf-kicker">Tidak perlu proses rumit</div>
          <h2 className="cf-section-title">Tiga langkah. Satu tujuan.</h2>
          <p className="cf-section-subtitle">CampusFind membantu proses pencarian dan pengembalian barang jadi lebih jelas.</p>
          <div className="cf-steps">
            <article className="cf-step">
              <span className="cf-step-number">01</span>
              <h3>Buat laporan</h3>
              <p>Ceritakan barang yang hilang atau ditemukan. Tambahkan foto, lokasi, dan detail yang membantu.</p>
            </article>
            <article className="cf-step">
              <span className="cf-step-number">02</span>
              <h3>Temukan kecocokan</h3>
              <p>Telusuri laporan berdasarkan nama barang, kategori, atau lokasi kejadian.</p>
            </article>
            <article className="cf-step">
              <span className="cf-step-number">03</span>
              <h3>Hubungkan kembali</h3>
              <p>Ajukan klaim kepemilikan dan ikuti proses verifikasi hingga barang kembali ke pemilik.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="cf-section cf-section-pad">
        <div className="cf-bottom-cta">
          <div>
            <h2>Ada barang yang perlu dicari?</h2>
            <p>Mulai dari laporan kecil. Mungkin komunitas kampus bisa membantu.</p>
          </div>
          <Link to="/reports" className="cf-button cf-button-dark">Lihat semua laporan <ArrowRight size={16} /></Link>
        </div>
      </section>
    </div>
  );
};

export default Home;
