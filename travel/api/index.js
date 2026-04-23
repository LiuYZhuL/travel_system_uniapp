import { API_BASE_URL } from "../config";

const config = {
  baseUrl: API_BASE_URL,
  timeout: 30000
};

function shouldShowErrorToast(options) {
  return options.showErrorToast !== false;
}

function showToastIfNeeded(options, title) {
  if (!shouldShowErrorToast(options)) return;
  uni.showToast({ title, icon: 'none' });
}

function normalizeError(error, fallbackMessage, fallbackCode = 'SYSTEM_500') {
  if (error && typeof error === 'object') {
    return {
      ...error,
      code: error.code || fallbackCode,
      message: error.message || error.errMsg || fallbackMessage
    };
  }

  return {
    code: fallbackCode,
    message: fallbackMessage
  };
}

function safeParseJson(payload) {
  if (payload && typeof payload === 'object') {
    return payload;
  }

  try {
    return JSON.parse(payload);
  } catch (error) {
    return null;
  }
}

function request(options) {
  const token = uni.getStorageSync('token');
  return new Promise((resolve, reject) => {
    uni.request({
      url: config.baseUrl + options.url,
      method: options.method || 'GET',
      data: options.data,
      header: {
        'Content-Type': options.contentType || 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
        'X-Request-Id': generateRequestId(),
        'X-Platform': 'wx-miniapp',
        'X-App-Version': '1.0.0'
      },
      timeout: options.timeout || config.timeout,
      success: (res) => {
        if (res.statusCode === 200) {
          if (res.data && res.data.code === '0') {
            resolve(res.data.data);
            return;
          }
          const error = normalizeError(res.data, '操作失败');
          showToastIfNeeded(options, error.message);
          reject(error);
          return;
        }
        if (res.statusCode === 401) {
          uni.removeStorageSync('token');
          uni.removeStorageSync('userId');
          uni.removeStorageSync('activeTripId');
          uni.showToast({ title: '登录已过期，请重新登录', icon: 'none' });
          setTimeout(() => {
            uni.reLaunch({ url: '/pages/login/login' });
          }, 800);
          reject({ code: 'AUTH_001', message: '登录已过期' });
          return;
        }
        showToastIfNeeded(options, `请求失败：${res.statusCode}`);
        reject({ code: String(res.statusCode), message: '请求失败' });
      },
      fail: (err) => {
        const error = normalizeError(err, '网络错误，请检查网络连接', 'NETWORK_ERROR');
        showToastIfNeeded(options, error.message);
        reject(error);
      }
    });
  });
}

function generateRequestId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function uploadFile(options) {
  const token = uni.getStorageSync('token');
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: config.baseUrl + options.url,
      filePath: options.filePath,
      name: options.name || 'file',
      formData: options.formData,
      header: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Request-Id': generateRequestId(),
        'X-Platform': 'wx-miniapp',
        'X-App-Version': '1.0.0'
      },
      success: (res) => {
        if (res.statusCode === 200) {
          const data = safeParseJson(res.data);
          if (data && data.code === '0') {
            resolve(data.data);
            return;
          }
          const error = normalizeError(data, '上传失败');
          showToastIfNeeded(options, error.message);
          reject(error);
          return;
        }
        if (res.statusCode === 401) {
          uni.removeStorageSync('token');
          uni.removeStorageSync('userId');
          uni.removeStorageSync('activeTripId');
          uni.showToast({ title: '登录已过期，请重新登录', icon: 'none' });
          setTimeout(() => {
            uni.reLaunch({ url: '/pages/login/login' });
          }, 800);
          reject({ code: 'AUTH_001', message: '登录已过期' });
          return;
        }
        showToastIfNeeded(options, `上传失败：${res.statusCode}`);
        reject({ code: String(res.statusCode), message: '上传失败' });
      },
      fail: (err) => {
        const error = normalizeError(err, '网络错误，请检查网络连接', 'NETWORK_ERROR');
        showToastIfNeeded(options, error.message);
        reject(error);
      }
    });
  });
}

export const authApi = {
  wxLogin: (data) => request({ url: '/api/v1/auth/wx-login', method: 'POST', data }),
  logout: () => request({ url: '/api/v1/auth/logout', method: 'POST' })
};

export const userApi = {
  getHome: () => request({ url: '/api/v1/users/me/home' }),
  getProfile: () => request({ url: '/api/v1/users/me/profile' }),
  updateProfile: (data) => request({ url: '/api/v1/users/me/profile', method: 'PATCH', data }),
  updateNickname: (nickname) => request({ url: '/api/v1/users/me/nickname', method: 'PATCH', data: { nickname } }),
  uploadAvatar: (filePath) => uploadFile({ url: '/api/v1/users/me/avatar', filePath, name: 'file' }),
  updateAvatarUrl: (avatarUrl) => request({ url: '/api/v1/users/me/avatar-url', method: 'PATCH', data: { avatarUrl } }),
  updatePrivacyMode: (defaultPrivacyMode) => request({ url: '/api/v1/users/me/settings/privacy-mode', method: 'PATCH', data: { defaultPrivacyMode } }),
  acceptPrivacyAgreement: (privacyAgreementVersion) => request({ url: '/api/v1/users/me/settings/privacy-agreement', method: 'PATCH', data: { privacyAgreementVersion } }),
  getHeatmap: (scope = 'ALL', gridMeters) => request({ url: '/api/v1/users/me/heatmap', data: { scope, gridMeters } })
};

export const tripApi = {
  create: (data) => request({ url: '/api/v1/trips', method: 'POST', data }),
  getList: (pageNo = 1, pageSize = 10, params = {}) => {
    const data = { pageNo, pageSize };
    Object.keys(params).forEach((key) => {
      const value = params[key];
      if (value !== null && value !== undefined && value !== '') {
        data[key] = value;
      }
    });
    return request({ url: '/api/v1/trips', data });
  },
  getActiveTrip: () => request({ url: '/api/v1/trips/active' }),
  getDetail: (tripId) => request({ url: `/api/v1/trips/${tripId}/detail` }),
  update: (tripId, data) => request({ url: `/api/v1/trips/${tripId}`, method: 'PATCH', data }),
  pause: (tripId) => request({ url: `/api/v1/trips/${tripId}/pause`, method: 'POST' }),
  resume: (tripId) => request({ url: `/api/v1/trips/${tripId}/resume`, method: 'POST' }),
  finish: (tripId) => request({ url: `/api/v1/trips/${tripId}/finish`, method: 'POST' }),
  delete: (tripId) => request({ url: `/api/v1/trips/${tripId}`, method: 'DELETE' }),
  getMap: (tripId) => request({ url: `/api/v1/trips/${tripId}/map` }),
  getHeatmap: (tripId, gridMeters) => request({ url: `/api/v1/trips/${tripId}/heatmap`, data: { gridMeters } }),
  getPlaces: (tripId) => request({ url: `/api/v1/trips/${tripId}/places` }),
  getStoryBlocks: (tripId, pageNo = 1, pageSize = 20) => request({ url: `/api/v1/trips/${tripId}/story-blocks`, data: { pageNo, pageSize } }),
  getStatistics: (tripId) => request({ url: `/api/v1/trips/${tripId}/statistics` }),
  getStory: (tripId) => request({ url: `/api/v1/trips/${tripId}/story` }),
  getAiSummary: (tripId) => request({ url: `/api/v1/trips/${tripId}/ai-summary` }),
  regenerateAiSummary: (tripId) => request({ url: `/api/v1/trips/${tripId}/ai-summary/regenerate`, method: 'POST' }),
  rebuildStoryBlocks: (tripId) => request({ url: `/api/v1/trips/${tripId}/story-blocks/rebuild`, method: 'POST' })
};

export const publicTripApi = {
  getShareDetail: (tripId) => request({ url: `/api/public/trips/${tripId}/share`, showErrorToast: false })
};

export const placeApi = {
  getList: (tripId) => request({ url: `/api/v1/trips/${tripId}/places` }),
  getDetail: (tripId, placeId) => request({ url: `/api/v1/trips/${tripId}/places/${placeId}` }),
  create: (tripId, data) => request({ url: `/api/v1/trips/${tripId}/places`, method: 'POST', data }),
  update: (tripId, placeId, data) => request({ url: `/api/v1/trips/${tripId}/places/${placeId}`, method: 'PATCH', data }),
  delete: (tripId, placeId) => request({ url: `/api/v1/trips/${tripId}/places/${placeId}`, method: 'DELETE' }),
  regenerate: (tripId) => request({ url: `/api/v1/trips/${tripId}/places/regenerate`, method: 'POST' })
};

export const trackApi = {
  uploadTrackPoints: (tripId, points) => request({
    url: `/api/v1/trips/${tripId}/track-points/batch`,
    method: 'POST',
    data: { points },
    showErrorToast: false,
    timeout: 15000
  }),
  getTrackStatus: (tripId) => request({ url: `/api/v1/trips/${tripId}/track-status` })
};

export const geocodingApi = {
  reverse: (lat, lng, coordType = 'GCJ02') => request({
    url: '/api/v1/geocoding/reverse',
    data: { lat, lng, coordType },
    showErrorToast: false,
    timeout: 12000
  })
};

export const noteApi = {
  create: (tripId, data) => request({ url: `/api/v1/trips/${tripId}/notes`, method: 'POST', data }),
  getList: (tripId, keyword) => request({ url: `/api/v1/trips/${tripId}/notes`, data: keyword ? { keyword } : {} }),
  getDetail: (noteId) => request({ url: `/api/v1/notes/${noteId}` }),
  update: (noteId, data) => request({ url: `/api/v1/notes/${noteId}`, method: 'PATCH', data }),
  delete: (noteId) => request({ url: `/api/v1/notes/${noteId}`, method: 'DELETE' }),
  updateLocation: (noteId, data) => request({ url: `/api/v1/notes/${noteId}/location`, method: 'PATCH', data })
};

export const mediaApi = {
  upload: (tripId, filePath, formData) => uploadFile({ url: `/api/v1/media/upload?tripId=${tripId}`, filePath, name: 'file', formData }),
  getPhotos: (tripId) => request({ url: `/api/v1/trips/${tripId}/photos` }),
  getVideos: (tripId) => request({ url: `/api/v1/trips/${tripId}/videos` }),
  getAll: (tripId) => request({ url: `/api/v1/trips/${tripId}/media` })
};

export const photoApi = {
  upload: (tripId, filePath, formData) => uploadFile({ url: `/api/v1/photos/upload?tripId=${tripId}`, filePath, name: 'file', formData }),
  getDetail: (photoId) => request({ url: `/api/v1/photos/${photoId}/anchor` }),
  updateInfo: (photoId, data) => request({ url: `/api/v1/photos/${photoId}/info`, method: 'PATCH', data }),
  delete: (photoId) => request({ url: `/api/v1/photos/${photoId}`, method: 'DELETE' }),
  updateAssist: (photoId, data) => request({ url: `/api/v1/photos/${photoId}/assist`, method: 'PATCH', data })
};

export const videoApi = {
  upload: (tripId, filePath, formData) => uploadFile({ url: `/api/v1/videos/upload?tripId=${tripId}`, filePath, name: 'file', formData }),
  getStatus: (videoId) => request({ url: `/api/v1/videos/${videoId}/status` }),
  getDetail: (videoId) => request({ url: `/api/v1/videos/${videoId}` }),
  updateInfo: (videoId, data) => request({ url: `/api/v1/videos/${videoId}/info`, method: 'PATCH', data }),
  delete: (videoId) => request({ url: `/api/v1/videos/${videoId}`, method: 'DELETE' }),
  updateAssist: (videoId, data) => request({ url: `/api/v1/videos/${videoId}/assist`, method: 'PATCH', data })
};

export const reportApi = {
  getTripReport: (tripId) => request({ url: `/api/v1/trips/${tripId}/report` }),
  getYearlyReport: (year) => request({ url: `/api/v1/reports/yearly/${year}` }),
  getMonthlyReport: (year, month) => request({ url: `/api/v1/reports/monthly/${year}/${month}` }),
  exportReport: (tripId) => request({ url: `/api/v1/trips/${tripId}/report/export`, method: 'POST' })
};

export const aiSummaryApi = {
  regenerate: (tripId, reason) => request({ url: `/api/v1/trips/${tripId}/ai-summary/regenerate`, method: 'POST', data: { reason } }),
  getHistory: (tripId) => request({ url: `/api/v1/trips/${tripId}/ai-summary/history` }),
  rollback: (tripId, summaryId) => request({ url: `/api/v1/trips/${tripId}/ai-summary/rollback/${summaryId}`, method: 'PUT' })
};

export const storyApi = {
  upsertOverride: (tripId, data) => request({ url: `/api/v1/trips/${tripId}/story-blocks/override`, method: 'PUT', data })
};
