import React from 'react';

const STATUS_MAP: Record<string, { label: string; dot: string; classes: string }> = {
  PENDING:   { label: 'Menunggu',     dot: 'bg-amber-500',   classes: 'bg-[#FDF6E3] text-[#8A5A00] border-[#EFE0B4]' },
  OPEN:      { label: 'Aktif',        dot: 'bg-[#2E7D5B]',   classes: 'bg-[#EAF4EE] text-[#144733] border-[#CBE3D5]' },
  MATCHED:   { label: 'Cocok',        dot: 'bg-[#1D5B6E]',   classes: 'bg-[#E6F2F5] text-[#144656] border-[#C4DFE6]' },
  CLAIMED:   { label: 'Diklaim',      dot: 'bg-[#D95B43]',   classes: 'bg-[#FFF0EC] text-[#9E3522] border-[#FAD5CB]' },
  RETURNED:  { label: 'Dikembalikan', dot: 'bg-[#3D6E29]',   classes: 'bg-[#EEF6DC] text-[#2B501C] border-[#D5E6B1]' },
  REJECTED:  { label: 'Ditolak',      dot: 'bg-[#C84332]',   classes: 'bg-[#FDECE9] text-[#8E261A] border-[#F5C6BF]' },
  ARCHIVED:  { label: 'Diarsipkan',   dot: 'bg-[#7A8780]',   classes: 'bg-[#EFF1EC] text-[#4E5C55] border-[#DCE1D7]' },
  // Claim statuses
  APPROVED:  { label: 'Disetujui',    dot: 'bg-[#3D6E29]',   classes: 'bg-[#EEF6DC] text-[#2B501C] border-[#D5E6B1]' },
  CANCELLED: { label: 'Dibatalkan',   dot: 'bg-[#7A8780]',   classes: 'bg-[#EFF1EC] text-[#4E5C55] border-[#DCE1D7]' },
  COMPLETED: { label: 'Selesai',      dot: 'bg-[#1D6B5E]',   classes: 'bg-[#E5F4F1] text-[#134D43] border-[#C0E2DC]' },
};

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const config = STATUS_MAP[status] ?? {
    label: status,
    dot: 'bg-[#7A8780]',
    classes: 'bg-[#EFF1EC] text-[#4E5C55] border-[#DCE1D7]',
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
