import fs from 'fs';
import crypto from 'crypto';
import Complaint, { COMPLAINT_CATEGORIES, OPEN_COMPLAINT_STATUSES } from '../models/Complaint.js';
import { env, getConfiguredAiProvider } from '../config/env.js';
import { haversineMeters, suggestCategory, getOrCreateSettings } from './smartEngine.js';

const SYSTEM_PROMPT = `You are a municipal civic-issue image verification assistant for NagarSetu.
Analyze the citizen-submitted photo and compare it against the selected category and description.
Valid civic categories: ${COMPLAINT_CATEGORIES.join(', ')}.

Rules:
1. Identify if the photo depicts a genuine civic infrastructure or sanitation issue (potholes/damaged roads, overflowing garbage/dustbins, broken streetlights, water pipeline leakage, blocked drainage/sewage, damaged public infrastructure).
2. Check if the photo is relevant to the selected category.
3. Flag blurry, excessively dark, occluded, screenshot-like, or potentially manipulated/synthetic images.
4. Be conservative: AI visual inspection does NOT prove real-world truth. If uncertain, return "needs_manual_review". Only return "rejected" when the photo is clearly unrelated (e.g., selfie, meme, blank screen, indoor object, screenshot) or unreadable.

Respond ONLY with strict JSON (no markdown fences):
{
  "status": "ai_verified" | "needs_manual_review" | "rejected",
  "confidenceScore": number (0 to 100),
  "detectedCategory": string (one of the valid categories or "None / Irrelevant"),
  "categoryMatch": boolean,
  "qualityFlags": string[] (e.g. "blurry", "dark_image", "unclear", "screenshot_suspected", "manipulated_suspected", "category_mismatch", "low_detail"),
  "reason": string (concise 1-2 sentence explanation)
}`;

export const computeFileSha256 = (filePath) => {
  try {
    if (!filePath || !fs.existsSync(filePath)) return '';
    const buf = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(buf).digest('hex');
  } catch {
    return '';
  }
};

const parseJsonSafe = (rawText = '') => {
  const cleaned = String(rawText)
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  return JSON.parse(match ? match[0] : cleaned);
};

const callGeminiVisionOnce = async ({ modelName, base64, mimeType, category, title, description }) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.ai.timeoutMs);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
      env.ai.geminiApiKey
    )}`;

    const userPrompt = `Selected Category: ${category}\nTitle: ${title || 'N/A'}\nDescription: ${
      description || 'N/A'
    }\n\nAnalyze this image and return the verification JSON.`;

    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: `${SYSTEM_PROMPT}\n\n${userPrompt}` },
              {
                inlineData: {
                  mimeType: mimeType || 'image/jpeg',
                  data: base64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 1024,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const err = new Error(`Gemini API HTTP ${res.status}`);
      err.httpStatus = res.status;
      throw err;
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const textPart = parts.find((p) => typeof p?.text === 'string' && !p.thought) || parts[0];
    const parsed = parseJsonSafe(textPart?.text || '');
    return normalizeVisionOutput(parsed, 'live_ai', modelName);
  } finally {
    clearTimeout(timer);
  }
};

const callGeminiVision = async ({ base64, mimeType, category, title, description }) => {
  const preferredModel = env.ai.geminiModel || 'gemini-3.5-flash-lite';
  try {
    return await callGeminiVisionOnce({
      modelName: preferredModel,
      base64,
      mimeType,
      category,
      title,
      description,
    });
  } catch (err) {
    if (err.httpStatus === 404 && preferredModel !== 'gemini-3.5-flash-lite') {
      return callGeminiVisionOnce({
        modelName: 'gemini-3.5-flash-lite',
        base64,
        mimeType,
        category,
        title,
        description,
      });
    }
    throw err;
  }
};

const callOpenAIVision = async ({ base64, mimeType, category, title, description }) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.ai.timeoutMs);

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.ai.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: env.ai.openaiModel,
        temperature: 0.1,
        max_tokens: 400,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Selected Category: ${category}\nTitle: ${title || 'N/A'}\nDescription: ${
                  description || 'N/A'
                }`,
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:${mimeType || 'image/jpeg'};base64,${base64}`,
                },
              },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`OpenAI API HTTP ${res.status}`);
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content || '';
    const parsed = parseJsonSafe(text);
    return normalizeVisionOutput(parsed, 'live_ai', env.ai.openaiModel);
  } finally {
    clearTimeout(timer);
  }
};

const normalizeVisionOutput = (raw, mode, provider) => {
  const allowedStatuses = ['ai_verified', 'needs_manual_review', 'rejected'];
  let status = allowedStatuses.includes(raw?.status) ? raw.status : 'needs_manual_review';
  const confidenceScore = Math.min(100, Math.max(0, Number(raw?.confidenceScore) || 50));
  const qualityFlags = Array.isArray(raw?.qualityFlags) ? raw.qualityFlags.map(String) : [];
  const categoryMatch = raw?.categoryMatch !== false;

  // Enforce conservative escalation: uncertain or flagged images must go for manual review
  if (
    status === 'ai_verified' &&
    (confidenceScore < 70 || !categoryMatch || qualityFlags.length > 0)
  ) {
    status = 'needs_manual_review';
  }

  return {
    status,
    confidenceScore,
    detectedCategory: raw?.detectedCategory || '',
    categoryMatch,
    qualityFlags,
    reason:
      raw?.reason ||
      'Image analyzed. Pending administrative confirmation of real-world conditions.',
    mode,
    provider,
    analyzedAt: new Date(),
  };
};

/**
 * Clearly labelled Demo / Mock image verification when no external AI vision API key is configured.
 * Inspects actual image buffer size, byte variance, and rule-based text-category alignment.
 */
const runMockVerification = ({ buffer, mimeType, category, title = '', description = '' }) => {
  const sizeBytes = buffer ? buffer.length : 0;
  const qualityFlags = [];
  let status = 'needs_manual_review';
  let confidenceScore = 68;
  let reasonParts = [];

  if (!buffer || sizeBytes < 1500) {
    return {
      status: 'rejected',
      confidenceScore: 15,
      detectedCategory: 'Unreadable / Empty Image',
      categoryMatch: false,
      qualityFlags: ['too_small_or_corrupted'],
      reason:
        'Demo Mode Verification: Captured image data is too small or unreadable (<1.5KB). Please capture a clear live photo.',
      mode: 'demo_mock',
      provider: 'demo-mock-verifier',
      analyzedAt: new Date(),
    };
  }

  // Check byte entropy/variance on sample slice to detect solid-black / uniform frames
  const sampleLen = Math.min(buffer.length, 4096);
  const offset = Math.min(128, Math.floor(buffer.length / 4));
  let sum = 0;
  let sqSum = 0;
  let count = 0;
  for (let i = offset; i < Math.min(buffer.length, offset + sampleLen); i++) {
    const val = buffer[i];
    sum += val;
    sqSum += val * val;
    count++;
  }
  const mean = count > 0 ? sum / count : 0;
  const variance = count > 0 ? sqSum / count - mean * mean : 0;

  if (variance < 180 || sizeBytes < 6000) {
    qualityFlags.push('dark_or_low_detail');
    confidenceScore = 44;
    reasonParts.push('Image appears very dark, blurry, or low-detail.');
  }

  // Cross-check category alignment via rule-based text analyzer
  const textAnalysis = suggestCategory(`${title} ${description}`);
  let categoryMatch = true;
  let detectedCategory = category;

  if (textAnalysis.suggestedCategory && textAnalysis.suggestedCategory !== category) {
    categoryMatch = false;
    detectedCategory = textAnalysis.suggestedCategory;
    qualityFlags.push('category_mismatch');
    confidenceScore = Math.min(confidenceScore, 55);
    reasonParts.push(
      `Description keywords align closer to "${textAnalysis.suggestedCategory}" than "${category}".`
    );
  } else if (textAnalysis.suggestedCategory === category && qualityFlags.length === 0) {
    status = 'ai_verified';
    confidenceScore = 82;
    reasonParts.push(
      `Demo Mode Simulation: Image format (${mimeType || 'image/jpeg'}, ${Math.round(
        sizeBytes / 1024
      )}KB) and report details align with ${category}. Configure GEMINI_API_KEY or OPENAI_API_KEY for live Vision AI.`
    );
  } else {
    status = 'needs_manual_review';
    if (qualityFlags.length === 0) {
      confidenceScore = 64;
      reasonParts.push(
        `Demo Mode Simulation: Visual content cannot be confirmed without a live Vision AI key; queued for manual review.`
      );
    }
  }

  return {
    status,
    confidenceScore,
    detectedCategory,
    categoryMatch,
    qualityFlags,
    reason: reasonParts.join(' '),
    mode: 'demo_mock',
    provider: 'demo-mock-verifier',
    analyzedAt: new Date(),
  };
};

/**
 * Main AI Photo Verification entrypoint with graceful API fallback.
 */
export const verifyComplaintPhoto = async ({
  filePath,
  buffer,
  mimeType,
  category,
  title = '',
  description = '',
}) => {
  const imgBuffer = buffer || (filePath && fs.existsSync(filePath) ? fs.readFileSync(filePath) : null);
  const provider = getConfiguredAiProvider();

  if (provider === 'gemini' && imgBuffer) {
    try {
      const base64 = imgBuffer.toString('base64');
      return await callGeminiVision({ base64, mimeType, category, title, description });
    } catch (err) {
      console.warn('Gemini Vision API error, escalating safely:', err.message);
      const fallback = runMockVerification({
        buffer: imgBuffer,
        mimeType,
        category,
        title,
        description,
      });
      return {
        ...fallback,
        status: 'needs_manual_review',
        reason: `External AI Vision service timed out or failed (${err.message}). Escalated for manual review.`,
      };
    }
  }

  if (provider === 'openai' && imgBuffer) {
    try {
      const base64 = imgBuffer.toString('base64');
      return await callOpenAIVision({ base64, mimeType, category, title, description });
    } catch (err) {
      console.warn('OpenAI Vision API error, escalating safely:', err.message);
      const fallback = runMockVerification({
        buffer: imgBuffer,
        mimeType,
        category,
        title,
        description,
      });
      return {
        ...fallback,
        status: 'needs_manual_review',
        reason: `External AI Vision service timed out or failed (${err.message}). Escalated for manual review.`,
      };
    }
  }

  return runMockVerification({
    buffer: imgBuffer,
    mimeType,
    category,
    title,
    description,
  });
};

const tokenize = (text = '') =>
  new Set(
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );

const computeTextSimilarityPct = (a = '', b = '') => {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? Math.round((intersection / union) * 100) : 0;
};

/**
 * Enhanced Duplicate Complaint Detection checking GPS proximity, category, description similarity, and image hashes.
 */
export const analyzeDuplicateComplaints = async ({
  category,
  title = '',
  description = '',
  lat,
  lng,
  imageHash = '',
  excludeComplaintId = null,
}) => {
  const settings = await getOrCreateSettings();
  const radiusMeters = settings.duplicateRadiusMeters ?? 350;
  const windowDays = settings.duplicateWindowDays ?? 14;
  const sinceDate = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);

  const query = {
    status: { $in: OPEN_COMPLAINT_STATUSES },
    createdAt: { $gte: sinceDate },
  };
  if (excludeComplaintId) {
    query._id = { $ne: excludeComplaintId };
  }

  const candidates = await Complaint.find(query)
    .select('complaintId title description category status priority location images createdAt')
    .lean();

  const matches = [];
  const inputText = `${title} ${description}`.trim();

  for (const item of candidates) {
    const [cLng, cLat] = item.location?.coordinates || [];
    const hasCoords = typeof cLat === 'number' && typeof cLng === 'number';
    const distanceMeters =
      hasCoords && lat !== null && lng !== null
        ? haversineMeters(Number(lat), Number(lng), cLat, cLng)
        : null;

    const sameCategory = item.category === category;
    const textSimilarityPct = inputText
      ? computeTextSimilarityPct(inputText, `${item.title} ${item.description}`)
      : 0;

    const imageMatch = Boolean(
      imageHash && (item.images || []).some((img) => img.imageHash && img.imageHash === imageHash)
    );

    const nearbyMatch = distanceMeters !== null && distanceMeters <= radiusMeters && sameCategory;
    const highTextNearby =
      distanceMeters !== null && distanceMeters <= radiusMeters * 2 && textSimilarityPct >= 45;

    if (imageMatch || nearbyMatch || highTextNearby) {
      const reasons = [];
      if (imageMatch) reasons.push('Matching image hash');
      if (nearbyMatch) reasons.push(`Same category within ${distanceMeters}m`);
      else if (distanceMeters !== null) reasons.push(`${distanceMeters}m away`);
      if (textSimilarityPct >= 30) reasons.push(`${textSimilarityPct}% text similarity`);

      matches.push({
        complaintRef: item._id,
        complaintId: item.complaintId,
        title: item.title,
        category: item.category,
        status: item.status,
        priority: item.priority,
        area: item.location?.area || '',
        distanceMeters: distanceMeters ?? 0,
        textSimilarityPct,
        imageMatch,
        matchReason: reasons.join(' • '),
      });
    }
  }

  matches.sort((a, b) => {
    if (a.imageMatch !== b.imageMatch) return a.imageMatch ? -1 : 1;
    return a.distanceMeters - b.distanceMeters;
  });

  return {
    hasPotentialDuplicates: matches.length > 0,
    radiusMeters,
    windowDays,
    matches,
  };
};

/**
 * Verifies GPS presence, accuracy, and consistency with the demonstration city bounds without claiming truth of issue existence.
 */
export const verifyLocationConsistency = ({ lat, lng, accuracy = null, area = '', address = '' }) => {
  const disclaimer =
    'GPS coordinates record device location at submission time; they do not independently prove the civic issue exists at that spot.';

  if (lat === null || lng === null || Number.isNaN(Number(lat)) || Number.isNaN(Number(lng))) {
    return {
      status: 'missing_or_out_of_area',
      accuracyMeters: null,
      message: 'GPS coordinates are missing or invalid.',
      disclaimer,
    };
  }

  const numLat = Number(lat);
  const numLng = Number(lng);
  const numAcc = accuracy !== null && accuracy !== undefined ? Number(accuracy) : null;

  // Reasonable Bhopal metropolitan bounds (allow flag rather than hard block for remote evaluators)
  const inBhopalBounds =
    numLat >= 23.02 && numLat <= 23.48 && numLng >= 77.15 && numLng <= 77.72;

  if (!inBhopalBounds) {
    return {
      status: 'missing_or_out_of_area',
      accuracyMeters: numAcc,
      message: `Coordinates (${numLat}, ${numLng}) fall outside Bhopal municipal pilot boundaries (${area || address || 'unspecified locality'}). Flagged for manual verification.`,
      disclaimer,
    };
  }

  if (numAcc !== null && numAcc > 150) {
    return {
      status: 'low_accuracy',
      accuracyMeters: numAcc,
      message: `GPS signal has low precision (±${Math.round(numAcc)}m). Recommend manual map check.`,
      disclaimer,
    };
  }

  return {
    status: 'consistent',
    accuracyMeters: numAcc,
    message: `Coordinates (${numLat}, ${numLng}) are within Bhopal municipal bounds${
      numAcc ? ` (±${Math.round(numAcc)}m accuracy)` : ''
    }.`,
    disclaimer,
  };
};
