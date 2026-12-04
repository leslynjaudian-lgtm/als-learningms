import api from '../api/axios.js';

const UNAVAILABLE_MATERIAL_MESSAGE =
  'Unable to open the learning material. The file may be unavailable. Please try again or contact your administrator.';

async function extractBlobErrorMessage(err) {
  const status = err?.response?.status;
  const data = err?.response?.data;

  if (status === 401) {
    return 'Your session is missing or expired. Please sign in again to view this material.';
  }
  if (status === 403) {
    return 'You are not authorized to view this learning material.';
  }
  if (status === 404 || status === 422 || status >= 500) {
    return UNAVAILABLE_MATERIAL_MESSAGE;
  }

  if (data instanceof Blob) {
    try {
      const text = await data.text();
      if (text) {
        const parsed = JSON.parse(text);
        if (parsed?.error) return String(parsed.error);
        if (parsed?.message) return String(parsed.message);
      }
    } catch {
      // ignore non-JSON blob text
    }
  } else if (data && typeof data === 'object') {
    if (data.error) return String(data.error);
    if (data.message) return String(data.message);
  }

  return UNAVAILABLE_MATERIAL_MESSAGE;
}

function openBlobUrlInTab(previewTab, blobUrl) {
  if (previewTab && !previewTab.closed) {
    try {
      const tabLocation = previewTab.location;
      if (tabLocation && typeof tabLocation.replace === 'function') {
        tabLocation.replace(blobUrl);
        return true;
      }
      if (tabLocation && 'href' in tabLocation) {
        tabLocation.href = blobUrl;
        return true;
      }
    } catch {
      // Fall through to anchor fallback if the tab reference cannot be navigated
    }
  }

  // Fallback: open blob URL in a new tab via an anchor element
  const link = document.createElement('a');
  link.href = blobUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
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
    return { ok: false, error: UNAVAILABLE_MATERIAL_MESSAGE };
  }
  if (!fileUrl || typeof fileUrl !== 'string' || !fileUrl.trim()) {
    return { ok: false, error: UNAVAILABLE_MATERIAL_MESSAGE };
  }

  // Open a blank tab synchronously within the user click gesture so popup blockers allow it.
  // Do NOT null `previewTab.opener` before navigation: in Chromium/HTTPS contexts, nulling
  // `opener` detaches `previewTab.location` (making it undefined) before we navigate to the blob URL.
  let previewTab = null;
  try {
    previewTab = window.open('', '_blank');
    if (previewTab && previewTab.document) {
      previewTab.document.write(
        '<!doctype html><html><head><title>Loading Material...</title></head>' +
          '<body style="font-family:system-ui,-apple-system,sans-serif;padding:2rem;color:#334155;">' +
          'Loading learning material...' +
          '</body></html>'
      );
      previewTab.document.close();
    }
  } catch {
    previewTab = null;
  }

  try {
    const res = await api.get(`/modules/${parsedId}/download`, {
      params: { inline: '1' },
      responseType: 'blob',
      timeout: 60000,
    });

    const contentType = String(res.headers?.['content-type'] || res.data?.type || '').toLowerCase();
    if (contentType.includes('application/json') || contentType.includes('text/html')) {
      throw new Error(UNAVAILABLE_MATERIAL_MESSAGE);
    }

    const resolvedMime = contentType.split(';')[0].trim() || 'application/pdf';
    const blob = new Blob([res.data], { type: resolvedMime });
    if (!blob.size) {
      throw new Error(UNAVAILABLE_MATERIAL_MESSAGE);
    }

    const blobUrl = URL.createObjectURL(blob);
    openBlobUrlInTab(previewTab, blobUrl);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10 * 60 * 1000);
    return { ok: true };
  } catch (err) {
    console.error(`[MaterialViewer] Failed to open material for module ${parsedId} (${title}):`, err);
    if (previewTab && !previewTab.closed) {
      try {
        previewTab.close();
      } catch {
        // ignore close errors
      }
    }
    const message = err?.response
      ? await extractBlobErrorMessage(err)
      : UNAVAILABLE_MATERIAL_MESSAGE;
    return { ok: false, error: message };
  }
}
