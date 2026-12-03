import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { getImageUrl } from '../utils/imageUrl';
import StatusBadge from '../components/StatusBadge';
import {
  Search, MapPin, X, ChevronLeft, ChevronRight, Loader2,
  FileText, AlertCircle, SlidersHorizontal, ArrowUpRight
} from 'lucide-react';

interface Category { Id: string; Name: string; }
interface Report {
  Id: string; Type: string; Status: string; Title: string;
  CategoryName: string; Location: string; EventAt: string;
  CreatedAt: string; ImageUrl?: string; ReporterName: string;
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

  const hasFilters = search || type || categoryId || status;

  return (
    <div className="cf-catalog">
      <div className="cf-section">
        <header className="cf-catalog-hero">
          <div className="cf-eyebrow"><span className="cf-eyebrow-dot" /> COMMUNITY BOARD</div>
          <h1>Temukan yang<br />sedang kamu cari.</h1>
          <p>Telusuri laporan barang hilang dan ditemukan di lingkungan kampus. Gunakan pencarian dan filter untuk mempersempit hasil.</p>
          <div className="cf-catalog-count">{reports?.Total ?? '—'}<span className="ml-2 text-[11px] font-bold tracking-normal text-white/55">LAPORAN</span></div>
        </header>

        <section className="cf-filter-panel" aria-label="Pencarian dan filter laporan">
          <div className="mb-3 flex items-center gap-2 text-[10px] font-black uppercase tracking-[1.6px] text-[#718078]">
            <SlidersHorizontal size={14} /> Temukan laporan
          </div>
          <form onSubmit={handleSearch} className="cf-filter-main">
            <div className="cf-filter-search">
              <Search size={17} />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama barang, deskripsi, atau lokasi..."
                aria-label="Cari nama barang, deskripsi, atau lokasi"
              />
            </div>
            <button type="submit" className="cf-filter-submit">Cari</button>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="cf-filter-clear" title="Hapus filter" aria-label="Hapus filter">
                <X size={17} />
              </button>
            )}
          </form>
          <div className="cf-filter-row">
            <select
              aria-label="Filter tipe laporan"
              value={type}
              onChange={(e) => setFilter('Type', e.target.value)}
              className="cf-filter-select"
            >
              <option value="">Semua tipe</option>
              <option value="LOST">Barang hilang</option>
              <option value="FOUND">Barang ditemukan</option>
            </select>
            <select
              aria-label="Filter kategori"
              value={categoryId}
              onChange={(e) => setFilter('CategoryId', e.target.value)}
              className="cf-filter-select"
            >
              <option value="">Semua kategori</option>
              {categories.map(c => <option key={c.Id} value={c.Id}>{c.Name}</option>)}
            </select>
            <select
              aria-label="Urutkan laporan"
              value={sort}
              onChange={(e) => setFilter('Sort', e.target.value)}
              className="cf-filter-select"
            >
              <option value="newest">Paling baru</option>
              <option value="oldest">Paling lama</option>
            </select>
          </div>
        </section>

        <div className="cf-results-head">
          <div>
            <strong>{search ? `Hasil untuk “${search}”` : 'Semua laporan'}</strong>
            <div className="mt-1 text-[10px] text-[#839087]">{reports ? `${reports.Total} laporan ditemukan` : 'Mengambil data laporan...'}</div>
          </div>
          <span>{type === 'LOST' ? 'Barang hilang' : type === 'FOUND' ? 'Barang ditemukan' : 'Semua tipe'} · Halaman {page}</span>
        </div>

        {error ? (
          <div className="cf-catalog-empty">
            <AlertCircle className="mx-auto text-[#d46b56]" size={38} />
            <h3>Belum berhasil memuat laporan</h3>
            <p>{error}</p>
            <button type="button" onClick={fetchReports} className="cf-button cf-button-dark mt-5">Coba lagi</button>
          </div>
        ) : loading ? (
          <div className="flex justify-center py-24"><Loader2 className="animate-spin text-[#52783b]" size={34} /></div>
        ) : reports?.Data.length === 0 ? (
          <div className="cf-catalog-empty">
            <FileText className="mx-auto" size={40} />
            <h3>Tidak ada laporan ditemukan</h3>
            <p>Coba ubah kata kunci atau filter pencarian.</p>
            {hasFilters && <button type="button" onClick={clearFilters} className="cf-button cf-button-dark mt-5">Hapus semua filter</button>}
          </div>
        ) : (
          <>
            <div className="cf-report-grid">
              {reports?.Data.map((report) => (
                <Link key={report.Id} to={`/reports/${report.Id}`} className="cf-report-card">
                  <div className="cf-report-image">
                    {report.ImageUrl ? (
                      <img src={getImageUrl(report.ImageUrl)} alt={report.Title} />
                    ) : (
                      <div className="cf-report-image-placeholder"><FileText size={42} strokeWidth={1.2} /></div>
                    )}
                    <span className={`cf-report-type ${report.Type === 'LOST' ? 'lost' : 'found'}`}>
                      {report.Type === 'LOST' ? 'Barang hilang' : 'Barang ditemukan'}
                    </span>
                  </div>
                  <div className="cf-report-body">
                    <div className="cf-report-meta">
                      <span>{report.CategoryName}</span>
                      <StatusBadge status={report.Status} size="sm" />
                    </div>
                    <h3>{report.Title}</h3>
                    <div className="cf-report-location"><MapPin size={13} /> {report.Location}</div>
                    <div className="cf-report-bottom">
                      <span>{new Date(report.EventAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      <strong>Lihat detail <ArrowUpRight size={13} /></strong>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {reports && reports.TotalPages > 1 && (
              <div className="cf-pagination">
                <button
                  aria-label="Halaman sebelumnya"
                  onClick={() => setFilter('Page', String(page - 1))}
                  disabled={page <= 1}
                >
                  <ChevronLeft size={18} />
                </button>
                <span>Halaman {page} dari {reports.TotalPages}</span>
                <button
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
