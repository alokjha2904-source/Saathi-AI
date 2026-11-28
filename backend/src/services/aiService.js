const fs = require('fs');
const path = require('path');
const axios = require('axios');

const AI_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';
const AI_TIMEOUT_MS = parseInt(process.env.AI_SERVICE_TIMEOUT_MS || '15000', 10);

const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.avi', '.mkv']);

const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
};

function getMimeType(filePath) {
  const ext = path.extname(filePath || '').toLowerCase();
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

function isVideoFile(filePath) {
  const ext = path.extname(filePath || '').toLowerCase();
  return VIDEO_EXTENSIONS.has(ext);
}

async function appendFileToForm(form, fieldName, filePath) {
  const buffer = await fs.promises.readFile(filePath);
  const blob = new Blob([buffer], { type: getMimeType(filePath) });
  form.append(fieldName, blob, path.basename(filePath));
}

/**
 * Run object/infrastructure detection via Python AI microservice.
 */
async function detectImage(imagePath, categoryHint = null) {
  if (!imagePath || !fs.existsSync(imagePath)) {
    return {
      detections: [],
      mode: 'unavailable',
      disclaimer: 'No image file provided for AI detection.',
      count: 0,
      error: 'Image file not found',
    };
  }

  if (isVideoFile(imagePath)) {
    return {
      detections: [],
      mode: 'video-skipped',
      disclaimer: 'AI image detection skipped for video upload.',
      count: 0,
      error: null,
    };
  }

  try {
    const form = new FormData();
    await appendFileToForm(form, 'image', imagePath);

    const url = categoryHint
      ? `${AI_URL}/detect?category_hint=${encodeURIComponent(categoryHint)}`
      : `${AI_URL}/detect`;

    const response = await axios.post(url, form, {
      timeout: AI_TIMEOUT_MS,
    });

    const data = response.data || {};
    return {
      detections: Array.isArray(data.detections) ? data.detections : [],
      mode: data.mode || 'demo',
      disclaimer: data.disclaimer || '',
      count: data.count ?? (Array.isArray(data.detections) ? data.detections.length : 0),
      error: null,
    };
  } catch (err) {
    console.warn('[AIService] detectImage failed:', err.message);
    return {
      detections: [],
      mode: 'unavailable',
      disclaimer: 'AI detection service offline.',
      count: 0,
      error: 'AI service offline',
    };
  }
}

/**
 * Generate an image embedding vector via Python AI microservice.
 */
async function embedImage(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath) || isVideoFile(imagePath)) {
    return {
      embedding: null,
      mode: 'unavailable',
      dimensions: 0,
    };
  }

  try {
    const form = new FormData();
    await appendFileToForm(form, 'image', imagePath);

    const response = await axios.post(`${AI_URL}/embed`, form, {
      timeout: AI_TIMEOUT_MS,
    });

    const data = response.data || {};
    return {
      embedding: Array.isArray(data.embedding) ? data.embedding : null,
      mode: data.mode || 'unknown',
      dimensions: data.dimensions || (Array.isArray(data.embedding) ? data.embedding.length : 0),
      note: data.note || null,
    };
  } catch (err) {
    console.warn('[AIService] embedImage failed:', err.message);
    return {
      embedding: null,
      mode: 'unavailable',
      dimensions: 0,
    };
  }
}

/**
 * Compare before & after repair images via Python AI microservice.
 */
async function compareResolution(beforePath, afterPath) {
  if (!beforePath || !afterPath || !fs.existsSync(beforePath) || !fs.existsSync(afterPath)) {
    return {
      improvement_score: 0,
      confidence: 'low',
      verdict: 'inconclusive',
      explanation: 'Before or after image unavailable for automated comparison. Manual admin review required.',
      method: 'unavailable',
      caveat: 'Automated comparison skipped because both before and after images are required.',
      mode: 'unavailable',
    };
  }

  if (isVideoFile(beforePath) || isVideoFile(afterPath)) {
    return {
      improvement_score: 0,
      confidence: 'low',
      verdict: 'inconclusive',
      explanation: 'Automated comparison supports image files only. Manual admin review required.',
      method: 'unavailable',
      caveat: 'Video evidence requires manual admin review.',
      mode: 'unavailable',
    };
  }

  try {
    const form = new FormData();
    await appendFileToForm(form, 'before', beforePath);
    await appendFileToForm(form, 'after', afterPath);

    const response = await axios.post(`${AI_URL}/compare-resolution`, form, {
      timeout: AI_TIMEOUT_MS,
    });

    const data = response.data || {};
    return {
      improvement_score: data.improvement_score ?? 0,
      confidence: data.confidence || 'low',
      verdict: data.verdict || 'inconclusive',
      explanation: data.explanation || 'Automated comparison complete.',
      method: data.method || 'pixel-diff',
      caveat:
        data.caveat ||
        'Automated image comparison is advisory only. Admin review and manual verification required before marking issue as resolved.',
      ssim_score: data.ssim_score ?? null,
      pixel_difference: data.pixel_difference ?? null,
      mode: data.method || 'ai-service',
    };
  } catch (err) {
    console.warn('[AIService] compareResolution failed:', err.message);
    return {
      improvement_score: 0,
      confidence: 'low',
      verdict: 'inconclusive',
      explanation: 'AI resolution verification service offline. Manual admin verification required.',
      method: 'unavailable',
      caveat: 'Automated comparison unavailable. Admin review required.',
      mode: 'unavailable',
    };
  }
}

module.exports = {
  detectImage,
  embedImage,
  compareResolution,
};
