export default function LoadingSpinner({ label = 'Loading...', fullPage = false }) {
  const wrapperClass = fullPage
    ? 'min-h-[60vh] flex flex-col items-center justify-center gap-3'
    : 'py-10 flex flex-col items-center justify-center gap-3';

  return (
    <div className={wrapperClass}>
      <div className="w-8 h-8 rounded-full border-2 border-[#303A3D] border-t-[#23B4AC] animate-spin" />
      {label && <p className="text-xs font-mono uppercase tracking-wider text-[#A5A8A9]">{label}</p>}
    </div>
  );
}
