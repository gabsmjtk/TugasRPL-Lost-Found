import { prisma } from '../utils/prisma';
import { ReportStatus, ReportType } from '@campusfind/shared';

export interface SearchFilterParams {
  keyword?: string;
  categoryId?: string;
  status?: ReportStatus | string;
  type?: ReportType | string;
  location?: string;
  page?: number;
  pageSize?: number;
  sort?: 'newest' | 'oldest';
}

export class SearchService {
  async searchReports(params: SearchFilterParams = {}) {
    const page = Math.max(1, params.page || 1);
    const pageSize = Math.min(50, Math.max(1, params.pageSize || 10));
    const skip = (page - 1) * pageSize;

    const where: any = {};

    const publicStatuses: ReportStatus[] = [
      ReportStatus.OPEN,
      ReportStatus.MATCHED,
      ReportStatus.CLAIMED,
      ReportStatus.RETURNED,
    ];

    // US-03 AC 2: Filter barang publik hanya untuk status yang diizinkan
    if (params.status && publicStatuses.includes(params.status as ReportStatus)) {
      where.Status = params.status as ReportStatus;
    } else {
      where.Status = { in: publicStatuses };
    }

    // US-03 AC 2: Filter barang berdasarkan category
    if (params.categoryId) {
      where.CategoryId = params.categoryId;
    }

    if (params.type) {
      where.Type = params.type;
    }

    if (params.location && params.location.trim()) {
      where.Location = { contains: params.location.trim(), mode: 'insensitive' };
    }

    // US-03 AC 1: Pencarian berdasarkan keyword pada judul, deskripsi, atau lokasi
    if (params.keyword && params.keyword.trim()) {
      const keyword = params.keyword.trim();
      where.OR = [
        { Title: { contains: keyword, mode: 'insensitive' } },
        { Description: { contains: keyword, mode: 'insensitive' } },
        { Location: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.report.findMany({
        where,
        include: {
          Category: true,
          Images: { take: 1, orderBy: { SortOrder: 'asc' } },
          Reporter: true,
        },
        orderBy: {
          CreatedAt: params.sort === 'oldest' ? 'asc' : 'desc',
        },
        skip,
        take: pageSize,
      }),
      prisma.report.count({ where }),
    ]);

    return {
      Data: items,
      Total: total,
      Page: page,
      PageSize: pageSize,
      TotalPages: Math.ceil(total / pageSize) || 1,
    };
  }
}

export const searchService = new SearchService();
