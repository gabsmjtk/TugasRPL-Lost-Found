import React from 'react';

const STATUS_MAP: Record<string, { label: string; dot: string; classes: string }> = {
  PENDING:   { label: 'Menunggu',     dot: 'bg-[#D99B00]', classes: 'bg-[#FEF8E4] text-[#8A5A00] border-[#F2DB99]' },
  OPEN:      { label: 'Aktif',        dot: 'bg-[#1438B8]', classes: 'bg-[#E8EFFD] text-[#102E99] border-[#C5D6FA]' },
  MATCHED:   { label: 'Cocok',        dot: 'bg-[#5B46D9]', classes: 'bg-[#F0EEFF] text-[#4531B8] border-[#D5CEFA]' },
  CLAIMED:   { label: 'Diklaim',      dot: 'bg-[#E84E1B]', classes: 'bg-[#FFF1EC] text-[#B8380F] border-[#F9CFC0]' },
  RETURNED:  { label: 'Dikembalikan', dot: 'bg-[#0D8A65]', classes: 'bg-[#E8F7F2] text-[#096449] border-[#BBE7D8]' },
  REJECTED:  { label: 'Ditolak',      dot: 'bg-[#D92D20]', classes: 'bg-[#FEF0EF] text-[#A61C12] border-[#F8C8C4]' },
  ARCHIVED:  { label: 'Diarsipkan',   dot: 'bg-[#647087]', classes: 'bg-[#F1F4F9] text-[#434E63] border-[#D5DCE8]' },
  // Claim statuses
  APPROVED:  { label: 'Disetujui',    dot: 'bg-[#0D8A65]', classes: 'bg-[#E8F7F2] text-[#096449] border-[#BBE7D8]' },
  CANCELLED: { label: 'Dibatalkan',   dot: 'bg-[#647087]', classes: 'bg-[#F1F4F9] text-[#434E63] border-[#D5DCE8]' },
  COMPLETED: { label: 'Selesai',      dot: 'bg-[#1438B8]', classes: 'bg-[#E8EFFD] text-[#102E99] border-[#C5D6FA]' },
};

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const config = STATUS_MAP[status] ?? {
    label: status,
    dot: 'bg-[#647087]',
    classes: 'bg-[#F1F4F9] text-[#434E63] border-[#D5DCE8]',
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
