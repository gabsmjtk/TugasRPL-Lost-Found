import React from 'react';
import StatusBadge from './StatusBadge';
import ReportMedia from './ReportMedia';
import { getImageUrl } from '../utils/imageUrl';
import {
  X,
  Loader2,
  AlertCircle,
  MapPin,
  Calendar,
  Tag,
  User,
  Phone,
  ShieldCheck,
  Handshake,
  Clock,
  FileText,
  History,
  Award,
  Palette,
} from 'lucide-react';

export interface AdminFindingSubmission {
  Id: string;
  ReportId: string;
  ReportTitle?: string;
  FinderId: string;
  FinderName: string;
  FinderEmail?: string;
  FoundAt: string;
  FoundLocation: string;
  ItemCondition: string;
  Description: string;
  ContactPhone: string;
  ImageUrl?: string | null;
  Status: string;
  DeciderName?: string | null;
  DecidedAt?: string | null;
  DecisionNote?: string | null;
  CreatedAt: string;
  Handover?: AdminHandoverDetail | null;
}

export interface AdminReportDetailData {
  Id: string;
  Type: string;
  Status: string;
  Title: string;
  CategoryName: string;
  Location: string;
  EventAt: string;
  CreatedAt: string;
  UpdatedAt: string;
  ReporterName: string;
  ReporterEmail: string;
  ReporterStudentNumber?: string | null;
  Brand?: string | null;
  Color?: string | null;
  Description: string;
  ModeratorNote?: string | null;
  VerifiedAt?: string | null;
  VerifierName?: string | null;
  ImageUrl?: string;
  Images?: Array<{
    Id: string;
    FileName: string;
    ImageUrl?: string;
    SortOrder?: number;
  }>;
  ClaimsCount?: number;
  HandoversCount?: number;
  FindingsCount?: number;
  Findings?: AdminFindingSubmission[];
}

export interface AdminHandoverDetail {
  Id: string;
  AdminName: string;
  RecipientName: string;
  HandoverLocation: string;
  HandedOverAt: string;
  Note?: string | null;
}

export interface AdminClaimAttemptItem {
  Id: string;
  AttemptNumber: number;
  Status: string;
  ProofAnswer: string;
  OwnershipDescription: string;
  ContactPhone: string;
  DecisionNote?: string | null;
  DeciderName?: string | null;
  DecidedAt?: string | null;
  CreatedAt: string;
  Handover?: AdminHandoverDetail | null;
  Handovers?: AdminHandoverDetail[];
}

export interface AdminClaimDetailData {
  Id: string;
  ReportId: string;
  ReportTitle: string;
  ReportType?: string | null;
  ReportStatus?: string | null;
  ReportLocation?: string;
  ReportCategoryName?: string;
  ReportImages?: Array<{
    Id: string;
    FileName: string;
    ImageUrl?: string;
  }>;
  ClaimantId: string;
  ClaimantName: string;
  ClaimantEmail?: string;
  ClaimantStudentNumber?: string | null;
  ContactPhone: string;
  ProofAnswer: string;
  OwnershipDescription: string;
  Status: string;
  DecisionNote?: string | null;
  DeciderName?: string | null;
  DecidedAt?: string | null;
  CreatedAt: string;
  UpdatedAt: string;
  Handover?: AdminHandoverDetail | null;
  Handovers?: AdminHandoverDetail[];
  ClaimHistory?: AdminClaimAttemptItem[];
}

const formatDateTime = (iso?: string | null) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getDecisionLabel = (status: string) => {
  if (status === 'APPROVED' || status === 'COMPLETED') return 'Disetujui';
  if (status === 'REJECTED') return 'Ditolak';
  if (status === 'CANCELLED') return 'Dibatalkan oleh Pemohon';
  return 'Menunggu Keputusan';
};

interface AdminReportDetailModalProps {
  open: boolean;
  loading: boolean;
  error: string;
  report: AdminReportDetailData | null;
  onClose: () => void;
  onDecideFinding?: (finding: AdminFindingSubmission) => void;
  onHandoverFinding?: (finding: AdminFindingSubmission) => void;
}

export const AdminReportDetailModal: React.FC<AdminReportDetailModalProps> = ({
  open,
  loading,
  error,
  report,
  onClose,
  onDecideFinding,
  onHandoverFinding,
}) => {
  if (!open) return null;

  const images =
    report?.Images && report.Images.length > 0
      ? report.Images
      : report?.ImageUrl
        ? [{ Id: 'single', FileName: report.ImageUrl, ImageUrl: report.ImageUrl }]
        : [];

  return (
    <div
      className="cf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Detail Laporan Admin"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cf-modal !max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="cf-modal-head">
          <div className="min-w-0">
            <span className="cf-kicker">Detail Laporan</span>
            <h3>{report?.Title || 'Memuat Detail Laporan'}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cf-modal-close"
            aria-label="Tutup detail laporan"
          >
            <X size={17} />
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-sm text-[#4B566B]">
            <Loader2 size={24} className="animate-spin text-[#111622]" />
            <span>Memuat informasi lengkap laporan...</span>
          </div>
        ) : error ? (
          <div className="cf-auth-error">
            <AlertCircle size={17} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        ) : report ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[11px] font-extrabold uppercase px-2.5 py-1 rounded-full border ${
                  report.Type === 'LOST'
                    ? 'bg-[#FFF1EC] text-[#E84E1B] border-[#F9CFC0]'
                    : 'bg-[#E8EFFD] text-[#1438B8] border-[#C5D6FA]'
                }`}
              >
                {report.Type === 'LOST' ? 'Barang Hilang' : 'Barang Ditemukan'}
              </span>
              <StatusBadge status={report.Status} size="sm" />
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4B566B] px-2.5 py-0.5 rounded-full bg-[#F4F6FA] border border-[#D5DCE8]">
                <Tag size={12} /> {report.CategoryName}
              </span>
            </div>

            {images.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {images.map((img, idx) => (
                  <div
                    key={img.Id || idx}
                    className="aspect-[4/3] rounded-xl overflow-hidden border border-[#D5DCE8] bg-[#F4F6FA]"
                  >
                    <img
                      src={getImageUrl(img.ImageUrl || img.FileName)}
                      alt={`Foto laporan ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-dashed border-[#B9C5D9] bg-[#F4F6FA] p-3.5">
                <div className="w-full sm:w-44 aspect-[4/3] rounded-lg overflow-hidden border border-[#D5DCE8] shrink-0">
                  <ReportMedia
                    imageUrl={null}
                    title={report.Title}
                    categoryName={report.CategoryName}
                    description={report.Description}
                    brand={report.Brand}
                    variant="card"
                  />
                </div>
                <div className="text-xs leading-relaxed text-[#4B566B]">
                  <strong className="block text-[#111622] mb-1">Belum ada foto asli terlampir</strong>
                  Gambar di samping adalah ilustrasi visual berdasarkan jenis/kategori barang dan bukan foto bukti dari pelapor.
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#F4F6FA] border border-[#D5DCE8] p-3.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#647087] flex items-center gap-1">
                  <MapPin size={11} /> Lokasi Kejadian
                </div>
                <div className="mt-1 font-bold text-[#111622]">{report.Location}</div>
              </div>
              <div className="rounded-xl bg-[#F4F6FA] border border-[#D5DCE8] p-3.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#647087] flex items-center gap-1">
                  <Calendar size={11} /> Tanggal Dibuat
                </div>
                <div className="mt-1 font-bold text-[#111622]">
                  {formatDateTime(report.CreatedAt)}
                </div>
              </div>
              <div className="rounded-xl bg-[#F4F6FA] border border-[#D5DCE8] p-3.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#647087] flex items-center gap-1">
                  <User size={11} /> Pemilik Laporan
                </div>
                <div className="mt-1 font-bold text-[#111622]">{report.ReporterName}</div>
                <div className="text-[#4B566B]">{report.ReporterEmail}</div>
                {report.ReporterStudentNumber && (
                  <div className="text-[#647087]">NIM: {report.ReporterStudentNumber}</div>
                )}
              </div>
              <div className="rounded-xl bg-[#F4F6FA] border border-[#D5DCE8] p-3.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#647087] flex items-center gap-1">
                  <Clock size={11} /> Waktu Kejadian
                </div>
                <div className="mt-1 font-bold text-[#111622]">
                  {formatDateTime(report.EventAt)}
                </div>
              </div>
              {report.Brand && (
                <div className="rounded-xl bg-[#F4F6FA] border border-[#D5DCE8] p-3.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#647087] flex items-center gap-1">
                    <Award size={11} /> Merek
                  </div>
                  <div className="mt-1 font-bold text-[#111622]">{report.Brand}</div>
                </div>
              )}
              {report.Color && (
                <div className="rounded-xl bg-[#F4F6FA] border border-[#D5DCE8] p-3.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#647087] flex items-center gap-1">
                    <Palette size={11} /> Warna
                  </div>
                  <div className="mt-1 font-bold text-[#111622]">{report.Color}</div>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[#F4F6FA] border border-[#D5DCE8] p-4">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#647087] flex items-center gap-1 mb-1.5">
                <FileText size={11} /> Deskripsi Lengkap
              </div>
              <p className="m-0 text-sm text-[#111622] leading-relaxed whitespace-pre-line">
                {report.Description}
              </p>
            </div>

            {(report.ModeratorNote || report.VerifierName) && (
              <div className="rounded-xl bg-[#E8EFFD]/80 border border-[#C5D6FA] p-4 text-xs space-y-1">
                <div className="font-extrabold uppercase tracking-wider text-[#1438B8] text-[10px]">
                  Catatan Moderasi
                </div>
                {report.VerifierName && (
                  <div className="text-[#1438B8]">
                    Diverifikasi oleh <strong>{report.VerifierName}</strong>
                    {report.VerifiedAt ? ` · ${formatDateTime(report.VerifiedAt)}` : ''}
                  </div>
                )}
                {report.ModeratorNote && (
                  <p className="m-0 text-[#1438B8] leading-relaxed">{report.ModeratorNote}</p>
                )}
              </div>
            )}

            {/* Subbagian Pengajuan Temuan (untuk laporan LOST atau bila terdapat temuan) */}
            {(report.Type === 'LOST' || (report.Findings && report.Findings.length > 0)) && (
              <section
                aria-label="Pengajuan Temuan"
                className="rounded-2xl bg-[#F4F6FA] border border-[#D5DCE8] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="m-0 text-xs font-extrabold uppercase tracking-wider text-[#111622] flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-[#1438B8]" /> Pengajuan Temuan (
                    {report.Findings?.length ?? 0})
                  </h4>
                </div>

                {!report.Findings || report.Findings.length === 0 ? (
                  <p className="m-0 text-xs text-[#647087]">
                    Belum ada pengajuan informasi penemuan untuk laporan ini.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {report.Findings.map((finding) => (
                      <div
                        key={finding.Id}
                        className="rounded-xl bg-white border border-[#D5DCE8] p-3.5 text-xs space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <strong className="text-[#111622]">{finding.FinderName}</strong>
                            <span className="text-[#647087] ml-2">
                              <Phone size={11} className="inline mr-0.5" />
                              {finding.ContactPhone}
                            </span>
                          </div>
                          <StatusBadge status={finding.Status} size="sm" />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#4B566B]">
                          <div>
                            <span className="text-[#647087] block">Lokasi Ditemukan</span>
                            <strong className="text-[#111622]">{finding.FoundLocation}</strong>
                          </div>
                          <div>
                            <span className="text-[#647087] block">Waktu Ditemukan</span>
                            <strong className="text-[#111622]">
                              {formatDateTime(finding.FoundAt)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[#647087] block">Kondisi Barang</span>
                            <strong className="text-[#111622]">{finding.ItemCondition}</strong>
                          </div>
                          <div>
                            <span className="text-[#647087] block">Waktu Pengajuan</span>
                            <strong className="text-[#111622]">
                              {formatDateTime(finding.CreatedAt)}
                            </strong>
                          </div>
                        </div>

                        <p className="m-0 text-[#111622] leading-relaxed">
                          <strong>Deskripsi:</strong> {finding.Description}
                        </p>

                        {finding.ImageUrl && (
                          <div className="w-36 aspect-[4/3] rounded-lg overflow-hidden border border-[#D5DCE8] bg-[#F4F6FA]">
                            <img
                              src={getImageUrl(finding.ImageUrl)}
                              alt={`Foto bukti temuan oleh ${finding.FinderName}`}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}

                        {finding.DecisionNote && (
                          <div className="rounded-lg bg-[#F4F6FA] border border-[#D5DCE8] px-3 py-2 text-[#4B566B]">
                            <strong>
                              Keputusan{finding.DeciderName ? ` (${finding.DeciderName})` : ''}:
                            </strong>{' '}
                            {finding.DecisionNote}
                            {finding.DecidedAt ? ` · ${formatDateTime(finding.DecidedAt)}` : ''}
                          </div>
                        )}

                        {finding.Handover && (
                          <div className="rounded-lg bg-[#E8EFFD] border border-[#C5D6FA] px-3 py-2 text-[#1438B8]">
                            <strong>Serah Terima:</strong> {finding.Handover.RecipientName} di{' '}
                            {finding.Handover.HandoverLocation} (
                            {formatDateTime(finding.Handover.HandedOverAt)})
                            {finding.Handover.AdminName
                              ? ` · Admin: ${finding.Handover.AdminName}`
                              : ''}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2 pt-1">
                          {finding.Status === 'PENDING' && onDecideFinding && (
                            <button
                              type="button"
                              onClick={() => onDecideFinding(finding)}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#C93D10] text-white hover:bg-[#B1330B] border-0 cursor-pointer transition-colors"
                            >
                              Proses Pengajuan
                            </button>
                          )}
                          {finding.Status === 'APPROVED' && onHandoverFinding && (
                            <button
                              type="button"
                              onClick={() => onHandoverFinding(finding)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#1438B8] text-white hover:bg-[#0E288A] border-0 cursor-pointer transition-colors"
                            >
                              <Handshake size={13} /> Catat Serah Terima
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="cf-button cf-button-dark !min-h-[42px] !px-6"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

interface AdminClaimDetailModalProps {
  open: boolean;
  loading: boolean;
  error: string;
  claim: AdminClaimDetailData | null;
  onClose: () => void;
}

export const AdminClaimDetailModal: React.FC<AdminClaimDetailModalProps> = ({
  open,
  loading,
  error,
  claim,
  onClose,
}) => {
  if (!open) return null;

  const history = claim?.ClaimHistory && claim.ClaimHistory.length > 0 ? claim.ClaimHistory : [];
  const latestHandover = claim?.Handover ?? claim?.Handovers?.[0] ?? null;

  return (
    <div
      className="cf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Detail Riwayat Klaim"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cf-modal !max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="cf-modal-head">
          <div className="min-w-0">
            <span className="cf-kicker !text-[#E84E1B]">Detail &amp; Riwayat Klaim</span>
            <h3>{claim?.ReportTitle || 'Memuat Detail Klaim'}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cf-modal-close"
            aria-label="Tutup detail klaim"
          >
            <X size={17} />
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-sm text-[#4B566B]">
            <Loader2 size={24} className="animate-spin text-[#111622]" />
            <span>Memuat detail dan riwayat klaim...</span>
          </div>
        ) : error ? (
          <div className="cf-auth-error">
            <AlertCircle size={17} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        ) : claim ? (
          <div className="space-y-5">
            {/* 1. Informasi Pemohon */}
            <section className="rounded-2xl bg-[#F4F6FA] border border-[#D5DCE8] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="m-0 text-xs font-extrabold uppercase tracking-wider text-[#111622] flex items-center gap-1.5">
                  <User size={14} className="text-[#0D8A65]" /> Informasi Pemohon
                </h4>
                <StatusBadge status={claim.Status} size="sm" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[#647087] block">Nama Pemohon</span>
                  <strong className="text-[#111622]">{claim.ClaimantName}</strong>
                  {claim.ClaimantEmail && (
                    <span className="block text-[#4B566B]">{claim.ClaimantEmail}</span>
                  )}
                </div>
                <div>
                  <span className="text-[#647087] block">Nomor Kontak</span>
                  <strong className="text-[#111622] inline-flex items-center gap-1">
                    <Phone size={12} /> {claim.ContactPhone}
                  </strong>
                </div>
                <div>
                  <span className="text-[#647087] block">Judul Barang yang Diklaim</span>
                  <strong className="text-[#111622]">{claim.ReportTitle}</strong>
                </div>
                <div>
                  <span className="text-[#647087] block">Tanggal Pengajuan</span>
                  <strong className="text-[#111622]">{formatDateTime(claim.CreatedAt)}</strong>
                </div>
              </div>
            </section>

            {/* 2. Bukti Kepemilikan */}
            <section className="rounded-2xl bg-white border border-[#D5DCE8] p-4 space-y-3">
              <h4 className="m-0 text-xs font-extrabold uppercase tracking-wider text-[#111622] flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-[#0D8A65]" /> Bukti Kepemilikan
              </h4>
              <div className="space-y-2.5 text-xs">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#647087] block">
                    Jawaban Bukti Kepemilikan
                  </span>
                  <p className="m-0 mt-1 text-[#111622] leading-relaxed">{claim.ProofAnswer}</p>
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#647087] block">
                    Deskripsi Barang
                  </span>
                  <p className="m-0 mt-1 text-[#111622] leading-relaxed">
                    {claim.OwnershipDescription}
                  </p>
                </div>
                {claim.ReportImages && claim.ReportImages.length > 0 ? (
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#647087] block mb-2">
                      Foto Laporan Terkait
                    </span>
                    <div className="grid grid-cols-3 gap-2.5">
                      {claim.ReportImages.map((img, idx) => (
                        <div
                          key={img.Id || idx}
                          className="aspect-[4/3] rounded-xl overflow-hidden border border-[#D5DCE8] bg-[#F4F6FA]"
                        >
                          <img
                            src={getImageUrl(img.ImageUrl || img.FileName)}
                            alt={`Foto bukti ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#647087] block mb-2">
                      Visual Laporan Terkait (Ilustrasi)
                    </span>
                    <div className="w-40 aspect-[4/3] rounded-xl overflow-hidden border border-[#D5DCE8] bg-[#F4F6FA]">
                      <ReportMedia
                        imageUrl={null}
                        title={claim.ReportTitle}
                        categoryName={claim.ReportCategoryName}
                        variant="card"
                      />
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 3. Riwayat Keputusan */}
            <section className="rounded-2xl bg-white border border-[#D5DCE8] p-4 space-y-3">
              <h4 className="m-0 text-xs font-extrabold uppercase tracking-wider text-[#111622] flex items-center gap-1.5">
                <FileText size={14} className="text-[#E84E1B]" /> Riwayat Keputusan
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[#647087] block">Keputusan Administrator</span>
                  <strong className="text-[#111622]">{getDecisionLabel(claim.Status)}</strong>
                </div>
                <div>
                  <span className="text-[#647087] block">Diputuskan Oleh</span>
                  <strong className="text-[#111622]">{claim.DeciderName || '—'}</strong>
                </div>
                <div>
                  <span className="text-[#647087] block">Tanggal Keputusan</span>
                  <strong className="text-[#111622]">{formatDateTime(claim.DecidedAt)}</strong>
                </div>
                <div>
                  <span className="text-[#647087] block">Alasan / Catatan Keputusan</span>
                  <strong className="text-[#111622]">{claim.DecisionNote || '—'}</strong>
                </div>
              </div>
            </section>

            {/* 4. Riwayat Serah Terima */}
            <section className="rounded-2xl bg-white border border-[#D5DCE8] p-4 space-y-3">
              <h4 className="m-0 text-xs font-extrabold uppercase tracking-wider text-[#111622] flex items-center gap-1.5">
                <Handshake size={14} className="text-[#1438B8]" /> Riwayat Serah Terima
              </h4>
              {latestHandover ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[#647087] block">Nama Penerima</span>
                    <strong className="text-[#111622]">{latestHandover.RecipientName}</strong>
                  </div>
                  <div>
                    <span className="text-[#647087] block">Lokasi Serah Terima</span>
                    <strong className="text-[#111622]">{latestHandover.HandoverLocation}</strong>
                  </div>
                  <div>
                    <span className="text-[#647087] block">Tanggal Serah Terima</span>
                    <strong className="text-[#111622]">
                      {formatDateTime(latestHandover.HandedOverAt)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#647087] block">Dicatat Oleh Administrator</span>
                    <strong className="text-[#111622]">{latestHandover.AdminName || '—'}</strong>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[#647087] block">Catatan Serah Terima</span>
                    <strong className="text-[#111622]">{latestHandover.Note || '—'}</strong>
                  </div>
                </div>
              ) : (
                <p className="m-0 text-xs text-[#647087]">
                  Belum ada pencatatan serah terima untuk klaim ini.
                </p>
              )}
            </section>

            {/* 5. Riwayat Pengajuan Ulang (Seluruh Percobaan Klaim) */}
            {history.length > 0 && (
              <section className="rounded-2xl bg-[#F4F6FA] border border-[#D5DCE8] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="m-0 text-xs font-extrabold uppercase tracking-wider text-[#111622] flex items-center gap-1.5">
                    <History size={14} className="text-[#111622]" /> Riwayat Percobaan Klaim (
                    {history.length})
                  </h4>
                  {history.length > 1 && (
                    <span className="text-[11px] font-bold text-[#1438B8] bg-[#E8EFFD] px-2.5 py-0.5 rounded-full">
                      Pengajuan Ulang
                    </span>
                  )}
                </div>
                <ol className="list-none m-0 p-0 space-y-2.5">
                  {history.map((attempt) => {
                    const attemptHandover = attempt.Handover ?? attempt.Handovers?.[0] ?? null;
                    const isCurrent = attempt.Id === claim.Id;
                    return (
                      <li
                        key={attempt.Id}
                        className={`rounded-xl bg-white border p-3.5 text-xs space-y-1.5 ${
                          isCurrent ? 'border-[#1438B8]/40 shadow-sm' : 'border-[#D5DCE8]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-[#111622]">
                              Percobaan #{attempt.AttemptNumber}
                            </span>
                            {isCurrent && (
                              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#1438B8] text-white">
                                Sedang dilihat
                              </span>
                            )}
                          </div>
                          <StatusBadge status={attempt.Status} size="sm" />
                        </div>
                        <div className="text-[#647087]">
                          Diajukan: {formatDateTime(attempt.CreatedAt)}
                        </div>
                        <div className="text-[#111622]">
                          <strong>Bukti:</strong> {attempt.ProofAnswer}
                        </div>
                        {attempt.DecisionNote && (
                          <div className="text-[#4B566B]">
                            <strong>Keputusan{attempt.DeciderName ? ` (${attempt.DeciderName})` : ''}:</strong>{' '}
                            {attempt.DecisionNote}
                            {attempt.DecidedAt ? ` · ${formatDateTime(attempt.DecidedAt)}` : ''}
                          </div>
                        )}
                        {attemptHandover && (
                          <div className="text-[#1438B8]">
                            <strong>Serah Terima:</strong> {attemptHandover.RecipientName} di{' '}
                            {attemptHandover.HandoverLocation} (
                            {formatDateTime(attemptHandover.HandedOverAt)})
                            {attemptHandover.AdminName ? ` · Admin: ${attemptHandover.AdminName}` : ''}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="cf-button cf-button-dark !min-h-[42px] !px-6"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
