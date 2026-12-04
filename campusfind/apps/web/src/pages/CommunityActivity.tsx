import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import {
  Activity,
  CheckCircle2,
  PackageCheck,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

interface PublicActivityItem {
  Id: string;
  Category: 'REPORT_VERIFIED' | 'FINDING_REPORTED' | 'ITEM_RETURNED';
  Title: string;
  Message: string;
  ReportId: string | null;
  ReportTitle?: string | null;
  CategoryName?: string | null;
  Location?: string | null;
  ReportType?: 'LOST' | 'FOUND' | null;
  CreatedAt: string;
}

const CATEGORY_FILTERS = [
  { value: '', label: 'Semua Aktivitas' },
  { value: 'REPORT_VERIFIED', label: 'Laporan Diverifikasi' },
  { value: 'FINDING_REPORTED', label: 'Penemuan Dilaporkan' },
  { value: 'ITEM_RETURNED', label: 'Barang Dikembalikan' },
];

const CommunityActivity: React.FC = () => {
  const [items, setItems] = useState<PublicActivityItem[]>([]);
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchActivities = useCallback(async (selectedCategory = '') => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ Limit: '30' });
      if (selectedCategory) params.set('Category', selectedCategory);
      const res = await api.get(`/reports/activities?${params.toString()}`);
      setItems(Array.isArray(res.data?.Data) ? res.data.Data : []);
    } catch {
      setError('Gagal memuat daftar aktivitas komunitas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchActivities(category);
  }, [category, fetchActivities]);

  const getIcon = (cat: PublicActivityItem['Category']) => {
    if (cat === 'ITEM_RETURNED') {
      return { Icon: CheckCircle2, bg: 'bg-[#EEF6DC] text-[#2B501C]' };
    }
    if (cat === 'FINDING_REPORTED') {
      return { Icon: PackageCheck, bg: 'bg-[#FFF0EC] text-[#B84330]' };
    }
    return { Icon: ShieldCheck, bg: 'bg-[#E9F0EC] text-[#102820]' };
  };

  return (
    <div className="cf-workspace cf-section">
      <section className="cf-catalog-hero mb-6">
        <div className="cf-catalog-hero-copy">
          <div className="cf-eyebrow">
            <span className="cf-eyebrow-dot" />
            Transparansi Komunitas
          </div>
          <h1>
            Aktivitas <em>CampusFind.</em>
          </h1>
          <p>
            Pantau perkembangan verifikasi laporan, informasi penemuan baru, dan keberhasilan
            pengembalian barang di lingkungan kampus secara aman tanpa menampilkan data pribadi.
          </p>
        </div>
        <div className="relative z-10">
          <button
            type="button"
            onClick={() => void fetchActivities(category)}
            className="cf-button cf-button-glass !min-h-[40px] !px-4 text-xs"
          >
            <RefreshCw size={14} /> Segarkan
          </button>
        </div>
      </section>

      <section className="cf-panel">
        <div className="cf-panel-head flex-wrap gap-3">
          <div>
            <span className="cf-kicker inline-flex items-center gap-1.5">
              <Activity size={13} /> Linimasa Publik
            </span>
            <h2 className="cf-panel-title">Aktivitas Terbaru ({items.length})</h2>
          </div>
          <div className="cf-type-pills" role="group" aria-label="Filter kategori aktivitas">
            {CATEGORY_FILTERS.map((f) => (
              <button
                key={f.value || 'ALL'}
                type="button"
                onClick={() => setCategory(f.value)}
                className={`cf-type-pill ${category === f.value ? 'active' : ''}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div className="p-8 text-center">
            <div className="cf-auth-error max-w-md mx-auto">
              <AlertCircle size={17} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          </div>
        ) : loading ? (
          <div className="p-6 space-y-3" role="status" aria-label="Memuat aktivitas">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="cf-skeleton-box h-16 rounded-2xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#7B8880]">
            Belum ada aktivitas publik yang tercatat untuk kategori ini.
          </div>
        ) : (
          <div className="divide-y divide-[#152C27]/10">
            {items.map((item) => {
              const { Icon, bg } = getIcon(item.Category);
              return (
                <article
                  key={item.Id}
                  className="flex flex-wrap items-start justify-between gap-4 px-6 py-4 hover:bg-[#FAFBF8] transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <span
                      className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${bg}`}
                      aria-hidden="true"
                    >
                      <Icon size={18} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="m-0 text-sm font-extrabold text-[#102820]">{item.Title}</h3>
                      {item.ReportTitle ? (
                        <div className="mt-2">
                          <p className="m-0 text-sm font-extrabold text-[#243B32]">
                            {item.ReportTitle}
                          </p>
                          {(item.CategoryName || item.Location) && (
                            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-[#637168]">
                              {item.CategoryName && <span>Kategori: {item.CategoryName}</span>}
                              {item.Location && <span>Lokasi: {item.Location}</span>}
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="m-0 mt-1 text-xs leading-relaxed text-[#3D4E47]">
                          {item.Message}
                        </p>
                      )}
                      <span className="mt-1.5 block text-[11px] font-semibold text-[#7B8880]">
                        {new Date(item.CreatedAt).toLocaleString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  {item.ReportId && (
                    <Link
                      to={`/reports/${item.ReportId}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#102820] bg-[#F6F5EF] border border-[#152C27]/12 px-3 py-1.5 rounded-lg no-underline hover:bg-[#EEF6DC] shrink-0"
                    >
                      Lihat Laporan
                    </Link>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default CommunityActivity;
