export interface SmartMatchReportInput {
  Id: string;
  Type: string;
  CategoryId: string;
  Title: string;
  Description?: string | null;
  Brand?: string | null;
  Color?: string | null;
  Location: string;
  EventAt: Date | string;
}

export interface SmartMatchResult<T extends SmartMatchReportInput> {
  report: T;
  MatchScore: number;
  MatchReasons: string[];
}

const STOP_WORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'pada', 'untuk', 'dengan', 'atau', 'ini', 'itu',
  'ada', 'adalah', 'saya', 'aku', 'kami', 'barang', 'hilang', 'ditemukan', 'temuan',
  'kehilangan', 'warna', 'milik', 'sekitar', 'dekat', 'area', 'kampus', 'gedung',
  'lantai', 'ruang', 'ruangan', 'the', 'and', 'for', 'with', 'found', 'lost',
]);

export function tokenizeText(raw?: string | null): string[] {
  if (!raw) return [];
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  return Array.from(new Set(cleaned));
}

function normalizeSimple(raw?: string | null): string {
  return (raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function countOverlap(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setB = new Set(b);
  let matches = 0;
  for (const token of a) {
    if (setB.has(token)) {
      matches++;
    } else if (token.length >= 4) {
      // Partial prefix match untuk variasi ejaan ringan (mis. "laptop" / "laptops", "kunci" / "kuncinya")
      for (const other of setB) {
        if (other.length >= 4 && (other.includes(token) || token.includes(other))) {
          matches += 0.7;
          break;
        }
      }
    }
  }
  return matches;
}

export function scoreReportMatch(
  source: SmartMatchReportInput,
  candidate: SmartMatchReportInput
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  // 1. Kategori sama (+30)
  if (source.CategoryId && candidate.CategoryId && source.CategoryId === candidate.CategoryId) {
    score += 30;
    reasons.push('Kategori sama');
  }

  // 2. Merek cocok (+25)
  const srcBrand = normalizeSimple(source.Brand);
  const candBrand = normalizeSimple(candidate.Brand);
  const candTitleAndDesc = normalizeSimple(`${candidate.Title} ${candidate.Description ?? ''}`);
  const srcTitleAndDesc = normalizeSimple(`${source.Title} ${source.Description ?? ''}`);

  if (srcBrand && candBrand && (srcBrand === candBrand || srcBrand.includes(candBrand) || candBrand.includes(srcBrand))) {
    score += 25;
    reasons.push('Merek cocok');
  } else if (
    (srcBrand && srcBrand.length >= 3 && candTitleAndDesc.includes(srcBrand)) ||
    (candBrand && candBrand.length >= 3 && srcTitleAndDesc.includes(candBrand))
  ) {
    score += 20;
    reasons.push('Merek disebut');
  }

  // 3. Warna sama (+15)
  const srcColor = normalizeSimple(source.Color);
  const candColor = normalizeSimple(candidate.Color);
  if (srcColor && candColor && (srcColor === candColor || srcColor.includes(candColor) || candColor.includes(srcColor))) {
    score += 15;
    reasons.push('Warna sama');
  } else if (
    (srcColor && srcColor.length >= 3 && candTitleAndDesc.includes(srcColor)) ||
    (candColor && candColor.length >= 3 && srcTitleAndDesc.includes(candColor))
  ) {
    score += 10;
    reasons.push('Warna mirip');
  }

  // 4. Kemiripan kata kunci Judul & Deskripsi (maks +35)
  const srcTitleTokens = tokenizeText(source.Title);
  const candTitleTokens = tokenizeText(candidate.Title);
  const titleOverlap = countOverlap(srcTitleTokens, candTitleTokens);

  const srcTextTokens = tokenizeText(`${source.Title} ${source.Description ?? ''}`);
  const candTextTokens = tokenizeText(`${candidate.Title} ${candidate.Description ?? ''}`);
  const textOverlap = countOverlap(srcTextTokens, candTextTokens);

  const keywordPoints = Math.min(35, Math.round(titleOverlap * 16 + Math.max(0, textOverlap - titleOverlap) * 6));
  if (keywordPoints >= 10) {
    score += keywordPoints;
    reasons.push('Kata kunci mirip');
  }

  // 5. Kemiripan Lokasi (maks +20)
  const srcLocTokens = tokenizeText(source.Location);
  const candLocTokens = tokenizeText(candidate.Location);
  const locOverlap = countOverlap(srcLocTokens, candLocTokens);
  if (locOverlap > 0) {
    const locPoints = Math.min(20, Math.round(locOverlap * 12));
    score += locPoints;
    reasons.push('Lokasi berdekatan');
  }

  // 6. Kedekatan waktu kejadian (maks +15, hanya menambah bobot jika sudah ada kemiripan substansi)
  if (score > 0) {
    const srcTime = new Date(source.EventAt).getTime();
    const candTime = new Date(candidate.EventAt).getTime();
    if (!Number.isNaN(srcTime) && !Number.isNaN(candTime)) {
      const diffDays = Math.abs(srcTime - candTime) / (1000 * 60 * 60 * 24);
      if (diffDays <= 3) {
        score += 15;
        reasons.push('Waktu berdekatan');
      } else if (diffDays <= 7) {
        score += 10;
      } else if (diffDays <= 30) {
        score += 5;
      }
    }
  }

  // Normalisasi proporsional dari total bobot maks 140 ke skala 0..100 agar tidak terjadi tabrakan clamping
  const MAX_RAW_SCORE = 140;
  const normalizedScore = score > 0 ? Math.min(100, Math.max(1, Math.round((score / MAX_RAW_SCORE) * 100))) : 0;
  return { score: normalizedScore, reasons };
}

export function rankSimilarReports<T extends SmartMatchReportInput>(
  source: SmartMatchReportInput,
  candidates: T[],
  limit = 4
): SmartMatchResult<T>[] {
  const srcTime = new Date(source.EventAt).getTime();

  return candidates
    .filter((c) => c.Id !== source.Id)
    .map((candidate) => {
      const { score, reasons } = scoreReportMatch(source, candidate);
      const candTime = new Date(candidate.EventAt).getTime();
      const timeDiff =
        Number.isNaN(srcTime) || Number.isNaN(candTime)
          ? Number.MAX_SAFE_INTEGER
          : Math.abs(srcTime - candTime);

      return {
        report: candidate,
        MatchScore: score,
        MatchReasons: reasons,
        _timeDiff: timeDiff,
      };
    })
    .filter((item) => item.MatchScore > 0)
    .sort((a, b) => {
      if (b.MatchScore !== a.MatchScore) {
        return b.MatchScore - a.MatchScore;
      }
      return a._timeDiff - b._timeDiff;
    })
    .slice(0, limit)
    .map(({ report, MatchScore, MatchReasons }) => ({
      report,
      MatchScore,
      MatchReasons,
    }));
}
