export const MAX_MODULE_FILE_BYTES = 50 * 1024 * 1024; // 50MB
export const MODULE_FILE_ACCEPT =
  '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const UNSUPPORTED_MODULE_FORMAT_MSG =
  'Unsupported file format. Please upload a PDF or DOCX file.';

const PDF_MIMES = new Set(['application/pdf', 'application/x-pdf', 'application/octet-stream']);
const DOCX_MIMES = new Set([
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/zip',
  'application/x-zip-compressed',
  'application/octet-stream',
]);

/**
 * Validates a selected/dropped learning module file on the frontend, including
 * extension, MIME type, 50MB size limit, non-empty check, and magic bytes.
 */
export async function validateSelectedModuleFile(file) {
  if (!file) {
    return { valid: false, error: UNSUPPORTED_MODULE_FORMAT_MSG };
  }

  const name = String(file.name || '');
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  const mime = String(file.type || '').toLowerCase().split(';')[0].trim();

  if (ext !== 'pdf' && ext !== 'docx') {
    return { valid: false, error: UNSUPPORTED_MODULE_FORMAT_MSG };
  }

  if (ext === 'pdf' && mime && !PDF_MIMES.has(mime)) {
    return { valid: false, error: UNSUPPORTED_MODULE_FORMAT_MSG };
  }

  if (ext === 'docx' && mime && !DOCX_MIMES.has(mime)) {
    return { valid: false, error: UNSUPPORTED_MODULE_FORMAT_MSG };
  }

  if (file.size > MAX_MODULE_FILE_BYTES) {
    return { valid: false, error: 'File exceeds the 50MB maximum upload size limit.' };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: 'The selected file is empty. Please choose a valid PDF or DOCX document.',
    };
  }

  // Magic-bytes check to catch files whose extension was manually renamed to .pdf or .docx
  try {
    const headerBuf = await file.slice(0, 1024).arrayBuffer();
    const bytes = new Uint8Array(headerBuf);
    if (ext === 'pdf') {
      const ascii = new TextDecoder('latin1').decode(bytes);
      if (!ascii.includes('%PDF-')) {
        return { valid: false, error: UNSUPPORTED_MODULE_FORMAT_MSG };
      }
    } else if (ext === 'docx') {
      if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
        return { valid: false, error: UNSUPPORTED_MODULE_FORMAT_MSG };
      }
    }
  } catch {
    // If File.slice fails in an older browser, backend validation still enforces magic bytes
  }

  return {
    valid: true,
    fileType: ext === 'docx' ? 'DOCX' : 'PDF',
  };
}
