import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import ReportMedia from '../components/ReportMedia';
import CampusRadarCanvas, { CampusRadarMode } from '../components/CampusRadarCanvas';
import CommunitySpotlight, {
  SpotlightReport,
  filterEligibleSpotlightReports,
} from '../components/CommunitySpotlight';
import {
  Search, MapPin, AlertTriangle, CheckCircle2, PackageCheck,
  ArrowRight, FileText, ShieldCheck, ArrowUpRight, Calendar,
  FilePlus2, Compass, Handshake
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
  ImageUrl?: string | null;
  Description?: string | null;
  Brand?: string | null;
  ReporterName: string;
}

const Home: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentReports, setRecentReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [spotlightRadarMode, setSpotlightRadarMode] = useState<CampusRadarMode>('ALL');
  const [hoverRadarMode, setHoverRadarMode] = useState<CampusRadarMode | null>(null);

  const handleActiveSpotlight = useCallback((report: SpotlightReport | null) => {
    if (!report) {
      setSpotlightRadarMode('ALL');
      return;
    }
    if (report.Status === 'RETURNED') {
      setSpotlightRadarMode('RETURNED');
    } else if (report.Type === 'LOST') {
      setSpotlightRadarMode('LOST');
    } else {
      setSpotlightRadarMode('FOUND');
    }
  }, []);

  const activeRadarMode: CampusRadarMode = hoverRadarMode ?? spotlightRadarMode;

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/reports/stats'),
      api.get('/reports?PageSize=20'),
    ]).then(([statsRes, reportsRes]) => {
      if (!active) return;
      setStats(statsRes.data);
      const list = Array.isArray(reportsRes.data?.Data) ? reportsRes.data.Data : [];
      setRecentReports(filterEligibleSpotlightReports(list));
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

  const visibleRecentReports = recentReports.slice(0, 6);

  return (
    <div className="cf-home">
      {/* ── CAMPUS WAYFINDING & RADAR HERO ────────────────────────────────── */}
      <section className="cf-hero">
        <CampusRadarCanvas activeMode={activeRadarMode} />
        <div className="cf-hero-inner">
          <div>
            <h1>
              Barang hilang di kampus?<br />
              Bantu temukan <em>pulangnya</em>
              <span className="cw-title-signals" aria-hidden="true">
                <span className="cw-sig-dot lost" />
                <span className="cw-sig-dot found" />
                <span className="cw-sig-dot verified" />
              </span>
            </h1>
            <p className="cf-hero-copy">
              Satu ruang terverifikasi bagi sivitas akademika untuk melaporkan, mencari,
              dan mengembalikan barang hilang dengan proses klaim yang jelas dan aman.
            </p>

            <form onSubmit={handleSearch} className="cf-search" role="search" aria-label="Cari laporan barang">
              <div className="cf-search-field">
                <Search size={18} aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari laptop, KTM, kunci, atau gedung kampus..."
                  aria-label="Kata kunci pencarian"
                />
              </div>
              <button type="submit">
                Cari barang <ArrowUpRight size={16} />
              </button>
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
              <ShieldCheck size={15} />
              Setiap laporan ditinjau moderator kampus sebelum tampil di katalog publik
            </div>
          </div>

          {/* Right column: Auto-rotating Community Spotlight from real verified reports */}
          <CommunitySpotlight
            reports={recentReports}
            loading={loading}
            onActiveReportChange={handleActiveSpotlight}
          />
        </div>
      </section>

      {/* ── STATISTICS STRIP ──────────────────────────────────────────────── */}
      <section className="cf-stat-strip" aria-label="Statistik laporan CampusFind">
        <Link
          to="/reports?Type=LOST&Status=OPEN"
          className="cf-stat cf-stat--lost"
          onMouseEnter={() => setHoverRadarMode('LOST')}
          onMouseLeave={() => setHoverRadarMode(null)}
          onFocus={() => setHoverRadarMode('LOST')}
          onBlur={() => setHoverRadarMode(null)}
        >
          <span className="cf-stat-icon lost" aria-hidden="true">
            <AlertTriangle size={22} />
          </span>
          <div className="cf-stat-content">
            <strong>{loading ? '—' : (stats?.OpenLostReports ?? 0)}</strong>
            <span className="cf-stat-label">Laporan hilang aktif</span>
            <span className="cf-stat-sub">Menunggu ditemukan kembali</span>
          </div>
          <ArrowUpRight size={17} className="cf-stat-arrow" aria-hidden="true" />
        </Link>

        <Link
          to="/reports?Type=FOUND&Status=OPEN"
          className="cf-stat cf-stat--found"
          onMouseEnter={() => setHoverRadarMode('FOUND')}
          onMouseLeave={() => setHoverRadarMode(null)}
          onFocus={() => setHoverRadarMode('FOUND')}
          onBlur={() => setHoverRadarMode(null)}
        >
          <span className="cf-stat-icon found" aria-hidden="true">
            <PackageCheck size={22} />
          </span>
          <div className="cf-stat-content">
            <strong>{loading ? '—' : (stats?.OpenFoundReports ?? 0)}</strong>
            <span className="cf-stat-label">Barang ditemukan</span>
            <span className="cf-stat-sub">Siap diklaim pemiliknya</span>
          </div>
          <ArrowUpRight size={17} className="cf-stat-arrow" aria-hidden="true" />
        </Link>

        <Link
          to="/reports?Status=RETURNED"
          className="cf-stat cf-stat--returned"
          onMouseEnter={() => setHoverRadarMode('RETURNED')}
          onMouseLeave={() => setHoverRadarMode(null)}
          onFocus={() => setHoverRadarMode('RETURNED')}
          onBlur={() => setHoverRadarMode(null)}
        >
          <span className="cf-stat-icon returned" aria-hidden="true">
            <CheckCircle2 size={22} />
          </span>
          <div className="cf-stat-content">
            <strong>{loading ? '—' : (stats?.CompletedHandovers ?? 0)}</strong>
            <span className="cf-stat-label">Barang kembali ke pemilik</span>
            <span className="cf-stat-sub">Serah terima terverifikasi</span>
          </div>
          <ArrowUpRight size={17} className="cf-stat-arrow" aria-hidden="true" />
        </Link>
      </section>

      {/* ── RECENT REPORTS GALLERY ────────────────────────────────────────── */}
      <div className="cw-recent-band">
      <section className="cf-section cf-section-pad">
        <div className="cf-section-head">
          <div>
            <span className="cf-kicker">Dari komunitas kampus</span>
            <h2 className="cf-section-title">Laporan yang <em>baru masuk.</em></h2>
            <p className="cf-section-subtitle">
              Telusuri barang hilang dan temuan terbaru yang sudah diverifikasi di seluruh area kampus.
            </p>
          </div>
          <Link to="/reports" className="cf-text-link">
            Jelajahi semua laporan <ArrowRight size={15} />
          </Link>
        </div>

        {loading ? (
          <div className="cf-report-grid" aria-label="Memuat laporan terbaru">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="cf-skeleton-card">
                <div className="cf-skeleton-box aspect-[4/3]" />
                <div className="p-5 space-y-3">
                  <div className="cf-skeleton-box h-3.5 w-1/3 rounded-full" />
                  <div className="cf-skeleton-box h-5 w-4/5 rounded-md" />
                  <div className="cf-skeleton-box h-3.5 w-2/3 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleRecentReports.length === 0 ? (
          <div className="cf-catalog-empty">
            <div className="cf-catalog-empty-icon">
              <FileText size={28} />
            </div>
            <h3>Belum ada laporan terbaru</h3>
            <p>Laporan yang sudah diverifikasi moderator kampus akan tampil di sini.</p>
          </div>
        ) : (
          <div className="cf-report-grid">
            {visibleRecentReports.map((report, index) => (
              <Link
                key={report.Id}
                to={`/reports/${report.Id}`}
                className={`cf-report-card grg-card-reveal ${
                  report.Type === 'LOST' ? 'grg-tone-lost' : 'grg-tone-found'
                }`}
                style={{ '--grg-stagger': `${Math.min(index * 45, 225)}ms` } as React.CSSProperties}
              >
                <div className="cf-report-image">
                  <ReportMedia
                    imageUrl={report.ImageUrl}
                    title={report.Title}
                    categoryName={report.CategoryName}
                    description={report.Description}
                    brand={report.Brand}
                    variant="card"
                  />
                  <span className={`cf-report-type ${report.Type === 'LOST' ? 'lost' : 'found'}`}>
                    {report.Type === 'LOST' ? 'Barang hilang' : 'Barang ditemukan'}
                  </span>
                </div>
                <div className="cf-report-body">
                  <div className="cf-report-meta">
                    <span className="cf-report-cat">{report.CategoryName}</span>
                    <StatusBadge status={report.Status} size="sm" />
                  </div>
                  <h3 className="line-clamp-2">{report.Title}</h3>
                  <div className="cf-report-location">
                    <MapPin size={14} />
                    <span className="truncate">{report.Location}</span>
                  </div>
                  <div className="cf-report-bottom">
                    <span className="cf-report-date">
                      <Calendar size={13} />
                      {new Date(report.CreatedAt).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    <strong>Lihat detail <ArrowUpRight size={14} /></strong>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        <div className="cf-privacy">
          <ShieldCheck size={20} />
          <p>
            <strong>Jaga informasi pribadimu.</strong> Jangan cantumkan nomor identitas, PIN,
            kata sandi, atau informasi sensitif lainnya pada deskripsi laporan publik.
          </p>
        </div>
      </section>
      </div>

      {/* ── HOW IT WORKS ──────────────────────────────────────────────────── */}
      <section className="cf-how">
        <div className="cf-section cf-section-pad">
          <span className="cf-kicker">Alur yang terstruktur</span>
          <h2 className="cf-section-title">Tiga langkah. <em>Satu tujuan.</em></h2>
          <p className="cf-section-subtitle">
            CampusFind dirancang agar proses pelaporan, pencarian, hingga serah terima barang berlangsung transparan.
          </p>

          <div className="cf-steps">
            <article className="cf-step">
              <div className="cf-step-top">
                <span className="cf-step-number">01</span>
                <span className="cf-step-icon"><FilePlus2 size={20} /></span>
              </div>
              <h3>Buat laporan lengkap</h3>
              <p>
                Unggah foto barang, pilih kategori, tulis ciri spesifik, dan catat lokasi kejadian agar mudah dikenali pemiliknya.
              </p>
            </article>

            <article className="cf-step">
              <div className="cf-step-top">
                <span className="cf-step-number">02</span>
                <span className="cf-step-icon"><Compass size={20} /></span>
              </div>
              <h3>Temukan kecocokan</h3>
              <p>
                Telusuri katalog menggunakan kata kunci, tipe laporan, kategori, dan lokasi untuk menemukan barang yang sesuai.
              </p>
            </article>

            <article className="cf-step">
              <div className="cf-step-top">
                <span className="cf-step-number">03</span>
                <span className="cf-step-icon"><Handshake size={20} /></span>
              </div>
              <h3>Verifikasi &amp; serah terima</h3>
              <p>
                Ajukan klaim kepemilikan dengan bukti yang jelas dan ikuti proses verifikasi hingga barang kembali dengan aman.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* ── BOTTOM CTA ────────────────────────────────────────────────────── */}
      <section className="cf-section cf-section-pad">
        <div className="cf-bottom-cta">
          <CampusRadarCanvas variant="banner" />
          <div>
            <h2>Ada barang yang perlu <em>segera dicari?</em></h2>
            <p>
              Mulai dari satu laporan sederhana atau telusuri katalog terbaru. Komunitas kampus siap membantu.
            </p>
          </div>
          <div className="cf-bottom-cta-actions">
            <Link to="/reports" className="cf-button cf-nav-cta-lime">
              Jelajahi katalog <ArrowRight size={16} />
            </Link>
            <button
              type="button"
              onClick={() => handleCTA('lost')}
              className="cf-button cf-button-glass"
            >
              Buat laporan
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
