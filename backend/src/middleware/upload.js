const fs = require('fs');
const path = require('path');
const multer = require('multer');
const sharp = require('sharp');
const { v4: uuidv4 } = require('uuid');

const UPLOAD_DIR = path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads');
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || '10485760', 10);

const ALLOWED_EXTENSIONS = new Set(['.jpeg', '.jpg', '.png', '.webp', '.mp4', '.mov']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
]);

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

function ensureUploadDir() {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

ensureUploadDir();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureUploadDir();
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const fallbackExt = file.mimetype?.startsWith('video/') ? '.mp4' : '.jpg';
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : fallbackExt;
    cb(null, `${uuidv4()}${safeExt}`);
  },
});

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mimeOk = ALLOWED_MIME_TYPES.has((file.mimetype || '').toLowerCase());
  const extOk = !ext || ALLOWED_EXTENSIONS.has(ext);

  if (!mimeOk || !extOk) {
    const err = new Error('Invalid file type. Only JPEG, JPG, PNG, WebP images and MP4, MOV videos are allowed.');
    err.statusCode = 400;
    return cb(err);
  }

  return cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
});

/**
 * Optional post-upload optimization using Sharp for image files (skips videos).
 */
async function optimizeUploadedImage(req, _res, next) {
  const files = [];
  if (req.file) files.push(req.file);
  if (req.files && typeof req.files === 'object') {
    for (const group of Object.values(req.files)) {
      if (Array.isArray(group)) files.push(...group);
    }
  }

  for (const file of files) {
    if (!file || !file.path || !IMAGE_MIME_TYPES.has((file.mimetype || '').toLowerCase())) {
      continue;
    }

    try {
      const pipeline = sharp(file.path)
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true });

      if (file.mimetype === 'image/png') {
        pipeline.png({ compressionLevel: 8 });
      } else if (file.mimetype === 'image/webp') {
        pipeline.webp({ quality: 82 });
      } else {
        pipeline.jpeg({ quality: 84, mozjpeg: true });
      }

      const buffer = await pipeline.toBuffer();
      await fs.promises.writeFile(file.path, buffer);
      file.size = buffer.length;
    } catch (err) {
      console.warn(`[Upload] Sharp optimization skipped for ${file.filename}:`, err.message);
    }
  }

  return next();
}

/**
 * Safely resolve a stored /uploads/... URL to an absolute path inside UPLOAD_DIR.
 */
function resolveUploadPath(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  const cleaned = imageUrl.replace(/^\/+uploads\/?/i, '');
  if (!cleaned) return null;
  const resolved = path.resolve(UPLOAD_DIR, cleaned);
  if (!resolved.startsWith(UPLOAD_DIR)) {
    return null;
  }
  return fs.existsSync(resolved) ? resolved : null;
}

/**
 * Delete a file on disk if it exists, ignoring missing file errors.
 */
async function removeFileSafe(filePath) {
  if (!filePath) return;
  try {
    await fs.promises.unlink(filePath);
  } catch (_err) {
    // Ignore errors when file is already absent
  }
}

upload.single = upload.single.bind(upload);
upload.fields = upload.fields.bind(upload);
upload.uploadSingleImage = upload.single('image');
upload.uploadBeforeAfter = upload.fields([
  { name: 'before', maxCount: 1 },
  { name: 'after', maxCount: 1 },
]);
upload.optimizeUploadedImage = optimizeUploadedImage;
upload.resolveUploadPath = resolveUploadPath;
upload.removeFileSafe = removeFileSafe;
upload.UPLOAD_DIR = UPLOAD_DIR;

module.exports = upload;
