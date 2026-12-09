import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import { getImageUrl } from '../utils/imageUrl';
import StatusBadge from '../components/StatusBadge';
import HowToUseModal from '../components/HowToUseModal';
import {
  AdminReportDetailModal,
  AdminClaimDetailModal,
  AdminReportDetailData,
  AdminClaimDetailData,
  AdminFindingSubmission,
} from '../components/AdminDetailModals';
import {
  LayoutDashboard, FileText, Send, Users, Tag, Loader2,
  AlertCircle, CheckCircle2, XCircle, ChevronRight, ChevronLeft,
  Shield, AlertTriangle, Package, RefreshCw, Plus, X, Pencil,
  Handshake, ArrowUpRight, Filter, BookOpen, Info, Eye, Trash2,
  Search, SlidersHorizontal, History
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
interface AuditLogEntry {
  Id: string;
  ActorId: string;
  ActorName: string;
  ActorEmail: string;
  ActorRole: string;
  EntityType: string;
  EntityId: string;
  Action: string;
  Details: Record<string, any>;
  CreatedAt: string;
}

type Tab = 'dashboard' | 'reports' | 'claims' | 'categories' | 'users' | 'audit-logs';

const VALID_TABS: Tab[] = ['dashboard', 'reports', 'claims', 'categories', 'users', 'audit-logs'];

const AUDIT_ENTITY_OPTIONS = [
  { value: '', label: 'Semua Objek' },
  { value: 'Report', label: 'Laporan' },
  { value: 'Claim', label: 'Klaim' },
  { value: 'FindingReport', label: 'Temuan' },
  { value: 'Handover', label: 'Serah Terima' },
  { value: 'User', label: 'Pengguna' },
];

const REPORT_STATUS_OPTIONS = [
  { value: '', label: 'Semua' },
  { value: 'PENDING', label: 'Menunggu' },
  { value: 'OPEN', label: 'Aktif' },
  { value: 'MATCHED', label: 'Cocok' },
  { value: 'CLAIMED', label: 'Diklaim' },
  { value: 'RETURNED', label: 'Dikembalikan' },
  { value: 'REJECTED', label: 'Ditolak' },
];

const CLAIM_STATUS_OPTIONS = [
  { value: '', label: 'Semua' },
  { value: 'PENDING', label: 'Menunggu' },
  { value: 'APPROVED', label: 'Disetujui' },
  { value: 'REJECTED', label: 'Ditolak' },
  { value: 'COMPLETED', label: 'Selesai' },
  { value: 'CANCELLED', label: 'Dibatalkan' },
];

const ALLOWED_REPORT_STATUS_TRANSITIONS: Record<string, { value: string; label: string }[]> = {
  PENDING: [
    { value: 'OPEN', label: 'Aktif (OPEN)' },
    { value: 'REJECTED', label: 'Ditolak (REJECTED)' },
  ],
  OPEN: [
    { value: 'MATCHED', label: 'Cocok (MATCHED)' },
    { value: 'CLAIMED', label: 'Diklaim (CLAIMED)' },
    { value: 'RETURNED', label: 'Dikembalikan (RETURNED)' },
    { value: 'REJECTED', label: 'Ditolak (REJECTED)' },
  ],
  MATCHED: [
    { value: 'OPEN', label: 'Aktif (OPEN)' },
    { value: 'CLAIMED', label: 'Diklaim (CLAIMED)' },
    { value: 'RETURNED', label: 'Dikembalikan (RETURNED)' },
  ],
  CLAIMED: [
    { value: 'OPEN', label: 'Aktif (OPEN)' },
    { value: 'RETURNED', label: 'Dikembalikan (RETURNED)' },
  ],
  REJECTED: [{ value: 'OPEN', label: 'Aktifkan Kembali (OPEN)' }],
  RETURNED: [],
  ARCHIVED: [{ value: 'OPEN', label: 'Aktifkan Kembali (OPEN)' }],
};

const STATUS_LABEL_MAP: Record<string, string> = {
  PENDING: 'Menunggu (PENDING)',
  OPEN: 'Aktif (OPEN)',
  MATCHED: 'Cocok (MATCHED)',
  CLAIMED: 'Diklaim (CLAIMED)',
  RETURNED: 'Dikembalikan (RETURNED)',
  REJECTED: 'Ditolak (REJECTED)',
  APPROVED: 'Disetujui (APPROVED)',
  COMPLETED: 'Selesai (COMPLETED)',
  CANCELLED: 'Dibatalkan (CANCELLED)',
};

// ─── Admin Dashboard ──────────────────────────────────────────────────────────
const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab') as Tab | null;
  const tab: Tab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'dashboard';
  const statusFilter = searchParams.get('status') || '';
  const searchQuery = searchParams.get('search') || '';
  const currentPage = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const [searchInput, setSearchInput] = useState(searchQuery);
  const [dashData, setDashData] = useState<DashboardData | null>(null);
  const [reports, setReports] = useState<{ Data: Report[]; Total: number; Page?: number; TotalPages: number; } | null>(null);
  const [claims, setClaims] = useState<{ Data: Claim[]; Total: number; Page?: number; TotalPages: number; } | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<{ Data: User[]; Total: number; } | null>(null);
  const [auditLogs, setAuditLogs] = useState<{
    Data: AuditLogEntry[];
    Total: number;
    Page?: number;
    TotalPages: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Modals state
  const [guideOpen, setGuideOpen] = useState(false);
  const guideTriggerRef = useRef<HTMLButtonElement>(null);
  const [verifyModal, setVerifyModal] = useState<{ report: Report; } | null>(null);
  const [statusModal, setStatusModal] = useState<{ report: Report; } | null>(null);
  const [statusForm, setStatusForm] = useState({ Status: '', ModeratorNote: '' });
  const [deleteReportModal, setDeleteReportModal] = useState<{ report: Report; } | null>(null);
  const [findingDecisionModal, setFindingDecisionModal] = useState<{
    finding: AdminFindingSubmission;
  } | null>(null);
  const [findingDecisionForm, setFindingDecisionForm] = useState({
    Status: 'APPROVED',
    DecisionNote: '',
  });
  const [findingHandoverModal, setFindingHandoverModal] = useState<{
    finding: AdminFindingSubmission;
  } | null>(null);
  const [findingHandoverForm, setFindingHandoverForm] = useState({
    RecipientName: '',
    HandoverLocation: '',
    Note: '',
  });
  const [reportDetailState, setReportDetailState] = useState<{
    open: boolean;
    loading: boolean;
    error: string;
    data: AdminReportDetailData | null;
  }>({ open: false, loading: false, error: '', data: null });
  const [claimDetailState, setClaimDetailState] = useState<{
    open: boolean;
    loading: boolean;
    error: string;
    data: AdminClaimDetailData | null;
  }>({ open: false, loading: false, error: '', data: null });
  const [claimModal, setClaimModal] = useState<{ claim: Claim; } | null>(null);
  const [handoverModal, setHandoverModal] = useState<{ claim: Claim; } | null>(null);
  const [catModal, setCatModal] = useState<{ cat?: Category; } | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    setSearchInput(searchQuery);
  }, [searchQuery, tab]);

  const navigateAdmin = useCallback(
    (nextTab: Tab, nextStatus = '', nextSearch = '', nextPage = 1) => {
      const next = new URLSearchParams();
      if (nextTab !== 'dashboard') {
        next.set('tab', nextTab);
      }
      if (nextTab === 'reports' || nextTab === 'claims' || nextTab === 'audit-logs') {
        if (nextStatus) next.set('status', nextStatus);
        if (nextSearch.trim()) next.set('search', nextSearch.trim());
        if (nextPage > 1) next.set('page', String(nextPage));
      }
      setActionFeedback(null);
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

  const fetchReports = useCallback(async (status = '', search = '', page = 1) => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ PageSize: '20' });
      if (status) params.set('Status', status);
      if (search.trim()) params.set('Search', search.trim());
      if (page > 1) params.set('Page', String(page));
      const res = await api.get(`/admin/reports?${params.toString()}`);
      setReports(res.data);
    } catch { setError('Gagal memuat laporan'); }
    finally { setLoading(false); }
  }, []);

  const fetchClaims = useCallback(async (status = '', search = '', page = 1) => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ PageSize: '20' });
      if (status) params.set('Status', status);
      if (search.trim()) params.set('Search', search.trim());
      if (page > 1) params.set('Page', String(page));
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

  const fetchAuditLogs = useCallback(async (entityType = '', search = '', page = 1) => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ PageSize: '20' });
      if (entityType) params.set('EntityType', entityType);
      if (search.trim()) params.set('Search', search.trim());
      if (page > 1) params.set('Page', String(page));
      const res = await api.get(`/admin/audit-logs?${params.toString()}`);
      setAuditLogs(res.data);
    } catch { setError('Gagal memuat audit log'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (!user || user.Role !== 'ADMIN') return;
    if (tab === 'dashboard') void fetchDashboard();
    else if (tab === 'reports') void fetchReports(statusFilter, searchQuery, currentPage);
    else if (tab === 'claims') void fetchClaims(statusFilter, searchQuery, currentPage);
    else if (tab === 'categories') void fetchCategories();
    else if (tab === 'users') void fetchUsers();
    else if (tab === 'audit-logs') void fetchAuditLogs(statusFilter, searchQuery, currentPage);
  }, [tab, statusFilter, searchQuery, currentPage, user, fetchDashboard, fetchReports, fetchClaims, fetchCategories, fetchUsers, fetchAuditLogs]);

  const refreshCurrentTab = () => {
    if (tab === 'dashboard') void fetchDashboard();
    else if (tab === 'reports') void fetchReports(statusFilter, searchQuery, currentPage);
    else if (tab === 'claims') void fetchClaims(statusFilter, searchQuery, currentPage);
    else if (tab === 'categories') void fetchCategories();
    else if (tab === 'users') void fetchUsers();
    else if (tab === 'audit-logs') void fetchAuditLogs(statusFilter, searchQuery, currentPage);
  };

  const openReportDetail = async (reportId: string) => {
    setReportDetailState({ open: true, loading: true, error: '', data: null });
    try {
      const res = await api.get(`/admin/reports/${reportId}`);
      setReportDetailState({ open: true, loading: false, error: '', data: res.data });
    } catch (e: any) {
      setReportDetailState({
        open: true,
        loading: false,
        error: e.response?.data?.Message || 'Gagal memuat detail laporan',
        data: null,
      });
    }
  };

  const openClaimDetail = async (claimId: string) => {
    setClaimDetailState({ open: true, loading: true, error: '', data: null });
    try {
      const res = await api.get(`/admin/claims/${claimId}`);
      setClaimDetailState({ open: true, loading: false, error: '', data: res.data });
    } catch (e: any) {
      setClaimDetailState({
        open: true,
        loading: false,
        error: e.response?.data?.Message || 'Gagal memuat detail klaim',
        data: null,
      });
    }
  };

  const openChangeStatusModal = (report: Report) => {
    const allowed = ALLOWED_REPORT_STATUS_TRANSITIONS[report.Status] ?? [];
    if (allowed.length === 0) return;
    setStatusModal({ report });
    setStatusForm({
      Status: allowed[0].value,
      ModeratorNote: report.ModeratorNote || '',
    });
    setModalError('');
  };

  const submitChangeStatus = async () => {
    if (!statusModal || !statusForm.Status) return;
    setModalLoading(true);
    setModalError('');
    try {
      await api.patch(`/admin/reports/${statusModal.report.Id}/status`, {
        Status: statusForm.Status,
        ModeratorNote: statusForm.ModeratorNote,
      });
      setStatusModal(null);
      setActionFeedback({
        type: 'success',
        message: `Status laporan "${statusModal.report.Title}" berhasil diperbarui ke ${statusForm.Status}.`,
      });
      if (tab === 'reports') void fetchReports(statusFilter, searchQuery, currentPage);
      else void fetchDashboard();
    } catch (e: any) {
      setModalError(e.response?.data?.Message || 'Gagal mengubah status laporan');
    } finally {
      setModalLoading(false);
    }
  };

  const confirmDeleteReport = async () => {
    if (!deleteReportModal) return;
    setModalLoading(true);
    setModalError('');
    try {
      const res = await api.delete(`/admin/reports/${deleteReportModal.report.Id}`);
      setDeleteReportModal(null);
      setActionFeedback({
        type: 'success',
        message: res.data?.Message || 'Laporan berhasil dihapus.',
      });
      if (tab === 'reports') void fetchReports(statusFilter, searchQuery, currentPage);
      else void fetchDashboard();
    } catch (e: any) {
      const msg = e.response?.data?.Message || 'Gagal menghapus laporan.';
      setModalError(msg);
      setActionFeedback({ type: 'error', message: msg });
    } finally {
      setModalLoading(false);
    }
  };

  const submitFindingDecision = async () => {
    if (!findingDecisionModal) return;
    setModalLoading(true);
    setModalError('');
    try {
      await api.patch(
        `/admin/findings/${findingDecisionModal.finding.Id}/decision`,
        findingDecisionForm
      );
      const reportId = findingDecisionModal.finding.ReportId;
      setFindingDecisionModal(null);
      setActionFeedback({
        type: 'success',
        message: 'Keputusan pengajuan temuan berhasil disimpan.',
      });
      if (reportDetailState.open) {
        void openReportDetail(reportId);
      }
      if (tab === 'reports') void fetchReports(statusFilter, searchQuery, currentPage);
      else void fetchDashboard();
    } catch (e: any) {
      setModalError(e.response?.data?.Message || 'Gagal memproses pengajuan temuan');
    } finally {
      setModalLoading(false);
    }
  };

  const submitFindingHandover = async () => {
    if (!findingHandoverModal) return;
    setModalLoading(true);
    setModalError('');
    try {
      await api.post(
        `/admin/findings/${findingHandoverModal.finding.Id}/handover`,
        findingHandoverForm
      );
      const reportId = findingHandoverModal.finding.ReportId;
      setFindingHandoverModal(null);
      setActionFeedback({
        type: 'success',
        message: 'Serah terima pengajuan temuan berhasil dicatat.',
      });
      if (reportDetailState.open) {
        void openReportDetail(reportId);
      }
      if (tab === 'reports') void fetchReports(statusFilter, searchQuery, currentPage);
      else void fetchDashboard();
    } catch (e: any) {
      setModalError(e.response?.data?.Message || 'Gagal mencatat serah terima');
    } finally {
      setModalLoading(false);
    }
  };

  const handleAdminSearchSubmit = (
    e: React.FormEvent,
    targetTab: 'reports' | 'claims' | 'audit-logs'
  ) => {
    e.preventDefault();
    navigateAdmin(targetTab, statusFilter, searchInput, 1);
  };

  // ─── Verify report ─────────────────────────────────────────────────────────
  const [verifyForm, setVerifyForm] = useState({ Status: 'OPEN', ModeratorNote: '' });
  const submitVerify = async () => {
    if (!verifyModal) return;
    setModalLoading(true); setModalError('');
    try {
      await api.patch(`/admin/reports/${verifyModal.report.Id}/verify`, verifyForm);
      setVerifyModal(null);
      setActionFeedback({
        type: 'success',
        message: 'Keputusan verifikasi laporan berhasil disimpan.',
      });
      if (tab === 'reports') void fetchReports(statusFilter, searchQuery, currentPage);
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
      setActionFeedback({
        type: 'success',
        message: 'Keputusan klaim berhasil disimpan.',
      });
      if (tab === 'claims') void fetchClaims(statusFilter, searchQuery, currentPage);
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
      setActionFeedback({
        type: 'success',
        message: 'Serah terima barang berhasil dicatat.',
      });
      if (tab === 'claims') void fetchClaims(statusFilter, searchQuery, currentPage);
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
    { key: 'audit-logs', label: 'Audit Log', icon: History },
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
          <div className="inline-flex items-center gap-2 rounded-full border border-[#6AA7FF]/35 bg-[#6AA7FF]/12 px-4 py-2 text-xs font-bold text-[#6AA7FF]">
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
                    <div className="p-10 text-center text-sm text-[#96A39B]">
                      Tidak ada laporan pending saat ini.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E7E8E2]/10">
                      {dashData.PendingReports.map(r => (
                        <div key={r.Id} className="flex items-center gap-3.5 px-5 py-4 hover:bg-[#2D3935] transition-colors">
                          {r.ImageUrl ? (
                            <img
                              src={getImageUrl(r.ImageUrl)}
                              alt={r.Title}
                              className="w-11 h-11 rounded-xl object-cover bg-[#151C1A] shrink-0"
                            />
                          ) : (
                            <span
                              className={`text-[11px] font-extrabold uppercase px-2.5 py-1 rounded-full shrink-0 border ${
                                r.Type === 'LOST'
                                  ? 'bg-[#FF6B6B]/14 text-[#FF8B8B] border-[#FF6B6B]/40'
                                  : 'bg-[#6AA7FF]/14 text-[#8CC0FF] border-[#6AA7FF]/35'
                              }`}
                            >
                              {r.Type === 'LOST' ? 'Hilang' : 'Temuan'}
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="m-0 text-sm font-bold text-[#E7E8E2] line-clamp-1">{r.Title}</p>
                            <p className="m-0 mt-0.5 text-xs text-[#B6BBB7] truncate">
                              {r.ReporterName} · {r.Location}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => { setVerifyModal({ report: r }); setVerifyForm({ Status: 'OPEN', ModeratorNote: '' }); setModalError(''); }}
                            className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0F1113] text-[#6AA7FF] hover:bg-[#2D3935] border-0 cursor-pointer transition-colors"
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
                      <span className="cf-kicker !text-[#FF8B8B]">Verifikasi Kepemilikan</span>
                      <h2 className="cf-panel-title">Klaim Menunggu Keputusan</h2>
                    </div>
                    <button type="button" onClick={() => navigateAdmin('claims', 'PENDING')} className="cf-panel-link">
                      Lihat semua <ChevronRight size={14} />
                    </button>
                  </div>

                  {dashData.PendingClaims.length === 0 ? (
                    <div className="p-10 text-center text-sm text-[#96A39B]">
                      Tidak ada klaim pending saat ini.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E7E8E2]/10">
                      {dashData.PendingClaims.map(c => (
                        <div key={c.Id} className="flex items-center gap-3.5 px-5 py-4 hover:bg-[#2D3935] transition-colors">
                          <div className="min-w-0 flex-1">
                            <p className="m-0 text-sm font-bold text-[#E7E8E2] line-clamp-1">{c.ReportTitle}</p>
                            <p className="m-0 mt-0.5 text-xs text-[#B6BBB7]">
                              {c.ClaimantName} · {new Date(c.CreatedAt).toLocaleDateString('id-ID')}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => { setClaimModal({ claim: c }); setClaimForm({ Status: 'APPROVED', DecisionNote: '' }); setModalError(''); }}
                            className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#FF6B6B] text-white hover:bg-[#D64949] border-0 cursor-pointer transition-colors"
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
              <div className="cf-panel-head flex-wrap gap-4">
                <div>
                  <span className="cf-kicker">Manajemen Data</span>
                  <h2 className="cf-panel-title">Semua Laporan ({reports.Total})</h2>
                </div>
                <form
                  onSubmit={(e) => handleAdminSearchSubmit(e, 'reports')}
                  className="flex flex-wrap items-center gap-2 w-full md:w-auto"
                  role="search"
                  aria-label="Cari laporan admin"
                >
                  <div className="relative flex-1 md:w-72">
                    <Search
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#96A39B] pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Cari judul, lokasi, kategori, pelapor..."
                      aria-label="Kata kunci pencarian laporan"
                      className="cf-input !h-10 !pl-9 !pr-8 !text-xs"
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchInput('');
                          if (searchQuery) navigateAdmin('reports', statusFilter, '', 1);
                        }}
                        aria-label="Hapus pencarian laporan"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#96A39B] hover:text-[#E7E8E2] bg-transparent border-0 cursor-pointer p-0.5"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="cf-button cf-button-dark !min-h-[40px] !px-4 !text-xs"
                  >
                    Cari
                  </button>
                </form>
              </div>

              <div className="px-6 py-3.5 border-b border-[#E7E8E2]/12 bg-[#151C1A] flex flex-wrap items-center justify-between gap-3">
                <div className="cf-type-pills" role="group" aria-label="Filter status laporan">
                  {REPORT_STATUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.value || 'ALL'}
                      type="button"
                      onClick={() => navigateAdmin('reports', opt.value, searchQuery, 1)}
                      className={`cf-type-pill ${statusFilter === opt.value ? 'active' : ''}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {(statusFilter || searchQuery) && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-[#151C1A] border-b border-[#E7E8E2]/12">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#E7E8E2]">
                    <Filter size={13} className="text-[#8DA38D]" />
                    <span>
                      Filter aktif:
                      {statusFilter ? ` Status ${STATUS_LABEL_MAP[statusFilter] || statusFilter}` : ''}
                      {statusFilter && searchQuery ? ' · ' : ''}
                      {searchQuery ? ` Kata kunci "${searchQuery}"` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateAdmin('reports', '', '', 1)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF8B8B] hover:underline bg-transparent border-0 cursor-pointer"
                  >
                    <X size={13} /> Tampilkan Semua
                  </button>
                </div>
              )}

              {actionFeedback && (
                <div className="px-6 pt-4">
                  {actionFeedback.type === 'success' ? (
                    <div className="cf-flash-success" role="status">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 size={16} className="shrink-0 text-[#8CC0FF]" />
                        <span className="text-xs">{actionFeedback.message}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActionFeedback(null)}
                        aria-label="Tutup pesan status"
                        className="cf-flash-close"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="cf-auth-error" role="alert">
                      <AlertCircle size={16} className="shrink-0 mt-0.5" />
                      <span>{actionFeedback.message}</span>
                    </div>
                  )}
                </div>
              )}

              {reports.Data.length === 0 ? (
                <div className="p-12 text-center text-sm text-[#96A39B]">
                  Tidak ada laporan yang cocok dengan filter atau pencarian ini.
                </div>
              ) : (
                <>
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
                        {reports.Data.map(r => {
                          const canChangeStatus =
                            (ALLOWED_REPORT_STATUS_TRANSITIONS[r.Status] ?? []).length > 0;
                          return (
                            <tr key={r.Id}>
                              <td className="max-w-xs">
                                <div className="flex items-center gap-3">
                                  {r.ImageUrl && (
                                    <img
                                      src={getImageUrl(r.ImageUrl)}
                                      alt={r.Title}
                                      className="w-10 h-10 rounded-lg object-cover bg-[#151C1A] shrink-0"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <p className="m-0 font-bold text-[#E7E8E2] line-clamp-1">{r.Title}</p>
                                    <p className="m-0 text-xs text-[#96A39B] truncate">{r.Location}</p>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <span
                                  className={`text-[11px] font-extrabold uppercase px-2.5 py-1 rounded-full border ${
                                    r.Type === 'LOST'
                                      ? 'bg-[#FF6B6B]/14 text-[#FF8B8B] border-[#FF6B6B]/40'
                                      : 'bg-[#6AA7FF]/14 text-[#8CC0FF] border-[#6AA7FF]/35'
                                  }`}
                                >
                                  {r.Type === 'LOST' ? 'Hilang' : 'Temuan'}
                                </span>
                              </td>
                              <td><StatusBadge status={r.Status} size="sm" /></td>
                              <td className="text-xs font-medium text-[#B6BBB7]">{r.ReporterName}</td>
                              <td className="text-xs font-medium text-[#96A39B] whitespace-nowrap">
                                {new Date(r.CreatedAt).toLocaleDateString('id-ID')}
                              </td>
                              <td>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => void openReportDetail(r.Id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#151C1A] text-[#E7E8E2] border border-[#E7E8E2]/20 hover:bg-[#2D3935] cursor-pointer transition-colors"
                                  >
                                    <Eye size={13} /> Detail
                                  </button>
                                  {r.Status === 'PENDING' && (
                                    <button
                                      type="button"
                                      onClick={() => { setVerifyModal({ report: r }); setVerifyForm({ Status: 'OPEN', ModeratorNote: '' }); setModalError(''); }}
                                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#0F1113] text-[#6AA7FF] hover:bg-[#2D3935] border-0 cursor-pointer transition-colors"
                                    >
                                      Verifikasi
                                    </button>
                                  )}
                                  {canChangeStatus && (
                                    <button
                                      type="button"
                                      onClick={() => openChangeStatusModal(r)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#6AA7FF]/14 text-[#8CC0FF] border border-[#6AA7FF]/35 hover:bg-[#6AA7FF]/22 cursor-pointer transition-colors"
                                    >
                                      <SlidersHorizontal size={12} /> Ubah Status
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => { setDeleteReportModal({ report: r }); setModalError(''); }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#FF6B6B]/14 text-[#FF8B8B] border border-[#FF6B6B]/40 hover:bg-[#FF6B6B]/22 cursor-pointer transition-colors"
                                  >
                                    <Trash2 size={12} /> Hapus
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {reports.TotalPages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-[#E7E8E2]/12 bg-[#151C1A]">
                      <span className="text-xs font-semibold text-[#B6BBB7]">
                        Halaman {currentPage} dari {reports.TotalPages} · {reports.Total} laporan
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={currentPage <= 1}
                          onClick={() => navigateAdmin('reports', statusFilter, searchQuery, currentPage - 1)}
                          aria-label="Halaman laporan sebelumnya"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#252F2C] text-[#E7E8E2] border border-[#E7E8E2]/20 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ChevronLeft size={14} /> Sebelumnya
                        </button>
                        <button
                          type="button"
                          disabled={currentPage >= reports.TotalPages}
                          onClick={() => navigateAdmin('reports', statusFilter, searchQuery, currentPage + 1)}
                          aria-label="Halaman laporan berikutnya"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#252F2C] text-[#E7E8E2] border border-[#E7E8E2]/20 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          Berikutnya <ChevronRight size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {/* ── CLAIMS TABLE TAB ──────────────────────────────────────────── */}
          {tab === 'claims' && claims && (
            <section className="cf-panel">
              <div className="cf-panel-head flex-wrap gap-4">
                <div>
                  <span className="cf-kicker">Verifikasi &amp; Serah Terima</span>
                  <h2 className="cf-panel-title">Semua Klaim ({claims.Total})</h2>
                </div>
                <form
                  onSubmit={(e) => handleAdminSearchSubmit(e, 'claims')}
                  className="flex flex-wrap items-center gap-2 w-full md:w-auto"
                  role="search"
                  aria-label="Cari klaim admin"
                >
                  <div className="relative flex-1 md:w-72">
                    <Search
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#96A39B] pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Cari judul barang atau nama pemohon..."
                      aria-label="Kata kunci pencarian klaim"
                      className="cf-input !h-10 !pl-9 !pr-8 !text-xs"
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchInput('');
                          if (searchQuery) navigateAdmin('claims', statusFilter, '', 1);
                        }}
                        aria-label="Hapus pencarian klaim"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#96A39B] hover:text-[#E7E8E2] bg-transparent border-0 cursor-pointer p-0.5"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="cf-button cf-button-dark !min-h-[40px] !px-4 !text-xs"
                  >
                    Cari
                  </button>
                </form>
              </div>

              <div className="px-6 py-3.5 border-b border-[#E7E8E2]/12 bg-[#151C1A] flex flex-wrap items-center justify-between gap-3">
                <div className="cf-type-pills" role="group" aria-label="Filter status klaim">
                  {CLAIM_STATUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.value || 'ALL'}
                      type="button"
                      onClick={() => navigateAdmin('claims', opt.value, searchQuery, 1)}
                      className={`cf-type-pill ${statusFilter === opt.value ? 'active' : ''}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {(statusFilter || searchQuery) && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-[#151C1A] border-b border-[#E7E8E2]/12">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#E7E8E2]">
                    <Filter size={13} className="text-[#8DA38D]" />
                    <span>
                      Filter aktif:
                      {statusFilter ? ` Status ${STATUS_LABEL_MAP[statusFilter] || statusFilter}` : ''}
                      {statusFilter && searchQuery ? ' · ' : ''}
                      {searchQuery ? ` Kata kunci "${searchQuery}"` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateAdmin('claims', '', '', 1)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF8B8B] hover:underline bg-transparent border-0 cursor-pointer"
                  >
                    <X size={13} /> Tampilkan Semua
                  </button>
                </div>
              )}

              {actionFeedback && (
                <div className="px-6 pt-4">
                  {actionFeedback.type === 'success' ? (
                    <div className="cf-flash-success" role="status">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 size={16} className="shrink-0 text-[#8CC0FF]" />
                        <span className="text-xs">{actionFeedback.message}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActionFeedback(null)}
                        aria-label="Tutup pesan status klaim"
                        className="cf-flash-close"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="cf-auth-error" role="alert">
                      <AlertCircle size={16} className="shrink-0 mt-0.5" />
                      <span>{actionFeedback.message}</span>
                    </div>
                  )}
                </div>
              )}

              {claims.Data.length === 0 ? (
                <div className="p-12 text-center text-sm text-[#96A39B]">
                  Tidak ada klaim yang cocok dengan filter atau pencarian ini.
                </div>
              ) : (
                <>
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
                              <p className="m-0 font-bold text-[#E7E8E2] line-clamp-1">{c.ReportTitle}</p>
                            </td>
                            <td className="text-xs text-[#B6BBB7]">
                              <div className="font-bold text-[#E7E8E2]">{c.ClaimantName}</div>
                              <div className="text-[#96A39B]">{c.ContactPhone}</div>
                            </td>
                            <td><StatusBadge status={c.Status} size="sm" /></td>
                            <td className="text-xs text-[#96A39B] whitespace-nowrap">
                              {new Date(c.CreatedAt).toLocaleDateString('id-ID')}
                            </td>
                            <td>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void openClaimDetail(c.Id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#151C1A] text-[#E7E8E2] border border-[#E7E8E2]/20 hover:bg-[#2D3935] cursor-pointer transition-colors"
                                >
                                  <Eye size={13} /> Detail
                                </button>
                                {c.Status === 'PENDING' && (
                                  <button
                                    type="button"
                                    onClick={() => { setClaimModal({ claim: c }); setClaimForm({ Status: 'APPROVED', DecisionNote: '' }); setModalError(''); }}
                                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#FF6B6B] text-white hover:bg-[#D64949] border-0 cursor-pointer transition-colors"
                                  >
                                    Putuskan
                                  </button>
                                )}
                                {c.Status === 'APPROVED' && (
                                  <button
                                    type="button"
                                    onClick={() => { setHandoverModal({ claim: c }); setHandoverForm({ RecipientName: '', HandoverLocation: '', Note: '' }); setModalError(''); }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#0F1113] text-[#6AA7FF] hover:bg-[#2D3935] border-0 cursor-pointer transition-colors"
                                  >
                                    <Handshake size={13} /> Handover
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {claims.TotalPages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-[#E7E8E2]/12 bg-[#151C1A]">
                      <span className="text-xs font-semibold text-[#B6BBB7]">
                        Halaman {currentPage} dari {claims.TotalPages} · {claims.Total} klaim
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={currentPage <= 1}
                          onClick={() => navigateAdmin('claims', statusFilter, searchQuery, currentPage - 1)}
                          aria-label="Halaman klaim sebelumnya"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#252F2C] text-[#E7E8E2] border border-[#E7E8E2]/20 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ChevronLeft size={14} /> Sebelumnya
                        </button>
                        <button
                          type="button"
                          disabled={currentPage >= claims.TotalPages}
                          onClick={() => navigateAdmin('claims', statusFilter, searchQuery, currentPage + 1)}
                          aria-label="Halaman klaim berikutnya"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#252F2C] text-[#E7E8E2] border border-[#E7E8E2]/20 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          Berikutnya <ChevronRight size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </>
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
              <div className="divide-y divide-[#E7E8E2]/10">
                {categories.map(c => (
                  <div key={c.Id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 hover:bg-[#2D3935] transition-colors">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#E7E8E2]">{c.Name}</div>
                      {c.Description && <div className="text-xs text-[#96A39B] mt-0.5">{c.Description}</div>}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${
                          c.IsActive
                            ? 'bg-[#6AA7FF]/14 text-[#8CC0FF] border-[#6AA7FF]/35'
                            : 'bg-[#151C1A] text-[#B6BBB7] border-[#E7E8E2]/18'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${c.IsActive ? 'bg-[#2B5E4E]' : 'bg-[#7B8880]'}`} />
                        {c.IsActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                      <button
                        type="button"
                        onClick={() => { setCatModal({ cat: c }); setCatForm({ Name: c.Name, Description: c.Description || '' }); setModalError(''); }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#E7E8E2] bg-[#151C1A] hover:bg-[#2D3935] border border-[#E7E8E2]/12 px-3 py-1.5 rounded-lg cursor-pointer transition-colors"
                      >
                        <Pencil size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCat(c)}
                        className={`text-xs font-bold px-3 py-1.5 rounded-lg border-0 cursor-pointer transition-colors ${
                          c.IsActive
                            ? 'text-[#FF8B8B] bg-[#FF6B6B]/14 hover:bg-[#FF6B6B]/22'
                            : 'text-[#8CC0FF] bg-[#6AA7FF]/14 hover:bg-[#6AA7FF]/22'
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
                        <td className="font-bold text-[#E7E8E2]">{u.Name}</td>
                        <td className="text-xs text-[#B6BBB7]">{u.Email}</td>
                        <td className="text-xs font-mono text-[#B6BBB7]">{u.StudentNumber || '—'}</td>
                        <td>
                          <span
                            className={`text-[11px] font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-full ${
                              u.Role === 'ADMIN'
                                ? 'bg-[#0F1113] text-[#6AA7FF]'
                                : 'bg-[#151C1A] text-[#E7E8E2]'
                            }`}
                          >
                            {u.Role}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${
                              u.IsActive
                                ? 'bg-[#6AA7FF]/14 text-[#8CC0FF] border-[#6AA7FF]/35'
                                : 'bg-[#FF6B6B]/14 text-[#FF8B8B] border-[#FF6B6B]/40'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${u.IsActive ? 'bg-[#2B5E4E]' : 'bg-[#D64949]'}`} />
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
                                ? 'text-[#FF8B8B] bg-[#FF6B6B]/14 hover:bg-[#FF6B6B]/22'
                                : 'text-[#8CC0FF] bg-[#6AA7FF]/14 hover:bg-[#6AA7FF]/22'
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

          {/* ── AUDIT LOG TAB ─────────────────────────────────────────────── */}
          {tab === 'audit-logs' && auditLogs && (
            <section className="cf-panel">
              <div className="cf-panel-head flex-wrap gap-4">
                <div>
                  <span className="cf-kicker">Riwayat Administratif</span>
                  <h2 className="cf-panel-title">Audit Log Administrator ({auditLogs.Total})</h2>
                </div>
                <form
                  onSubmit={(e) => handleAdminSearchSubmit(e, 'audit-logs')}
                  className="flex flex-wrap items-center gap-2 w-full md:w-auto"
                  role="search"
                  aria-label="Cari audit log"
                >
                  <div className="relative flex-1 md:w-72">
                    <Search
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#96A39B] pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Cari pelaku, tindakan, atau detail..."
                      aria-label="Kata kunci pencarian audit log"
                      className="cf-input !h-10 !pl-9 !pr-8 !text-xs"
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchInput('');
                          if (searchQuery) navigateAdmin('audit-logs', statusFilter, '', 1);
                        }}
                        aria-label="Hapus pencarian audit log"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#96A39B] hover:text-[#E7E8E2] bg-transparent border-0 cursor-pointer p-0.5"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="cf-button cf-button-dark !min-h-[40px] !px-4 !text-xs"
                  >
                    Cari
                  </button>
                </form>
              </div>

              <div className="px-6 py-3.5 border-b border-[#E7E8E2]/12 bg-[#151C1A] flex flex-wrap items-center justify-between gap-3">
                <div className="cf-type-pills" role="group" aria-label="Filter objek audit log">
                  {AUDIT_ENTITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value || 'ALL'}
                      type="button"
                      onClick={() => navigateAdmin('audit-logs', opt.value, searchQuery, 1)}
                      className={`cf-type-pill ${statusFilter === opt.value ? 'active' : ''}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {auditLogs.Data.length === 0 ? (
                <div className="p-12 text-center text-sm text-[#96A39B]">
                  Belum ada catatan audit log yang sesuai dengan filter ini.
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="cf-table">
                      <thead>
                        <tr>
                          <th>Waktu</th>
                          <th>Pelaku</th>
                          <th>Tindakan</th>
                          <th>Objek</th>
                          <th>Detail</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs.Data.map((log) => (
                          <tr key={log.Id}>
                            <td className="text-xs font-medium text-[#96A39B] whitespace-nowrap">
                              {new Date(log.CreatedAt).toLocaleString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td className="text-xs">
                              <div className="font-bold text-[#E7E8E2]">{log.ActorName || '—'}</div>
                              <div className="text-[#96A39B]">{log.ActorRole}</div>
                            </td>
                            <td>
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#151C1A] border border-[#E7E8E2]/20 text-[#E7E8E2]">
                                {log.Action}
                              </span>
                            </td>
                            <td className="text-xs font-semibold text-[#B6BBB7]">
                              <div>{log.EntityType}</div>
                              <div className="text-[11px] text-[#96A39B] font-mono">
                                {log.EntityId.slice(0, 12)}
                              </div>
                            </td>
                            <td className="text-xs text-[#B6BBB7] max-w-sm">
                              {log.Details && Object.keys(log.Details).length > 0 ? (
                                <div className="space-y-0.5">
                                  {Object.entries(log.Details)
                                    .filter(([, v]) => v !== null && v !== undefined && v !== '')
                                    .slice(0, 4)
                                    .map(([k, v]) => (
                                      <div key={k} className="truncate">
                                        <span className="font-bold text-[#E7E8E2]">{k}:</span>{' '}
                                        <span>{String(v)}</span>
                                      </div>
                                    ))}
                                </div>
                              ) : (
                                <span className="text-[#96A39B]">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {auditLogs.TotalPages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-[#E7E8E2]/12 bg-[#151C1A]">
                      <span className="text-xs font-semibold text-[#B6BBB7]">
                        Halaman {currentPage} dari {auditLogs.TotalPages} · {auditLogs.Total} catatan
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={currentPage <= 1}
                          onClick={() =>
                            navigateAdmin('audit-logs', statusFilter, searchQuery, currentPage - 1)
                          }
                          aria-label="Halaman audit log sebelumnya"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#252F2C] text-[#E7E8E2] border border-[#E7E8E2]/20 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ChevronLeft size={14} /> Sebelumnya
                        </button>
                        <button
                          type="button"
                          disabled={currentPage >= auditLogs.TotalPages}
                          onClick={() =>
                            navigateAdmin('audit-logs', statusFilter, searchQuery, currentPage + 1)
                          }
                          aria-label="Halaman audit log berikutnya"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#252F2C] text-[#E7E8E2] border border-[#E7E8E2]/20 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          Berikutnya <ChevronRight size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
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
                <p className="text-sm text-[#B6BBB7] m-0 mt-1 line-clamp-1">{verifyModal.report.Title}</p>
              </div>
              <button type="button" onClick={() => setVerifyModal(null)} className="cf-modal-close" aria-label="Tutup modal">
                <X size={17} />
              </button>
            </div>

            <div className="cf-modal-summary grid grid-cols-2 gap-3">
              <div>
                <p className="m-0 text-[10px] font-extrabold uppercase tracking-wider text-[#96A39B]">Jenis laporan</p>
                <span
                  className={`mt-1.5 inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                    verifyModal.report.Type === 'LOST'
                      ? 'bg-[#FF6B6B]/14 text-[#FF8B8B] border-[#FF6B6B]/40'
                      : 'bg-[#6AA7FF]/14 text-[#8CC0FF] border-[#6AA7FF]/35'
                  }`}
                >
                  {verifyModal.report.Type === 'LOST' ? 'Barang Hilang' : 'Barang Ditemukan'}
                </span>
              </div>
              <div className="min-w-0">
                <p className="m-0 text-[10px] font-extrabold uppercase tracking-wider text-[#96A39B]">Pelapor</p>
                <p className="m-0 mt-1.5 truncate text-xs font-bold text-[#E7E8E2]">{verifyModal.report.ReporterName}</p>
              </div>
              <div className="col-span-2">
                <p className="m-0 text-[10px] font-extrabold uppercase tracking-wider text-[#96A39B]">Lokasi Kejadian</p>
                <p className="m-0 mt-1 text-xs font-medium text-[#B6BBB7]">{verifyModal.report.Location}</p>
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
                <span className="cf-kicker !text-[#FF8B8B]">Verifikasi Klaim</span>
                <h3>Putuskan Klaim</h3>
                <p className="text-sm text-[#B6BBB7] m-0 mt-1 line-clamp-1">
                  {claimModal.claim.ClaimantName} · {claimModal.claim.ReportTitle}
                </p>
              </div>
              <button type="button" onClick={() => setClaimModal(null)} className="cf-modal-close" aria-label="Tutup modal">
                <X size={17} />
              </button>
            </div>

            <div className="cf-modal-summary space-y-2.5">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#96A39B]">Bukti Kepemilikan</div>
                <p className="m-0 mt-1 text-xs text-[#E7E8E2] leading-relaxed">{claimModal.claim.ProofAnswer}</p>
              </div>
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#96A39B]">Deskripsi Ciri</div>
                <p className="m-0 mt-1 text-xs text-[#E7E8E2] leading-relaxed">{claimModal.claim.OwnershipDescription}</p>
              </div>
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#96A39B]">Kontak Pemohon</div>
                <p className="m-0 mt-1 text-xs font-bold text-[#E7E8E2]">{claimModal.claim.ContactPhone}</p>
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
                      <span className="text-sm font-bold text-[#E7E8E2]">{label}</span>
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
                <p className="text-sm text-[#B6BBB7] m-0 mt-1 line-clamp-1">{handoverModal.claim.ReportTitle}</p>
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

      {/* Change Report Status Modal */}
      {statusModal && (
        <div
          className="cf-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Ubah Status Laporan"
          onClick={(e) => {
            if (e.target === e.currentTarget && !modalLoading) setStatusModal(null);
          }}
        >
          <div className="cf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cf-modal-head">
              <div className="min-w-0">
                <span className="cf-kicker">Perubahan Status</span>
                <h3>Ubah Status Laporan</h3>
                <p className="text-sm text-[#B6BBB7] m-0 mt-1 line-clamp-1">
                  {statusModal.report.Title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStatusModal(null)}
                className="cf-modal-close"
                aria-label="Tutup modal ubah status"
              >
                <X size={17} />
              </button>
            </div>

            {modalError && (
              <div className="cf-auth-error mb-4" role="alert">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <span className="cf-field-label">Status Saat Ini</span>
                <div>
                  <StatusBadge status={statusModal.report.Status} size="sm" />
                </div>
              </div>
              <div>
                <label htmlFor="admin-change-status-select" className="cf-field-label">
                  Status Baru
                </label>
                <select
                  id="admin-change-status-select"
                  value={statusForm.Status}
                  onChange={(e) => setStatusForm((p) => ({ ...p, Status: e.target.value }))}
                  className="cf-select"
                >
                  {(ALLOWED_REPORT_STATUS_TRANSITIONS[statusModal.report.Status] ?? []).map(
                    (opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label htmlFor="admin-change-status-note" className="cf-field-label">
                  Catatan Moderator (opsional)
                </label>
                <textarea
                  id="admin-change-status-note"
                  value={statusForm.ModeratorNote}
                  onChange={(e) => setStatusForm((p) => ({ ...p, ModeratorNote: e.target.value }))}
                  placeholder="Catatan perubahan status..."
                  className="cf-textarea h-24 !resize-none"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={() => setStatusModal(null)}
                className="cf-button cf-button-light flex-1"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void submitChangeStatus()}
                disabled={modalLoading || !statusForm.Status}
                className="cf-button cf-button-dark flex-1 disabled:opacity-50"
              >
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : 'Simpan Status'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Report Confirmation Modal */}
      {deleteReportModal && (
        <div
          className="cf-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Hapus Laporan"
          onClick={(e) => {
            if (e.target === e.currentTarget && !modalLoading) setDeleteReportModal(null);
          }}
        >
          <div className="cf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cf-modal-head">
              <div className="min-w-0">
                <span className="cf-kicker !text-[#FF8B8B]">Konfirmasi Penghapusan</span>
                <h3>Hapus Laporan Ini?</h3>
                <p className="text-sm text-[#B6BBB7] m-0 mt-1 line-clamp-1">
                  {deleteReportModal.report.Title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteReportModal(null)}
                className="cf-modal-close"
                aria-label="Tutup konfirmasi hapus laporan"
              >
                <X size={17} />
              </button>
            </div>

            {modalError && (
              <div className="cf-auth-error mb-4" role="alert">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="cf-modal-helper tone-warning !mt-0">
              <AlertTriangle size={16} aria-hidden="true" />
              <p className="m-0">
                Laporan yang tidak memiliki klaim atau riwayat serah terima akan dihapus permanen
                beserta foto terkaitnya. Laporan yang sudah memiliki klaim atau serah terima tidak
                akan dihapus paksa.
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3 mt-6">
              <button
                type="button"
                disabled={modalLoading}
                onClick={() => setDeleteReportModal(null)}
                className="cf-button cf-button-light flex-1"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={modalLoading}
                onClick={() => void confirmDeleteReport()}
                className="cf-button cf-button-coral flex-1 disabled:opacity-50"
              >
                {modalLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Trash2 size={15} />
                )}
                Ya, Hapus Laporan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Report Detail Modal */}
      <AdminReportDetailModal
        open={reportDetailState.open}
        loading={reportDetailState.loading}
        error={reportDetailState.error}
        report={reportDetailState.data}
        onClose={() => setReportDetailState({ open: false, loading: false, error: '', data: null })}
        onDecideFinding={(finding) => {
          setFindingDecisionModal({ finding });
          setFindingDecisionForm({ Status: 'APPROVED', DecisionNote: '' });
          setModalError('');
        }}
        onHandoverFinding={(finding) => {
          setFindingHandoverModal({ finding });
          setFindingHandoverForm({ RecipientName: '', HandoverLocation: '', Note: '' });
          setModalError('');
        }}
      />

      {/* Finding Decision Modal */}
      {findingDecisionModal && (
        <div
          className="cf-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Proses Pengajuan Temuan"
          onClick={(e) => {
            if (e.target === e.currentTarget && !modalLoading) setFindingDecisionModal(null);
          }}
        >
          <div className="cf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cf-modal-head">
              <div className="min-w-0">
                <span className="cf-kicker !text-[#FF8B8B]">Verifikasi Temuan</span>
                <h3>Proses Pengajuan Temuan</h3>
                <p className="text-sm text-[#B6BBB7] m-0 mt-1 line-clamp-1">
                  Penemu: {findingDecisionModal.finding.FinderName} ·{' '}
                  {findingDecisionModal.finding.FoundLocation}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFindingDecisionModal(null)}
                className="cf-modal-close"
                aria-label="Tutup modal proses temuan"
              >
                <X size={17} />
              </button>
            </div>

            {modalError && (
              <div className="cf-auth-error mb-4" role="alert">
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
                        findingDecisionForm.Status === value ? activeClass : ''
                      }`}
                    >
                      <input
                        type="radio"
                        name="findingStatus"
                        value={value}
                        checked={findingDecisionForm.Status === value}
                        onChange={(e) =>
                          setFindingDecisionForm((p) => ({ ...p, Status: e.target.value }))
                        }
                        className="sr-only"
                      />
                      <Icon size={17} />
                      <span className="text-sm font-bold text-[#E7E8E2]">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="finding-decision-note" className="cf-field-label">
                  Catatan Keputusan *
                </label>
                <textarea
                  id="finding-decision-note"
                  required
                  value={findingDecisionForm.DecisionNote}
                  onChange={(e) =>
                    setFindingDecisionForm((p) => ({ ...p, DecisionNote: e.target.value }))
                  }
                  placeholder="Berikan catatan atau alasan keputusan..."
                  className="cf-textarea h-24 !resize-none"
                />
              </div>
            </div>

            <div className="cf-modal-helper">
              <Info size={16} aria-hidden="true" />
              <p className="m-0">
                Menyetujui pengajuan temuan mengubah status laporan menjadi MATCHED. Status baru
                menjadi RETURNED setelah serah terima benar-benar dicatat.
              </p>
            </div>

            <div className="flex gap-3 mt-5">
              <button
                type="button"
                onClick={() => setFindingDecisionModal(null)}
                className="cf-button cf-button-light flex-1"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void submitFindingDecision()}
                disabled={modalLoading || !findingDecisionForm.DecisionNote.trim()}
                className="cf-button cf-button-dark flex-1 disabled:opacity-50"
              >
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : 'Simpan Keputusan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Finding Handover Modal */}
      {findingHandoverModal && (
        <div
          className="cf-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Catat Serah Terima Temuan"
          onClick={(e) => {
            if (e.target === e.currentTarget && !modalLoading) setFindingHandoverModal(null);
          }}
        >
          <div className="cf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cf-modal-head">
              <div className="min-w-0">
                <span className="cf-kicker">Penyelesaian Pengembalian</span>
                <h3>Catat Serah Terima Temuan</h3>
                <p className="text-sm text-[#B6BBB7] m-0 mt-1 line-clamp-1">
                  Penemu: {findingHandoverModal.finding.FinderName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFindingHandoverModal(null)}
                className="cf-modal-close"
                aria-label="Tutup modal serah terima temuan"
              >
                <X size={17} />
              </button>
            </div>

            {modalError && (
              <div className="cf-auth-error mb-4" role="alert">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label htmlFor="fh-recipient" className="cf-field-label">
                  Nama Penerima *
                </label>
                <input
                  id="fh-recipient"
                  type="text"
                  value={findingHandoverForm.RecipientName}
                  onChange={(e) =>
                    setFindingHandoverForm((p) => ({ ...p, RecipientName: e.target.value }))
                  }
                  placeholder="Nama lengkap pemilik/penerima barang"
                  className="cf-input"
                />
              </div>
              <div>
                <label htmlFor="fh-location" className="cf-field-label">
                  Lokasi Serah Terima *
                </label>
                <input
                  id="fh-location"
                  type="text"
                  value={findingHandoverForm.HandoverLocation}
                  onChange={(e) =>
                    setFindingHandoverForm((p) => ({ ...p, HandoverLocation: e.target.value }))
                  }
                  placeholder="cth. Ruang Satpam Gedung Utama"
                  className="cf-input"
                />
              </div>
              <div>
                <label htmlFor="fh-note" className="cf-field-label">
                  Catatan (opsional)
                </label>
                <input
                  id="fh-note"
                  type="text"
                  value={findingHandoverForm.Note}
                  onChange={(e) => setFindingHandoverForm((p) => ({ ...p, Note: e.target.value }))}
                  placeholder="Catatan tambahan berita acara..."
                  className="cf-input"
                />
              </div>
            </div>

            <div className="cf-modal-helper tone-warning">
              <AlertTriangle size={16} aria-hidden="true" />
              <p className="m-0">
                Catat serah terima hanya setelah barang benar-benar diserahkan kepada pemiliknya.
                Status laporan akan berubah menjadi RETURNED dan temuan menjadi COMPLETED.
              </p>
            </div>

            <div className="flex gap-3 mt-5">
              <button
                type="button"
                onClick={() => setFindingHandoverModal(null)}
                className="cf-button cf-button-light flex-1"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void submitFindingHandover()}
                disabled={
                  modalLoading ||
                  !findingHandoverForm.RecipientName.trim() ||
                  !findingHandoverForm.HandoverLocation.trim()
                }
                className="cf-button cf-button-dark flex-1 disabled:opacity-50"
              >
                {modalLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  'Simpan Serah Terima'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Claim Detail & History Modal */}
      <AdminClaimDetailModal
        open={claimDetailState.open}
        loading={claimDetailState.loading}
        error={claimDetailState.error}
        claim={claimDetailState.data}
        onClose={() => setClaimDetailState({ open: false, loading: false, error: '', data: null })}
      />
    </div>
  );
};

export default AdminDashboard;
