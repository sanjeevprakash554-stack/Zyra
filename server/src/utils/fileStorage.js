const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

/**
 * Dedicated local storage root for private project documents.
 * IMPORTANT: Never mount this directory under express.static().
 * Production multi-instance / ephemeral hosts should swap this adapter
 * for persistent object storage (e.g., S3, Cloudflare R2, or GCS).
 */
const STORAGE_ROOT = path.resolve(
  process.env.DOCUMENT_STORAGE_DIR || path.join(__dirname, '..', '..', 'storage', 'project-documents')
);

const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_DOCUMENT_TYPES = Object.freeze({
  '.pdf': {
    mimeType: 'application/pdf',
    matchesMagic: (buf) => buf.length >= 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46, // %PDF
  },
  '.png': {
    mimeType: 'image/png',
    matchesMagic: (buf) =>
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a,
  },
  '.jpg': {
    mimeType: 'image/jpeg',
    matchesMagic: (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  },
  '.jpeg': {
    mimeType: 'image/jpeg',
    matchesMagic: (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  },
  '.docx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    // OOXML (.docx) files are ZIP archives starting with PK\x03\x04
    matchesMagic: (buf) => buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04,
  },
  '.doc': {
    mimeType: 'application/msword',
    // Legacy OLE2 Compound Document header
    matchesMagic: (buf) =>
      buf.length >= 8 &&
      buf[0] === 0xd0 &&
      buf[1] === 0xcf &&
      buf[2] === 0x11 &&
      buf[3] === 0xe0 &&
      buf[4] === 0xa1 &&
      buf[5] === 0xb1 &&
      buf[6] === 0x1a &&
      buf[7] === 0xe1,
  },
});

function sanitizeOriginalFilename(rawName) {
  const base = path.basename(String(rawName || 'document')).replace(/[\r\n\0]/g, '');
  const cleaned = base.replace(/[^a-zA-Z0-9._\- ()]/g, '_').trim();
  if (!cleaned) return 'document';
  return cleaned.slice(0, 180);
}

function validateUploadedDocument({ originalname, mimetype, buffer, size }) {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    const err = new Error('Uploaded file is empty.');
    err.status = 400;
    throw err;
  }
  const actualSize = Number(size ?? buffer.length);
  if (actualSize > MAX_DOCUMENT_BYTES || buffer.length > MAX_DOCUMENT_BYTES) {
    const err = new Error('File must be smaller than 10 MB.');
    err.status = 400;
    throw err;
  }

  const safeOriginal = sanitizeOriginalFilename(originalname);
  const ext = path.extname(safeOriginal).toLowerCase();
  const rule = ALLOWED_DOCUMENT_TYPES[ext];
  if (!rule) {
    const err = new Error(
      'Unsupported file type. Allowed formats: PDF, DOC, DOCX, PNG, JPG, JPEG.'
    );
    err.status = 400;
    throw err;
  }

  // Verify actual file content magic bytes (never trust client extension or MIME alone)
  if (!rule.matchesMagic(buffer)) {
    const err = new Error(
      `File content does not match the "${ext}" format. Upload rejected for security.`
    );
    err.status = 400;
    throw err;
  }

  // Allow canonical MIME or generic octet-stream only after magic bytes pass
  const safeMime = rule.mimeType;
  if (mimetype && mimetype !== 'application/octet-stream' && mimetype !== rule.mimeType) {
    const jpegAlias = ext === '.jpg' || ext === '.jpeg' ? mimetype === 'image/jpg' : false;
    if (!jpegAlias) {
      const err = new Error('Uploaded MIME type does not match the file extension.');
      err.status = 400;
      throw err;
    }
  }

  return {
    originalName: safeOriginal,
    ext,
    mimeType: safeMime,
    sizeBytes: buffer.length,
  };
}

function resolveSafeStoragePath(storedName) {
  const safeName = path.basename(String(storedName || ''));
  if (!safeName || safeName !== String(storedName || '') || safeName.includes('..')) {
    const err = new Error('Invalid storage filename.');
    err.status = 400;
    throw err;
  }
  const resolvedRoot = path.resolve(STORAGE_ROOT);
  const resolvedTarget = path.resolve(resolvedRoot, safeName);
  if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) {
    const err = new Error('Path traversal attempt blocked.');
    err.status = 400;
    throw err;
  }
  return resolvedTarget;
}

function saveDocumentBuffer(ext, buffer) {
  fs.mkdirSync(STORAGE_ROOT, { recursive: true });
  const storedName = `${crypto.randomUUID()}${ext}`;
  const fullPath = resolveSafeStoragePath(storedName);
  fs.writeFileSync(fullPath, buffer, { flag: 'wx' });
  return {
    storedName,
    storagePath: storedName, // Store relative filename only; always resolve against STORAGE_ROOT
    storageDriver: 'local',
    fullPath,
  };
}

function deleteStoredDocument(storedName) {
  try {
    const fullPath = resolveSafeStoragePath(storedName);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch {
    // Best-effort cleanup so DB errors or missing files don't mask root cause
  }
}

module.exports = {
  STORAGE_ROOT,
  MAX_DOCUMENT_BYTES,
  ALLOWED_DOCUMENT_TYPES,
  sanitizeOriginalFilename,
  validateUploadedDocument,
  resolveSafeStoragePath,
  saveDocumentBuffer,
  deleteStoredDocument,
};
