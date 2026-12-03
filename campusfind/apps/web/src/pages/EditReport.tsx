import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { ArrowLeft, Loader2, AlertCircle, Save } from 'lucide-react';

interface Category {
  Id: string;
  Name: string;
}

const EditReport: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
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
      })
      .catch((err) => {
        setError(err.response?.data?.Message || 'Gagal memuat data laporan');
      })
      .finally(() => setLoading(false));
  }, [id, user]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSubmitting(true);
    setError('');

    try {
      await api.put(`/reports/${id}`, {
        ...form,
        EventAt: form.EventAt ? new Date(form.EventAt).toISOString() : undefined,
      });
      navigate(`/reports/${id}`);
    } catch (err: any) {
      setError(err.response?.data?.Message || 'Gagal memperbarui laporan');
    } finally {
      setSubmitting(false);
    }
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

          <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
            <Link to={`/reports/${id}`} className="cf-button cf-button-light flex-1">
              Batal
            </Link>
            <button type="submit" disabled={submitting} className="cf-button cf-button-dark flex-1 disabled:opacity-50">
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditReport;
