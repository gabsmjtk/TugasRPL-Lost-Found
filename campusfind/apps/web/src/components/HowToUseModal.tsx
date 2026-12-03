import React, { useEffect, useId, useRef, useState } from 'react';
import {
  X,
  BookOpen,
  FilePlus2,
  ShieldCheck,
  Search,
  FileCheck2,
  Activity,
  ClipboardCheck,
  Scale,
  Handshake,
  AlertTriangle,
  Info,
  CheckCircle2,
} from 'lucide-react';

export type HowToUseRole = 'student' | 'admin';

interface HowToUseModalProps {
  isOpen: boolean;
  onClose: () => void;
  role: HowToUseRole;
  triggerRef?: React.RefObject<HTMLButtonElement | null>;
}

const CLOSE_ANIMATION_MS = 200;

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const STUDENT_STATUS_LEGEND = [
  { code: 'PENDING', tone: 'amber', desc: 'Menunggu pemeriksaan Admin.' },
  { code: 'OPEN', tone: 'forest', desc: 'Laporan telah disetujui dan aktif.' },
  { code: 'APPROVED', tone: 'lime', desc: 'Klaim telah disetujui Admin.' },
  { code: 'REJECTED', tone: 'coral', desc: 'Laporan atau klaim ditolak.' },
  { code: 'RETURNED', tone: 'dark', desc: 'Barang sudah tercatat dikembalikan kepada pemilik.' },
] as const;

const HowToUseModal: React.FC<HowToUseModalProps> = ({
  isOpen,
  onClose,
  role,
  triggerRef,
}) => {
  const titleId = useId();
  const descId = useId();
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  const [rendered, setRendered] = useState(isOpen);
  const [visible, setVisible] = useState(isOpen);

  // Manage smooth 200ms enter / exit transitions
  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      const rafId = window.requestAnimationFrame(() => {
        setVisible(true);
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    setVisible(false);
    const timer = window.setTimeout(() => {
      setRendered(false);
    }, CLOSE_ANIMATION_MS);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  // Focus management, body scroll lock, Escape, and Tab focus trap
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      previouslyFocusedRef.current =
        triggerRef?.current ?? (document.activeElement as HTMLElement | null);

      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      const focusTimer = window.setTimeout(() => {
        closeButtonRef.current?.focus();
      }, 0);

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
          return;
        }

        if (e.key === 'Tab' && modalRef.current) {
          const focusables = Array.from(
            modalRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
          );
          if (focusables.length === 0) return;

          const first = focusables[0];
          const last = focusables[focusables.length - 1];

          if (e.shiftKey) {
            if (
              document.activeElement === first ||
              !modalRef.current.contains(document.activeElement)
            ) {
              e.preventDefault();
              last.focus();
            }
          } else if (
            document.activeElement === last ||
            !modalRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            first.focus();
          }
        }
      };

      document.addEventListener('keydown', handleKeyDown);

      return () => {
        window.clearTimeout(focusTimer);
        document.body.style.overflow = prevOverflow;
        document.removeEventListener('keydown', handleKeyDown);
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      const target = triggerRef?.current ?? previouslyFocusedRef.current;
      if (target && typeof target.focus === 'function') {
        target.focus();
      }
    }
  }, [isOpen, onClose, triggerRef]);

  if (!rendered) return null;

  const isAdmin = role === 'admin';

  return (
    <div
      className={`cf-guide-backdrop ${visible && isOpen ? 'is-open' : ''}`}
      aria-hidden={!isOpen}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={modalRef}
        role={isOpen ? 'dialog' : undefined}
        aria-modal={isOpen ? 'true' : undefined}
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        className={`cf-guide-modal ${visible && isOpen ? 'is-open' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── MODAL HEADER ─────────────────────────────────────────────────── */}
        <header className="cf-guide-header">
          <div className="min-w-0">
            <div className="cf-guide-eyebrow">
              <BookOpen size={13} aria-hidden="true" />
              <span>{isAdmin ? 'Panduan Operasional · Admin' : 'Panduan Pengguna · Mahasiswa'}</span>
            </div>
            <h2 id={titleId} className="cf-guide-title">
              {isAdmin ? (
                <>
                  Panduan <em>Administrator</em>
                </>
              ) : (
                <>
                  Cara Menggunakan <em>CampusFind</em>
                </>
              )}
            </h2>
            <p id={descId} className="cf-guide-subtitle">
              {isAdmin
                ? 'Tiga tanggung jawab utama untuk memastikan laporan dan proses pengembalian barang berjalan dengan benar.'
                : 'Panduan singkat untuk membantu menemukan kembali barang yang hilang atau membantu barang temuan kembali ke pemiliknya.'}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="cf-guide-close"
            aria-label="Tutup panduan"
          >
            <X size={18} />
          </button>
        </header>

        {/* ── SCROLLABLE TIMELINE BODY ─────────────────────────────────────── */}
        <div className="cf-guide-body">
          {isAdmin ? (
            <ol className="cf-guide-timeline" aria-label="Langkah panduan administrator">
              {/* ADMIN 01 */}
              <li className="cf-guide-step">
                <div className="cf-guide-rail" aria-hidden="true">
                  <span className="cf-guide-num">01</span>
                  <span className="cf-guide-line" />
                </div>
                <article className="cf-guide-card">
                  <div className="cf-guide-card-head">
                    <span className="cf-guide-icon tone-amber">
                      <ClipboardCheck size={18} />
                    </span>
                    <div>
                      <span className="cf-guide-step-tag">Langkah 01</span>
                      <h3>Moderasi Laporan</h3>
                    </div>
                  </div>
                  <p className="cf-guide-copy">
                    Buka tab <strong>Laporan</strong> dan periksa laporan berstatus{' '}
                    <span className="cf-guide-code">PENDING</span> sebelum tampil di katalog publik.
                  </p>
                  <div className="cf-guide-subblock">
                    <span className="cf-guide-sublabel">Hal yang perlu diperiksa</span>
                    <ul className="cf-guide-list">
                      <li>Kejelasan nama dan deskripsi barang.</li>
                      <li>Kesesuaian foto dengan laporan.</li>
                      <li>Lokasi dan tanggal kejadian.</li>
                      <li>Kategori barang.</li>
                      <li>Informasi sensitif yang tidak seharusnya dipublikasikan.</li>
                    </ul>
                  </div>
                  <div className="cf-guide-subblock">
                    <span className="cf-guide-sublabel">Keputusan moderator</span>
                    <ul className="cf-guide-list">
                      <li>
                        Menyetujui laporan sehingga status menjadi{' '}
                        <span className="cf-guide-code">OPEN</span>.
                      </li>
                      <li>
                        Menolak laporan sehingga status menjadi{' '}
                        <span className="cf-guide-code">REJECTED</span>.
                      </li>
                      <li>Menambahkan catatan moderator bila diperlukan.</li>
                    </ul>
                  </div>
                </article>
              </li>

              {/* ADMIN 02 */}
              <li className="cf-guide-step">
                <div className="cf-guide-rail" aria-hidden="true">
                  <span className="cf-guide-num">02</span>
                  <span className="cf-guide-line" />
                </div>
                <article className="cf-guide-card">
                  <div className="cf-guide-card-head">
                    <span className="cf-guide-icon tone-coral">
                      <Scale size={18} />
                    </span>
                    <div>
                      <span className="cf-guide-step-tag">Langkah 02</span>
                      <h3>Verifikasi Klaim</h3>
                    </div>
                  </div>
                  <p className="cf-guide-copy">
                    Buka tab <strong>Klaim</strong> dan periksa pengajuan klaim yang masih berstatus{' '}
                    <span className="cf-guide-code">PENDING</span>.
                  </p>
                  <div className="cf-guide-subblock">
                    <span className="cf-guide-sublabel">Hal yang perlu diperiksa</span>
                    <ul className="cf-guide-list">
                      <li>Bukti kepemilikan yang diberikan pemohon.</li>
                      <li>Deskripsi ciri khusus barang dibandingkan dengan laporan.</li>
                      <li>Informasi kontak pemohon untuk koordinasi.</li>
                    </ul>
                  </div>
                  <p className="cf-guide-copy mt-2.5">
                    Setujui atau tolak klaim dengan alasan yang jelas. Klaim yang disetujui akan
                    mengubah status laporan menjadi <span className="cf-guide-code">CLAIMED</span>.
                  </p>
                </article>
              </li>

              {/* ADMIN 03 */}
              <li className="cf-guide-step">
                <div className="cf-guide-rail" aria-hidden="true">
                  <span className="cf-guide-num">03</span>
                </div>
                <article className="cf-guide-card">
                  <div className="cf-guide-card-head">
                    <span className="cf-guide-icon tone-lime">
                      <Handshake size={18} />
                    </span>
                    <div>
                      <span className="cf-guide-step-tag">Langkah 03</span>
                      <h3>Catat Serah Terima</h3>
                    </div>
                  </div>
                  <p className="cf-guide-copy">
                    Setelah klaim disetujui, bantu proses pengembalian barang kepada pemiliknya.
                    Setelah barang benar-benar diserahkan:
                  </p>
                  <ul className="cf-guide-list">
                    <li>Isi nama penerima barang.</li>
                    <li>Isi lokasi serah terima.</li>
                    <li>Tambahkan catatan jika diperlukan.</li>
                  </ul>
                  <div className="cf-guide-outcome">
                    <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-[#2B501C]" />
                    <span>
                      Setelah pencatatan berhasil, status laporan berubah menjadi{' '}
                      <span className="cf-guide-code">RETURNED</span> dan status klaim menjadi{' '}
                      <span className="cf-guide-code">COMPLETED</span>.
                    </span>
                  </div>
                  <div className="cf-guide-callout tone-warning">
                    <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                    <span>
                      <strong>Penting:</strong> Admin tidak boleh mencatat serah terima sebelum barang
                      benar-benar diberikan kepada pemiliknya.
                    </span>
                  </div>
                </article>
              </li>
            </ol>
          ) : (
            <ol className="cf-guide-timeline" aria-label="Langkah panduan mahasiswa">
              {/* STUDENT 01 */}
              <li className="cf-guide-step">
                <div className="cf-guide-rail" aria-hidden="true">
                  <span className="cf-guide-num">01</span>
                  <span className="cf-guide-line" />
                </div>
                <article className="cf-guide-card">
                  <div className="cf-guide-card-head">
                    <span className="cf-guide-icon tone-coral">
                      <FilePlus2 size={18} />
                    </span>
                    <div>
                      <span className="cf-guide-step-tag">Langkah 01</span>
                      <h3>Buat Laporan</h3>
                    </div>
                  </div>
                  <p className="cf-guide-copy">
                    Pilih jenis laporan sesuai kondisi yang dialami:
                  </p>
                  <ul className="cf-guide-list">
                    <li>
                      <strong>Barang Hilang:</strong> ketika kehilangan barang milik Anda sendiri.
                    </li>
                    <li>
                      <strong>Barang Ditemukan:</strong> ketika menemukan barang milik orang lain.
                    </li>
                  </ul>
                  <p className="cf-guide-copy mt-2">
                    Lengkapi nama barang, kategori, deskripsi, lokasi, tanggal kejadian, serta foto
                    jika tersedia.
                  </p>
                </article>
              </li>

              {/* STUDENT 02 */}
              <li className="cf-guide-step">
                <div className="cf-guide-rail" aria-hidden="true">
                  <span className="cf-guide-num">02</span>
                  <span className="cf-guide-line" />
                </div>
                <article className="cf-guide-card">
                  <div className="cf-guide-card-head">
                    <span className="cf-guide-icon tone-amber">
                      <ShieldCheck size={18} />
                    </span>
                    <div>
                      <span className="cf-guide-step-tag">Langkah 02</span>
                      <h3>Tunggu Verifikasi Admin</h3>
                    </div>
                  </div>
                  <p className="cf-guide-copy">
                    Setelah laporan dikirim, statusnya menjadi{' '}
                    <span className="cf-guide-code">PENDING</span>. Admin akan memeriksa kejelasan
                    data dan menyetujui laporan terlebih dahulu sebelum ditampilkan di katalog publik.
                  </p>
                </article>
              </li>

              {/* STUDENT 03 */}
              <li className="cf-guide-step">
                <div className="cf-guide-rail" aria-hidden="true">
                  <span className="cf-guide-num">03</span>
                  <span className="cf-guide-line" />
                </div>
                <article className="cf-guide-card">
                  <div className="cf-guide-card-head">
                    <span className="cf-guide-icon tone-forest">
                      <Search size={18} />
                    </span>
                    <div>
                      <span className="cf-guide-step-tag">Langkah 03</span>
                      <h3>Cari Barang</h3>
                    </div>
                  </div>
                  <p className="cf-guide-copy">
                    Gunakan menu <strong>Cari Barang</strong> untuk menelusuri laporan berdasarkan
                    nama, merek, deskripsi, lokasi, atau kategori barang.
                  </p>
                  <div className="cf-guide-callout tone-info">
                    <Info size={15} className="shrink-0 mt-0.5" />
                    <span>
                      Pencocokan antara laporan <strong>LOST</strong> dan <strong>FOUND</strong>{' '}
                      masih dilakukan secara manual melalui katalog.
                    </span>
                  </div>
                </article>
              </li>

              {/* STUDENT 04 */}
              <li className="cf-guide-step">
                <div className="cf-guide-rail" aria-hidden="true">
                  <span className="cf-guide-num">04</span>
                  <span className="cf-guide-line" />
                </div>
                <article className="cf-guide-card">
                  <div className="cf-guide-card-head">
                    <span className="cf-guide-icon tone-lime">
                      <FileCheck2 size={18} />
                    </span>
                    <div>
                      <span className="cf-guide-step-tag">Langkah 04</span>
                      <h3>Ajukan Klaim</h3>
                    </div>
                  </div>
                  <p className="cf-guide-copy">
                    Jika menemukan laporan <strong>FOUND</strong> yang merupakan barang milik Anda,
                    ajukan klaim dengan mengisi tiga informasi berikut:
                  </p>
                  <ul className="cf-guide-list">
                    <li>Jawaban bukti kepemilikan.</li>
                    <li>Deskripsi ciri khusus barang.</li>
                    <li>Nomor telepon aktif untuk koordinasi.</li>
                  </ul>
                  <div className="cf-guide-callout tone-warning">
                    <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                    <span>
                      Jangan membagikan informasi pribadi sensitif (seperti nomor KTP, PIN, atau
                      kata sandi) pada deskripsi publik laporan.
                    </span>
                  </div>
                </article>
              </li>

              {/* STUDENT 05 */}
              <li className="cf-guide-step">
                <div className="cf-guide-rail" aria-hidden="true">
                  <span className="cf-guide-num">05</span>
                </div>
                <article className="cf-guide-card">
                  <div className="cf-guide-card-head">
                    <span className="cf-guide-icon tone-forest">
                      <Activity size={18} />
                    </span>
                    <div>
                      <span className="cf-guide-step-tag">Langkah 05</span>
                      <h3>Pantau Status dan Pengembalian</h3>
                    </div>
                  </div>
                  <p className="cf-guide-copy">
                    Pantau perkembangan laporan dan klaim Anda langsung melalui Dashboard:
                  </p>
                  <div className="cf-guide-status-grid">
                    {STUDENT_STATUS_LEGEND.map(({ code, tone, desc }) => (
                      <div key={code} className="cf-guide-status-row">
                        <span className={`cf-guide-status-pill tone-${tone}`}>{code}</span>
                        <span>{desc}</span>
                      </div>
                    ))}
                  </div>
                  <p className="cf-guide-copy mt-3">
                    Jika klaim disetujui, koordinasikan proses pengambilan barang bersama Admin.
                  </p>
                  <div className="cf-guide-callout tone-info">
                    <Info size={15} className="shrink-0 mt-0.5" />
                    <span>
                      Barang baru dianggap dikembalikan setelah serah terima benar-benar dilakukan
                      dan dicatat oleh Admin.
                    </span>
                  </div>
                </article>
              </li>
            </ol>
          )}
        </div>

        {/* ── MODAL FOOTER ─────────────────────────────────────────────────── */}
        <footer className="cf-guide-footer">
          <span className="cf-guide-footer-note">
            {isAdmin ? 'CampusFind · Panduan Administrator' : 'CampusFind · Panduan Mahasiswa'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="cf-button cf-button-dark !min-h-[44px] !px-6"
          >
            Mengerti, Tutup
          </button>
        </footer>
      </div>
    </div>
  );
};

export default HowToUseModal;
