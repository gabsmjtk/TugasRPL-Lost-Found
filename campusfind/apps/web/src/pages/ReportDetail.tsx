import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { getImageUrl } from '../utils/imageUrl';
import { useAuth } from '../contexts/AuthContext';
import StatusBadge from '../components/StatusBadge';
import {
  MapPin, Calendar, Tag, User, ArrowLeft, CheckCircle2,
  Loader2, AlertCircle, FileText, X, Phone, Send,
  ShieldCheck, Sparkles, ArrowUpRight, Pencil, Palette, Award
} from 'lucide-react';

interface ReportDetailData {
  Id: string; Type: string; Status: string; Title: string;
  CategoryName: string; Location: string; EventAt: string;
  CreatedAt: string; UpdatedAt: string; Description: string;
  Brand?: string | null; Color?: string | null; ModeratorNote?: string | null;
  ReporterName: string; ReporterId: string; VerifiedAt?: string | null;
  Images: Array<{ Id: string; FileName: string; FilePath?: string; ImageUrl?: string; MimeType: string; SortOrder: number; }>;
  SimilarReports: Array<{ Id: string; Title: string; Type: string; Status: string; Location: string; CategoryName: string; }>;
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
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [claimSuccess, setClaimSuccess] = useState(false);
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
    setLoading(true);
    api.get(`/reports/${id}`)
      .then(r => setReport(r.data))
      .catch(() => setError('Laporan tidak ditemukan'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { navigate('/login'); return; }
    setClaimLoading(true);
    setClaimError('');
    try {
      await api.post(`/reports/${id}/claims`, claimData);
      setClaimSuccess(true);
      setShowClaimForm(false);
    } catch (err: any) {
      setClaimError(err.response?.data?.Message || 'Gagal mengirim klaim');
    } finally {
      setClaimLoading(false);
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
          <div className="cf-catalog-empty-icon !bg-[#FFF0EC] !text-[#C84332]">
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
  const canMarkFound = isOwner && report.Type === 'LOST' && report.Status === 'OPEN';

  return (
    <div className="cf-detail-page">
      <Link to="/reports" className="cf-back-link">
        <ArrowLeft size={15} /> Kembali ke Daftar Laporan
      </Link>

      {flashSuccess && (
        <div className="cf-flash-success mb-5" role="status" aria-live="polite">
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 size={18} className="shrink-0 text-[#2B501C]" aria-hidden="true" />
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
              <div className="cf-detail-gallery-stage !aspect-[16/7] text-[#8D9B90]">
                <div className="text-center">
                  <FileText className="mx-auto mb-2" size={42} strokeWidth={1.3} />
                  <span className="text-xs font-semibold uppercase tracking-wider">Tidak ada foto terlampir</span>
                </div>
                <span className={`cf-report-type ${report.Type === 'LOST' ? 'lost' : 'found'}`}>
                  {report.Type === 'LOST' ? 'Barang Hilang' : 'Barang Ditemukan'}
                </span>
              </div>
            </div>
          )}

          {/* Main Report Info Card */}
          <article className="cf-detail-card cf-detail-content">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wide ${
                  report.Type === 'LOST'
                    ? 'bg-[#FFF0EC] text-[#B84330] border border-[#F5C6BF]'
                    : 'bg-[#EEF6DC] text-[#2B501C] border border-[#D5E6B1]'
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

            <div className="pt-2 border-t border-[#152C27]/10">
              <h2 className="text-xs font-extrabold uppercase tracking-[0.1em] text-[#486E34] mt-5 mb-3">
                Deskripsi Barang
              </h2>
              <p className="text-[15px] text-[#35463E] leading-relaxed whitespace-pre-line m-0">
                {report.Description}
              </p>
            </div>

            {report.ModeratorNote && (
              <div className="mt-6 rounded-2xl bg-[#EEF6DC] border border-[#D5E6B1] p-4 flex items-start gap-3">
                <ShieldCheck size={18} className="text-[#2B501C] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#2B501C] mb-1">
                    Catatan Moderator Kampus
                  </div>
                  <p className="text-sm text-[#345424] m-0 leading-relaxed">{report.ModeratorNote}</p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[#7B8880] mt-7 pt-5 border-t border-[#152C27]/10">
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

            {canClaim && !claimSuccess && (
              <button
                type="button"
                onClick={() => { if (!user) { navigate('/login'); return; } setShowClaimForm(!showClaimForm); }}
                className="cf-button cf-button-dark w-full"
              >
                <Send size={16} /> Ajukan Klaim Kepemilikan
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
              <div className="rounded-xl bg-[#F6F5EF] border border-[#152C27]/10 p-4 text-center">
                <p className="text-sm text-[#5C6B63] m-0 leading-relaxed">
                  <Link to="/login" className="text-[#102820] font-extrabold underline decoration-[#D8FF69] decoration-2 underline-offset-4">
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
                <span className="flex-1 min-h-[42px] inline-flex items-center justify-center rounded-xl bg-[#F6F5EF] border border-[#152C27]/10 text-xs font-bold text-[#5C6B63]">
                  Laporan Anda
                </span>
              </div>
            )}

            {user && !isOwner && !canClaim && !claimSuccess && (
              <p className="text-xs text-[#7B8880] m-0 leading-relaxed">
                {report.Type === 'LOST'
                  ? 'Menemukan barang ini? Buat laporan barang ditemukan agar moderator dapat menghubungkan pemiliknya.'
                  : 'Klaim hanya tersedia untuk laporan barang ditemukan yang berstatus aktif.'}
              </p>
            )}
          </div>

          {/* Claim Form Drawer Card */}
          {showClaimForm && (
            <div className="cf-sidebar-card !border-[#102820]/25">
              <div className="flex items-center justify-between mb-4">
                <h3 className="!m-0">Form Klaim Kepemilikan</h3>
                <button
                  type="button"
                  onClick={() => setShowClaimForm(false)}
                  aria-label="Tutup form klaim"
                  className="w-8 h-8 rounded-full grid place-items-center bg-[#F6F5EF] text-[#5C6B63] hover:text-[#102820] border-0 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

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
                <Sparkles size={16} className="text-[#486E34]" />
                <h3 className="!m-0">
                  {report.Type === 'LOST' ? 'Temuan Serupa' : 'Laporan Hilang Serupa'}
                </h3>
              </div>
              <div className="space-y-2.5">
                {report.SimilarReports.map(s => (
                  <Link key={s.Id} to={`/reports/${s.Id}`} className="cf-similar-item">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#102820] line-clamp-1">{s.Title}</div>
                      <div className="text-xs text-[#5C6B63] mt-1 flex items-center gap-1">
                        <MapPin size={12} className="shrink-0 text-[#486E34]" />
                        <span className="truncate">{s.Location}</span>
                      </div>
                    </div>
                    <ArrowUpRight size={16} className="shrink-0 text-[#7B8880]" />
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
