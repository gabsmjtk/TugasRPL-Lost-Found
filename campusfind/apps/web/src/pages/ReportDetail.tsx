import React, { useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { getImageUrl } from '../utils/imageUrl';
import { validateImageFile } from '../utils/fileValidation';
import {
  clearDraft,
  getClaimDraftKey,
  hasNonEmptyFields,
  loadDraft,
  saveDraft,
} from '../utils/draftStorage';
import { useAuth } from '../contexts/AuthContext';
import StatusBadge from '../components/StatusBadge';
import ReportMedia from '../components/ReportMedia';
import {
  MapPin, Calendar, Tag, User, ArrowLeft, CheckCircle2,
  Loader2, AlertCircle, X, Phone, Send,
  ShieldCheck, Sparkles, ArrowUpRight, Pencil, Palette, Award,
  PackageCheck, Upload, RotateCcw
} from 'lucide-react';

interface ReportDetailData {
  Id: string; Type: string; Status: string; Title: string;
  CategoryName: string; Location: string; EventAt: string;
  CreatedAt: string; UpdatedAt: string; Description: string;
  Brand?: string | null; Color?: string | null; ModeratorNote?: string | null;
  ReporterName: string; ReporterId: string; VerifiedAt?: string | null;
  Images: Array<{ Id: string; FileName: string; FilePath?: string; ImageUrl?: string; MimeType: string; SortOrder: number; }>;
  SimilarReports: Array<{
    Id: string;
    Title: string;
    Type: string;
    Status: string;
    Location: string;
    CategoryName: string;
    MatchScore?: number;
    MatchReasons?: string[];
  }>;
}

const ReportDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [report, setReport] = useState<ReportDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedImg, setSelectedImg] = useState(0);
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [claimData, setClaimData] = useState({ ProofAnswer: '', OwnershipDescription: '', ContactPhone: '' });
  const [claimDraftRestored, setClaimDraftRestored] = useState(false);
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [claimSuccess, setClaimSuccess] = useState(false);
  const [showFindingForm, setShowFindingForm] = useState(false);
  const claimSubmittingRef = useRef(false);
  const findingSubmittingRef = useRef(false);
  const [findingData, setFindingData] = useState({
    FoundAt: '',
    FoundLocation: '',
    ItemCondition: '',
    Description: '',
    ContactPhone: '',
  });
  const [findingPhoto, setFindingPhoto] = useState<File | null>(null);
  const [findingPhotoPreview, setFindingPhotoPreview] = useState('');
  const [findingLoading, setFindingLoading] = useState(false);
  const [findingError, setFindingError] = useState('');
  const [findingSuccess, setFindingSuccess] = useState('');
  const [markingFound, setMarkingFound] = useState(false);
  const [flashSuccess, setFlashSuccess] = useState('');

  useEffect(() => {
    try {
      const msg = sessionStorage.getItem('campusfind_flash_success');
      if (msg) {
        setFlashSuccess(msg);
        sessionStorage.removeItem('campusfind_flash_success');
      }
    } catch {
      // Ignore sessionStorage errors
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    setError('');
    setSelectedImg(0);
    setShowClaimForm(false);
    setClaimSuccess(false);
    setShowFindingForm(false);
    setFindingSuccess('');
    setFindingError('');

    const savedClaim = loadDraft<Record<string, string>>(getClaimDraftKey(id));
    if (savedClaim && hasNonEmptyFields(savedClaim)) {
      setClaimData({
        ProofAnswer: savedClaim.ProofAnswer || '',
        OwnershipDescription: savedClaim.OwnershipDescription || '',
        ContactPhone: savedClaim.ContactPhone || '',
      });
      setClaimDraftRestored(true);
    } else {
      setClaimData({ ProofAnswer: '', OwnershipDescription: '', ContactPhone: '' });
      setClaimDraftRestored(false);
    }

    setLoading(true);
    api.get(`/reports/${id}`)
      .then(r => setReport(r.data))
      .catch(() => setError('Laporan tidak ditemukan'))
      .finally(() => setLoading(false));
  }, [id]);

  // Autosave draft form Ajukan Klaim ke localStorage dengan debounce 400ms
  useEffect(() => {
    if (!id || claimSuccess) return;
    const key = getClaimDraftKey(id);
    const timer = window.setTimeout(() => {
      if (hasNonEmptyFields(claimData)) {
        saveDraft(key, claimData);
      } else {
        clearDraft(key);
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [id, claimData, claimSuccess]);

  // Peringatan beforeunload saat form klaim/temuan memiliki isian yang belum dikirim
  const hasUnsavedInteraction =
    (showClaimForm && hasNonEmptyFields(claimData) && !claimSuccess) ||
    (showFindingForm && (hasNonEmptyFields(findingData) || Boolean(findingPhoto)) && !findingSuccess);

  useEffect(() => {
    if (!hasUnsavedInteraction) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedInteraction]);

  const handleClearClaimDraft = () => {
    if (id) clearDraft(getClaimDraftKey(id));
    setClaimDraftRestored(false);
    setClaimData({ ProofAnswer: '', OwnershipDescription: '', ContactPhone: '' });
    setClaimError('');
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { navigate('/login'); return; }
    if (claimSubmittingRef.current) return;
    claimSubmittingRef.current = true;
    setClaimLoading(true);
    setClaimError('');
    try {
      await api.post(`/reports/${id}/claims`, claimData);
      if (id) clearDraft(getClaimDraftKey(id));
      setClaimDraftRestored(false);
      setClaimData({ ProofAnswer: '', OwnershipDescription: '', ContactPhone: '' });
      setClaimSuccess(true);
      setShowClaimForm(false);
    } catch (err: any) {
      setClaimError(err.response?.data?.Message || 'Gagal mengirim klaim');
    } finally {
      claimSubmittingRef.current = false;
      setClaimLoading(false);
    }
  };

  const handleFindingPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFindingError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateImageFile(file);
    if (!check.valid) {
      setFindingError(check.error || 'File foto tidak valid');
      e.target.value = '';
      return;
    }
    if (findingPhotoPreview && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(findingPhotoPreview);
    }
    setFindingPhoto(file);
    setFindingPhotoPreview(
      typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : ''
    );
  };

  const clearFindingPhoto = () => {
    if (findingPhotoPreview && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(findingPhotoPreview);
    }
    setFindingPhoto(null);
    setFindingPhotoPreview('');
  };

  const handleSubmitFinding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { navigate('/login'); return; }
    if (!id) return;
    if (findingSubmittingRef.current) return;

    if (
      !findingData.FoundAt ||
      findingData.FoundLocation.trim().length < 2 ||
      findingData.ItemCondition.trim().length < 2 ||
      findingData.Description.trim().length < 5 ||
      findingData.ContactPhone.trim().length < 6
    ) {
      setFindingError('Mohon lengkapi seluruh informasi penemuan barang dengan benar.');
      return;
    }

    findingSubmittingRef.current = true;
    setFindingLoading(true);
    setFindingError('');
    try {
      const formData = new FormData();
      formData.append('FoundAt', new Date(findingData.FoundAt).toISOString());
      formData.append('FoundLocation', findingData.FoundLocation.trim());
      formData.append('ItemCondition', findingData.ItemCondition.trim());
      formData.append('Description', findingData.Description.trim());
      formData.append('ContactPhone', findingData.ContactPhone.trim());
      if (findingPhoto) {
        formData.append('image', findingPhoto);
      }

      const res = await api.post(`/reports/${id}/findings`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setFindingSuccess(
        res.data?.Message ||
          'Informasi penemuan berhasil dikirim! Moderator kampus akan meninjau bukti sebelum memproses pengembalian.'
      );
      setShowFindingForm(false);
      setFindingData({
        FoundAt: '',
        FoundLocation: '',
        ItemCondition: '',
        Description: '',
        ContactPhone: '',
      });
      clearFindingPhoto();
    } catch (err: any) {
      setFindingError(err.response?.data?.Message || 'Gagal mengirim informasi penemuan');
    } finally {
      findingSubmittingRef.current = false;
      setFindingLoading(false);
    }
  };

  const handleMarkFound = async () => {
    if (!window.confirm('Tandai laporan ini sudah ditemukan?')) return;
    setMarkingFound(true);
    try {
      const res = await api.post(`/reports/${id}/mark-found`);
      setReport(prev => prev ? { ...prev, Status: res.data.Status } : prev);
    } catch (err: any) {
      alert(err.response?.data?.Message || 'Gagal memperbarui status');
    } finally {
      setMarkingFound(false);
    }
  };

  if (loading) {
    return (
      <div className="cf-detail-page" aria-label="Memuat detail laporan">
        <div className="cf-skeleton-box h-9 w-48 rounded-full mb-6" />
        <div className="cf-detail-grid">
          <div className="space-y-6">
            <div className="cf-skeleton-card">
              <div className="cf-skeleton-box aspect-[16/10]" />
            </div>
            <div className="cf-skeleton-card p-7 space-y-4">
              <div className="cf-skeleton-box h-5 w-40 rounded-full" />
              <div className="cf-skeleton-box h-8 w-3/4 rounded-lg" />
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="cf-skeleton-box h-16 rounded-xl" />
                <div className="cf-skeleton-box h-16 rounded-xl" />
              </div>
              <div className="cf-skeleton-box h-24 rounded-xl" />
            </div>
          </div>
          <div className="cf-skeleton-card p-6 space-y-4">
            <div className="cf-skeleton-box h-5 w-28 rounded-full" />
            <div className="cf-skeleton-box h-12 rounded-xl" />
            <div className="cf-skeleton-box h-20 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="cf-detail-page">
        <div className="cf-catalog-empty max-w-xl mx-auto my-8">
          <div className="cf-catalog-empty-icon !bg-[#FFF1EC] !text-[#E84E1B]">
            <AlertCircle size={28} />
          </div>
          <h3>Laporan tidak tersedia</h3>
          <p>{error || 'Laporan yang Anda cari tidak ditemukan atau tidak lagi tersedia.'}</p>
          <Link to="/reports" className="cf-button cf-button-dark mt-6">
            <ArrowLeft size={16} /> Kembali ke Daftar Laporan
          </Link>
        </div>
      </div>
    );
  }

  const isOwner = user?.Id === report.ReporterId;
  const canClaim = user && !isOwner && report.Type === 'FOUND' && report.Status === 'OPEN';
  const canSubmitFinding = Boolean(
    user && !isOwner && report.Type === 'LOST' && report.Status === 'OPEN'
  );
  const canMarkFound = isOwner && report.Type === 'LOST' && report.Status === 'OPEN';

  return (
    <div className="cf-detail-page">
      <Link to="/reports" className="cf-back-link">
        <ArrowLeft size={15} /> Kembali ke Daftar Laporan
      </Link>

      {flashSuccess && (
        <div className="cf-flash-success mb-5" role="status" aria-live="polite">
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 size={18} className="shrink-0 text-[#1438B8]" aria-hidden="true" />
            <span>{flashSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setFlashSuccess('')}
            aria-label="Tutup notifikasi sukses"
            className="cf-flash-close"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div className="cf-detail-grid">
        {/* ── MAIN COLUMN ─────────────────────────────────────────────────── */}
        <div className="space-y-6">
          {/* Image Gallery */}
          {report.Images.length > 0 ? (
            <div className="cf-detail-card">
              <div className="cf-detail-gallery-stage">
                <img
                  src={getImageUrl(report.Images[selectedImg]?.ImageUrl || report.Images[selectedImg]?.FileName)}
                  alt={report.Title}
                  data-media-kind="photo"
                />
                <span className={`cf-report-type ${report.Type === 'LOST' ? 'lost' : 'found'}`}>
                  {report.Type === 'LOST' ? 'Barang Hilang' : 'Barang Ditemukan'}
                </span>
                {report.Images.length > 1 && (
                  <span className="cf-detail-counter">
                    {selectedImg + 1} / {report.Images.length}
                  </span>
                )}
              </div>
              {report.Images.length > 1 && (
                <div className="cf-detail-thumbs">
                  {report.Images.map((img, i) => (
                    <button
                      type="button"
                      key={img.Id}
                      onClick={() => setSelectedImg(i)}
                      aria-label={`Lihat foto ${i + 1}`}
                      className={`cf-detail-thumb ${i === selectedImg ? 'active' : ''}`}
                    >
                      <img src={getImageUrl(img.ImageUrl || img.FileName)} alt="" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="cf-detail-card">
              <div className="cf-detail-gallery-stage">
                <ReportMedia
                  imageUrl={null}
                  title={report.Title}
                  categoryName={report.CategoryName}
                  description={report.Description}
                  brand={report.Brand}
                  variant="detail"
                />
                <span className={`cf-report-type ${report.Type === 'LOST' ? 'lost' : 'found'}`}>
                  {report.Type === 'LOST' ? 'Barang Hilang' : 'Barang Ditemukan'}
                </span>
              </div>
              <div className="px-5 py-3 bg-[#F4F6FA] border-t border-[#D5DCE8] text-xs font-medium text-[#4B566B]">
                Laporan ini belum melampirkan foto asli. Gambar di atas merupakan ilustrasi berdasarkan jenis barang, bukan foto bukti.
              </div>
            </div>
          )}

          {/* Main Report Info Card */}
          <article className="cf-detail-card cf-detail-content">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wide ${
                  report.Type === 'LOST'
                    ? 'bg-[#FFF1EC] text-[#E84E1B] border border-[#F9CFC0]'
                    : 'bg-[#E8EFFD] text-[#1438B8] border border-[#C5D6FA]'
                }`}
              >
                {report.Type === 'LOST' ? 'Barang Hilang' : 'Barang Ditemukan'}
              </span>
              <StatusBadge status={report.Status} />
            </div>

            <h1 className="cf-detail-title">{report.Title}</h1>

            <div className="cf-spec-grid">
              <div className="cf-spec-item">
                <span className="cf-spec-icon"><Tag size={16} /></span>
                <div className="min-w-0">
                  <div className="cf-spec-label">Kategori</div>
                  <div className="cf-spec-value">{report.CategoryName}</div>
                </div>
              </div>

              <div className="cf-spec-item">
                <span className="cf-spec-icon"><MapPin size={16} /></span>
                <div className="min-w-0">
                  <div className="cf-spec-label">Lokasi Kejadian</div>
                  <div className="cf-spec-value">{report.Location}</div>
                </div>
              </div>

              <div className="cf-spec-item">
                <span className="cf-spec-icon"><Calendar size={16} /></span>
                <div className="min-w-0">
                  <div className="cf-spec-label">Tanggal Kejadian</div>
                  <div className="cf-spec-value">
                    {new Date(report.EventAt).toLocaleDateString('id-ID', { dateStyle: 'long' })}
                  </div>
                </div>
              </div>

              <div className="cf-spec-item">
                <span className="cf-spec-icon"><User size={16} /></span>
                <div className="min-w-0">
                  <div className="cf-spec-label">Dilaporkan Oleh</div>
                  <div className="cf-spec-value">{report.ReporterName}</div>
                </div>
              </div>

              {report.Brand && (
                <div className="cf-spec-item">
                  <span className="cf-spec-icon"><Award size={16} /></span>
                  <div className="min-w-0">
                    <div className="cf-spec-label">Merek</div>
                    <div className="cf-spec-value">{report.Brand}</div>
                  </div>
                </div>
              )}

              {report.Color && (
                <div className="cf-spec-item">
                  <span className="cf-spec-icon"><Palette size={16} /></span>
                  <div className="min-w-0">
                    <div className="cf-spec-label">Warna</div>
                    <div className="cf-spec-value">{report.Color}</div>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-[#D5DCE8]">
              <h2 className="text-xs font-extrabold uppercase tracking-[0.1em] text-[#1438B8] mt-5 mb-3">
                Deskripsi Barang
              </h2>
              <p className="text-[15px] text-[#4B566B] leading-relaxed whitespace-pre-line m-0">
                {report.Description}
              </p>
            </div>

            {report.ModeratorNote && (
              <div className="mt-6 rounded-2xl bg-[#E8EFFD] border border-[#C5D6FA] p-4 flex items-start gap-3">
                <ShieldCheck size={18} className="text-[#1438B8] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#1438B8] mb-1">
                    Catatan Moderator Kampus
                  </div>
                  <p className="text-sm text-[#1438B8] m-0 leading-relaxed">{report.ModeratorNote}</p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[#647087] mt-7 pt-5 border-t border-[#D5DCE8]">
              <span>Dibuat: {new Date(report.CreatedAt).toLocaleDateString('id-ID', { dateStyle: 'long' })}</span>
              <span>·</span>
              <span>Diperbarui: {new Date(report.UpdatedAt).toLocaleDateString('id-ID', { dateStyle: 'long' })}</span>
            </div>
          </article>
        </div>

        {/* ── STICKY SIDEBAR ──────────────────────────────────────────────── */}
        <aside className="cf-detail-sidebar">
          {/* Actions Card */}
          <div className="cf-sidebar-card">
            <h3>Tindakan Laporan</h3>

            {claimSuccess && (
              <div className="cf-auth-success mb-4">
                <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
                <span>Klaim berhasil dikirim! Moderator kampus akan meninjau bukti kepemilikan Anda.</span>
              </div>
            )}

            {findingSuccess && (
              <div className="cf-auth-success mb-4" role="status">
                <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
                <span>{findingSuccess}</span>
              </div>
            )}

            {canClaim && !claimSuccess && (
              <button
                type="button"
                onClick={() => { if (!user) { navigate('/login'); return; } setShowClaimForm(!showClaimForm); }}
                className="cf-button cf-button-dark w-full"
              >
                <Send size={16} /> Ajukan Klaim Kepemilikan
              </button>
            )}

            {canSubmitFinding && !findingSuccess && (
              <button
                type="button"
                onClick={() => { setShowFindingForm(!showFindingForm); setFindingError(''); }}
                className="cf-button cf-button-dark w-full"
              >
                <PackageCheck size={16} /> Saya Menemukan Barang Ini
              </button>
            )}

            {canMarkFound && (
              <button
                type="button"
                onClick={handleMarkFound}
                disabled={markingFound}
                className="cf-button cf-nav-cta-lime w-full mt-2 disabled:opacity-50"
              >
                {markingFound ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                Tandai Sudah Ditemukan
              </button>
            )}

            {!user && (
              <div className="rounded-xl bg-[#F4F6FA] border border-[#D5DCE8] p-4 text-center">
                <p className="text-sm text-[#4B566B] m-0 leading-relaxed">
                  <Link to="/login" className="text-[#111622] font-extrabold underline decoration-[#1438B8] decoration-2 underline-offset-4">
                    Masuk ke akun Anda
                  </Link>{' '}
                  untuk mengajukan klaim kepemilikan atau mengelola laporan.
                </p>
              </div>
            )}

            {isOwner && (
              <div className="flex items-center gap-2.5 mt-3">
                {['PENDING', 'OPEN'].includes(report.Status) && (
                  <Link to={`/reports/edit/${report.Id}`} className="cf-button cf-button-light flex-1 !min-h-[42px] text-sm">
                    <Pencil size={14} /> Edit
                  </Link>
                )}
                <span className="flex-1 min-h-[42px] inline-flex items-center justify-center rounded-xl bg-[#F4F6FA] border border-[#D5DCE8] text-xs font-bold text-[#4B566B]">
                  Laporan Anda
                </span>
              </div>
            )}

            {user && !isOwner && !canClaim && !canSubmitFinding && !claimSuccess && !findingSuccess && (
              <p className="text-xs text-[#647087] m-0 leading-relaxed">
                {report.Type === 'LOST'
                  ? 'Pengajuan penemuan hanya tersedia untuk laporan barang hilang yang sudah disetujui dan masih aktif.'
                  : 'Klaim hanya tersedia untuk laporan barang ditemukan yang berstatus aktif.'}
              </p>
            )}
          </div>

          {/* Finding Submission Drawer Card ("Saya Menemukan Barang Ini") */}
          {showFindingForm && canSubmitFinding && (
            <div className="cf-sidebar-card !border-[#1438B8]/30">
              <div className="flex items-center justify-between mb-3">
                <h3 className="!m-0">Laporkan Penemuan Barang</h3>
                <button
                  type="button"
                  onClick={() => setShowFindingForm(false)}
                  aria-label="Tutup form penemuan"
                  className="w-8 h-8 rounded-full grid place-items-center bg-[#F4F6FA] text-[#4B566B] hover:text-[#111622] border-0 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="rounded-xl bg-[#F4F6FA] border border-[#D5DCE8] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#4B566B] mb-4">
                <strong className="text-[#111622]">Privasi Terjaga:</strong> Kontak penemu, lokasi
                detail, dan foto bukti hanya dilihat oleh Administrator kampus untuk proses
                verifikasi.
              </div>

              {findingError && (
                <div className="cf-auth-error mb-4" role="alert">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{findingError}</span>
                </div>
              )}

              <form onSubmit={handleSubmitFinding} className="space-y-3.5">
                <div>
                  <label htmlFor="finding-foundat" className="cf-field-label">
                    Tanggal &amp; Waktu Ditemukan *
                  </label>
                  <input
                    id="finding-foundat"
                    type="datetime-local"
                    required
                    value={findingData.FoundAt}
                    onChange={(e) => setFindingData((p) => ({ ...p, FoundAt: e.target.value }))}
                    className="cf-input"
                  />
                </div>
                <div>
                  <label htmlFor="finding-location" className="cf-field-label">
                    Lokasi Barang Ditemukan *
                  </label>
                  <input
                    id="finding-location"
                    type="text"
                    required
                    value={findingData.FoundLocation}
                    onChange={(e) =>
                      setFindingData((p) => ({ ...p, FoundLocation: e.target.value }))
                    }
                    placeholder="cth. Ruang Baca Lt. 2 meja sudut kanan"
                    className="cf-input"
                  />
                </div>
                <div>
                  <label htmlFor="finding-condition" className="cf-field-label">
                    Kondisi Barang *
                  </label>
                  <input
                    id="finding-condition"
                    type="text"
                    required
                    value={findingData.ItemCondition}
                    onChange={(e) =>
                      setFindingData((p) => ({ ...p, ItemCondition: e.target.value }))
                    }
                    placeholder="cth. Baik, utuh tanpa kerusakan fisik"
                    className="cf-input"
                  />
                </div>
                <div>
                  <label htmlFor="finding-desc" className="cf-field-label">
                    Deskripsi Tambahan / Ciri-ciri *
                  </label>
                  <textarea
                    id="finding-desc"
                    required
                    value={findingData.Description}
                    onChange={(e) =>
                      setFindingData((p) => ({ ...p, Description: e.target.value }))
                    }
                    placeholder="Jelaskan detail atau ciri khusus barang yang Anda temukan..."
                    className="cf-textarea h-20 !resize-none"
                  />
                </div>
                <div>
                  <label htmlFor="finding-photo" className="cf-field-label">
                    Foto Barang Ditemukan (opsional, maks. 5 MB)
                  </label>
                  <input
                    id="finding-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFindingPhotoChange}
                    className="block w-full text-xs text-[#4B566B] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#F4F6FA] file:text-[#111622] hover:file:bg-[#F4F6FA]"
                  />
                  {findingPhoto && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-[#F4F6FA] border border-[#D5DCE8] px-3 py-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 truncate font-semibold text-[#111622]">
                        <Upload size={13} className="shrink-0 text-[#0D8A65]" />
                        {findingPhoto.name}
                      </span>
                      <button
                        type="button"
                        onClick={clearFindingPhoto}
                        aria-label="Hapus foto temuan"
                        className="text-[#E84E1B] bg-transparent border-0 cursor-pointer p-0.5"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <label htmlFor="finding-phone" className="cf-field-label">
                    Nomor Kontak Penemu *
                  </label>
                  <div className="cf-auth-input-wrap">
                    <Phone size={16} aria-hidden="true" />
                    <input
                      id="finding-phone"
                      type="tel"
                      required
                      value={findingData.ContactPhone}
                      onChange={(e) =>
                        setFindingData((p) => ({ ...p, ContactPhone: e.target.value }))
                      }
                      placeholder="08xx-xxxx-xxxx"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={findingLoading}
                  className="cf-auth-submit"
                >
                  {findingLoading ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <PackageCheck size={16} />
                  )}
                  Kirim Informasi Penemuan
                </button>
              </form>
            </div>
          )}

          {/* Claim Form Drawer Card */}
          {showClaimForm && (
            <div className="cf-sidebar-card !border-[#1438B8]/30">
              <div className="flex items-center justify-between mb-4">
                <h3 className="!m-0">Form Klaim Kepemilikan</h3>
                <button
                  type="button"
                  onClick={() => setShowClaimForm(false)}
                  aria-label="Tutup form klaim"
                  className="w-8 h-8 rounded-full grid place-items-center bg-[#F4F6FA] text-[#4B566B] hover:text-[#111622] border-0 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {claimDraftRestored && (
                <div
                  className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C5D6FA] bg-[#E8EFFD] px-3 py-2 text-[11px] font-semibold text-[#102E99]"
                  role="status"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span className="rounded-full bg-[#1438B8] px-2 py-0.5 text-[10px] font-bold text-white">
                      Draft dipulihkan
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleClearClaimDraft}
                    className="inline-flex items-center gap-1 rounded-md border border-[#1438B8]/25 bg-white px-2 py-0.5 text-[11px] font-bold text-[#1438B8] hover:bg-[#F4F6FA] cursor-pointer"
                  >
                    <RotateCcw size={11} /> Hapus draft
                  </button>
                </div>
              )}

              {claimError && (
                <div className="cf-auth-error mb-4">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{claimError}</span>
                </div>
              )}

              <form onSubmit={handleClaim} className="space-y-4">
                <div>
                  <label className="cf-field-label">Bukti Kepemilikan *</label>
                  <textarea
                    required
                    value={claimData.ProofAnswer}
                    onChange={e => setClaimData(p => ({ ...p, ProofAnswer: e.target.value }))}
                    placeholder="Jelaskan bukti spesifik bahwa barang ini milik Anda..."
                    className="cf-textarea h-24 !resize-none"
                  />
                </div>
                <div>
                  <label className="cf-field-label">Deskripsi Ciri Khas *</label>
                  <textarea
                    required
                    value={claimData.OwnershipDescription}
                    onChange={e => setClaimData(p => ({ ...p, OwnershipDescription: e.target.value }))}
                    placeholder="Sebutkan stiker, isi, goresan, atau tanda pengenal khusus..."
                    className="cf-textarea h-20 !resize-none"
                  />
                </div>
                <div>
                  <label className="cf-field-label">Nomor Telepon / WhatsApp *</label>
                  <div className="cf-auth-input-wrap">
                    <Phone size={16} aria-hidden="true" />
                    <input
                      type="tel"
                      required
                      value={claimData.ContactPhone}
                      onChange={e => setClaimData(p => ({ ...p, ContactPhone: e.target.value }))}
                      placeholder="08xx-xxxx-xxxx"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={claimLoading}
                  className="cf-auth-submit"
                >
                  {claimLoading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                  Kirim Klaim
                </button>
              </form>
            </div>
          )}

          {/* Similar Reports Card */}
          {report.SimilarReports.length > 0 && (
            <div className="cf-sidebar-card">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles size={16} className="text-[#0D8A65]" />
                <h3 className="!m-0">
                  {report.Type === 'LOST' ? 'Temuan Serupa' : 'Laporan Hilang Serupa'}
                </h3>
              </div>
              <div className="space-y-2.5">
                {report.SimilarReports.map(s => (
                  <Link key={s.Id} to={`/reports/${s.Id}`} className="cf-similar-item">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-bold text-[#111622] line-clamp-1">{s.Title}</div>
                        {typeof s.MatchScore === 'number' && s.MatchScore > 0 && (
                          <span className="shrink-0 rounded-full bg-[#E8EFFD] px-2 py-0.5 text-[11px] font-extrabold text-[#1438B8]">
                            {s.MatchScore}% cocok
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#4B566B] mt-1 flex items-center gap-1">
                        <MapPin size={12} className="shrink-0 text-[#0D8A65]" />
                        <span className="truncate">{s.Location}</span>
                      </div>
                      {Array.isArray(s.MatchReasons) && s.MatchReasons.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {s.MatchReasons.slice(0, 3).map((reason) => (
                            <span
                              key={reason}
                              className="rounded-full bg-[#F1F4FA] border border-[#D5DCE8] px-2 py-0.5 text-[10.5px] font-semibold text-[#4B566B]"
                            >
                              {reason}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <ArrowUpRight size={16} className="shrink-0 text-[#647087]" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

export default ReportDetail;
