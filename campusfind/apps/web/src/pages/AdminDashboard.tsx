import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import { getImageUrl } from '../utils/imageUrl';
import StatusBadge from '../components/StatusBadge';
import HowToUseModal from '../components/HowToUseModal';
import {
  LayoutDashboard, FileText, Send, Users, Tag, Loader2,
  AlertCircle, CheckCircle2, XCircle, ChevronRight,
  Shield, AlertTriangle, Package, RefreshCw, Plus, X, Pencil,
  Handshake, ArrowUpRight, Filter, BookOpen, Info
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────
interface Report {
  Id: string; Type: string; Status: string; Title: string;
  CategoryName: string; Location: string; CreatedAt: string;
  ReporterName: string; ReporterEmail: string; ModeratorNote?: string;
  Description: string; Brand?: string; Color?: string; ImageUrl?: string;
}
interface Claim {
  Id: string; ReportTitle: string; ReportId: string; ClaimantName: string;
  ClaimantEmail: string; Status: string; ProofAnswer: string;
  OwnershipDescription: string; ContactPhone: string; DecisionNote?: string;
  CreatedAt: string;
}
interface DashboardData {
  PendingReports: Report[];
  PendingClaims: Claim[];
  Summary: {
    PendingReportsCount: number; OpenReportsCount: number;
    PendingClaimsCount: number; ReturnedItemsCount: number;
  };
}
interface Category { Id: string; Name: string; Description?: string; IsActive: boolean; }
interface User { Id: string; Name: string; Email: string; StudentNumber?: string; Role: string; IsActive: boolean; }

type Tab = 'dashboard' | 'reports' | 'claims' | 'categories' | 'users';

const VALID_TABS: Tab[] = ['dashboard', 'reports', 'claims', 'categories', 'users'];

const REPORT_STATUS_OPTIONS = [
  { value: '', label: 'Semua' },
  { value: 'PENDING', label: 'Menunggu' },
  { value: 'OPEN', label: 'Aktif' },
  { value: 'RETURNED', label: 'Dikembalikan' },
  { value: 'REJECTED', label: 'Ditolak' },
];

const CLAIM_STATUS_OPTIONS = [
  { value: '', label: 'Semua' },
  { value: 'PENDING', label: 'Menunggu' },
  { value: 'APPROVED', label: 'Disetujui' },
  { value: 'COMPLETED', label: 'Selesai' },
  { value: 'REJECTED', label: 'Ditolak' },
];

const STATUS_LABEL_MAP: Record<string, string> = {
  PENDING: 'Menunggu (PENDING)',
  OPEN: 'Aktif (OPEN)',
  RETURNED: 'Dikembalikan (RETURNED)',
  REJECTED: 'Ditolak (REJECTED)',
  APPROVED: 'Disetujui (APPROVED)',
  COMPLETED: 'Selesai (COMPLETED)',
};

// ─── Admin Dashboard ──────────────────────────────────────────────────────────
const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab') as Tab | null;
  const tab: Tab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'dashboard';
  const statusFilter = searchParams.get('status') || '';

  const [dashData, setDashData] = useState<DashboardData | null>(null);
  const [reports, setReports] = useState<{ Data: Report[]; Total: number; TotalPages: number; } | null>(null);
  const [claims, setClaims] = useState<{ Data: Claim[]; Total: number; TotalPages: number; } | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<{ Data: User[]; Total: number; } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Modals state
  const [guideOpen, setGuideOpen] = useState(false);
  const guideTriggerRef = useRef<HTMLButtonElement>(null);
  const [verifyModal, setVerifyModal] = useState<{ report: Report; } | null>(null);
  const [claimModal, setClaimModal] = useState<{ claim: Claim; } | null>(null);
  const [handoverModal, setHandoverModal] = useState<{ claim: Claim; } | null>(null);
  const [catModal, setCatModal] = useState<{ cat?: Category; } | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState('');

  const navigateAdmin = useCallback(
    (nextTab: Tab, nextStatus = '') => {
      const next = new URLSearchParams();
      if (nextTab !== 'dashboard') {
        next.set('tab', nextTab);
      }
      if (nextStatus && (nextTab === 'reports' || nextTab === 'claims')) {
        next.set('status', nextStatus);
      }
      setSearchParams(next);
    },
    [setSearchParams]
  );

  useEffect(() => {
    if (!user || user.Role !== 'ADMIN') { navigate('/'); return; }
  }, [user, navigate]);

  const fetchDashboard = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get('/admin/dashboard');
      setDashData(res.data);
    } catch { setError('Gagal memuat dashboard'); }
    finally { setLoading(false); }
  }, []);

  const fetchReports = useCallback(async (status = '') => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ PageSize: '20' });
      if (status) params.set('Status', status);
      const res = await api.get(`/admin/reports?${params.toString()}`);
      setReports(res.data);
    } catch { setError('Gagal memuat laporan'); }
    finally { setLoading(false); }
  }, []);

  const fetchClaims = useCallback(async (status = '') => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ PageSize: '20' });
      if (status) params.set('Status', status);
      const res = await api.get(`/admin/claims?${params.toString()}`);
      setClaims(res.data);
    } catch { setError('Gagal memuat klaim'); }
    finally { setLoading(false); }
  }, []);

  const fetchCategories = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get('/admin/categories');
      setCategories(res.data);
    } catch { setError('Gagal memuat kategori'); }
    finally { setLoading(false); }
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get('/admin/users?PageSize=50');
      setUsers(res.data);
    } catch { setError('Gagal memuat pengguna'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (!user || user.Role !== 'ADMIN') return;
    if (tab === 'dashboard') void fetchDashboard();
    else if (tab === 'reports') void fetchReports(statusFilter);
    else if (tab === 'claims') void fetchClaims(statusFilter);
    else if (tab === 'categories') void fetchCategories();
    else if (tab === 'users') void fetchUsers();
  }, [tab, statusFilter, user, fetchDashboard, fetchReports, fetchClaims, fetchCategories, fetchUsers]);

  const refreshCurrentTab = () => {
    if (tab === 'dashboard') void fetchDashboard();
    else if (tab === 'reports') void fetchReports(statusFilter);
    else if (tab === 'claims') void fetchClaims(statusFilter);
    else if (tab === 'categories') void fetchCategories();
    else if (tab === 'users') void fetchUsers();
  };

  // ─── Verify report ─────────────────────────────────────────────────────────
  const [verifyForm, setVerifyForm] = useState({ Status: 'OPEN', ModeratorNote: '' });
  const submitVerify = async () => {
    if (!verifyModal) return;
    setModalLoading(true); setModalError('');
    try {
      await api.patch(`/admin/reports/${verifyModal.report.Id}/verify`, verifyForm);
      setVerifyModal(null);
      if (tab === 'reports') void fetchReports(statusFilter);
      else void fetchDashboard();
    } catch (e: any) { setModalError(e.response?.data?.Message || 'Gagal'); }
    finally { setModalLoading(false); }
  };

  // ─── Decide claim ──────────────────────────────────────────────────────────
  const [claimForm, setClaimForm] = useState({ Status: 'APPROVED', DecisionNote: '' });
  const submitClaim = async () => {
    if (!claimModal) return;
    setModalLoading(true); setModalError('');
    try {
      await api.patch(`/admin/claims/${claimModal.claim.Id}/decision`, claimForm);
      setClaimModal(null);
      if (tab === 'claims') void fetchClaims(statusFilter);
      else void fetchDashboard();
    } catch (e: any) { setModalError(e.response?.data?.Message || 'Gagal'); }
    finally { setModalLoading(false); }
  };

  // ─── Record handover ────────────────────────────────────────────────────────
  const [handoverForm, setHandoverForm] = useState({ RecipientName: '', HandoverLocation: '', Note: '' });
  const submitHandover = async () => {
    if (!handoverModal) return;
    setModalLoading(true); setModalError('');
    try {
      await api.post('/admin/handovers', {
        ReportId: handoverModal.claim.ReportId,
        ClaimId: handoverModal.claim.Id,
        ...handoverForm,
      });
      setHandoverModal(null);
      if (tab === 'claims') void fetchClaims(statusFilter);
      else void fetchDashboard();
    } catch (e: any) { setModalError(e.response?.data?.Message || 'Gagal'); }
    finally { setModalLoading(false); }
  };

  // ─── Category CRUD ─────────────────────────────────────────────────────────
  const [catForm, setCatForm] = useState({ Name: '', Description: '' });
  const submitCat = async () => {
    setModalLoading(true); setModalError('');
    try {
      if (catModal?.cat) {
        await api.put(`/admin/categories/${catModal.cat.Id}`, catForm);
      } else {
        await api.post('/admin/categories', catForm);
      }
      setCatModal(null); void fetchCategories();
    } catch (e: any) { setModalError(e.response?.data?.Message || 'Gagal'); }
    finally { setModalLoading(false); }
  };

  const toggleCat = async (cat: Category) => {
    try {
      await api.patch(`/admin/categories/${cat.Id}/active`, { IsActive: !cat.IsActive });
      void fetchCategories();
    } catch { alert('Gagal mengubah status kategori'); }
  };

  // ─── Toggle user active ────────────────────────────────────────────────────
  const toggleUser = async (u: User) => {
    if (!window.confirm(`${u.IsActive ? 'Nonaktifkan' : 'Aktifkan'} akun ${u.Name}?`)) return;
    try {
      await api.patch(`/admin/users/${u.Id}/active`, { IsActive: !u.IsActive });
      void fetchUsers();
    } catch { alert('Gagal mengubah status pengguna'); }
  };

  const TABS: { key: Tab; label: string; icon: any; badge?: number }[] = [
    { key: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { key: 'reports', label: 'Laporan', icon: FileText, badge: dashData?.Summary.PendingReportsCount },
    { key: 'claims', label: 'Klaim', icon: Send, badge: dashData?.Summary.PendingClaimsCount },
    { key: 'categories', label: 'Kategori', icon: Tag },
    { key: 'users', label: 'Pengguna', icon: Users },
  ];

  const kpiCards = dashData
    ? [
        {
          label: 'Laporan Pending',
          value: dashData.Summary.PendingReportsCount,
          tone: 'amber',
          icon: AlertTriangle,
          onClick: () => navigateAdmin('reports', 'PENDING'),
        },
        {
          label: 'Laporan Aktif',
          value: dashData.Summary.OpenReportsCount,
          tone: 'forest',
          icon: Package,
          onClick: () => navigateAdmin('reports', 'OPEN'),
        },
        {
          label: 'Klaim Pending',
          value: dashData.Summary.PendingClaimsCount,
          tone: 'coral',
          icon: Send,
          onClick: () => navigateAdmin('claims', 'PENDING'),
        },
        {
          label: 'Barang Dikembalikan',
          value: dashData.Summary.ReturnedItemsCount,
          tone: 'lime',
          icon: CheckCircle2,
          onClick: () => navigateAdmin('reports', 'RETURNED'),
        },
      ]
    : [];

  return (
    <div className="cf-workspace cf-section">
      {/* ── CONTROL CENTER HEADER ─────────────────────────────────────────── */}
      <section className="cf-catalog-hero mb-6">
        <div className="cf-catalog-hero-copy">
          <div className="cf-eyebrow">
            <span className="cf-eyebrow-dot" />
            CampusFind · Control Center
          </div>
          <h1>
            Panel <em>Administrator.</em>
          </h1>
          <p>
            Kelola moderasi laporan masuk, keputusan klaim kepemilikan, pencatatan serah terima, kategori, dan akun pengguna dalam satu pusat kendali.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#D8FF69]/25 bg-[#D8FF69]/10 px-4 py-2 text-xs font-bold text-[#D8FF69]">
            <Shield size={14} /> Sesi Administrator
          </div>
          <button
            ref={guideTriggerRef}
            type="button"
            onClick={() => setGuideOpen(true)}
            className="cf-guide-trigger"
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>Cara Penggunaan CampusFind</span>
          </button>
          <button
            type="button"
            onClick={refreshCurrentTab}
            className="cf-button cf-button-glass !min-h-[40px] !px-4 text-xs"
          >
            <RefreshCw size={14} /> Segarkan
          </button>
        </div>
      </section>

      {/* ── NAVIGATION TABS ───────────────────────────────────────────────── */}
      <div role="tablist" aria-label="Menu administrasi" className="cf-tabs">
        {TABS.map(({ key, label, icon: Icon, badge }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => navigateAdmin(key, '')}
            className={`cf-tab ${tab === key ? 'active' : ''}`}
          >
            <Icon size={16} />
            <span>{label}</span>
            {typeof badge === 'number' && badge > 0 && (
              <span className="cf-tab-count">{badge}</span>
            )}
          </button>
        ))}
      </div>

      {error && (
        <div className="cf-auth-error mb-5" role="alert">
          <AlertCircle size={17} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-6" role="status" aria-label="Memuat data admin">
          <div className="cf-kpi-grid-4">
            {[1, 2, 3, 4].map((i) => <div key={i} className="cf-skeleton-box h-28 rounded-2xl" />)}
          </div>
          <div className="cf-skeleton-box h-72 rounded-2xl" />
        </div>
      ) : (
        <>
          {/* ── DASHBOARD OVERVIEW TAB ────────────────────────────────────── */}
          {tab === 'dashboard' && dashData && (
            <div className="space-y-6">
              <div className="cf-kpi-grid-4">
                {kpiCards.map(({ label, value, tone, icon: Icon, onClick }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={onClick}
                    className="cf-kpi-card cf-kpi-interactive"
                  >
                    <div className="cf-kpi-top">
                      <span className={`cf-kpi-icon ${tone}`} aria-hidden="true">
                        <Icon size={20} />
                      </span>
                      <span className="cf-kpi-value">{value}</span>
                    </div>
                    <div className="cf-kpi-footer">
                      <span className="cf-kpi-label">{label}</span>
                      <ArrowUpRight size={16} className="cf-kpi-arrow" aria-hidden="true" />
                    </div>
                  </button>
                ))}
              </div>

              <div className="cf-admin-queues">
                {/* Pending Reports Queue */}
                <section className="cf-panel">
                  <div className="cf-panel-head">
                    <div>
                      <span className="cf-kicker">Antrean Moderasi</span>
                      <h2 className="cf-panel-title">Laporan Menunggu Verifikasi</h2>
                    </div>
                    <button type="button" onClick={() => navigateAdmin('reports', 'PENDING')} className="cf-panel-link">
                      Lihat semua <ChevronRight size={14} />
                    </button>
                  </div>

                  {dashData.PendingReports.length === 0 ? (
                    <div className="p-10 text-center text-sm text-[#7B8880]">
                      Tidak ada laporan pending saat ini.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#152C27]/10">
                      {dashData.PendingReports.map(r => (
                        <div key={r.Id} className="flex items-center gap-3.5 px-5 py-4 hover:bg-[#FAFBF8] transition-colors">
                          {r.ImageUrl ? (
                            <img
                              src={getImageUrl(r.ImageUrl)}
                              alt={r.Title}
                              className="w-11 h-11 rounded-xl object-cover bg-[#E6EAE0] shrink-0"
                            />
                          ) : (
                            <span
                              className={`text-[11px] font-extrabold uppercase px-2.5 py-1 rounded-full shrink-0 border ${
                                r.Type === 'LOST'
                                  ? 'bg-[#FFF0EC] text-[#B84330] border-[#F5C6BF]'
                                  : 'bg-[#EEF6DC] text-[#2B501C] border-[#D5E6B1]'
                              }`}
                            >
                              {r.Type === 'LOST' ? 'Hilang' : 'Temuan'}
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="m-0 text-sm font-bold text-[#102820] line-clamp-1">{r.Title}</p>
                            <p className="m-0 mt-0.5 text-xs text-[#5C6B63] truncate">
                              {r.ReporterName} · {r.Location}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => { setVerifyModal({ report: r }); setVerifyForm({ Status: 'OPEN', ModeratorNote: '' }); setModalError(''); }}
                            className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#102820] text-[#D8FF69] hover:bg-[#1C4236] border-0 cursor-pointer transition-colors"
                          >
                            Verifikasi
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Pending Claims Queue */}
                <section className="cf-panel">
                  <div className="cf-panel-head">
                    <div>
                      <span className="cf-kicker !text-[#B84330]">Verifikasi Kepemilikan</span>
                      <h2 className="cf-panel-title">Klaim Menunggu Keputusan</h2>
                    </div>
                    <button type="button" onClick={() => navigateAdmin('claims', 'PENDING')} className="cf-panel-link">
                      Lihat semua <ChevronRight size={14} />
                    </button>
                  </div>

                  {dashData.PendingClaims.length === 0 ? (
                    <div className="p-10 text-center text-sm text-[#7B8880]">
                      Tidak ada klaim pending saat ini.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#152C27]/10">
                      {dashData.PendingClaims.map(c => (
                        <div key={c.Id} className="flex items-center gap-3.5 px-5 py-4 hover:bg-[#FAFBF8] transition-colors">
                          <div className="min-w-0 flex-1">
                            <p className="m-0 text-sm font-bold text-[#102820] line-clamp-1">{c.ReportTitle}</p>
                            <p className="m-0 mt-0.5 text-xs text-[#5C6B63]">
                              {c.ClaimantName} · {new Date(c.CreatedAt).toLocaleDateString('id-ID')}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => { setClaimModal({ claim: c }); setClaimForm({ Status: 'APPROVED', DecisionNote: '' }); setModalError(''); }}
                            className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#FF785F] text-white hover:bg-[#F0644A] border-0 cursor-pointer transition-colors"
                          >
                            Putuskan
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* ── REPORTS TABLE TAB ─────────────────────────────────────────── */}
          {tab === 'reports' && reports && (
            <section className="cf-panel">
              <div className="cf-panel-head flex-wrap">
                <div>
                  <span className="cf-kicker">Manajemen Data</span>
                  <h2 className="cf-panel-title">Semua Laporan ({reports.Total})</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="cf-type-pills" role="group" aria-label="Filter status laporan">
                    {REPORT_STATUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.value || 'ALL'}
                        type="button"
                        onClick={() => navigateAdmin('reports', opt.value)}
                        className={`cf-type-pill ${statusFilter === opt.value ? 'active' : ''}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {statusFilter && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-[#F6F5EF] border-b border-[#152C27]/10">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#102820]">
                    <Filter size={13} className="text-[#486E34]" />
                    <span>Filter aktif: Status {STATUS_LABEL_MAP[statusFilter] || statusFilter}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateAdmin('reports', '')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B84330] hover:underline bg-transparent border-0 cursor-pointer"
                  >
                    <X size={13} /> Tampilkan Semua
                  </button>
                </div>
              )}

              {reports.Data.length === 0 ? (
                <div className="p-12 text-center text-sm text-[#7B8880]">
                  Tidak ada laporan untuk filter status ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="cf-table">
                    <thead>
                      <tr>
                        <th>Laporan</th>
                        <th>Tipe</th>
                        <th>Status</th>
                        <th>Pelapor</th>
                        <th>Tanggal</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reports.Data.map(r => (
                        <tr key={r.Id}>
                          <td className="max-w-xs">
                            <div className="flex items-center gap-3">
                              {r.ImageUrl && (
                                <img
                                  src={getImageUrl(r.ImageUrl)}
                                  alt={r.Title}
                                  className="w-10 h-10 rounded-lg object-cover bg-[#E6EAE0] shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="m-0 font-bold text-[#102820] line-clamp-1">{r.Title}</p>
                                <p className="m-0 text-xs text-[#7B8880] truncate">{r.Location}</p>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span
                              className={`text-[11px] font-extrabold uppercase px-2.5 py-1 rounded-full border ${
                                r.Type === 'LOST'
                                  ? 'bg-[#FFF0EC] text-[#B84330] border-[#F5C6BF]'
                                  : 'bg-[#EEF6DC] text-[#2B501C] border-[#D5E6B1]'
                              }`}
                            >
                              {r.Type === 'LOST' ? 'Hilang' : 'Temuan'}
                            </span>
                          </td>
                          <td><StatusBadge status={r.Status} size="sm" /></td>
                          <td className="text-xs font-medium text-[#5C6B63]">{r.ReporterName}</td>
                          <td className="text-xs font-medium text-[#7B8880] whitespace-nowrap">
                            {new Date(r.CreatedAt).toLocaleDateString('id-ID')}
                          </td>
                          <td>
                            {r.Status === 'PENDING' ? (
                              <button
                                type="button"
                                onClick={() => { setVerifyModal({ report: r }); setVerifyForm({ Status: 'OPEN', ModeratorNote: '' }); setModalError(''); }}
                                className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#102820] text-[#D8FF69] hover:bg-[#1C4236] border-0 cursor-pointer transition-colors"
                              >
                                Verifikasi
                              </button>
                            ) : (
                              <span className="text-xs text-[#7B8880]">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* ── CLAIMS TABLE TAB ──────────────────────────────────────────── */}
          {tab === 'claims' && claims && (
            <section className="cf-panel">
              <div className="cf-panel-head flex-wrap">
                <div>
                  <span className="cf-kicker">Verifikasi &amp; Serah Terima</span>
                  <h2 className="cf-panel-title">Semua Klaim ({claims.Total})</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="cf-type-pills" role="group" aria-label="Filter status klaim">
                    {CLAIM_STATUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.value || 'ALL'}
                        type="button"
                        onClick={() => navigateAdmin('claims', opt.value)}
                        className={`cf-type-pill ${statusFilter === opt.value ? 'active' : ''}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {statusFilter && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-[#F6F5EF] border-b border-[#152C27]/10">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#102820]">
                    <Filter size={13} className="text-[#486E34]" />
                    <span>Filter aktif: Status {STATUS_LABEL_MAP[statusFilter] || statusFilter}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateAdmin('claims', '')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B84330] hover:underline bg-transparent border-0 cursor-pointer"
                  >
                    <X size={13} /> Tampilkan Semua
                  </button>
                </div>
              )}

              {claims.Data.length === 0 ? (
                <div className="p-12 text-center text-sm text-[#7B8880]">
                  Tidak ada klaim untuk filter status ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="cf-table">
                    <thead>
                      <tr>
                        <th>Laporan</th>
                        <th>Pemohon</th>
                        <th>Status</th>
                        <th>Tanggal</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {claims.Data.map(c => (
                        <tr key={c.Id}>
                          <td className="max-w-xs">
                            <p className="m-0 font-bold text-[#102820] line-clamp-1">{c.ReportTitle}</p>
                          </td>
                          <td className="text-xs text-[#5C6B63]">
                            <div className="font-bold text-[#102820]">{c.ClaimantName}</div>
                            <div className="text-[#7B8880]">{c.ContactPhone}</div>
                          </td>
                          <td><StatusBadge status={c.Status} size="sm" /></td>
                          <td className="text-xs text-[#7B8880] whitespace-nowrap">
                            {new Date(c.CreatedAt).toLocaleDateString('id-ID')}
                          </td>
                          <td>
                            <div className="flex items-center gap-2">
                              {c.Status === 'PENDING' && (
                                <button
                                  type="button"
                                  onClick={() => { setClaimModal({ claim: c }); setClaimForm({ Status: 'APPROVED', DecisionNote: '' }); setModalError(''); }}
                                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#FF785F] text-white hover:bg-[#F0644A] border-0 cursor-pointer transition-colors"
                                >
                                  Putuskan
                                </button>
                              )}
                              {c.Status === 'APPROVED' && (
                                <button
                                  type="button"
                                  onClick={() => { setHandoverModal({ claim: c }); setHandoverForm({ RecipientName: '', HandoverLocation: '', Note: '' }); setModalError(''); }}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#102820] text-[#D8FF69] hover:bg-[#1C4236] border-0 cursor-pointer transition-colors"
                                >
                                  <Handshake size={13} /> Handover
                                </button>
                              )}
                              {c.Status !== 'PENDING' && c.Status !== 'APPROVED' && (
                                <span className="text-xs text-[#7B8880]">—</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* ── CATEGORIES TAB ────────────────────────────────────────────── */}
          {tab === 'categories' && (
            <section className="cf-panel">
              <div className="cf-panel-head">
                <div>
                  <span className="cf-kicker">Master Data</span>
                  <h2 className="cf-panel-title">Kategori Barang ({categories.length})</h2>
                </div>
                <button
                  type="button"
                  onClick={() => { setCatModal({}); setCatForm({ Name: '', Description: '' }); setModalError(''); }}
                  className="cf-button cf-button-dark !min-h-[40px] !px-4 text-xs"
                >
                  <Plus size={15} /> Tambah Kategori
                </button>
              </div>
              <div className="divide-y divide-[#152C27]/10">
                {categories.map(c => (
                  <div key={c.Id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 hover:bg-[#FAFBF8] transition-colors">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#102820]">{c.Name}</div>
                      {c.Description && <div className="text-xs text-[#7B8880] mt-0.5">{c.Description}</div>}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${
                          c.IsActive
                            ? 'bg-[#EEF6DC] text-[#2B501C] border-[#D5E6B1]'
                            : 'bg-[#EFF1EC] text-[#5C6B63] border-[#DCE1D7]'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${c.IsActive ? 'bg-[#3D6E29]' : 'bg-[#7B8880]'}`} />
                        {c.IsActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                      <button
                        type="button"
                        onClick={() => { setCatModal({ cat: c }); setCatForm({ Name: c.Name, Description: c.Description || '' }); setModalError(''); }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#102820] bg-[#F6F5EF] hover:bg-[#ECEFE5] border border-[#152C27]/10 px-3 py-1.5 rounded-lg cursor-pointer transition-colors"
                      >
                        <Pencil size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCat(c)}
                        className={`text-xs font-bold px-3 py-1.5 rounded-lg border-0 cursor-pointer transition-colors ${
                          c.IsActive
                            ? 'text-[#B84330] bg-[#FFF0EC] hover:bg-[#FCE2DC]'
                            : 'text-[#2B501C] bg-[#EEF6DC] hover:bg-[#E1F0C0]'
                        }`}
                      >
                        {c.IsActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ── USERS TABLE TAB ───────────────────────────────────────────── */}
          {tab === 'users' && users && (
            <section className="cf-panel">
              <div className="cf-panel-head">
                <div>
                  <span className="cf-kicker">Direktori Akun</span>
                  <h2 className="cf-panel-title">Pengguna Terdaftar ({users.Total})</h2>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="cf-table">
                  <thead>
                    <tr>
                      <th>Nama</th>
                      <th>Email</th>
                      <th>NIM / NPK</th>
                      <th>Peran</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.Data.map(u => (
                      <tr key={u.Id}>
                        <td className="font-bold text-[#102820]">{u.Name}</td>
                        <td className="text-xs text-[#5C6B63]">{u.Email}</td>
                        <td className="text-xs font-mono text-[#5C6B63]">{u.StudentNumber || '—'}</td>
                        <td>
                          <span
                            className={`text-[11px] font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-full ${
                              u.Role === 'ADMIN'
                                ? 'bg-[#102820] text-[#D8FF69]'
                                : 'bg-[#ECEFE5] text-[#102820]'
                            }`}
                          >
                            {u.Role}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${
                              u.IsActive
                                ? 'bg-[#EEF6DC] text-[#2B501C] border-[#D5E6B1]'
                                : 'bg-[#FFF0EC] text-[#B84330] border-[#F5C6BF]'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${u.IsActive ? 'bg-[#3D6E29]' : 'bg-[#C84332]'}`} />
                            {u.IsActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => toggleUser(u)}
                            disabled={u.Id === user?.Id}
                            className={`text-xs font-bold px-3.5 py-1.5 rounded-lg border-0 cursor-pointer transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                              u.IsActive
                                ? 'text-[#B84330] bg-[#FFF0EC] hover:bg-[#FCE2DC]'
                                : 'text-[#2B501C] bg-[#EEF6DC] hover:bg-[#E1F0C0]'
                            }`}
                          >
                            {u.IsActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      {/* ── UNIFIED MODALS ────────────────────────────────────────────────── */}

      {/* Verify Report Modal */}
      {verifyModal && (
        <div className="cf-modal-backdrop" role="dialog" aria-modal="true" aria-label="Verifikasi Laporan">
          <div className="cf-modal">
            <div className="cf-modal-head">
              <div className="min-w-0">
                <span className="cf-kicker">Moderasi Laporan</span>
                <h3>Verifikasi Laporan</h3>
                <p className="text-sm text-[#5C6B63] m-0 mt-1 line-clamp-1">{verifyModal.report.Title}</p>
              </div>
              <button type="button" onClick={() => setVerifyModal(null)} className="cf-modal-close" aria-label="Tutup modal">
                <X size={17} />
              </button>
            </div>

            <div className="cf-modal-summary grid grid-cols-2 gap-3">
              <div>
                <p className="m-0 text-[10px] font-extrabold uppercase tracking-wider text-[#7B8880]">Jenis laporan</p>
                <span
                  className={`mt-1.5 inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                    verifyModal.report.Type === 'LOST'
                      ? 'bg-[#FFF0EC] text-[#B84330] border-[#F5C6BF]'
                      : 'bg-[#EEF6DC] text-[#2B501C] border-[#D5E6B1]'
                  }`}
                >
                  {verifyModal.report.Type === 'LOST' ? 'Barang Hilang' : 'Barang Ditemukan'}
                </span>
              </div>
              <div className="min-w-0">
                <p className="m-0 text-[10px] font-extrabold uppercase tracking-wider text-[#7B8880]">Pelapor</p>
                <p className="m-0 mt-1.5 truncate text-xs font-bold text-[#102820]">{verifyModal.report.ReporterName}</p>
              </div>
              <div className="col-span-2">
                <p className="m-0 text-[10px] font-extrabold uppercase tracking-wider text-[#7B8880]">Lokasi Kejadian</p>
                <p className="m-0 mt-1 text-xs font-medium text-[#35463E]">{verifyModal.report.Location}</p>
              </div>
            </div>

            {modalError && (
              <div className="cf-auth-error mb-4">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="cf-field-label">Keputusan Verifikasi</label>
                <select
                  value={verifyForm.Status}
                  onChange={e => setVerifyForm(p => ({ ...p, Status: e.target.value }))}
                  className="cf-select"
                >
                  <option value="OPEN">Setujui &amp; Publikasikan (OPEN)</option>
                  <option value="REJECTED">Tolak Laporan (REJECTED)</option>
                </select>
              </div>
              <div>
                <label className="cf-field-label">Catatan Moderator (opsional)</label>
                <textarea
                  value={verifyForm.ModeratorNote}
                  onChange={e => setVerifyForm(p => ({ ...p, ModeratorNote: e.target.value }))}
                  placeholder="Catatan untuk pelapor..."
                  className="cf-textarea h-24 !resize-none"
                />
              </div>
            </div>

            <div className="cf-modal-helper">
              <Info size={16} aria-hidden="true" />
              <p className="m-0">
                Periksa kejelasan informasi dan kesesuaian bukti laporan. Jika disetujui, laporan
                akan muncul di katalog publik. Jika ditolak, laporan tidak akan dipublikasikan.
              </p>
            </div>

            <div className="flex gap-3 mt-5">
              <button type="button" onClick={() => setVerifyModal(null)} className="cf-button cf-button-light flex-1">
                Batal
              </button>
              <button type="button" onClick={submitVerify} disabled={modalLoading} className="cf-button cf-button-dark flex-1 disabled:opacity-50">
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : 'Simpan Keputusan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Decide Claim Modal */}
      {claimModal && (
        <div className="cf-modal-backdrop" role="dialog" aria-modal="true" aria-label="Putuskan Klaim">
          <div className="cf-modal">
            <div className="cf-modal-head">
              <div className="min-w-0">
                <span className="cf-kicker !text-[#B84330]">Verifikasi Klaim</span>
                <h3>Putuskan Klaim</h3>
                <p className="text-sm text-[#5C6B63] m-0 mt-1 line-clamp-1">
                  {claimModal.claim.ClaimantName} · {claimModal.claim.ReportTitle}
                </p>
              </div>
              <button type="button" onClick={() => setClaimModal(null)} className="cf-modal-close" aria-label="Tutup modal">
                <X size={17} />
              </button>
            </div>

            <div className="cf-modal-summary space-y-2.5">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#7B8880]">Bukti Kepemilikan</div>
                <p className="m-0 mt-1 text-xs text-[#102820] leading-relaxed">{claimModal.claim.ProofAnswer}</p>
              </div>
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#7B8880]">Deskripsi Ciri</div>
                <p className="m-0 mt-1 text-xs text-[#102820] leading-relaxed">{claimModal.claim.OwnershipDescription}</p>
              </div>
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#7B8880]">Kontak Pemohon</div>
                <p className="m-0 mt-1 text-xs font-bold text-[#102820]">{claimModal.claim.ContactPhone}</p>
              </div>
            </div>

            {modalError && (
              <div className="cf-auth-error mb-4">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="cf-field-label">Keputusan</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { value: 'APPROVED', label: 'Setujui', icon: CheckCircle2, activeClass: 'active-found' },
                    { value: 'REJECTED', label: 'Tolak', icon: XCircle, activeClass: 'active-lost' },
                  ].map(({ value, label, icon: Icon, activeClass }) => (
                    <label
                      key={value}
                      className={`cf-type-choice !p-3.5 !items-center justify-center ${
                        claimForm.Status === value ? activeClass : ''
                      }`}
                    >
                      <input
                        type="radio"
                        name="claimStatus"
                        value={value}
                        checked={claimForm.Status === value}
                        onChange={e => setClaimForm(p => ({ ...p, Status: e.target.value }))}
                        className="sr-only"
                      />
                      <Icon size={17} />
                      <span className="text-sm font-bold text-[#102820]">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className="cf-field-label">Catatan Keputusan *</label>
                <textarea
                  required
                  value={claimForm.DecisionNote}
                  onChange={e => setClaimForm(p => ({ ...p, DecisionNote: e.target.value }))}
                  placeholder="Tuliskan alasan persetujuan atau penolakan..."
                  className="cf-textarea h-24 !resize-none"
                />
              </div>
            </div>

            <div className="cf-modal-helper">
              <Info size={16} aria-hidden="true" />
              <p className="m-0">
                Bandingkan bukti kepemilikan dan ciri barang dengan informasi laporan. Klaim yang
                disetujui akan mengubah status barang menjadi CLAIMED. Berikan catatan keputusan
                yang jelas.
              </p>
            </div>

            <div className="flex gap-3 mt-5">
              <button type="button" onClick={() => setClaimModal(null)} className="cf-button cf-button-light flex-1">
                Batal
              </button>
              <button
                type="button"
                onClick={submitClaim}
                disabled={modalLoading || !claimForm.DecisionNote}
                className="cf-button cf-button-dark flex-1 disabled:opacity-50"
              >
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : 'Simpan Keputusan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Handover Modal */}
      {handoverModal && (
        <div className="cf-modal-backdrop" role="dialog" aria-modal="true" aria-label="Catat Serah Terima">
          <div className="cf-modal">
            <div className="cf-modal-head">
              <div className="min-w-0">
                <span className="cf-kicker">Penyelesaian Barang</span>
                <h3>Catat Serah Terima</h3>
                <p className="text-sm text-[#5C6B63] m-0 mt-1 line-clamp-1">{handoverModal.claim.ReportTitle}</p>
              </div>
              <button type="button" onClick={() => setHandoverModal(null)} className="cf-modal-close" aria-label="Tutup modal">
                <X size={17} />
              </button>
            </div>

            {modalError && (
              <div className="cf-auth-error mb-4">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="space-y-4">
              {[
                { label: 'Nama Penerima *', key: 'RecipientName', placeholder: 'Nama lengkap penerima barang' },
                { label: 'Lokasi Serah Terima *', key: 'HandoverLocation', placeholder: 'cth. Ruang Satpam Gedung Utama' },
                { label: 'Catatan (opsional)', key: 'Note', placeholder: 'Catatan tambahan berita acara...' },
              ].map(({ label, key, placeholder }) => (
                <div key={key}>
                  <label className="cf-field-label">{label}</label>
                  <input
                    type="text"
                    value={(handoverForm as any)[key]}
                    onChange={e => setHandoverForm(p => ({ ...p, [key]: e.target.value }))}
                    placeholder={placeholder}
                    className="cf-input"
                  />
                </div>
              ))}
            </div>

            <div className="cf-modal-helper tone-warning">
              <AlertTriangle size={16} aria-hidden="true" />
              <p className="m-0">
                Gunakan fitur ini hanya setelah barang benar-benar diserahkan kepada penerima.
                Setelah dicatat, status laporan menjadi RETURNED dan status klaim menjadi COMPLETED.
              </p>
            </div>

            <div className="flex gap-3 mt-5">
              <button type="button" onClick={() => setHandoverModal(null)} className="cf-button cf-button-light flex-1">
                Batal
              </button>
              <button
                type="button"
                onClick={submitHandover}
                disabled={modalLoading || !handoverForm.RecipientName || !handoverForm.HandoverLocation}
                className="cf-button cf-button-dark flex-1 disabled:opacity-50"
              >
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : 'Catat Serah Terima'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {catModal !== null && (
        <div className="cf-modal-backdrop" role="dialog" aria-modal="true" aria-label="Kelola Kategori">
          <div className="cf-modal">
            <div className="cf-modal-head">
              <div>
                <span className="cf-kicker">Master Data</span>
                <h3>{catModal.cat ? 'Edit Kategori' : 'Tambah Kategori'}</h3>
              </div>
              <button type="button" onClick={() => setCatModal(null)} className="cf-modal-close" aria-label="Tutup modal">
                <X size={17} />
              </button>
            </div>

            {modalError && (
              <div className="cf-auth-error mb-4">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="cf-field-label">Nama Kategori *</label>
                <input
                  type="text"
                  value={catForm.Name}
                  onChange={e => setCatForm(p => ({ ...p, Name: e.target.value }))}
                  placeholder="cth. Elektronik, Dokumen, Kunci"
                  className="cf-input"
                />
              </div>
              <div>
                <label className="cf-field-label">Deskripsi (opsional)</label>
                <input
                  type="text"
                  value={catForm.Description}
                  onChange={e => setCatForm(p => ({ ...p, Description: e.target.value }))}
                  placeholder="Deskripsi singkat kategori..."
                  className="cf-input"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button type="button" onClick={() => setCatModal(null)} className="cf-button cf-button-light flex-1">
                Batal
              </button>
              <button
                type="button"
                onClick={submitCat}
                disabled={modalLoading || !catForm.Name}
                className="cf-button cf-button-dark flex-1 disabled:opacity-50"
              >
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : 'Simpan Kategori'}
              </button>
            </div>
          </div>
        </div>
      )}

      <HowToUseModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        role="admin"
        triggerRef={guideTriggerRef}
      />
    </div>
  );
};

export default AdminDashboard;
