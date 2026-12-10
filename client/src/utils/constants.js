export const BHOPAL_CENTER = [23.2599, 77.4126];

export const BHOPAL_AREAS = [
  'MP Nagar',
  'Arera Colony',
  'Kolar Road',
  'TT Nagar',
  'Habibganj',
  'Shahpura',
  'Old Bhopal',
  'Ashoka Garden',
  'BHEL',
  'Char Imli',
  'Ayodhya Nagar',
  'Bairagarh',
  'Govindpura',
  'Jahangirabad',
];

export const CATEGORIES = [
  {
    name: 'Roads & Potholes',
    subcategories: ['Potholes', 'Road Surface', 'Speed Breaker', 'Footpath', 'Median / Divider'],
    description: 'Damaged roads, dangerous potholes, broken footpaths, and traffic dividers.',
  },
  {
    name: 'Streetlights',
    subcategories: ['Streetlight Outage', 'Flickering Light', 'Electrical Hazard', 'Lamp Pole', 'LED Replacement'],
    description: 'Dark stretches, non-functional LEDs, damaged poles, and exposed wiring.',
  },
  {
    name: 'Garbage & Sanitation',
    subcategories: ['Garbage Overflow', 'Overflowing Bin', 'Illegal Dumping', 'Street Sweeping', 'Sanitation Hazard'],
    description: 'Uncollected waste, overflowing community bins, and sanitation hazards.',
  },
  {
    name: 'Water Leakage',
    subcategories: ['Pipeline Leakage', 'Burst Main', 'Water Contamination', 'Valve Leakage', 'Public Tap'],
    description: 'Broken supply mains, valve leaks, water wastage, and contamination issues.',
  },
  {
    name: 'Drainage',
    subcategories: ['Blocked Drain', 'Open Manhole', 'Waterlogging', 'Sewer Overflow', 'Nala Overflow'],
    description: 'Choked storm drains, uncovered manholes, sewer overflow, and waterlogging.',
  },
  {
    name: 'Public Infrastructure',
    subcategories: ['Park Maintenance', 'Bus Shelter', 'Public Restroom', 'Signage', 'Safety Railing'],
    description: 'Municipal parks, bus shelters, public toilets, railings, and civic signage.',
  },
];

export const CATEGORY_DEPARTMENT_MAP = {
  'Roads & Potholes': 'Public Works Department',
  'Garbage & Sanitation': 'Sanitation Department',
  'Water Leakage': 'Water Supply Department',
  Streetlights: 'Electricity Department',
  Drainage: 'Drainage Department',
  'Public Infrastructure': 'Public Infrastructure Department',
};

export const ACCEPTANCE_META = {
  pending_acceptance: {
    label: 'Pending Acceptance',
    badgeClass: 'bg-[#2C2617] text-[#C9A146] border-[#C9A146]/40',
  },
  accepted: {
    label: 'Accepted',
    badgeClass: 'bg-[#193538] text-[#23B4AC] border-[#23B4AC]/45',
  },
  returned: {
    label: 'Returned / Rejected',
    badgeClass: 'bg-[#2E1A1E] text-[#F87171] border-[#F87171]/40',
  },
};

export const COMPLAINT_STATUS_OPTIONS = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_verification', label: 'Under Verification' },
  { value: 'approved', label: 'Approved' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'work_completed', label: 'Work Completed' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' },
];

export const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
];

export const STATUS_META = {
  submitted: {
    label: 'Submitted',
    badgeClass: 'bg-[#2C2617] text-[#C9A146] border-[#C9A146]/40',
    dotClass: 'bg-[#C9A146]',
  },
  under_verification: {
    label: 'Under Verification',
    badgeClass: 'bg-[#2C2617] text-[#F59E0B] border-[#F59E0B]/40',
    dotClass: 'bg-[#F59E0B]',
  },
  approved: {
    label: 'Approved',
    badgeClass: 'bg-[#1D2D32] text-[#7DD3FC] border-[#38BDF8]/35',
    dotClass: 'bg-[#38BDF8]',
  },
  assigned: {
    label: 'Assigned',
    badgeClass: 'bg-[#193538] text-[#23B4AC] border-[#23B4AC]/45',
    dotClass: 'bg-[#23B4AC]',
  },
  in_progress: {
    label: 'In Progress',
    badgeClass: 'bg-[#2C4348]/60 text-[#23B4AC] border-[#23B4AC]/55',
    dotClass: 'bg-[#23B4AC]',
  },
  work_completed: {
    label: 'Work Completed',
    badgeClass: 'bg-[#163136] text-[#38BDF8] border-[#38BDF8]/45',
    dotClass: 'bg-[#38BDF8]',
  },
  resolved: {
    label: 'Resolved',
    badgeClass: 'bg-[#122D2B] text-[#23B4AC] border-[#23B4AC]/60',
    dotClass: 'bg-[#23B4AC]',
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'bg-[#2E1A1E] text-[#F87171] border-[#F87171]/40',
    dotClass: 'bg-[#F87171]',
  },
  // Legacy aliases
  pending: {
    label: 'Submitted',
    badgeClass: 'bg-[#2C2617] text-[#C9A146] border-[#C9A146]/40',
    dotClass: 'bg-[#C9A146]',
  },
  acknowledged: {
    label: 'Approved',
    badgeClass: 'bg-[#1D2D32] text-[#7DD3FC] border-[#38BDF8]/35',
    dotClass: 'bg-[#38BDF8]',
  },
};

export const PRIORITY_META = {
  low: {
    label: 'Low',
    badgeClass: 'bg-[#101719] text-[#A5A8A9] border-[#303A3D]',
    hex: '#64748B',
    strokeHex: '#94A3B8',
  },
  medium: {
    label: 'Medium',
    badgeClass: 'bg-[#193538] text-[#23B4AC] border-[#23B4AC]/40',
    hex: '#23B4AC',
    strokeHex: '#EDEEEF',
  },
  high: {
    label: 'High',
    badgeClass: 'bg-[#2C2617] text-[#C9A146] border-[#C9A146]/50',
    hex: '#C9A146',
    strokeHex: '#EDEEEF',
  },
  critical: {
    label: 'Critical',
    badgeClass: 'bg-[#3A2714] text-[#F59E0B] border-[#F59E0B]/60',
    hex: '#E59D2C',
    strokeHex: '#060809',
  },
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const formatDateTime = (dateStr) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatRelativeTime = (dateStr) => {
  if (!dateStr) return '';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(dateStr);
};

export const getMediaUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return url.startsWith('/') ? url : `/${url}`;
};
