import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { validateImageFile } from '../utils/fileValidation';
import {
  CREATE_REPORT_DRAFT_KEY,
  clearDraft,
  hasNonEmptyFields,
  loadDraft,
  saveDraft,
} from '../utils/draftStorage';
import CampusRadarCanvas from '../components/CampusRadarCanvas';
import {
  Upload, AlertTriangle, PackageCheck, Loader2, X,
  CheckCircle2, ArrowLeft, ShieldCheck, Send, RotateCcw
} from 'lucide-react';

interface Category { Id: string; Name: string; }

const CreateReport: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultType = searchParams.get('type') === 'found' ? 'FOUND' : 'LOST';

  const [categories, setCategories] = useState<Category[]>([]);
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const submittingRef = useRef(false);

  const initialDraft = (() => {
    const saved = loadDraft<Record<string, string>>(CREATE_REPORT_DRAFT_KEY);
    if (saved && hasNonEmptyFields(saved, ['Type'])) {
      return saved;
    }
    return null;
  })();

  const [draftRestored, setDraftRestored] = useState(Boolean(initialDraft));

  const [form, setForm] = useState({
    Title: initialDraft?.Title || '',
    Type: initialDraft?.Type === 'FOUND' || initialDraft?.Type === 'LOST' ? initialDraft.Type : defaultType,
    CategoryId: initialDraft?.CategoryId || '',
    Brand: initialDraft?.Brand || '',
    Color: initialDraft?.Color || '',
    Description: initialDraft?.Description || '',
    Location: initialDraft?.Location || '',
    EventAt: initialDraft?.EventAt || '',
  });

  const isFormDirty = hasNonEmptyFields(form, ['Type']) || images.length > 0;

  useEffect(() => {
    api.get('/categories').then(r => setCategories(r.data)).catch(() => {});
  }, []);

  // Autosave draft teks ke localStorage dengan debounce 400ms
  useEffect(() => {
    if (success) return;
    const timer = window.setTimeout(() => {
      if (hasNonEmptyFields(form, ['Type'])) {
        saveDraft(CREATE_REPORT_DRAFT_KEY, form);
      } else {
        clearDraft(CREATE_REPORT_DRAFT_KEY);
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [form, success]);

  // Peringatan browser saat pengguna tidak sengaja menutup/refresh tab ketika form sudah diisi
  useEffect(() => {
    if (!isFormDirty || success) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isFormDirty, success]);

  const handleClearDraft = () => {
    clearDraft(CREATE_REPORT_DRAFT_KEY);
    setDraftRestored(false);
    setForm({
      Title: '',
      Type: defaultType,
      CategoryId: '',
      Brand: '',
      Color: '',
      Description: '',
      Location: '',
      EventAt: '',
    });
    setError('');
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm(p => ({ ...p, [e.target.name]: e.target.value }));
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const selected = Array.from(e.target.files || []);
    const valid: File[] = [];

    for (const f of selected) {
      const check = validateImageFile(f);
      if (!check.valid) {
        setError(check.error || 'File tidak valid');
        return;
      }
      valid.push(f);
    }

    const availableSlots = 3 - images.length;
    const toAdd = valid.slice(0, availableSlots);

    if (valid.length > availableSlots) {
      setError('Maksimal 3 foto yang diperbolehkan');
    }

    setImages(prev => [...prev, ...toAdd]);
    setImagePreviews(prev => {
      const newPreviews = toAdd.map(f => URL.createObjectURL(f));
      return [...prev, ...newPreviews];
    });
  };

  const removeImage = (i: number) => {
    setImages(prev => prev.filter((_, idx) => idx !== i));
    setImagePreviews(prev => {
      URL.revokeObjectURL(prev[i]);
      return prev.filter((_, idx) => idx !== i);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setError('');
    setLoading(true);

    try {
      const formData = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (v) formData.append(k, v); });
      images.forEach(img => formData.append('images', img));

      const res = await api.post('/reports', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      clearDraft(CREATE_REPORT_DRAFT_KEY);
      setDraftRestored(false);
      setSuccess(true);
      setTimeout(() => navigate(`/reports/${res.data.Id}`), 2000);
    } catch (err: any) {
      submittingRef.current = false;
      setError(err.response?.data?.Message || 'Gagal membuat laporan');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="cf-form-page">
        <div className="cf-catalog-empty max-w-xl mx-auto my-8">
          <div className="cf-catalog-empty-icon !bg-[#E8EFFD] !text-[#1438B8]">
            <CheckCircle2 size={32} />
          </div>
          <h3>Laporan Berhasil Terkirim!</h3>
          <p>
            Laporan Anda sedang menunggu verifikasi moderator kampus. Anda akan segera diarahkan ke halaman detail laporan...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="cf-form-page">
      <Link to="/reports" className="cf-back-link">
        <ArrowLeft size={15} /> Kembali ke Katalog
      </Link>

      <header className="cf-form-banner">
        <CampusRadarCanvas variant="banner" />
        <div className="cf-eyebrow">
          <span className="cf-eyebrow-dot" />
          Bagikan Informasi
        </div>
        <h1>
          Buat laporan <em>baru.</em>
        </h1>
        <p>
          Lengkapi detail barang yang hilang atau ditemukan agar komunitas kampus dan moderator dapat memprosesnya dengan cepat.
        </p>
      </header>

      <div className="cf-form-card">
        {draftRestored && (
          <div
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C5D6FA] bg-[#E8EFFD] px-4 py-3 text-xs font-semibold text-[#102E99]"
            role="status"
          >
            <span className="inline-flex items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[#1438B8] px-2.5 py-0.5 text-[11px] font-bold text-white">
                Draft dipulihkan
              </span>
              Isian teks terakhir Anda berhasil dipulihkan. Pilih ulang foto bila perlu.
            </span>
            <button
              type="button"
              onClick={handleClearDraft}
              className="inline-flex items-center gap-1 rounded-lg border border-[#1438B8]/25 bg-white px-2.5 py-1 text-xs font-bold text-[#1438B8] hover:bg-[#F4F6FA] cursor-pointer"
            >
              <RotateCcw size={12} /> Hapus draft
            </button>
          </div>
        )}

        {error && (
          <div className="cf-auth-error mb-6" role="alert">
            <AlertTriangle size={17} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Section 1: Report Type */}
          <div className="cf-form-section">
            <h2 className="cf-form-section-title">01 · Jenis Laporan</h2>
            <div className="cf-type-card-grid">
              {[
                {
                  value: 'LOST',
                  label: 'Barang Hilang',
                  desc: 'Saya kehilangan barang di lingkungan kampus',
                  icon: AlertTriangle,
                  activeClass: 'active-lost',
                },
                {
                  value: 'FOUND',
                  label: 'Barang Ditemukan',
                  desc: 'Saya menemukan barang milik orang lain',
                  icon: PackageCheck,
                  activeClass: 'active-found',
                },
              ].map(({ value, label, desc, icon: Icon, activeClass }) => (
                <label
                  key={value}
                  className={`cf-type-choice ${form.Type === value ? activeClass : ''}`}
                >
                  <input
                    type="radio"
                    name="Type"
                    value={value}
                    checked={form.Type === value}
                    onChange={handleChange}
                    className="sr-only"
                  />
                  <span className="cf-type-choice-icon">
                    <Icon size={20} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[15px] font-extrabold text-[#111622]">{label}</div>
                    <div className="text-xs text-[#4B566B] mt-0.5 leading-snug">{desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Section 2: Item Details */}
          <div className="cf-form-section space-y-5">
            <h2 className="cf-form-section-title">02 · Detail Barang</h2>

            <div>
              <label htmlFor="create-title" className="cf-field-label">Judul / Nama Barang *</label>
              <input
                id="create-title"
                type="text"
                name="Title"
                required
                value={form.Title}
                onChange={handleChange}
                placeholder="cth. Dompet kulit coklat atau Laptop ASUS"
                className="cf-input"
              />
            </div>

            <div>
              <label htmlFor="create-category" className="cf-field-label">Kategori *</label>
              <select
                id="create-category"
                name="CategoryId"
                required
                value={form.CategoryId}
                onChange={handleChange}
                className="cf-select"
              >
                <option value="">Pilih kategori...</option>
                {categories.map(c => <option key={c.Id} value={c.Id}>{c.Name}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="create-brand" className="cf-field-label">Merek (opsional)</label>
                <input
                  id="create-brand"
                  type="text"
                  name="Brand"
                  value={form.Brand}
                  onChange={handleChange}
                  placeholder="cth. Apple, Samsung, Eiger"
                  className="cf-input"
                />
              </div>
              <div>
                <label htmlFor="create-color" className="cf-field-label">Warna (opsional)</label>
                <input
                  id="create-color"
                  type="text"
                  name="Color"
                  value={form.Color}
                  onChange={handleChange}
                  placeholder="cth. Hitam, Burgundy, Perak"
                  className="cf-input"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="create-desc" className="cf-field-label !mb-0">
                  Deskripsi * (20–1000 karakter)
                </label>
                <span className="text-xs font-semibold text-[#647087]">
                  {form.Description.length}/1000
                </span>
              </div>
              <textarea
                id="create-desc"
                name="Description"
                required
                value={form.Description}
                onChange={handleChange}
                placeholder="Deskripsikan ciri khusus barang secara detail. Jangan cantumkan data pribadi sensitif."
                rows={4}
                className="cf-textarea"
                minLength={20}
                maxLength={1000}
              />
            </div>
          </div>

          {/* Section 3: Time & Location */}
          <div className="cf-form-section">
            <h2 className="cf-form-section-title">03 · Lokasi &amp; Waktu Kejadian</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="create-location" className="cf-field-label">Lokasi *</label>
                <input
                  id="create-location"
                  type="text"
                  name="Location"
                  required
                  value={form.Location}
                  onChange={handleChange}
                  placeholder="cth. Gedung A Lt. 2, Perpustakaan"
                  className="cf-input"
                />
              </div>
              <div>
                <label htmlFor="create-eventat" className="cf-field-label">Tanggal &amp; Waktu Kejadian *</label>
                <input
                  id="create-eventat"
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

          {/* Section 4: Photo Upload */}
          <div className="cf-form-section">
            <h2 className="cf-form-section-title">04 · Dokumentasi Foto (Maks. 3)</h2>
            <div className="flex flex-wrap gap-3.5">
              {imagePreviews.map((src, i) => (
                <div key={i} className="cf-upload-preview">
                  <img src={src} alt={`Preview foto ${i + 1}`} />
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    aria-label={`Hapus foto ${i + 1}`}
                    className="cf-upload-remove"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
              {images.length < 3 && (
                <label className="cf-upload-slot">
                  <Upload size={20} />
                  <span className="text-xs font-bold">Tambah Foto</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleImageChange}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
            <p className="text-xs font-medium text-[#647087] mt-3 mb-0">
              Format yang didukung: JPEG, PNG, atau WebP · Ukuran maksimal 5 MB per foto.
            </p>
          </div>

          {/* Privacy Callout */}
          <div className="cf-privacy !mt-0 mb-6">
            <ShieldCheck size={19} />
            <p>
              <strong>Lindungi privasi Anda.</strong> Jangan cantumkan nomor KTP, PIN, kata sandi,
              atau informasi sensitif lainnya dalam deskripsi maupun foto laporan.
            </p>
          </div>

          <button type="submit" disabled={loading} className="cf-auth-submit">
            {loading ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Mengirim Laporan...
              </>
            ) : (
              <>
                <Send size={16} />
                Kirim Laporan
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default CreateReport;
