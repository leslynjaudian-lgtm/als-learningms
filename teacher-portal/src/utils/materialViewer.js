import api from '../api/axios.js';

async function extractBlobErrorMessage(err, fallbackMessage) {
  const status = err?.response?.status;
  const data = err?.response?.data;

  if (data instanceof Blob) {
    try {
      const text = await data.text();
      if (text) {
        try {
          const parsed = JSON.parse(text);
          if (parsed?.error) return String(parsed.error);
          if (parsed?.message) return String(parsed.message);
        } catch {
          // ignore non-JSON blob text
        }
      }
    } catch {
      // ignore blob read errors
    }
  } else if (data && typeof data === 'object') {
    if (data.error) return String(data.error);
    if (data.message) return String(data.message);
  }

  if (status === 401) {
    return 'Your session is missing or expired. Please sign in again to view this material.';
  }
  if (status === 403) {
    return 'You are not authorized to view this learning material.';
  }
  if (status === 404) {
    return 'The uploaded learning material file could not be found on the server.';
  }
  return fallbackMessage;
}

/**
 * Securely opens an uploaded learning module material (PDF, image, or document)
 * in a new browser tab using the authenticated backend `/api/modules/:id/download`
 * endpoint. Works identically on localhost and in production (Vercel + Railway)
 * without relying on frontend `/uploads` rewrites or triggering login redirects.
 */
export async function openModuleMaterialInNewTab({ moduleId, title = '', fileUrl = '' }) {
  const parsedId = Number(moduleId);
  if (!parsedId || Number.isNaN(parsedId)) {
    return { ok: false, error: 'Invalid module reference. Unable to open learning material.' };
  }
  if (!fileUrl) {
    return {
      ok: false,
      error: `No learning material file is attached to "${title || 'this module'}".`,
    };
  }

  // Open tab synchronously within the user click gesture so popup blockers allow it
  const previewTab = window.open('', '_blank');
  if (previewTab) {
    previewTab.opener = null;
    try {
      previewTab.document.write(
        '<!doctype html><html><head><title>Loading Material...</title></head>' +
          '<body style="font-family:system-ui,-apple-system,sans-serif;padding:2rem;color:#334155;">' +
          'Loading learning material...' +
          '</body></html>'
      );
      previewTab.document.close();
    } catch {
      // ignore document write issues
    }
  }

  try {
    const res = await api.get(`/modules/${parsedId}/download`, {
      params: { inline: '1' },
      responseType: 'blob',
      timeout: 60000,
    });

    const contentType = String(res.headers?.['content-type'] || res.data?.type || '').toLowerCase();
    if (contentType.includes('application/json')) {
      const text = await res.data.text();
      let parsed = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        // ignore JSON parse failure
      }
      throw new Error(parsed?.error || 'Unable to load learning material.');
    }

    if (contentType.includes('text/html')) {
      throw new Error('The learning material file is currently unavailable on the server.');
    }

    const resolvedMime = contentType.split(';')[0].trim() || 'application/pdf';
    const blob = new Blob([res.data], { type: resolvedMime });
    if (!blob.size) {
      throw new Error('The learning material file appears to be empty.');
    }

    const blobUrl = URL.createObjectURL(blob);

    if (previewTab && !previewTab.closed) {
      previewTab.location.replace(blobUrl);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10 * 60 * 1000);
      return { ok: true };
    }

    // Fallback if browser blocked the synchronous blank tab
    const link = document.createElement('a');
    link.href = blobUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10 * 60 * 1000);
    return { ok: true };
  } catch (err) {
    if (previewTab && !previewTab.closed) {
      try {
        previewTab.close();
      } catch {
        // ignore close errors
      }
    }
    const fallback = `Failed to open learning material for "${title || 'this module'}". The file may be unavailable.`;
    const message =
      err?.response
        ? await extractBlobErrorMessage(err, fallback)
        : err?.message || fallback;
    return { ok: false, error: message };
  }
}
