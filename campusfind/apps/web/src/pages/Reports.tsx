import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import AnimatedSelect from '../components/AnimatedSelect';
import ReportMedia from '../components/ReportMedia';
import CampusRadarCanvas from '../components/CampusRadarCanvas';
import {
  Search, MapPin, X, ChevronLeft, ChevronRight, Calendar,
  FileText, AlertCircle, SlidersHorizontal, ArrowUpRight, RotateCcw
} from 'lucide-react';

const STATUS_LABELS: Record<string, string> = {
  OPEN: 'Aktif',
  MATCHED: 'Cocok',
  CLAIMED: 'Diklaim',
  RETURNED: 'Dikembalikan',
  PENDING: 'Menunggu',
  REJECTED: 'Ditolak',
};

interface Category { Id: string; Name: string; }
interface Report {
  Id: string; Type: string; Status: string; Title: string;
  CategoryName: string; Location: string; EventAt: string;
  CreatedAt: string; ImageUrl?: string | null; ReporterName: string;
  Description?: string | null; Brand?: string | null;
}
interface Paginated { Data: Report[]; Total: number; Page: number; PageSize: number; TotalPages: number; }

const Reports: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [reports, setReports] = useState<Paginated | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const search = searchParams.get('Search') || '';
  const type = searchParams.get('Type') || '';
  const categoryId = searchParams.get('CategoryId') || '';
  const status = searchParams.get('Status') || '';
  const sort = searchParams.get('Sort') || 'newest';
  const requestedPage = Number.parseInt(searchParams.get('Page') || '1', 10);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const [searchInput, setSearchInput] = useState(search);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search) params.set('Search', search);
      if (type) params.set('Type', type);
      if (categoryId) params.set('CategoryId', categoryId);
      if (status) params.set('Status', status);
      params.set('Sort', sort);
      params.set('Page', String(page));
      params.set('PageSize', '9');

      const res = await api.get(`/reports?${params.toString()}`);
      setReports(res.data);
    } catch {
      setError('Gagal memuat laporan. Pastikan server API berjalan.');
    } finally {
      setLoading(false);
    }
  }, [search, type, categoryId, status, sort, page]);

  useEffect(() => {
    api.get('/categories').then(r => setCategories(r.data)).catch(() => {});
    fetchReports();
  }, [fetchReports]);

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'Page') next.delete('Page');
    setSearchParams(next);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setFilter('Search', searchInput);
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  const hasFilters = Boolean(search || type || categoryId || status);
  const activeCategoryName = categories.find((c) => c.Id === categoryId)?.Name;

  return (
    <div className="cf-catalog">
      <div className="cf-section">
        {/* ── CATALOG HEADER ──────────────────────────────────────────────── */}
        <header className="cf-catalog-hero">
          <CampusRadarCanvas variant="banner" />
          <div className="cf-catalog-hero-copy">
            <div className="cf-eyebrow">
              <span className="cf-eyebrow-dot" />
              Katalog Komunitas Kampus
            </div>
            <h1>
              Temukan yang<br />
              <em>sedang kamu cari.</em>
            </h1>
            <p>
              Telusuri seluruh laporan barang hilang dan ditemukan yang telah diverifikasi.
              Gunakan pencarian kata kunci, filter kategori, dan pengurutan untuk mempersempit hasil.
            </p>
          </div>
          <div className="cf-catalog-counter">
            <div className="cw-counter-live">
              <span className="cw-live-dot" aria-hidden="true" />
              Katalog aktif
            </div>
            <strong>{reports ? reports.Total : '—'}</strong>
            <span>Laporan Terverifikasi</span>
          </div>
        </header>

        {/* ── SEARCH & FILTER WORKSPACE ───────────────────────────────────── */}
        <section className="cf-filter-panel" aria-label="Pencarian dan filter laporan">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[#4B566B]">
            <SlidersHorizontal size={14} /> Pencarian &amp; Filter
          </div>

          <form onSubmit={handleSearch} className="cf-filter-main">
            <div className="cf-filter-search">
              <Search size={18} aria-hidden="true" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama barang, merek, deskripsi, atau lokasi kejadian..."
                aria-label="Cari nama barang, deskripsi, atau lokasi"
              />
            </div>
            <button type="submit" className="cf-filter-submit">Cari</button>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="cf-filter-clear"
                title="Hapus semua filter"
                aria-label="Hapus filter"
              >
                <X size={18} />
              </button>
            )}
          </form>

          <div className="cf-filter-bar">
            <div className="cf-type-pills" role="group" aria-label="Filter cepat tipe laporan">
              <button
                type="button"
                onClick={() => setFilter('Type', '')}
                className={`cf-type-pill ${type === '' ? 'active' : ''}`}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setFilter('Type', 'LOST')}
                className={`cf-type-pill ${type === 'LOST' ? 'active lost' : ''}`}
              >
                Barang Hilang
              </button>
              <button
                type="button"
                onClick={() => setFilter('Type', 'FOUND')}
                className={`cf-type-pill ${type === 'FOUND' ? 'active found' : ''}`}
              >
                Barang Ditemukan
              </button>
            </div>

            <div className="cf-filter-row">
              <AnimatedSelect
                ariaLabel="Filter tipe laporan"
                value={type}
                onChange={(val) => setFilter('Type', val)}
                options={[
                  { value: '', label: 'Semua tipe' },
                  { value: 'LOST', label: 'Barang hilang' },
                  { value: 'FOUND', label: 'Barang ditemukan' },
                ]}
              />
              <AnimatedSelect
                ariaLabel="Filter kategori"
                value={categoryId}
                onChange={(val) => setFilter('CategoryId', val)}
                options={[
                  { value: '', label: 'Semua kategori' },
                  ...categories.map((c) => ({ value: c.Id, label: c.Name })),
                ]}
              />
              <AnimatedSelect
                ariaLabel="Urutkan laporan"
                value={sort}
                onChange={(val) => setFilter('Sort', val)}
                options={[
                  { value: 'newest', label: 'Paling baru' },
                  { value: 'oldest', label: 'Paling lama' },
                ]}
              />
            </div>
          </div>

          {hasFilters && (
            <div className="cf-active-chips">
              {search && (
                <span className="cf-chip">
                  Kata kunci: “{search}”
                  <button type="button" onClick={() => setFilter('Search', '')} aria-label="Hapus kata kunci">
                    <X size={13} />
                  </button>
                </span>
              )}
              {type && (
                <span className="cf-chip">
                  Tipe: {type === 'LOST' ? 'Barang Hilang' : 'Barang Ditemukan'}
                  <button type="button" onClick={() => setFilter('Type', '')} aria-label="Hapus filter tipe">
                    <X size={13} />
                  </button>
                </span>
              )}
              {status && (
                <span className="cf-chip">
                  Status: {STATUS_LABELS[status] || status}
                  <button type="button" onClick={() => setFilter('Status', '')} aria-label="Hapus filter status">
                    <X size={13} />
                  </button>
                </span>
              )}
              {categoryId && (
                <span className="cf-chip">
                  Kategori: {activeCategoryName || categoryId}
                  <button type="button" onClick={() => setFilter('CategoryId', '')} aria-label="Hapus filter kategori">
                    <X size={13} />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-bold text-[#E84E1B] hover:underline bg-transparent border-0 cursor-pointer px-1"
              >
                Reset semua
              </button>
            </div>
          )}
        </section>

        {/* ── RESULTS SUMMARY ─────────────────────────────────────────────── */}
        <div className="cf-results-head">
          <div>
            <strong>{search ? `Hasil untuk “${search}”` : 'Semua laporan'}</strong>
            <div className="cf-results-meta mt-0.5">
              {error
                ? 'Gagal memuat data laporan'
                : reports
                  ? `${reports.Total} laporan ditemukan`
                  : 'Mengambil data laporan...'}
            </div>
          </div>
          <span className="cf-results-meta">
            {type === 'LOST' ? 'Barang hilang' : type === 'FOUND' ? 'Barang ditemukan' : 'Semua tipe'} · Halaman {page}
          </span>
        </div>

        {/* ── STATES & GALLERY GRID ───────────────────────────────────────── */}
        {error ? (
          <div className="cf-catalog-empty">
            <div className="cf-catalog-empty-icon !bg-[#FFF1EC] !text-[#E84E1B]">
              <AlertCircle size={28} />
            </div>
            <h3>Belum berhasil memuat laporan</h3>
            <p>{error}</p>
            <button type="button" onClick={fetchReports} className="cf-button cf-button-dark mt-6">
              <RotateCcw size={15} /> Coba lagi
            </button>
          </div>
        ) : loading ? (
          <div className="cf-report-grid" aria-label="Memuat daftar laporan">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="cf-skeleton-card">
                <div className="cf-skeleton-box aspect-[4/3]" />
                <div className="p-5 space-y-3">
                  <div className="cf-skeleton-box h-3.5 w-1/3 rounded-full" />
                  <div className="cf-skeleton-box h-5 w-4/5 rounded-md" />
                  <div className="cf-skeleton-box h-3.5 w-2/3 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : reports?.Data.length === 0 ? (
          <div className="cf-catalog-empty">
            <div className="cf-catalog-empty-icon">
              <FileText size={28} />
            </div>
            <h3>Tidak ada laporan ditemukan</h3>
            <p>Coba gunakan kata kunci yang lebih umum atau hapus sebagian filter pencarian.</p>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="cf-button cf-button-dark mt-6">
                Hapus semua filter
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="cf-report-grid">
              {reports?.Data.map((report, index) => (
                <Link
                  key={report.Id}
                  to={`/reports/${report.Id}`}
                  className={`cf-report-card grg-card-reveal ${
                    report.Type === 'LOST' ? 'grg-tone-lost' : 'grg-tone-found'
                  }`}
                  style={{ '--grg-stagger': `${Math.min(index * 40, 240)}ms` } as React.CSSProperties}
                >
                  <div className="cf-report-image">
                    <ReportMedia
                      imageUrl={report.ImageUrl}
                      title={report.Title}
                      categoryName={report.CategoryName}
                      description={report.Description}
                      brand={report.Brand}
                      variant="card"
                    />
                    <span className={`cf-report-type ${report.Type === 'LOST' ? 'lost' : 'found'}`}>
                      {report.Type === 'LOST' ? 'Barang hilang' : 'Barang ditemukan'}
                    </span>
                  </div>
                  <div className="cf-report-body">
                    <div className="cf-report-meta">
                      <span className="cf-report-cat">{report.CategoryName}</span>
                      <StatusBadge status={report.Status} size="sm" />
                    </div>
                    <h3 className="line-clamp-2">{report.Title}</h3>
                    <div className="cf-report-location">
                      <MapPin size={14} />
                      <span className="truncate">{report.Location}</span>
                    </div>
                    <div className="cf-report-bottom">
                      <span className="cf-report-date">
                        <Calendar size={13} />
                        {new Date(report.EventAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                      <strong>Lihat detail <ArrowUpRight size={14} /></strong>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {reports && reports.TotalPages > 1 && (
              <div className="cf-pagination">
                <button
                  type="button"
                  aria-label="Halaman sebelumnya"
                  onClick={() => setFilter('Page', String(page - 1))}
                  disabled={page <= 1}
                >
                  <ChevronLeft size={18} />
                </button>
                <span>Halaman {page} dari {reports.TotalPages}</span>
                <button
                  type="button"
                  aria-label="Halaman berikutnya"
                  onClick={() => setFilter('Page', String(page + 1))}
                  disabled={page >= reports.TotalPages}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Reports;
