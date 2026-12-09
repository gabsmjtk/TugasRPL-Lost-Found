import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import {
  Activity,
  CheckCircle2,
  PackageCheck,
  ShieldCheck,
  RefreshCw,
  ArrowUpRight,
  Clock,
  AlertCircle,
} from 'lucide-react';

interface PublicActivityItem {
  Id: string;
  Category: 'REPORT_VERIFIED' | 'FINDING_REPORTED' | 'ITEM_RETURNED';
  Title: string;
  Message: string;
  ReportId: string | null;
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
      return { Icon: CheckCircle2, bg: 'bg-[#6AA7FF]/14 text-[#8CC0FF]' };
    }
    if (cat === 'FINDING_REPORTED') {
      return { Icon: PackageCheck, bg: 'bg-[#FF6B6B]/14 text-[#FF8B8B]' };
    }
    return { Icon: ShieldCheck, bg: 'bg-[#151C1A] text-[#E7E8E2]' };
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
          <div className="p-12 text-center text-sm text-[#96A39B]">
            Belum ada aktivitas publik yang tercatat untuk kategori ini.
          </div>
        ) : (
          <div className="divide-y divide-[#E7E8E2]/10">
            {items.map((item) => {
              const { Icon, bg } = getIcon(item.Category);
              return (
                <article
                  key={item.Id}
                  className="flex flex-wrap items-start justify-between gap-4 px-6 py-4 hover:bg-[#2D3935] transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <span
                      className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${bg}`}
                      aria-hidden="true"
                    >
                      <Icon size={18} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="m-0 text-sm font-extrabold text-[#E7E8E2]">{item.Title}</h3>
                      <p className="m-0 mt-1 text-xs leading-relaxed text-[#B6BBB7]">
                        {item.Message}
                      </p>
                      <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#96A39B]">
                        <Clock size={11} />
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
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#E7E8E2] bg-[#151C1A] border border-[#E7E8E2]/12 px-3 py-1.5 rounded-lg no-underline hover:bg-[#6AA7FF]/22 shrink-0"
                    >
                      Lihat Laporan <ArrowUpRight size={13} />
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
