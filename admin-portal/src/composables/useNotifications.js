import { ref } from 'vue';
import api from '../api/axios.js';

const notifications = ref([]);
const unreadCount = ref(0);
const eligibleUnreadCount = ref(0);
const shouldAnimateBell = ref(false);
const loading = ref(false);
const clearingAll = ref(false);
const deletingKeys = ref(new Set());

function getStoredAdminParams() {
  try {
    const raw = localStorage.getItem('als_admin_user');
    if (!raw) return { role: 'ADMIN' };
    const parsed = JSON.parse(raw);
    return {
      role: 'ADMIN',
      userId: parsed.userId || parsed.id || undefined,
    };
  } catch (_err) {
    return { role: 'ADMIN' };
  }
}

function applyPayload(data) {
  notifications.value = Array.isArray(data?.notifications) ? data.notifications : [];
  unreadCount.value = Number(data?.unreadCount || 0);
  eligibleUnreadCount.value = Number(data?.eligibleUnreadCount || 0);
  shouldAnimateBell.value = Boolean(data?.shouldAnimateBell);
}

export function useNotifications() {
  async function fetchNotifications() {
    const token = localStorage.getItem('als_admin_token');
    const isAuth = localStorage.getItem('als_admin_authenticated');
    if (!token && !isAuth) {
      clearNotificationsState();
      return;
    }

    loading.value = true;
    try {
      const params = getStoredAdminParams();
      const { data } = await api.get('/notifications', { params });
      applyPayload(data);
    } catch (_err) {
      // Keep existing state on transient error
    } finally {
      loading.value = false;
    }
  }

  async function markAsRead(notificationKey) {
    if (!notificationKey) return;
    const target = notifications.value.find((n) => n.notificationKey === notificationKey);
    if (target && !target.isRead) {
      target.isRead = true;
      target.isEligibleForAnimation = false;
      unreadCount.value = notifications.value.filter((n) => !n.isRead).length;
      eligibleUnreadCount.value = notifications.value.filter((n) => n.isEligibleForAnimation).length;
      shouldAnimateBell.value = eligibleUnreadCount.value > 0;
    }

    try {
      const params = getStoredAdminParams();
      const { data } = await api.post('/notifications/read', {
        ...params,
        notificationKey,
      });
      applyPayload(data);
    } catch (_err) {
      await fetchNotifications();
    }
  }

  async function markAllAsRead() {
    for (const item of notifications.value) {
      item.isRead = true;
      item.isEligibleForAnimation = false;
    }
    unreadCount.value = 0;
    eligibleUnreadCount.value = 0;
    shouldAnimateBell.value = false;

    try {
      const params = getStoredAdminParams();
      const { data } = await api.post('/notifications/read-all', params);
      applyPayload(data);
    } catch (_err) {
      await fetchNotifications();
    }
  }

  function clearNotificationsState() {
    notifications.value = [];
    unreadCount.value = 0;
    eligibleUnreadCount.value = 0;
    shouldAnimateBell.value = false;
  }

  async function deleteNotification(item) {
    const key = item?.notificationKey;
    const id = item?.id;
    const trackingKey = key || (id != null ? `id:${id}` : null);
    if (!trackingKey || deletingKeys.value.has(trackingKey)) return;

    const nextDeleting = new Set(deletingKeys.value);
    nextDeleting.add(trackingKey);
    deletingKeys.value = nextDeleting;

    // Optimistic removal
    notifications.value = notifications.value.filter((n) => {
      if (key && n.notificationKey === key) return false;
      if (!key && id != null && n.id === id) return false;
      return true;
    });
    unreadCount.value = notifications.value.filter((n) => !n.isRead).length;
    eligibleUnreadCount.value = notifications.value.filter((n) => n.isEligibleForAnimation).length;
    shouldAnimateBell.value = eligibleUnreadCount.value > 0;

    try {
      const params = getStoredAdminParams();
      const { data } = await api.delete(`/notifications/${encodeURIComponent(id ?? 'by-key')}`, {
        params: {
          ...params,
          ...(key ? { notificationKey: key } : {}),
        },
      });
      applyPayload(data);
    } catch (err) {
      await fetchNotifications();
      throw err;
    } finally {
      const cleaned = new Set(deletingKeys.value);
      cleaned.delete(trackingKey);
      deletingKeys.value = cleaned;
    }
  }

  async function clearAllNotifications() {
    if (clearingAll.value) return;
    clearingAll.value = true;
    try {
      const params = getStoredAdminParams();
      const { data } = await api.delete('/notifications/clear', { params });
      applyPayload(data);
    } catch (err) {
      await fetchNotifications();
      throw err;
    } finally {
      clearingAll.value = false;
    }
  }

  return {
    notifications,
    unreadCount,
    eligibleUnreadCount,
    shouldAnimateBell,
    loading,
    clearingAll,
    deletingKeys,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAllNotifications,
    clearNotificationsState,
  };
}

