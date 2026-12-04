import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin, PackageCheck } from 'lucide-react';
import ReportMedia from './ReportMedia';

export const SPOTLIGHT_INTERVAL_MS = 10_000;

export const PUBLIC_SPOTLIGHT_STATUSES = new Set([
  'OPEN',
  'MATCHED',
  'CLAIMED',
  'RETURNED',
]);

export interface SpotlightReport {
  Id: string;
  Type: string;
  Status: string;
  Title: string;
  CategoryName: string;
  Location: string;
  EventAt?: string;
  CreatedAt?: string;
  ImageUrl?: string | null;
  Description?: string | null;
  Brand?: string | null;
  DeletedAt?: string | null;
  IsDeleted?: boolean;
}

export function filterEligibleSpotlightReports<T extends SpotlightReport>(
  reports: T[]
): T[] {
  if (!Array.isArray(reports)) return [];
  return reports.filter((report) => {
    if (!report || !report.Id || !report.Title) return false;
    if (report.IsDeleted || report.DeletedAt) return false;
    return PUBLIC_SPOTLIGHT_STATUSES.has(String(report.Status || '').toUpperCase());
  });
}

interface CommunitySpotlightProps {
  reports: SpotlightReport[];
  loading?: boolean;
  intervalMs?: number;
}

const CommunitySpotlight: React.FC<CommunitySpotlightProps> = ({
  reports,
  loading = false,
  intervalMs = SPOTLIGHT_INTERVAL_MS,
}) => {
  const eligibleReports = useMemo(
    () => filterEligibleSpotlightReports(reports),
    [reports]
  );

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex((prev) => (prev >= eligibleReports.length ? 0 : prev));
  }, [eligibleReports.length]);

  useEffect(() => {
    if (eligibleReports.length <= 1) {
      return undefined;
    }

    const timerId = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % eligibleReports.length);
    }, intervalMs);

    return () => {
      window.clearInterval(timerId);
    };
  }, [eligibleReports.length, intervalMs]);

  if (loading) {
    return (
      <div className="cf-hero-showcase" aria-label="Memuat Sorotan Komunitas">
        <div className="cf-featured-card cf-featured-empty">
          <div className="cf-featured-top">
            <span className="cf-featured-kicker">Sorotan Komunitas</span>
            <span className="cf-featured-pill">Memuat...</span>
          </div>
          <div className="cf-skeleton-box aspect-[16/10] rounded-[14px]" />
          <div className="pt-4 space-y-2.5">
            <div className="cf-skeleton-box h-5 w-3/4 rounded-md" />
            <div className="cf-skeleton-box h-3.5 w-1/2 rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  if (eligibleReports.length === 0) {
    return (
      <div className="cf-hero-showcase" aria-label="Sorotan Komunitas">
        <div
          className="cf-featured-card cf-featured-empty"
          data-testid="community-spotlight-empty"
        >
          <div className="cf-featured-top">
            <span className="cf-featured-kicker">Sorotan Komunitas</span>
            <span className="cf-featured-pill">Katalog Kampus</span>
          </div>
          <div className="cf-featured-empty-stage">
            <span className="cf-featured-empty-icon" aria-hidden="true">
              <PackageCheck size={26} strokeWidth={1.6} />
            </span>
            <h3>Belum ada laporan terverifikasi</h3>
            <p>
              Laporan barang hilang dan temuan yang telah diverifikasi moderator akan
              tampil otomatis di sini.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const safeIndex = activeIndex < eligibleReports.length ? activeIndex : 0;
  const activeReport = eligibleReports[safeIndex];
  const secondaryReport =
    eligibleReports.length > 1
      ? eligibleReports[(safeIndex + 1) % eligibleReports.length]
      : null;

  return (
    <div className="cf-hero-showcase" aria-label="Sorotan laporan terbaru">
      <Link
        to={`/reports/${activeReport.Id}`}
        className="cf-featured-card"
        data-testid="community-spotlight-card"
      >
        <div className="cf-featured-top">
          <div className="cf-featured-kicker-group">
            <span className="cf-featured-kicker">Sorotan Komunitas</span>
            {eligibleReports.length > 1 && (
              <span
                className="cf-featured-counter"
                aria-label={`Sorotan ${safeIndex + 1} dari ${eligibleReports.length}`}
              >
                {safeIndex + 1} / {eligibleReports.length}
              </span>
            )}
          </div>
          <span className="cf-featured-pill">
            {activeReport.CategoryName || 'Katalog Aktif'}
          </span>
        </div>

        <div key={activeReport.Id} className="cf-featured-photo cf-spotlight-animate">
          <ReportMedia
            imageUrl={activeReport.ImageUrl}
            title={activeReport.Title}
            categoryName={activeReport.CategoryName}
            description={activeReport.Description}
            brand={activeReport.Brand}
            variant="spotlight"
          />
          <span
            className={`cf-featured-tag ${activeReport.Type === 'LOST' ? 'lost' : ''}`}
          >
            {activeReport.Type === 'LOST' ? 'Barang Hilang' : 'Barang Ditemukan'}
          </span>
        </div>

        <div className="cf-featured-body">
          <div className="min-w-0">
            <h3 className="line-clamp-1">{activeReport.Title}</h3>
            <div className="cf-featured-meta">
              <MapPin size={14} className="shrink-0" />
              <span className="truncate">{activeReport.Location}</span>
            </div>
          </div>
          <span className="cf-featured-arrow" aria-hidden="true">
            <ArrowUpRight size={19} />
          </span>
        </div>
      </Link>

      {secondaryReport && (
        <Link
          to={`/reports/${secondaryReport.Id}`}
          className="cf-mini-strip"
          data-testid="community-spotlight-next"
        >
          <div className="cf-mini-thumb">
            <ReportMedia
              imageUrl={secondaryReport.ImageUrl}
              title={secondaryReport.Title}
              categoryName={secondaryReport.CategoryName}
              description={secondaryReport.Description}
              brand={secondaryReport.Brand}
              variant="mini"
              showIllustrationBadge={false}
            />
          </div>
          <div className="cf-mini-info">
            <strong>{secondaryReport.Title}</strong>
            <span>
              {secondaryReport.Type === 'LOST' ? 'Hilang' : 'Ditemukan'} ·{' '}
              {secondaryReport.Location}
              {!secondaryReport.ImageUrl ? ' · Ilustrasi' : ''}
            </span>
          </div>
          <ArrowUpRight size={16} className="shrink-0 text-[#D8FF69]" />
        </Link>
      )}
    </div>
  );
};

export default CommunitySpotlight;
