const AI_STATUS_META = {
  ai_verified: {
    label: 'AI Verified',
    cls: 'bg-[#122D2B] text-[#23B4AC] border-[#23B4AC]/50',
    dot: 'bg-[#23B4AC]',
  },
  needs_manual_review: {
    label: 'Needs Manual Review',
    cls: 'bg-[#2C2617] text-[#C9A146] border-[#C9A146]/50',
    dot: 'bg-[#C9A146]',
  },
  rejected: {
    label: 'Rejected',
    cls: 'bg-[#2E1A1E] text-[#F87171] border-[#F87171]/45',
    dot: 'bg-[#F87171]',
  },
  pending: {
    label: 'Pending Analysis',
    cls: 'bg-[#101719] text-[#A5A8A9] border-[#303A3D]',
    dot: 'bg-[#A5A8A9]',
  },
};

export default function AiStatusBadge({ status }) {
  const meta = AI_STATUS_META[status] || AI_STATUS_META.pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-mono font-semibold border ${meta.cls}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}
