import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import HowToUseModal from '../components/HowToUseModal';
import ReportMedia from '../components/ReportMedia';
import CampusRadarCanvas from '../components/CampusRadarCanvas';
import {
  FileText, Send, RotateCcw, Plus, AlertCircle, ChevronRight,
  MapPin, Calendar, AlertTriangle, PackageCheck, RefreshCw, Search,
  ArrowUpRight, ClipboardList, ShieldCheck, BookOpen, XCircle, X,
  Loader2, CheckCircle2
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
  const [cancelTarget, setCancelTarget] = useState<Claim | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [claimFeedback, setClaimFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const guideTriggerRef = useRef<HTMLButtonElement>(null);

  const confirmCancelClaim = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setClaimFeedback(null);
    try {
      await api.post(`/me/claims/${cancelTarget.Id}/cancel`);
      setCancelTarget(null);
      setClaimFeedback({
        type: 'success',
        message: 'Klaim berhasil dibatalkan. Riwayat klaim tetap tersimpan.',
      });
      await fetchDashboard();
    } catch (err: any) {
      setCancelTarget(null);
      setClaimFeedback({
        type: 'error',
        message: err.response?.data?.Message || 'Gagal membatalkan klaim.',
      });
    } finally {
      setCancelling(false);
    }
  };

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
          <div className="cf-catalog-empty-icon !bg-[#FFF1EC] !text-[#E84E1B]">
            <AlertCircle size={28} />
          </div>
          <h1 className="text-xl font-extrabold text-[#111622] m-0 mb-2">Terjadi kendala</h1>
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
        <CampusRadarCanvas variant="banner" />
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
              <h3 className="text-base font-extrabold text-[#111622] m-0">Belum ada laporan</h3>
              <p className="mt-1.5 text-sm text-[#4B566B]">
                Laporan yang Anda buat akan muncul di bagian ini.
              </p>
              <Link to="/reports/create" className="cf-button cf-button-dark mt-5 !min-h-[42px]">
                <Plus size={16} /> Buat laporan pertama
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#D5DCE8]">
              {data?.MyReports?.slice(0, 5).map((report) => (
                <Link
                  key={report.Id}
                  to={`/reports/${report.Id}`}
                  className="group flex items-center gap-4 px-5 py-4 sm:px-6 transition hover:bg-[#EAEFF7] no-underline"
                >
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#F4F6FA] shrink-0">
                    <ReportMedia
                      imageUrl={report.ImageUrl}
                      title={report.Title}
                      categoryName={report.CategoryName}
                      variant="mini"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="m-0 truncate text-[15px] font-bold text-[#111622] group-hover:text-[#1438B8] transition-colors">
                        {report.Title}
                      </p>
                      <StatusBadge status={report.Status} size="sm" />
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-[#4B566B]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} className="text-[#0D8A65]" />
                        {report.Location}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#647087]">
                        <Calendar size={12} />
                        {new Date(report.UpdatedAt || report.CreatedAt).toLocaleDateString('id-ID')}
                      </span>
                    </div>
                  </div>
                  <ArrowUpRight className="shrink-0 text-[#647087] group-hover:text-[#111622] transition-colors" size={17} />
                </Link>
              ))}
            </div>
          )}

          <div className="border-t border-[#D5DCE8] bg-[#F4F6FA] px-5 py-3.5 sm:px-6">
            <Link
              to="/reports/create"
              className="inline-flex items-center gap-2 text-sm font-bold text-[#111622] hover:text-[#1438B8] no-underline"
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
                <span className="cf-kicker inline-flex items-center gap-1.5 !text-[#E84E1B]">
                  <Send size={13} /> Pemantauan
                </span>
                <h2 className="cf-panel-title">Klaim saya</h2>
              </div>
            </div>

            {claimFeedback && (
              <div className="px-5 pt-4 sm:px-6">
                {claimFeedback.type === 'success' ? (
                  <div className="cf-flash-success" role="status">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 size={16} className="shrink-0 text-[#1438B8]" />
                      <span className="text-xs">{claimFeedback.message}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setClaimFeedback(null)}
                      aria-label="Tutup notifikasi klaim"
                      className="cf-flash-close"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="cf-auth-error" role="alert">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{claimFeedback.message}</span>
                  </div>
                )}
              </div>
            )}

            {data?.MyClaims?.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <div className="cf-catalog-empty-icon !w-13 !h-13 !mb-3 !bg-[#FFF1EC] !text-[#E84E1B]">
                  <Send size={21} />
                </div>
                <p className="text-sm font-extrabold text-[#111622] m-0">Belum ada klaim</p>
                <p className="mt-1.5 text-xs leading-5 text-[#4B566B] max-w-xs mx-auto">
                  Temukan laporan barang temuan yang sesuai untuk mengajukan klaim kepemilikan.
                </p>
                <Link
                  to="/reports?Type=FOUND"
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#111622] underline decoration-[#1438B8] decoration-2 underline-offset-4"
                >
                  <Search size={15} /> Cari barang temuan
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#D5DCE8]">
                {data?.MyClaims?.map((claim) => (
                  <div key={claim.Id} className="px-5 py-4 sm:px-6">
                    <div className="flex items-start justify-between gap-3">
                      <p className="m-0 min-w-0 text-sm font-bold text-[#111622]">{claim.ReportTitle}</p>
                      <StatusBadge status={claim.Status} size="sm" />
                    </div>
                    {claim.DecisionNote && (
                      <p className="mt-2.5 mb-0 rounded-xl bg-[#F4F6FA] border border-[#D5DCE8] px-3.5 py-2.5 text-xs leading-5 text-[#4B566B]">
                        <span className="font-bold text-[#111622]">Catatan:</span> {claim.DecisionNote}
                      </p>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <p className="m-0 text-xs font-medium text-[#647087]">
                        {new Date(claim.UpdatedAt || claim.CreatedAt).toLocaleDateString('id-ID')}
                      </p>
                      {claim.Status === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(claim)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#E84E1B] bg-[#FFF1EC] border border-[#F9CFC0] hover:bg-[#FFE3D9] cursor-pointer transition-colors"
                        >
                          <XCircle size={13} /> Batalkan Klaim
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-[22px] bg-[#1438B8] text-white p-6 border border-white/10">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#F4C430] text-[#111622] grid place-items-center shrink-0">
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
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#F4C430] no-underline hover:underline"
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

      {cancelTarget && (
        <div
          className="cf-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi pembatalan klaim"
          onClick={(e) => {
            if (e.target === e.currentTarget && !cancelling) setCancelTarget(null);
          }}
        >
          <div className="cf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cf-modal-head">
              <div className="min-w-0">
                <span className="cf-kicker !text-[#E84E1B]">Konfirmasi Pembatalan</span>
                <h3>Batalkan Klaim Ini?</h3>
                <p className="text-sm text-[#4B566B] m-0 mt-1 line-clamp-1">
                  {cancelTarget.ReportTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="cf-modal-close"
                aria-label="Tutup konfirmasi pembatalan klaim"
              >
                <X size={17} />
              </button>
            </div>

            <div className="cf-modal-helper tone-warning !mt-0">
              <AlertTriangle size={16} aria-hidden="true" />
              <p className="m-0">
                Status klaim ini akan berubah menjadi <strong>Dibatalkan (CANCELLED)</strong>.
                Riwayat klaim Anda tetap tersimpan dan Anda dapat mengajukan klaim ulang selama
                laporan masih terbuka.
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3 mt-6">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setCancelTarget(null)}
                className="cf-button cf-button-light flex-1"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void confirmCancelClaim()}
                className="cf-button cf-button-coral flex-1 disabled:opacity-50"
              >
                {cancelling ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <XCircle size={16} />
                )}
                Ya, Batalkan Klaim
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentDashboard;
