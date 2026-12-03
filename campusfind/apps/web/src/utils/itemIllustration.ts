import smartphoneIllustration from '../assets/illustrations/smartphone.svg';
import laptopIllustration from '../assets/illustrations/laptop.svg';
import flashdriveIllustration from '../assets/illustrations/flashdrive.svg';
import walletIllustration from '../assets/illustrations/wallet.svg';
import keysIllustration from '../assets/illustrations/keys.svg';
import documentIllustration from '../assets/illustrations/document.svg';
import notebookIllustration from '../assets/illustrations/notebook.svg';
import bagIllustration from '../assets/illustrations/bag.svg';
import electronicsIllustration from '../assets/illustrations/electronics.svg';
import accessoriesIllustration from '../assets/illustrations/accessories.svg';
import clothingIllustration from '../assets/illustrations/clothing.svg';
import otherIllustration from '../assets/illustrations/other.svg';

export type IllustrationKey =
  | 'smartphone'
  | 'laptop'
  | 'flashdrive'
  | 'wallet'
  | 'keys'
  | 'document'
  | 'notebook'
  | 'bag'
  | 'electronics'
  | 'accessories'
  | 'clothing'
  | 'other';

export interface ItemIllustration {
  key: IllustrationKey;
  src: string;
  label: string;
}

export interface ReportIllustrationInput {
  title?: string | null;
  categoryName?: string | null;
  description?: string | null;
  brand?: string | null;
}

export const ITEM_ILLUSTRATIONS: Record<IllustrationKey, ItemIllustration> = {
  smartphone: {
    key: 'smartphone',
    src: smartphoneIllustration,
    label: 'Ilustrasi Smartphone',
  },
  laptop: {
    key: 'laptop',
    src: laptopIllustration,
    label: 'Ilustrasi Laptop',
  },
  flashdrive: {
    key: 'flashdrive',
    src: flashdriveIllustration,
    label: 'Ilustrasi Flashdisk',
  },
  wallet: {
    key: 'wallet',
    src: walletIllustration,
    label: 'Ilustrasi Dompet',
  },
  keys: {
    key: 'keys',
    src: keysIllustration,
    label: 'Ilustrasi Kunci',
  },
  document: {
    key: 'document',
    src: documentIllustration,
    label: 'Ilustrasi Dokumen & Kartu',
  },
  notebook: {
    key: 'notebook',
    src: notebookIllustration,
    label: 'Ilustrasi Buku & Alat Tulis',
  },
  bag: {
    key: 'bag',
    src: bagIllustration,
    label: 'Ilustrasi Tas',
  },
  electronics: {
    key: 'electronics',
    src: electronicsIllustration,
    label: 'Ilustrasi Elektronik',
  },
  accessories: {
    key: 'accessories',
    src: accessoriesIllustration,
    label: 'Ilustrasi Aksesori',
  },
  clothing: {
    key: 'clothing',
    src: clothingIllustration,
    label: 'Ilustrasi Pakaian',
  },
  other: {
    key: 'other',
    src: otherIllustration,
    label: 'Ilustrasi Barang',
  },
};

const KEYWORD_MATCHERS: Array<{ key: IllustrationKey; pattern: RegExp }> = [
  {
    key: 'flashdrive',
    pattern: /\b(flashdisk|flasdisk|flash\s*drive|usb|pendrive|thumb\s*drive|sandisk)\b/i,
  },
  {
    key: 'laptop',
    pattern: /\b(laptop|macbook|zenbook|thinkpad|vivobook|ideapad|chromebook|ultrabook|rog|asus\s+zenbook|notebook\s+pc)\b/i,
  },
  {
    key: 'smartphone',
    pattern: /\b(hp|handphone|smartphone|iphone|xiaomi|xiamoi|redmi|poco|samsung\s*galaxy|oppo|vivo|realme|pixel|ponsel|telepon)\b/i,
  },
  {
    key: 'wallet',
    pattern: /\b(dompet|wallet|card\s*holder|cardholder)\b/i,
  },
  {
    key: 'keys',
    pattern: /\b(kunci|keys?|gantungan\s*kunci)\b/i,
  },
  {
    key: 'bag',
    pattern: /\b(tas|ransel|backpack|totebag|tote\s*bag|selempang|sling\s*bag|pouch|koper)\b/i,
  },
  {
    key: 'document',
    pattern: /\b(ktm|ktp|sim|stnk|paspor|passport|kartu|dokumen|ijazah|sertifikat|berkas|atm)\b/i,
  },
  {
    key: 'notebook',
    pattern: /\b(buku|catatan|binder|modul|diktat|novel|pulpen|pensil|alat\s*tulis|kotak\s*pensil)\b/i,
  },
  {
    key: 'clothing',
    pattern: /\b(jaket|hoodie|almamater|jas|baju|kaos|kemeja|sweater|celana|sepatu|topi|kerudung|hijab|pakaian)\b/i,
  },
  {
    key: 'accessories',
    pattern: /\b(jam\s*tangan|smartwatch|kacamata|gelang|cincin|kalung|anting|aksesori|aksesoris)\b/i,
  },
  {
    key: 'electronics',
    pattern: /\b(charger|power\s*bank|powerbank|earphone|headset|headphone|airpods|tws|mouse|keyboard|tablet|ipad|kamera|kalkulator|harddisk|ssd|elektronik)\b/i,
  },
];

const CATEGORY_MATCHERS: Array<{ key: IllustrationKey; pattern: RegExp }> = [
  { key: 'wallet', pattern: /dompet/i },
  { key: 'keys', pattern: /kunci/i },
  { key: 'document', pattern: /dokumen/i },
  { key: 'notebook', pattern: /buku|alat\s*tulis/i },
  { key: 'electronics', pattern: /elektronik/i },
  { key: 'accessories', pattern: /aksesori/i },
  { key: 'clothing', pattern: /pakaian/i },
];

function matchByKeywords(text: string): IllustrationKey | null {
  if (!text.trim()) return null;
  for (const matcher of KEYWORD_MATCHERS) {
    if (matcher.pattern.test(text)) {
      return matcher.key;
    }
  }
  return null;
}

export function resolveItemIllustration(input: ReportIllustrationInput): ItemIllustration {
  const titleText = (input.title || '').trim();
  const secondaryText = [input.brand || '', input.description || ''].join(' ').trim();
  const categoryText = (input.categoryName || '').trim();

  // 1. Prioritaskan nama/judul barang agar akurat (mis. Flasdisk di kategori Elektronik -> flashdrive)
  const titleMatch = matchByKeywords(titleText);
  if (titleMatch) {
    return ITEM_ILLUSTRATIONS[titleMatch];
  }

  // 2. Cek merek/deskripsi barang bila judul belum spesifik
  const secondaryMatch = matchByKeywords(secondaryText);
  if (secondaryMatch) {
    return ITEM_ILLUSTRATIONS[secondaryMatch];
  }

  // 3. Fallback ke kategori resmi yang terdaftar di database
  if (categoryText) {
    for (const matcher of CATEGORY_MATCHERS) {
      if (matcher.pattern.test(categoryText)) {
        return ITEM_ILLUSTRATIONS[matcher.key];
      }
    }
  }

  // 4. Fallback terakhir (kategori Lainnya / tidak diketahui)
  return ITEM_ILLUSTRATIONS.other;
}
