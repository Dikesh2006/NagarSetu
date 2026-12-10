import { PRIORITY_META } from '../../utils/constants';

export default function PriorityBadge({ priority }) {
  const meta = PRIORITY_META[priority] || PRIORITY_META.medium;
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-semibold border uppercase tracking-wider ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}
