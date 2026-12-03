/**
 * Persistent IndexedDB draft storage for Learner Portal activity attachments.
 * Stores actual image Blobs/Files isolated by learnerId + schoolYearId + moduleId
 * so drafts survive navigation, page refresh, and browser restarts on the same device.
 */

const DB_NAME = 'als_learner_activity_drafts_v1';
const DB_VERSION = 1;
const STORE_NAME = 'drafts';

function isIndexedDbAvailable() {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

export function buildActivityDraftKey({ learnerId, moduleId, schoolYearId }) {
  const lid = String(learnerId ?? '').trim();
  const mid = String(moduleId ?? '').trim();
  const syid = String(schoolYearId ?? 'active').trim() || 'active';
  if (!lid || !mid) return null;
  return `learner:${lid}::sy:${syid}::module:${mid}`;
}

function openDraftDb() {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
      reject(new Error('IndexedDB is not available'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'draftKey' });
        store.createIndex('learnerId', 'learnerId', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open draft database'));
  });
}

/**
 * Saves an array of selected activity files to IndexedDB for the specific learner, school year, and module.
 * Deletes the draft entry automatically if files is empty.
 * Returns true if saved/cleared successfully, false otherwise.
 */
export async function saveActivityDraft({ learnerId, moduleId, schoolYearId, files }) {
  const draftKey = buildActivityDraftKey({ learnerId, moduleId, schoolYearId });
  if (!draftKey) return false;

  const list = Array.isArray(files) ? files : [];
  if (list.length === 0) {
    return clearActivityDraft({ learnerId, moduleId, schoolYearId });
  }

  const serializedFiles = [];
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (!item) continue;

    const rawBlob = item.file instanceof Blob ? item.file : null;
    if (!rawBlob && !item.fileUrl) continue;

    serializedFiles.push({
      id: item.draftItemId || `draft_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`,
      name: String(item.name || item.fileName || rawBlob?.name || `activity_${i + 1}.jpg`),
      size: Number(item.size || rawBlob?.size || 0),
      type: String(item.type || rawBlob?.type || 'image/jpeg'),
      lastModified: Number(rawBlob?.lastModified || item.lastModified || Date.now()),
      blob: rawBlob,
      fileUrl: item.fileUrl || null,
      isUploaded: Boolean(item.isUploaded && item.fileUrl && !rawBlob),
      uploadedAt: item.uploadedAt || null,
    });
  }

  if (serializedFiles.length === 0) {
    return clearActivityDraft({ learnerId, moduleId, schoolYearId });
  }

  try {
    const db = await openDraftDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({
        draftKey,
        learnerId: String(learnerId).trim(),
        moduleId: String(moduleId).trim(),
        schoolYearId: String(schoolYearId ?? 'active').trim() || 'active',
        files: serializedFiles,
        updatedAt: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to write activity draft'));
      tx.onabort = () => reject(tx.error || new Error('Activity draft transaction aborted'));
    });
    db.close();
    return true;
  } catch (err) {
    console.warn('[activityDraftDb] Could not save activity draft:', err);
    return false;
  }
}

/**
 * Loads and rehydrates saved activity draft files from IndexedDB.
 * Recreates real File objects and fresh object URLs for image thumbnails and preview.
 */
export async function loadActivityDraft({ learnerId, moduleId, schoolYearId }) {
  const draftKey = buildActivityDraftKey({ learnerId, moduleId, schoolYearId });
  if (!draftKey) return { files: [], updatedAt: null };

  try {
    const db = await openDraftDb();
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(draftKey);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error('Failed to read activity draft'));
    });
    db.close();

    // Strict learner isolation check
    if (!record || String(record.learnerId) !== String(learnerId).trim()) {
      return { files: [], updatedAt: null };
    }

    const hydratedFiles = [];
    for (const item of record.files || []) {
      if (!item) continue;
      if (item.blob instanceof Blob) {
        let restoredFile = item.blob;
        try {
          restoredFile = new File([item.blob], item.name, {
            type: item.type || item.blob.type || 'image/jpeg',
            lastModified: item.lastModified || Date.now(),
          });
        } catch {
          // Fallback to Blob on older mobile WebViews
          restoredFile = item.blob;
        }
        const previewUrl = URL.createObjectURL(restoredFile);
        hydratedFiles.push({
          draftItemId: item.id,
          file: restoredFile,
          name: item.name,
          size: item.size || restoredFile.size || 0,
          type: item.type || restoredFile.type || 'image/jpeg',
          lastModified: item.lastModified || Date.now(),
          previewUrl,
          isUploaded: false,
        });
      } else if (item.fileUrl) {
        hydratedFiles.push({
          draftItemId: item.id,
          name: item.name,
          size: item.size || 0,
          type: item.type || 'image/jpeg',
          fileUrl: item.fileUrl,
          uploadedAt: item.uploadedAt || null,
          isUploaded: true,
        });
      }
    }

    return {
      files: hydratedFiles,
      updatedAt: record.updatedAt || null,
    };
  } catch (err) {
    console.warn('[activityDraftDb] Could not load activity draft:', err);
    return { files: [], updatedAt: null };
  }
}

/**
 * Permanently removes the saved draft for the given learner, school year, and module.
 */
export async function clearActivityDraft({ learnerId, moduleId, schoolYearId }) {
  const draftKey = buildActivityDraftKey({ learnerId, moduleId, schoolYearId });
  if (!draftKey) return false;

  try {
    const db = await openDraftDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(draftKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to clear activity draft'));
    });
    db.close();
    return true;
  } catch (err) {
    console.warn('[activityDraftDb] Could not clear activity draft:', err);
    return false;
  }
}
