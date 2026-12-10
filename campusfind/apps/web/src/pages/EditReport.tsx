import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { validateImageFile } from '../utils/fileValidation';
import { getImageUrl } from '../utils/imageUrl';
import CampusRadarCanvas from '../components/CampusRadarCanvas';
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  Save,
  Upload,
  X,
  Image as ImageIcon,
  CheckCircle2,
  Info,
  Trash2,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';

interface Category {
  Id: string;
  Name: string;
}

interface ExistingReportImage {
  Id: string;
  FileName: string;
  FilePath?: string;
  ImageUrl?: string;
  SortOrder?: number;
}

interface PendingNewImage {
  file: File;
  previewUrl: string;
}

const MAX_REPORT_IMAGES = 3;

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const EditReport: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewsRef = useRef<string[]>([]);
  const submittingRef = useRef(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [existingImages, setExistingImages] = useState<ExistingReportImage[]>([]);
  const [markedForRemovalIds, setMarkedForRemovalIds] = useState<string[]>([]);
  const [newImages, setNewImages] = useState<PendingNewImage[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [showRemovalConfirm, setShowRemovalConfirm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    Title: '',
    CategoryId: '',
    Brand: '',
    Color: '',
    Description: '',
    Location: '',
    EventAt: '',
  });

  useEffect(() => {
    previewsRef.current = newImages.map((item) => item.previewUrl);
  }, [newImages]);

  useEffect(() => {
    return () => {
      if (typeof URL.revokeObjectURL === 'function') {
        previewsRef.current.forEach((url) => URL.revokeObjectURL(url));
      }
    };
  }, []);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError('');

    Promise.all([
      api.get('/categories'),
      api.get(`/reports/${id}`),
    ])
      .then(([catRes, repRes]) => {
        setCategories(catRes.data);
        const report = repRes.data;

        if (user && report.ReporterId !== user.Id) {
          setError('Anda tidak memiliki izin untuk mengedit laporan ini.');
          return;
        }

        if (!['PENDING', 'OPEN'].includes(report.Status)) {
          setError('Laporan tidak dapat diedit pada status ini.');
          return;
        }

        const formattedDate = report.EventAt
          ? new Date(report.EventAt).toISOString().slice(0, 16)
          : '';

        setForm({
          Title: report.Title || '',
          CategoryId: report.CategoryId || '',
          Brand: report.Brand || '',
          Color: report.Color || '',
          Description: report.Description || '',
          Location: report.Location || '',
          EventAt: formattedDate,
        });

        const images: ExistingReportImage[] = Array.isArray(report.Images)
          ? report.Images
          : report.ImageUrl
            ? [{ Id: 'legacy-image-0', FileName: report.ImageUrl, ImageUrl: report.ImageUrl }]
            : [];
        setExistingImages(images);
        setMarkedForRemovalIds([]);
      })
      .catch((err) => {
        setError(err.response?.data?.Message || 'Gagal memuat data laporan');
      })
      .finally(() => setLoading(false));
  }, [id, user]);

  const keptExistingCount = existingImages.filter(
    (img) => !markedForRemovalIds.includes(img.Id)
  ).length;
  const totalImages = keptExistingCount + newImages.length;
  const remainingSlots = Math.max(0, MAX_REPORT_IMAGES - totalImages);

  const markExistingForRemoval = (imageId: string) => {
    setPhotoError('');
    setMarkedForRemovalIds((prev) => (prev.includes(imageId) ? prev : [...prev, imageId]));
  };

  const undoExistingRemoval = (imageId: string) => {
    setPhotoError('');
    if (keptExistingCount + newImages.length >= MAX_REPORT_IMAGES) {
      setPhotoError(
        'Batas maksimum 3 foto per laporan telah tercapai. Batalkan salah satu foto baru terlebih dahulu untuk mengembalikan foto ini.'
      );
      return;
    }
    setMarkedForRemovalIds((prev) => prev.filter((item) => item !== imageId));
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
  };

  const addSelectedFiles = (fileList: File[]) => {
    setPhotoError('');
    if (fileList.length === 0) return;

    if (remainingSlots <= 0) {
      setPhotoError('Batas maksimum 3 foto per laporan telah tercapai.');
      return;
    }

    const validFiles: File[] = [];
    for (const file of fileList) {
      const check = validateImageFile(file);
      if (!check.valid) {
        setPhotoError(check.error || 'File tidak valid.');
        return;
      }
      validFiles.push(file);
    }

    if (validFiles.length > remainingSlots) {
      setPhotoError(
        `Maksimal 3 foto per laporan. Hanya ${remainingSlots} slot foto yang tersisa.`
      );
    }

    const accepted = validFiles.slice(0, remainingSlots).map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    if (accepted.length > 0) {
      setNewImages((prev) => [...prev, ...accepted]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    addSelectedFiles(files);
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (remainingSlots > 0 && !submitting) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (remainingSlots <= 0 || submitting) {
      setPhotoError('Batas maksimum 3 foto per laporan telah tercapai.');
      return;
    }
    const dropped = Array.from(e.dataTransfer.files || []);
    addSelectedFiles(dropped);
  };

  const removeNewImage = (index: number) => {
    setPhotoError('');
    setNewImages((prev) => {
      const target = prev[index];
      if (target && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const performSubmit = async () => {
    if (!id) return;
    if (submittingRef.current) return;
    if (totalImages > MAX_REPORT_IMAGES) {
      setPhotoError('Maksimal 3 foto per laporan.');
      return;
    }

    submittingRef.current = true;
    setShowRemovalConfirm(false);
    setSubmitting(true);
    setError('');
    setPhotoError('');

    try {
      const eventAtIso = form.EventAt ? new Date(form.EventAt).toISOString() : undefined;

      if (newImages.length > 0) {
        const formData = new FormData();
        formData.append('Title', form.Title);
        formData.append('CategoryId', form.CategoryId);
        formData.append('Brand', form.Brand);
        formData.append('Color', form.Color);
        formData.append('Description', form.Description);
        formData.append('Location', form.Location);
        if (eventAtIso) formData.append('EventAt', eventAtIso);
        if (markedForRemovalIds.length > 0) {
          formData.append('RemoveImageIds', JSON.stringify(markedForRemovalIds));
        }
        newImages.forEach((item) => formData.append('images', item.file));

        await api.put(`/reports/${id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        const payload: Record<string, unknown> = {
          ...form,
          EventAt: eventAtIso,
        };
        if (markedForRemovalIds.length > 0) {
          payload.RemoveImageIds = markedForRemovalIds;
        }
        await api.put(`/reports/${id}`, payload);
      }

      try {
        const successMsg =
          newImages.length > 0 || markedForRemovalIds.length > 0
            ? 'Perubahan laporan dan dokumentasi foto berhasil disimpan.'
            : 'Perubahan laporan berhasil disimpan.';
        sessionStorage.setItem('campusfind_flash_success', successMsg);
      } catch {
        // Ignore sessionStorage restrictions
      }

      navigate(`/reports/${id}`);
    } catch (err: any) {
      submittingRef.current = false;
      setError(err.response?.data?.Message || 'Gagal memperbarui laporan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    if (totalImages > MAX_REPORT_IMAGES) {
      setPhotoError('Maksimal 3 foto per laporan.');
      return;
    }
    if (markedForRemovalIds.length > 0) {
      setShowRemovalConfirm(true);
      return;
    }
    await performSubmit();
  };

  if (loading) {
    return (
      <div className="cf-form-page" aria-label="Memuat data laporan">
        <div className="cf-skeleton-box h-9 w-48 rounded-full mb-5" />
        <div className="cf-skeleton-box h-36 rounded-3xl mb-6" />
        <div className="cf-skeleton-card p-8 space-y-5">
          <div className="cf-skeleton-box h-12 rounded-xl" />
          <div className="cf-skeleton-box h-12 rounded-xl" />
          <div className="cf-skeleton-box h-28 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="cf-form-page">
      <Link to={`/reports/${id}`} className="cf-back-link">
        <ArrowLeft size={15} /> Kembali ke Detail Laporan
      </Link>

      <header className="cf-form-banner">
        <CampusRadarCanvas variant="banner" />
        <div className="cf-eyebrow">
          <span className="cf-eyebrow-dot" />
          Perbarui Informasi
        </div>
        <h1>Edit Laporan</h1>
        <p>Perbarui informasi laporan barang Anda agar detail lokasi, ciri, dan waktu tetap akurat.</p>
      </header>

      <div className="cf-form-card">
        {error && (
          <div className="cf-auth-error mb-6" role="alert">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="cf-form-section space-y-5">
            <h2 className="cf-form-section-title">01 · Detail Barang</h2>

            <div>
              <label htmlFor="edit-title" className="cf-field-label">Judul Laporan *</label>
              <input
                id="edit-title"
                type="text"
                name="Title"
                required
                value={form.Title}
                onChange={handleChange}
                className="cf-input"
              />
            </div>

            <div>
              <label htmlFor="edit-category" className="cf-field-label">Kategori *</label>
              <select
                id="edit-category"
                name="CategoryId"
                required
                value={form.CategoryId}
                onChange={handleChange}
                className="cf-select"
              >
                <option value="">Pilih Kategori</option>
                {categories.map((c) => (
                  <option key={c.Id} value={c.Id}>
                    {c.Name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-brand" className="cf-field-label">Merek (Opsional)</label>
                <input
                  id="edit-brand"
                  type="text"
                  name="Brand"
                  value={form.Brand}
                  onChange={handleChange}
                  className="cf-input"
                />
              </div>
              <div>
                <label htmlFor="edit-color" className="cf-field-label">Warna (Opsional)</label>
                <input
                  id="edit-color"
                  type="text"
                  name="Color"
                  value={form.Color}
                  onChange={handleChange}
                  className="cf-input"
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-description" className="cf-field-label">Deskripsi *</label>
              <textarea
                id="edit-description"
                name="Description"
                required
                rows={4}
                value={form.Description}
                onChange={handleChange}
                className="cf-textarea"
              />
            </div>
          </div>

          <div className="cf-form-section">
            <h2 className="cf-form-section-title">02 · Lokasi &amp; Waktu Kejadian</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-location" className="cf-field-label">Lokasi Kejadian *</label>
                <input
                  id="edit-location"
                  type="text"
                  name="Location"
                  required
                  value={form.Location}
                  onChange={handleChange}
                  className="cf-input"
                />
              </div>
              <div>
                <label htmlFor="edit-eventat" className="cf-field-label">Waktu Kejadian *</label>
                <input
                  id="edit-eventat"
                  type="datetime-local"
                  name="EventAt"
                  required
                  value={form.EventAt}
                  onChange={handleChange}
                  className="cf-input"
                />
              </div>
            </div>
          </div>

          <div className="cf-form-section space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="cf-form-section-title !mb-0">03 · Dokumentasi Foto</h2>
              <div className="flex flex-wrap items-center gap-2">
                {markedForRemovalIds.length > 0 && (
                  <span className="cf-photo-removal-count-badge">
                    {markedForRemovalIds.length} akan dihapus
                  </span>
                )}
                <span className="cf-photo-count-badge" aria-live="polite">
                  {totalImages}/{MAX_REPORT_IMAGES} foto
                </span>
              </div>
            </div>

            {/* A. Foto saat ini */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#111622] m-0">Foto saat ini</h3>
                <span className="text-xs font-medium text-[#4B566B]">
                  Foto yang ditandai akan dihapus setelah Anda menyimpan perubahan
                </span>
              </div>

              {existingImages.length > 0 ? (
                <div className="cf-photo-existing-grid">
                  {existingImages.map((img, idx) => {
                    const isMarked = markedForRemovalIds.includes(img.Id);
                    return (
                      <div
                        key={img.Id || idx}
                        className={`cf-photo-existing-card${isMarked ? ' is-marked-removal' : ''}`}
                      >
                        <img
                          src={getImageUrl(img.ImageUrl || img.FileName)}
                          alt={`Foto laporan ${idx + 1}`}
                        />

                        {isMarked ? (
                          <div className="cf-photo-remove-overlay">
                            <span className="cf-photo-remove-badge">Akan Dihapus</span>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => undoExistingRemoval(img.Id)}
                              aria-label={`Batalkan hapus foto ${idx + 1}`}
                              className="cf-photo-undo-btn"
                            >
                              <RotateCcw size={12} />
                              Batalkan
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="cf-photo-saved-tag">
                              <CheckCircle2 size={11} /> Foto Tersimpan
                            </span>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => markExistingForRemoval(img.Id)}
                              title="Hapus foto"
                              aria-label={`Hapus foto ${idx + 1}`}
                              className="cf-photo-delete-btn"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="cf-photo-empty-note">
                  <ImageIcon size={16} className="shrink-0 text-[#647087]" />
                  <span>Belum ada foto pada laporan ini.</span>
                </div>
              )}
            </div>

            {/* B. Tambah foto baru */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#111622] m-0">Tambah foto baru</h3>
                <span className="text-xs font-semibold text-[#4B566B]">
                  {remainingSlots > 0
                    ? `Sisa ${remainingSlots} slot foto`
                    : 'Batas maksimum 3 foto tercapai'}
                </span>
              </div>

              {photoError && (
                <div className="cf-auth-error" role="alert">
                  <AlertCircle size={17} className="shrink-0 mt-0.5" />
                  <span>{photoError}</span>
                </div>
              )}

              {remainingSlots === 0 ? (
                <div className="cf-photo-limit-note" role="status">
                  <Info size={16} className="shrink-0 mt-0.5" />
                  <span>
                    Batas maksimum 3 foto per laporan telah tercapai. Hapus foto lama atau batalkan
                    foto baru jika ingin mengganti foto.
                  </span>
                </div>
              ) : null}

              <div
                onDragOver={handleDragOver}
                onDragEnter={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`cf-dropzone${isDragging ? ' is-dragging' : ''}${
                  remainingSlots === 0 || submitting ? ' is-disabled' : ''
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="edit-report-photos"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={remainingSlots === 0 || submitting}
                  onChange={handleFileInputChange}
                  className="sr-only"
                  aria-label="Pilih foto baru untuk laporan"
                />
                <div className="cf-dropzone-icon">
                  <Upload size={20} />
                </div>
                <div className="cf-dropzone-copy">
                  <p className="text-sm font-bold text-[#111622] m-0">
                    {remainingSlots > 0
                      ? 'Seret & lepaskan foto di sini, atau pilih dari perangkat'
                      : 'Slot foto sudah penuh (maksimal 3 foto)'}
                  </p>
                  <p className="text-xs font-medium text-[#647087] mt-1 mb-0">
                    Format JPEG, PNG, atau WebP · Maksimal 5 MB per foto
                  </p>
                </div>
                <button
                  type="button"
                  disabled={remainingSlots === 0 || submitting}
                  onClick={() => fileInputRef.current?.click()}
                  className="cf-button cf-button-light !min-h-[40px] !px-4 !text-xs disabled:opacity-50"
                >
                  <Upload size={14} />
                  Pilih Foto
                </button>
              </div>

              {newImages.length > 0 && (
                <div className="cf-photo-new-list" aria-label="Daftar foto baru yang akan diunggah">
                  {newImages.map((item, idx) => (
                    <div key={`${item.file.name}-${idx}`} className="cf-photo-new-item">
                      <img
                        src={item.previewUrl}
                        alt={`Preview ${item.file.name}`}
                        className="cf-photo-new-thumb"
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className="text-xs font-bold text-[#111622] truncate m-0"
                          title={item.file.name}
                        >
                          {item.file.name}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[11px] font-semibold text-[#4B566B]">
                            {formatFileSize(item.file.size)}
                          </span>
                          <span className="cf-photo-new-badge">Foto baru</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => removeNewImage(idx)}
                        aria-label={`Batalkan foto ${item.file.name}`}
                        className="cf-photo-new-remove"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {submitting && newImages.length > 0 && (
                <div className="cf-photo-upload-progress" role="status" aria-live="polite">
                  <Loader2 size={15} className="animate-spin shrink-0" />
                  <span>
                    Mengunggah {newImages.length} foto baru dan menyimpan perubahan...
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
            <Link to={`/reports/${id}`} className="cf-button cf-button-light flex-1">
              Batal
            </Link>
            <button type="submit" disabled={submitting} className="cf-button cf-button-dark flex-1 disabled:opacity-50">
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {submitting
                ? newImages.length > 0
                  ? 'Mengunggah Foto...'
                  : 'Menyimpan...'
                : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>

      {showRemovalConfirm && (
        <div
          className="cf-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi penghapusan foto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setShowRemovalConfirm(false);
            }
          }}
        >
          <div className="cf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cf-modal-head">
              <div className="min-w-0">
                <span className="cf-kicker !text-[#E84E1B]">Konfirmasi Perubahan Foto</span>
                <h3>Hapus {markedForRemovalIds.length} Foto Tersimpan?</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRemovalConfirm(false)}
                className="cf-modal-close"
                aria-label="Tutup konfirmasi"
              >
                <X size={17} />
              </button>
            </div>

            <div className="cf-modal-helper tone-warning !mt-0">
              <AlertTriangle size={16} aria-hidden="true" />
              <p className="m-0">
                <strong>{markedForRemovalIds.length} foto lama</strong> yang ditandai akan dihapus
                permanen dari laporan ini setelah Anda menyimpan perubahan.
                {newImages.length > 0
                  ? ` Sebanyak ${newImages.length} foto baru juga akan diunggah.`
                  : ''}
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3 mt-6">
              <button
                type="button"
                onClick={() => setShowRemovalConfirm(false)}
                className="cf-button cf-button-light flex-1"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={() => void performSubmit()}
                disabled={submitting}
                className="cf-button cf-button-coral flex-1 disabled:opacity-50"
              >
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                Ya, Simpan Perubahan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EditReport;
