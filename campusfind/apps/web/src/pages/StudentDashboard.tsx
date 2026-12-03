import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import { getImageUrl } from '../utils/imageUrl';
import StatusBadge from '../components/StatusBadge';
import HowToUseModal from '../components/HowToUseModal';
import {
  FileText, Send, RotateCcw, Plus, AlertCircle, ChevronRight,
  MapPin, Calendar, AlertTriangle, PackageCheck, RefreshCw, Search,
  ArrowUpRight, ClipboardList, ShieldCheck, BookOpen
} from 'lucide-react';

interface Report {
  Id: string; Type: string; Status: string; Title: string;
  CategoryName: string; Location: string; UpdatedAt: string; CreatedAt: string;
  ImageUrl?: string | null;
}
interface Claim {
  Id: string; ReportTitle: string; Status: string;
  DecisionNote?: string; CreatedAt: string; UpdatedAt: string;
}
interface DashboardData {
  MyReports: Report[];
  MyClaims: Claim[];
  Summary: { MyReportsCount: number; ActiveClaimsCount: number; ReturnedItemsCount: number; };
}

const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const guideTriggerRef = useRef<HTMLButtonElement>(null);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/me/dashboard');
      setData(response.data);
    } catch {
      setError('Dashboard belum dapat dimuat. Periksa koneksi Anda lalu coba lagi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    void fetchDashboard();
  }, [user, navigate, fetchDashboard]);

  if (loading) {
    return (
      <div className="cf-workspace cf-section" role="status" aria-label="Memuat dashboard">
        <div className="cf-skeleton-box h-44 rounded-3xl mb-6" />
        <div className="cf-kpi-grid-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="cf-skeleton-box h-28 rounded-2xl" />
          ))}
        </div>
        <div className="cf-dashboard-cols">
          <div className="cf-skeleton-box h-80 rounded-2xl" />
          <div className="cf-skeleton-box h-80 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="cf-workspace cf-section">
        <div className="cf-catalog-empty max-w-xl mx-auto my-8">
          <div className="cf-catalog-empty-icon !bg-[#FFF0EC] !text-[#C84332]">
            <AlertCircle size={28} />
          </div>
          <h1 className="text-xl font-extrabold text-[#102820] m-0 mb-2">Terjadi kendala</h1>
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void fetchDashboard()}
            className="cf-button cf-button-dark mt-6"
          >
            <RefreshCw size={15} /> Coba lagi
          </button>
        </div>
      </div>
    );
  }

  const summary = data?.Summary;
  const firstName = user?.Name?.trim().split(/\s+/)[0] || 'Mahasiswa';

  const metricCards = [
    { label: 'Total laporan saya', value: summary?.MyReportsCount ?? 0, icon: FileText, tone: 'forest' },
    { label: 'Klaim yang masih aktif', value: summary?.ActiveClaimsCount ?? 0, icon: Send, tone: 'coral' },
    { label: 'Barang berhasil dikembalikan', value: summary?.ReturnedItemsCount ?? 0, icon: RotateCcw, tone: 'lime' },
  ];

  return (
    <div className="cf-workspace cf-section">
      {/* ── WORKSPACE HERO ────────────────────────────────────────────────── */}
      <section className="cf-catalog-hero">
        <div className="cf-catalog-hero-copy">
          <div className="cf-eyebrow">
            <span className="cf-eyebrow-dot" />
            Ruang Mahasiswa
          </div>
          <h1>
            Halo, <em>{firstName}.</em>
          </h1>
          <p>
            Pantau laporan barang hilang dan temuan Anda, ikuti perkembangan klaim kepemilikan,
            dan bantu barang penting kembali ke pemiliknya.
          </p>
          <div className="mt-5">
            <button
              ref={guideTriggerRef}
              type="button"
              onClick={() => setGuideOpen(true)}
              className="cf-guide-trigger"
            >
              <BookOpen size={15} aria-hidden="true" />
              <span>Cara Penggunaan CampusFind</span>
            </button>
          </div>
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row gap-3">
          <Link to="/reports/create?type=lost" className="cf-button cf-button-coral">
            <AlertTriangle size={16} /> Laporkan kehilangan
          </Link>
          <Link to="/reports/create?type=found" className="cf-button cf-button-glass">
            <PackageCheck size={16} /> Laporkan temuan
          </Link>
        </div>
      </section>

      {/* ── ACTIVITY SUMMARY KPIS ─────────────────────────────────────────── */}
      <section aria-label="Ringkasan aktivitas" className="cf-kpi-grid-3">
        {metricCards.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="cf-kpi-card">
            <div className="cf-kpi-top">
              <span className={`cf-kpi-icon ${tone}`}>
                <Icon size={21} />
              </span>
              <span className="cf-kpi-value">{value}</span>
            </div>
            <p className="cf-kpi-label">{label}</p>
          </div>
        ))}
      </section>

      {/* ── MAIN WORKSPACE COLUMNS ────────────────────────────────────────── */}
      <div className="cf-dashboard-cols">
        {/* My Recent Reports */}
        <section className="cf-panel">
          <div className="cf-panel-head">
            <div>
              <span className="cf-kicker inline-flex items-center gap-1.5">
                <ClipboardList size={13} /> Aktivitas
              </span>
              <h2 className="cf-panel-title">Laporan terbaru</h2>
            </div>
            <Link to="/me/reports" className="cf-panel-link">
              Semua laporan <ChevronRight size={14} />
            </Link>
          </div>

          {data?.MyReports?.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <div className="cf-catalog-empty-icon !w-14 !h-14 !mb-3">
                <FileText size={24} />
              </div>
              <h3 className="text-base font-extrabold text-[#102820] m-0">Belum ada laporan</h3>
              <p className="mt-1.5 text-sm text-[#5C6B63]">
                Laporan yang Anda buat akan muncul di bagian ini.
              </p>
              <Link to="/reports/create" className="cf-button cf-button-dark mt-5 !min-h-[42px]">
                <Plus size={16} /> Buat laporan pertama
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#152C27]/10">
              {data?.MyReports?.slice(0, 5).map((report) => (
                <Link
                  key={report.Id}
                  to={`/reports/${report.Id}`}
                  className="group flex items-center gap-4 px-5 py-4 sm:px-6 transition hover:bg-[#FAFBF8] no-underline"
                >
                  {report.ImageUrl ? (
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#E6EAE0] shrink-0">
                      <img
                        src={getImageUrl(report.ImageUrl)}
                        alt={report.Title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <span
                      className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${
                        report.Type === 'LOST'
                          ? 'bg-[#FFF0EC] text-[#B84330]'
                          : 'bg-[#EEF6DC] text-[#2B501C]'
                      }`}
                    >
                      {report.Type === 'LOST' ? <AlertTriangle size={17} /> : <PackageCheck size={17} />}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="m-0 truncate text-[15px] font-bold text-[#102820] group-hover:text-[#2B501C] transition-colors">
                        {report.Title}
                      </p>
                      <StatusBadge status={report.Status} size="sm" />
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-[#5C6B63]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} className="text-[#486E34]" />
                        {report.Location}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#7B8880]">
                        <Calendar size={12} />
                        {new Date(report.UpdatedAt || report.CreatedAt).toLocaleDateString('id-ID')}
                      </span>
                    </div>
                  </div>
                  <ArrowUpRight className="shrink-0 text-[#7B8880] group-hover:text-[#102820] transition-colors" size={17} />
                </Link>
              ))}
            </div>
          )}

          <div className="border-t border-[#152C27]/10 bg-[#FAFBF8] px-5 py-3.5 sm:px-6">
            <Link
              to="/reports/create"
              className="inline-flex items-center gap-2 text-sm font-bold text-[#102820] hover:text-[#3D6E29] no-underline"
            >
              <Plus size={16} /> Tambah laporan baru
            </Link>
          </div>
        </section>

        {/* Right Column: Claims + Tip */}
        <div className="space-y-6">
          <section className="cf-panel">
            <div className="cf-panel-head">
              <div>
                <span className="cf-kicker inline-flex items-center gap-1.5 !text-[#B84330]">
                  <Send size={13} /> Pemantauan
                </span>
                <h2 className="cf-panel-title">Klaim saya</h2>
              </div>
            </div>

            {data?.MyClaims?.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <div className="cf-catalog-empty-icon !w-13 !h-13 !mb-3 !bg-[#FFF0EC] !text-[#B84330]">
                  <Send size={21} />
                </div>
                <p className="text-sm font-extrabold text-[#102820] m-0">Belum ada klaim</p>
                <p className="mt-1.5 text-xs leading-5 text-[#5C6B63] max-w-xs mx-auto">
                  Temukan laporan barang temuan yang sesuai untuk mengajukan klaim kepemilikan.
                </p>
                <Link
                  to="/reports?Type=FOUND"
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#102820] underline decoration-[#D8FF69] decoration-2 underline-offset-4"
                >
                  <Search size={15} /> Cari barang temuan
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#152C27]/10">
                {data?.MyClaims?.slice(0, 5).map((claim) => (
                  <div key={claim.Id} className="px-5 py-4 sm:px-6">
                    <div className="flex items-start justify-between gap-3">
                      <p className="m-0 min-w-0 text-sm font-bold text-[#102820]">{claim.ReportTitle}</p>
                      <StatusBadge status={claim.Status} size="sm" />
                    </div>
                    {claim.DecisionNote && (
                      <p className="mt-2.5 mb-0 rounded-xl bg-[#F6F5EF] border border-[#152C27]/10 px-3.5 py-2.5 text-xs leading-5 text-[#35463E]">
                        <span className="font-bold text-[#102820]">Catatan:</span> {claim.DecisionNote}
                      </p>
                    )}
                    <p className="mt-2 mb-0 text-xs font-medium text-[#7B8880]">
                      {new Date(claim.UpdatedAt || claim.CreatedAt).toLocaleDateString('id-ID')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-[22px] bg-[#102820] text-white p-6 border border-white/10">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#D8FF69] text-[#102820] grid place-items-center shrink-0">
                <ShieldCheck size={20} />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white m-0">
                  Bantu barang kembali ke pemiliknya
                </h2>
                <p className="mt-1.5 mb-0 text-xs leading-6 text-white/70">
                  Saat menemukan barang, tulis lokasi dan ciri khusus yang jelas. Hindari membagikan nomor identitas atau data pribadi sensitif di deskripsi publik.
                </p>
                <Link
                  to="/reports"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#D8FF69] no-underline hover:underline"
                >
                  Telusuri semua laporan <ArrowUpRight size={14} />
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>

      <HowToUseModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        role="student"
        triggerRef={guideTriggerRef}
      />
    </div>
  );
};

export default StudentDashboard;
