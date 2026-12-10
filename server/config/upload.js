import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { v2 as cloudinary } from 'cloudinary';
import { env, isCloudinaryConfigured } from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname).toLowerCase() || '';
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${file.fieldname}-${uniqueSuffix}${safeExt}`);
  },
});

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_AUDIO_TYPES = [
  'audio/webm',
  'audio/ogg',
  'audio/mp3',
  'audio/mpeg',
  'audio/wav',
  'audio/mp4',
  'video/webm',
];

const fileFilter = (_req, file, cb) => {
  if (
    file.fieldname === 'image' ||
    file.fieldname === 'images' ||
    file.fieldname === 'resolutionImages' ||
    file.fieldname === 'avatar'
  ) {
    if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
      return cb(null, true);
    }
    return cb(new Error('Only JPEG, PNG, WEBP, or GIF images are allowed.'));
  }

  if (file.fieldname === 'voiceNote') {
    if (ALLOWED_AUDIO_TYPES.includes(file.mimetype)) {
      return cb(null, true);
    }
    return cb(new Error('Unsupported audio format for voice recording.'));
  }

  return cb(new Error(`Unexpected upload field: ${file.fieldname}`));
};

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 8 * 1024 * 1024, // 8MB max per file
    files: 6,
  },
});

/**
 * Resolves uploaded file to Cloudinary URL when configured, or local /uploads URL otherwise.
 */
export const persistUploadedFile = async (file, folder = 'nagarsetu/complaints') => {
  if (!file) return null;

  if (isCloudinaryConfigured()) {
    try {
      const resourceType = file.mimetype.startsWith('audio/') || file.mimetype === 'video/webm' ? 'video' : 'image';
      const result = await cloudinary.uploader.upload(file.path, {
        folder,
        resource_type: resourceType,
      });
      fs.unlink(file.path, () => {});
      return {
        url: result.secure_url,
        publicId: result.public_id,
        storage: 'cloudinary',
        mimeType: file.mimetype,
        originalName: file.originalname,
      };
    } catch (err) {
      console.warn('Cloudinary upload failed, falling back to local storage:', err.message);
    }
  }

  return {
    url: `/uploads/${file.filename}`,
    publicId: file.filename,
    storage: 'local',
    mimeType: file.mimetype,
    originalName: file.originalname,
  };
};
