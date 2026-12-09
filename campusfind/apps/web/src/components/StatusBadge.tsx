import React from 'react';

const STATUS_MAP: Record<string, { label: string; dot: string; classes: string }> = {
  PENDING:   { label: 'Menunggu',     dot: 'bg-[#F5C469]', classes: 'bg-[#F5C469]/15 text-[#F8D895] border-[#F5C469]/35' },
  OPEN:      { label: 'Aktif',        dot: 'bg-[#6AA7FF]', classes: 'bg-[#6AA7FF]/15 text-[#A7CCFF] border-[#6AA7FF]/35' },
  MATCHED:   { label: 'Cocok',        dot: 'bg-[#C4B8FF]', classes: 'bg-[#C4B8FF]/15 text-[#DED7FF] border-[#C4B8FF]/35' },
  CLAIMED:   { label: 'Diklaim',      dot: 'bg-[#FF8E72]', classes: 'bg-[#FF8E72]/15 text-[#FFC0AE] border-[#FF8E72]/35' },
  RETURNED:  { label: 'Dikembalikan', dot: 'bg-[#8DA38D]', classes: 'bg-[#8DA38D]/20 text-[#DCE7DC] border-[#8DA38D]/40' },
  REJECTED:  { label: 'Ditolak',      dot: 'bg-[#FF6B6B]', classes: 'bg-[#FF6B6B]/16 text-[#FFB8B8] border-[#FF6B6B]/40' },
  ARCHIVED:  { label: 'Diarsipkan',   dot: 'bg-[#B6BBB7]', classes: 'bg-[#B6BBB7]/14 text-[#D6DAD7] border-[#B6BBB7]/30' },
  // Claim statuses
  APPROVED:  { label: 'Disetujui',    dot: 'bg-[#8DA38D]', classes: 'bg-[#8DA38D]/20 text-[#DCE7DC] border-[#8DA38D]/40' },
  CANCELLED: { label: 'Dibatalkan',   dot: 'bg-[#B6BBB7]', classes: 'bg-[#B6BBB7]/14 text-[#D6DAD7] border-[#B6BBB7]/30' },
  COMPLETED: { label: 'Selesai',      dot: 'bg-[#6AA7FF]', classes: 'bg-[#6AA7FF]/16 text-[#B7D5FF] border-[#6AA7FF]/38' },
};

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const config = STATUS_MAP[status] ?? {
    label: status,
    dot: 'bg-[#B6BBB7]',
    classes: 'bg-[#B6BBB7]/14 text-[#D6DAD7] border-[#B6BBB7]/30',
  };
  const sizeClass = size === 'sm' ? 'text-[11px] px-2.5 py-0.5 gap-1.5' : 'text-xs px-3 py-1 gap-1.5';
  return (
    <span className={`inline-flex items-center font-semibold tracking-tight rounded-full border ${config.classes} ${sizeClass}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${config.dot}`} aria-hidden="true" />
      {config.label}
    </span>
  );
};

export default StatusBadge;
