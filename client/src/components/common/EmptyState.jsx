import { Inbox } from 'lucide-react';

export default function EmptyState({
  icon: Icon = Inbox,
  title = 'No records found',
  description = 'Try adjusting your filters or check back later.',
  action,
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 bg-[#172124] rounded-xl border border-dashed border-[#303A3D]">
      <div className="w-12 h-12 rounded-xl bg-[#101719] border border-[#303A3D] text-[#A5A8A9] flex items-center justify-center mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-semibold text-[#EDEEEF]">{title}</h3>
      <p className="mt-1 text-xs text-[#A5A8A9] max-w-md">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
