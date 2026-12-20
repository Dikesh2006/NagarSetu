import { Link } from 'react-router-dom';

export default function Logo({ to = '/', size = 'md' }) {
  const iconSize = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group focus:outline-none shrink-0">
      <div
        className={`${iconSize} rounded-xl bg-[#172124] border border-[#303A3D] group-hover:border-[#23B4AC] flex items-center justify-center transition-colors shrink-0`}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-5 h-5 text-[#23B4AC]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 18h18" />
          <path d="M5 18v-4a7 7 0 0 1 14 0v4" />
          <path d="M9 18v-3a3 3 0 0 1 6 0v3" />
          <circle cx="12" cy="5.5" r="1.5" fill="#C9A146" stroke="none" />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className={`${textSize} font-bold tracking-tight text-[#EDEEEF]`}>
          Nagar<span className="text-[#23B4AC]">Setu</span>
        </span>
        <span className="text-[10px] font-mono font-medium tracking-widest uppercase mt-1 text-[#A5A8A9]">
          Urban Ops • SIH25031
        </span>
      </div>
    </Link>
  );
}
