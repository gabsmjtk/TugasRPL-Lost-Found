import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import ReportMedia from '../components/ReportMedia';
import CampusRadarCanvas from '../components/CampusRadarCanvas';
import { ArrowLeft, Plus, FileText, Calendar, MapPin, Tag, AlertCircle } from 'lucide-react';

interface ReportSummaryItem {
  Id: string;
  Type: string;
  Status: string;
  Title: string;
  CategoryName: string;
  Location: string;
  EventAt: string;
  CreatedAt: string;
  ImageUrl?: string | null;
}

const MyReports: React.FC = () => {
  const [reports, setReports] = useState<ReportSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api.get('/me/reports')
      .then((res) => setReports(res.data))
      .catch(() => setError('Gagal memuat daftar laporan'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="cf-my-reports cf-section">
      <Link to="/dashboard" className="cf-back-link">
        <ArrowLeft size={15} /> Kembali ke Dashboard
      </Link>

      <header className="cf-catalog-hero mb-8">
        <CampusRadarCanvas variant="banner" />
        <div className="cf-catalog-hero-copy">
          <div className="cf-eyebrow">
            <span className="cf-eyebrow-dot" />
            Ruang Mahasiswa
          </div>
          <h1>
            Semua <em>laporan saya.</em>
          </h1>
          <p>
            Kelola seluruh laporan barang hilang dan temuan yang Anda kirimkan, pantau status verifikasi, atau perbarui detailnya.
          </p>
        </div>
        <div className="relative z-10 flex flex-col items-start sm:items-end gap-3">
          <div className="text-left sm:text-right">
            <strong className="block text-3xl font-extrabold text-[#F4C430] leading-none">
              {loading ? '—' : reports.length}
            </strong>
            <span className="block text-[11px] font-bold uppercase tracking-widest text-white/80 mt-1">
              Total Laporan
            </span>
          </div>
          <Link to="/reports/create" className="cf-button cf-nav-cta-lime !min-h-[44px]">
            <Plus size={16} /> Buat Laporan
          </Link>
        </div>
      </header>

      {loading ? (
        <div className="cf-my-reports-grid" aria-label="Memuat daftar laporan saya">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="cf-skeleton-card p-5 flex gap-4">
              <div className="cf-skeleton-box w-24 h-24 rounded-xl shrink-0" />
              <div className="flex-1 space-y-3 py-1">
                <div className="cf-skeleton-box h-4 w-1/3 rounded-full" />
                <div className="cf-skeleton-box h-5 w-4/5 rounded-md" />
                <div className="cf-skeleton-box h-3.5 w-2/3 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="cf-catalog-empty">
          <div className="cf-catalog-empty-icon !bg-[#FFF1EC] !text-[#E84E1B]">
            <AlertCircle size={28} />
          </div>
          <h3>Terjadi Kesalahan</h3>
          <p>{error}</p>
        </div>
      ) : reports.length === 0 ? (
        <div className="cf-catalog-empty">
          <div className="cf-catalog-empty-icon">
            <FileText size={28} />
          </div>
          <h3>Belum Ada Laporan</h3>
          <p>Anda belum pernah membuat laporan kehilangan atau temuan.</p>
          <Link to="/reports/create" className="cf-button cf-button-dark mt-6">
            <Plus size={16} /> Buat Laporan Pertama
          </Link>
        </div>
      ) : (
        <div className="cf-my-reports-grid">
          {reports.map((r) => (
            <article key={r.Id} className="cf-my-report-card">
              <div className="cf-my-report-main">
                <div className="cf-my-report-thumb">
                  <ReportMedia
                    imageUrl={r.ImageUrl}
                    title={r.Title}
                    categoryName={r.CategoryName}
                    variant="thumb"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span
                      className={`text-[11px] font-extrabold uppercase tracking-wide px-2.5 py-0.5 rounded-full border ${
                        r.Type === 'LOST'
                          ? 'bg-[#FFF1EC] text-[#E84E1B] border-[#F9CFC0]'
                          : 'bg-[#E8EFFD] text-[#1438B8] border-[#C5D6FA]'
                      }`}
                    >
                      {r.Type === 'LOST' ? 'Hilang' : 'Ditemukan'}
                    </span>
                    <StatusBadge status={r.Status} size="sm" />
                  </div>
                  <h3 className="font-extrabold text-[#111622] text-[17px] leading-snug line-clamp-1 mb-2.5 tracking-tight">
                    {r.Title}
                  </h3>
                  <div className="space-y-1.5 text-xs font-medium text-[#4B566B]">
                    <div className="flex items-center gap-1.5">
                      <Tag size={13} className="shrink-0 text-[#0D8A65]" />
                      <span className="truncate">{r.CategoryName}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin size={13} className="shrink-0 text-[#0D8A65]" />
                      <span className="truncate">{r.Location}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar size={13} className="shrink-0 text-[#647087]" />
                      <span>{new Date(r.EventAt).toLocaleDateString('id-ID')}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="cf-my-report-actions">
                {['PENDING', 'OPEN'].includes(r.Status) && (
                  <Link to={`/reports/edit/${r.Id}`} className="cf-my-report-btn-edit">
                    Edit
                  </Link>
                )}
                <Link to={`/reports/${r.Id}`} className="cf-my-report-btn-detail">
                  Lihat Detail →
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyReports;
