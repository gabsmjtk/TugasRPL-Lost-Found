import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import {
  FileText, Send, RotateCcw, Plus, Loader2, AlertCircle, ChevronRight,
  MapPin, Calendar, AlertTriangle, PackageCheck, RefreshCw, Search,
  ArrowUpRight, ClipboardList
} from 'lucide-react';

interface Report {
  Id: string; Type: string; Status: string; Title: string;
  CategoryName: string; Location: string; UpdatedAt: string; CreatedAt: string;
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
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8" role="status" aria-label="Memuat dashboard">
        <div className="mb-8 h-36 animate-pulse rounded-3xl bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((item) => <div key={item} className="h-24 animate-pulse rounded-2xl bg-slate-200" />)}
        </div>
        <Loader2 className="mx-auto mt-10 animate-spin text-emerald-600" size={30} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-red-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50">
            <AlertCircle className="text-red-500" size={26} />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Terjadi kendala</h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">{error}</p>
          <button
            type="button"
            onClick={() => void fetchDashboard()}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <RefreshCw size={15} /> Coba lagi
          </button>
        </div>
      </div>
    );
  }

  const summary = data?.Summary;
  const metricCards = [
    { label: 'Total laporan saya', value: summary?.MyReportsCount ?? 0, icon: FileText, tone: 'blue' },
    { label: 'Klaim yang masih aktif', value: summary?.ActiveClaimsCount ?? 0, icon: Send, tone: 'amber' },
    { label: 'Barang berhasil dikembalikan', value: summary?.ReturnedItemsCount ?? 0, icon: RotateCcw, tone: 'emerald' },
  ];

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8 lg:py-10">
        <section className="relative isolate overflow-hidden rounded-[28px] bg-slate-950 px-6 py-8 text-white shadow-xl shadow-slate-900/10 sm:px-9 sm:py-10">
          <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-cyan-500/15 blur-3xl" />
          <div className="relative flex flex-col gap-7 xl:flex-row xl:items-end xl:justify-between">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-emerald-100">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                RUANG MAHASISWA
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                Halo, {user?.Name?.trim().split(/\s+/)[0] || 'Mahasiswa'}.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
                Pantau laporan, ikuti perkembangan klaim, dan bantu barang yang hilang kembali ke pemiliknya.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                to="/reports/create?type=lost"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-950/20 transition hover:-translate-y-0.5 hover:bg-rose-400"
              >
                <AlertTriangle size={17} /> Laporkan kehilangan
              </Link>
              <Link
                to="/reports/create?type=found"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/15"
              >
                <PackageCheck size={17} /> Laporkan temuan
              </Link>
            </div>
          </div>
        </section>

        <section aria-label="Ringkasan aktivitas" className="mt-6 grid gap-4 sm:grid-cols-3">
          {metricCards.map(({ label, value, icon: Icon, tone }) => {
            const styles = tone === 'blue'
              ? 'bg-blue-50 text-blue-700 ring-blue-100'
              : tone === 'amber'
                ? 'bg-amber-50 text-amber-700 ring-amber-100'
                : 'bg-emerald-50 text-emerald-700 ring-emerald-100';
            return (
              <div key={label} className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
                <div className="flex items-center justify-between gap-3">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${styles}`}>
                    <Icon size={20} />
                  </div>
                  <span className="text-3xl font-extrabold tracking-tight text-slate-900">{value}</span>
                </div>
                <p className="mt-4 text-sm font-medium text-slate-500">{label}</p>
              </div>
            );
          })}
        </section>

        <div className="mt-7 grid items-start gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
              <div>
                <div className="flex items-center gap-2 text-emerald-700">
                  <ClipboardList size={17} />
                  <span className="text-xs font-bold uppercase tracking-wider">Aktivitas</span>
                </div>
                <h2 className="mt-1 text-lg font-bold text-slate-900">Laporan terbaru</h2>
              </div>
              <Link to="/me/reports" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-700 transition hover:text-emerald-800">
                Semua laporan <ChevronRight size={15} />
              </Link>
            </div>

            {data?.MyReports?.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <FileText size={25} />
                </div>
                <h3 className="font-semibold text-slate-800">Belum ada laporan</h3>
                <p className="mt-1 text-sm text-slate-500">Laporan yang Anda buat akan muncul di bagian ini.</p>
                <Link to="/reports/create" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-800">
                  <Plus size={16} /> Buat laporan pertama
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {data?.MyReports?.slice(0, 5).map((report) => (
                  <Link
                    key={report.Id}
                    to={`/reports/${report.Id}`}
                    className="group flex items-start gap-3 px-5 py-4 transition hover:bg-slate-50 sm:px-6"
                  >
                    <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${report.Type === 'LOST' ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-800 transition group-hover:text-emerald-700">{report.Title}</p>
                        <StatusBadge status={report.Status} size="sm" />
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1"><MapPin size={12} />{report.Location}</span>
                        <span className="inline-flex items-center gap-1"><Calendar size={12} />{new Date(report.UpdatedAt || report.CreatedAt).toLocaleDateString('id-ID')}</span>
                      </div>
                    </div>
                    <ArrowUpRight className="mt-1 shrink-0 text-slate-300 transition group-hover:text-emerald-600" size={16} />
                  </Link>
                ))}
              </div>
            )}
            <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3 sm:px-6">
              <Link to="/reports/create" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-800">
                <Plus size={16} /> Tambah laporan baru
              </Link>
            </div>
          </section>

          <div className="space-y-6">
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
                <div className="flex items-center gap-2 text-amber-700">
                  <Send size={16} />
                  <span className="text-xs font-bold uppercase tracking-wider">Pemantauan</span>
                </div>
                <h2 className="mt-1 text-lg font-bold text-slate-900">Klaim saya</h2>
              </div>
              {data?.MyClaims?.length === 0 ? (
                <div className="px-6 py-9 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <Send size={21} />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">Belum ada klaim</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">Temukan laporan barang yang sesuai untuk mengajukan klaim kepemilikan.</p>
                  <Link to="/reports?Type=FOUND" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-800">
                    <Search size={15} /> Cari barang temuan
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data?.MyClaims?.slice(0, 5).map((claim) => (
                    <div key={claim.Id} className="px-5 py-4 sm:px-6">
                      <div className="flex items-start justify-between gap-3">
                        <p className="min-w-0 text-sm font-semibold text-slate-800">{claim.ReportTitle}</p>
                        <StatusBadge status={claim.Status} size="sm" />
                      </div>
                      {claim.DecisionNote && (
                        <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600">
                          <span className="font-semibold text-slate-700">Catatan:</span> {claim.DecisionNote}
                        </p>
                      )}
                      <p className="mt-2 text-xs text-slate-400">{new Date(claim.UpdatedAt || claim.CreatedAt).toLocaleDateString('id-ID')}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-emerald-100 bg-emerald-50/80 p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm">
                  <PackageCheck size={19} />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900">Bantu barang kembali ke pemiliknya</h2>
                  <p className="mt-1 text-sm leading-6 text-slate-600">Saat menemukan barang, buat laporan dengan lokasi dan ciri-ciri yang jelas. Hindari membagikan data pribadi di deskripsi publik.</p>
                  <Link to="/reports" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 hover:text-emerald-900">
                    Telusuri semua laporan <ArrowUpRight size={15} />
                  </Link>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;
