import Complaint, { OPEN_COMPLAINT_STATUSES } from '../models/Complaint.js';
import SystemSetting from '../models/SystemSetting.js';

const CATEGORY_RULES = [
  {
    category: 'Roads & Potholes',
    defaultSubcategory: 'Road Damage / Pothole',
    weight: 14,
    keywords: [
      { term: 'pothole', weight: 4, sub: 'Potholes' },
      { term: 'potholes', weight: 4, sub: 'Potholes' },
      { term: 'road', weight: 2, sub: 'Road Damage' },
      { term: 'asphalt', weight: 3, sub: 'Road Surface' },
      { term: 'crater', weight: 3, sub: 'Potholes' },
      { term: 'speed breaker', weight: 3, sub: 'Speed Breaker' },
      { term: 'divider', weight: 2, sub: 'Median / Divider' },
      { term: 'footpath', weight: 2, sub: 'Footpath' },
      { term: 'pavement', weight: 2, sub: 'Footpath' },
      { term: 'highway', weight: 2, sub: 'Road Damage' },
      { term: 'traffic', weight: 1, sub: 'Road Safety' },
      { term: 'accident', weight: 2, sub: 'Road Hazard' },
    ],
  },
  {
    category: 'Streetlights',
    defaultSubcategory: 'Non-functional Streetlight',
    weight: 15,
    keywords: [
      { term: 'streetlight', weight: 5, sub: 'Streetlight Outage' },
      { term: 'street light', weight: 5, sub: 'Streetlight Outage' },
      { term: 'lamp', weight: 3, sub: 'Lamp Pole' },
      { term: 'dark', weight: 2, sub: 'Dark Stretch' },
      { term: 'flickering', weight: 4, sub: 'Flickering Light' },
      { term: 'pole', weight: 2, sub: 'Electric Pole' },
      { term: 'bulb', weight: 3, sub: 'LED Replacement' },
      { term: 'led', weight: 2, sub: 'LED Replacement' },
      { term: 'wire', weight: 3, sub: 'Exposed Wiring' },
      { term: 'sparking', weight: 4, sub: 'Electrical Hazard' },
      { term: 'night', weight: 1, sub: 'Dark Stretch' },
    ],
  },
  {
    category: 'Garbage & Sanitation',
    defaultSubcategory: 'Garbage Overflow',
    weight: 13,
    keywords: [
      { term: 'garbage', weight: 5, sub: 'Garbage Overflow' },
      { term: 'trash', weight: 4, sub: 'Waste Accumulation' },
      { term: 'waste', weight: 4, sub: 'Waste Accumulation' },
      { term: 'dustbin', weight: 4, sub: 'Overflowing Bin' },
      { term: 'bin', weight: 2, sub: 'Overflowing Bin' },
      { term: 'dump', weight: 4, sub: 'Illegal Dumping' },
      { term: 'litter', weight: 3, sub: 'Littering' },
      { term: 'smell', weight: 3, sub: 'Sanitation Hazard' },
      { term: 'stink', weight: 3, sub: 'Sanitation Hazard' },
      { term: 'dead animal', weight: 5, sub: 'Dead Animal Removal' },
      { term: 'sweeping', weight: 3, sub: 'Street Sweeping' },
      { term: 'sanitation', weight: 4, sub: 'Sanitation' },
      { term: 'mosquito', weight: 2, sub: 'Vector Control' },
    ],
  },
  {
    category: 'Water Leakage',
    defaultSubcategory: 'Pipeline Leakage',
    weight: 18,
    keywords: [
      { term: 'water', weight: 3, sub: 'Water Leakage' },
      { term: 'pipe', weight: 4, sub: 'Broken Pipeline' },
      { term: 'pipeline', weight: 5, sub: 'Broken Pipeline' },
      { term: 'leak', weight: 4, sub: 'Pipeline Leakage' },
      { term: 'leakage', weight: 5, sub: 'Pipeline Leakage' },
      { term: 'burst', weight: 4, sub: 'Burst Main' },
      { term: 'tap', weight: 2, sub: 'Public Tap' },
      { term: 'contaminated', weight: 4, sub: 'Water Contamination' },
      { term: 'supply', weight: 2, sub: 'Water Supply' },
      { term: 'overhead tank', weight: 4, sub: 'Tank Overflow' },
      { term: 'valve', weight: 3, sub: 'Valve Leakage' },
    ],
  },
  {
    category: 'Drainage',
    defaultSubcategory: 'Blocked Drain / Manhole',
    weight: 17,
    keywords: [
      { term: 'drain', weight: 5, sub: 'Blocked Drain' },
      { term: 'drainage', weight: 5, sub: 'Blocked Drain' },
      { term: 'sewer', weight: 5, sub: 'Sewer Overflow' },
      { term: 'sewage', weight: 5, sub: 'Sewer Overflow' },
      { term: 'manhole', weight: 5, sub: 'Open Manhole' },
      { term: 'clogged', weight: 4, sub: 'Clogged Storm Drain' },
      { term: 'waterlogging', weight: 5, sub: 'Waterlogging' },
      { term: 'flooding', weight: 4, sub: 'Waterlogging' },
      { term: 'nala', weight: 4, sub: 'Nala Overflow' },
      { term: 'gutter', weight: 4, sub: 'Gutter Blockage' },
      { term: 'overflow', weight: 2, sub: 'Drain Overflow' },
    ],
  },
  {
    category: 'Public Infrastructure',
    defaultSubcategory: 'Public Facility Maintenance',
    weight: 12,
    keywords: [
      { term: 'park', weight: 4, sub: 'Park Maintenance' },
      { term: 'bench', weight: 3, sub: 'Park Furniture' },
      { term: 'bus stop', weight: 4, sub: 'Bus Shelter' },
      { term: 'shelter', weight: 3, sub: 'Bus Shelter' },
      { term: 'toilet', weight: 4, sub: 'Public Restroom' },
      { term: 'washroom', weight: 4, sub: 'Public Restroom' },
      { term: 'signboard', weight: 3, sub: 'Signage' },
      { term: 'signage', weight: 3, sub: 'Signage' },
      { term: 'railing', weight: 3, sub: 'Safety Railing' },
      { term: 'boundary', weight: 3, sub: 'Boundary Wall' },
      { term: 'playground', weight: 4, sub: 'Playground Equipment' },
      { term: 'building', weight: 2, sub: 'Civic Building' },
    ],
  },
];

export const getCategoryWeight = (category) => {
  const found = CATEGORY_RULES.find((r) => r.category === category);
  return found ? found.weight : 12;
};

/**
 * Computes Haversine distance in meters between two [lat, lng] pairs.
 */
export const haversineMeters = (lat1, lng1, lat2, lng2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
};

/**
 * Rule-based transparent category suggestion using weighted keyword matching.
 */
export const suggestCategory = (text = '') => {
  const normalized = String(text).toLowerCase().trim();
  if (!normalized || normalized.length < 3) {
    return {
      suggestedCategory: null,
      suggestedSubcategory: null,
      confidence: 0,
      matchedKeywords: [],
      method: 'rule-based-keyword-matcher',
      explanation: 'Enter at least a few words describing the civic issue to get a rule-based category suggestion.',
    };
  }

  const results = CATEGORY_RULES.map((rule) => {
    let score = 0;
    const matched = [];
    let bestSub = rule.defaultSubcategory;
    let bestKeywordWeight = 0;

    for (const kw of rule.keywords) {
      if (normalized.includes(kw.term)) {
        score += kw.weight;
        matched.push(kw.term);
        if (kw.weight > bestKeywordWeight) {
          bestKeywordWeight = kw.weight;
          bestSub = kw.sub;
        }
      }
    }

    return {
      category: rule.category,
      subcategory: bestSub,
      score,
      matchedKeywords: matched,
    };
  }).sort((a, b) => b.score - a.score);

  const top = results[0];
  const totalScore = results.reduce((sum, r) => sum + r.score, 0);

  if (!top || top.score === 0) {
    return {
      suggestedCategory: null,
      suggestedSubcategory: null,
      confidence: 0,
      matchedKeywords: [],
      method: 'rule-based-keyword-matcher',
      explanation: 'No specific category keywords matched yet. Please select the best category manually.',
    };
  }

  const dominance = totalScore > 0 ? top.score / totalScore : 0;
  const confidence = Math.min(95, Math.max(35, Math.round(dominance * 75 + Math.min(top.score, 10) * 2)));

  return {
    suggestedCategory: top.category,
    suggestedSubcategory: top.subcategory,
    confidence,
    matchedKeywords: top.matchedKeywords,
    method: 'rule-based-keyword-matcher',
    explanation: `Matched keywords (${top.matchedKeywords.join(', ')}) mapped via transparent rule-based rules.`,
  };
};

export const getOrCreateSettings = async () => {
  let settings = await SystemSetting.findOne({ key: 'default' }).lean();
  if (!settings) {
    settings = await SystemSetting.create({ key: 'default' });
    settings = settings.toObject();
  }
  return settings;
};

/**
 * Finds potentially duplicate complaints based on category, distance proximity, and submission window.
 */
export const detectDuplicateComplaints = async ({
  category,
  lat,
  lng,
  excludeComplaintId = null,
  radiusMeters,
  windowDays,
}) => {
  const settings = await getOrCreateSettings();
  const effectiveRadius = radiusMeters ?? settings.duplicateRadiusMeters ?? 350;
  const effectiveDays = windowDays ?? settings.duplicateWindowDays ?? 14;

  const sinceDate = new Date(Date.now() - effectiveDays * 24 * 60 * 60 * 1000);

  const query = {
    category,
    status: { $in: OPEN_COMPLAINT_STATUSES },
    createdAt: { $gte: sinceDate },
  };
  if (excludeComplaintId) {
    query._id = { $ne: excludeComplaintId };
  }

  const candidates = await Complaint.find(query)
    .select('complaintId title category status priority location createdAt')
    .lean();

  const matches = [];
  for (const item of candidates) {
    const [cLng, cLat] = item.location?.coordinates || [];
    if (typeof cLat !== 'number' || typeof cLng !== 'number') continue;
    const distanceMeters = haversineMeters(Number(lat), Number(lng), cLat, cLng);
    if (distanceMeters <= effectiveRadius) {
      matches.push({
        complaintRef: item._id,
        complaintId: item.complaintId,
        title: item.title,
        status: item.status,
        priority: item.priority,
        area: item.location?.area || '',
        createdAt: item.createdAt,
        distanceMeters,
      });
    }
  }

  matches.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return {
    radiusMeters: effectiveRadius,
    windowDays: effectiveDays,
    matches,
  };
};

/**
 * Transparent rule-based priority calculation.
 */
export const calculatePriorityScore = ({
  urgency = 'medium',
  category = 'Public Infrastructure',
  nearbyReportsCount = 0,
  createdAt = new Date(),
  departmentPriorityBoost = 0,
  weights = {},
}) => {
  const w = {
    criticalUrgency: weights.criticalUrgency ?? 55,
    highUrgency: weights.highUrgency ?? 40,
    mediumUrgency: weights.mediumUrgency ?? 25,
    lowUrgency: weights.lowUrgency ?? 10,
    perNearbyReport: weights.perNearbyReport ?? 10,
    agePerDay: weights.agePerDay ?? 2,
  };

  const urgencyMap = {
    critical: w.criticalUrgency,
    high: w.highUrgency,
    medium: w.mediumUrgency,
    low: w.lowUrgency,
  };

  const urgencyPoints = urgencyMap[urgency] ?? w.mediumUrgency;
  const nearbyReportsPoints = Math.min(25, nearbyReportsCount * w.perNearbyReport);
  const categoryWeightPoints = Math.max(0, getCategoryWeight(category) + Number(departmentPriorityBoost || 0));
  const ageDays = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24)));
  const agePoints = Math.min(15, ageDays * w.agePerDay);

  const total = Math.min(100, Math.max(0, urgencyPoints + nearbyReportsPoints + categoryWeightPoints + agePoints));

  let priority = 'low';
  if (total >= 78) priority = 'critical';
  else if (total >= 58) priority = 'high';
  else if (total >= 35) priority = 'medium';

  return {
    priority,
    priorityScore: total,
    priorityBreakdown: {
      urgencyPoints,
      nearbyReportsPoints,
      categoryWeightPoints,
      agePoints,
      total,
    },
  };
};

/**
 * Spatial hotspot detection using greedy proximity clustering over active complaints.
 */
export const detectHotspots = (complaints, { radiusMeters = 800, minComplaints = 2 } = {}) => {
  const active = complaints.filter(
    (c) =>
      c.status !== 'rejected' &&
      Array.isArray(c.location?.coordinates) &&
      c.location.coordinates.length === 2
  );

  const visited = new Set();
  const hotspots = [];

  for (let i = 0; i < active.length; i++) {
    const seed = active[i];
    const seedId = String(seed._id);
    if (visited.has(seedId)) continue;

    const [sLng, sLat] = seed.location.coordinates;
    const cluster = [seed];
    visited.add(seedId);

    for (let j = i + 1; j < active.length; j++) {
      const candidate = active[j];
      const candId = String(candidate._id);
      if (visited.has(candId)) continue;
      const [cLng, cLat] = candidate.location.coordinates;
      const dist = haversineMeters(sLat, sLng, cLat, cLng);
      if (dist <= radiusMeters) {
        cluster.push(candidate);
        visited.add(candId);
      }
    }

    if (cluster.length >= minComplaints) {
      const avgLat =
        cluster.reduce((sum, c) => sum + c.location.coordinates[1], 0) / cluster.length;
      const avgLng =
        cluster.reduce((sum, c) => sum + c.location.coordinates[0], 0) / cluster.length;

      const categoryCounts = {};
      const areaCounts = {};
      let unresolvedCount = 0;
      let highOrCriticalCount = 0;

      for (const item of cluster) {
        categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
        const area = item.location?.area || 'Bhopal';
        areaCounts[area] = (areaCounts[area] || 0) + 1;
        if (OPEN_COMPLAINT_STATUSES.includes(item.status)) {
          unresolvedCount += 1;
        }
        if (['high', 'critical'].includes(item.priority)) {
          highOrCriticalCount += 1;
        }
      }

      const dominantCategory = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Mixed';
      const areaName = Object.entries(areaCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Bhopal';
      const severity =
        cluster.length >= 4 || highOrCriticalCount >= 2 ? 'high' : 'moderate';

      hotspots.push({
        id: `hotspot-${hotspots.length + 1}`,
        area: areaName,
        lat: Number(avgLat.toFixed(6)),
        lng: Number(avgLng.toFixed(6)),
        radiusMeters,
        totalComplaints: cluster.length,
        unresolvedCount,
        highOrCriticalCount,
        dominantCategory,
        severity,
      });
    }
  }

  return hotspots.sort((a, b) => b.totalComplaints - a.totalComplaints);
};
