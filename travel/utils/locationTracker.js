import { trackApi, tripApi } from '../api/index.js';

class LocationTracker {
  constructor() {
    this.isTracking = false;
    this.tripId = null;
    this.sampleTimer = null;
    this.flushTimer = null;
    this.retryTimer = null;
    this.flushPromise = null;
    this.pendingPoints = [];
    this.sampleInterval = 10000;
    this.flushInterval = 15000;
    this.maxBatchSize = 6;
    this.maxUploadBatchSize = 20;
    this.maxPendingPoints = 120;
    this.baseRetryDelay = 5000;
    this.maxRetryDelay = 60000;
    this.retryFailures = 0;
    this.lastSampleAt = 0;
    this.lastPointFingerprint = '';
    this.isStopping = false;
    this.batteryLevel = 100;
    this.isCharging = false;
    this.networkType = 'unknown';
    this.motionSpeedWindow = [];
    this.runtimeProfile = {
      sampleInterval: this.sampleInterval,
      flushInterval: this.flushInterval,
      maxBatchSize: this.maxBatchSize,
      reason: 'DEFAULT'
    };
    this.networkListenerAttached = false;
  }

  getPendingStorageKey(tripId = this.tripId) {
    if (!tripId) return '';
    return `track-pending-points:${tripId}`;
  }

  clearRetryTimer() {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  attachRuntimeListeners() {
    if (this.networkListenerAttached) return;

    if (uni.onNetworkStatusChange) {
      uni.onNetworkStatusChange((res) => {
        this.networkType = res?.networkType || (res?.isConnected === false ? 'none' : 'unknown');
        this.applyAdaptiveSchedule('network-change');
      });
      this.networkListenerAttached = true;
    }
  }

  refreshBatteryState() {
    return new Promise((resolve) => {
      if (!uni.getBatteryInfo) {
        resolve();
        return;
      }
      uni.getBatteryInfo({
        success: (res) => {
          const level = Number(res?.level);
          this.batteryLevel = Number.isFinite(level) ? Math.max(0, Math.min(100, level)) : this.batteryLevel;
          this.isCharging = !!res?.isCharging;
          resolve();
        },
        fail: () => resolve()
      });
    });
  }

  refreshNetworkState() {
    return new Promise((resolve) => {
      if (!uni.getNetworkType) {
        resolve();
        return;
      }
      uni.getNetworkType({
        success: (res) => {
          this.networkType = res?.networkType || 'unknown';
          resolve();
        },
        fail: () => resolve()
      });
    });
  }

  recordMotionSpeed(speedMps) {
    const speed = Number(speedMps);
    if (!Number.isFinite(speed) || speed < 0) return;
    this.motionSpeedWindow.push(Math.min(speed, 60));
    if (this.motionSpeedWindow.length > 6) {
      this.motionSpeedWindow = this.motionSpeedWindow.slice(-6);
    }
  }

  getMotionSpeedEstimate() {
    if (!this.motionSpeedWindow.length) return 0;
    const total = this.motionSpeedWindow.reduce((sum, value) => sum + value, 0);
    return total / this.motionSpeedWindow.length;
  }

  resolveAdaptiveProfile() {
    const speed = this.getMotionSpeedEstimate();
    const batteryLevel = Number(this.batteryLevel || 0);
    const networkType = (this.networkType || 'unknown').toLowerCase();
    const lowPower = !this.isCharging && batteryLevel > 0 && batteryLevel <= 25;
    const weakNetwork = ['2g', '3g', 'none', 'unknown'].includes(networkType);

    const profile = {
      sampleInterval: 10000,
      flushInterval: 15000,
      maxBatchSize: 6,
      reason: 'BALANCED'
    };

    if (speed <= 0.6) {
      profile.sampleInterval = 22000;
      profile.flushInterval = 28000;
      profile.maxBatchSize = 4;
      profile.reason = 'STATIONARY';
    } else if (speed <= 2.2) {
      profile.sampleInterval = 12000;
      profile.flushInterval = 18000;
      profile.maxBatchSize = 5;
      profile.reason = 'WALKING';
    } else if (speed <= 7.0) {
      profile.sampleInterval = 8000;
      profile.flushInterval = 14000;
      profile.maxBatchSize = 6;
      profile.reason = 'URBAN_MOBILITY';
    } else {
      profile.sampleInterval = 5000;
      profile.flushInterval = 10000;
      profile.maxBatchSize = 8;
      profile.reason = 'FAST_MOVING';
    }

    if (weakNetwork) {
      profile.sampleInterval = Math.max(profile.sampleInterval, 14000);
      profile.flushInterval = Math.max(profile.flushInterval, 24000);
      profile.maxBatchSize = Math.min(10, Math.max(profile.maxBatchSize, 8));
      profile.reason += '_WEAK_NETWORK';
    }

    if (lowPower) {
      profile.sampleInterval = Math.max(profile.sampleInterval, 18000);
      profile.flushInterval = Math.max(profile.flushInterval, 26000);
      profile.maxBatchSize = Math.min(10, Math.max(profile.maxBatchSize, 7));
      profile.reason += '_LOW_POWER';
    }

    return profile;
  }

  applyAdaptiveSchedule(trigger = 'runtime') {
    const nextProfile = this.resolveAdaptiveProfile();
    const changed =
      nextProfile.sampleInterval !== this.sampleInterval
      || nextProfile.flushInterval !== this.flushInterval
      || nextProfile.maxBatchSize !== this.maxBatchSize;

    this.runtimeProfile = nextProfile;
    this.sampleInterval = nextProfile.sampleInterval;
    this.flushInterval = nextProfile.flushInterval;
    this.maxBatchSize = nextProfile.maxBatchSize;

    if (!this.isTracking || !changed) {
      return;
    }

    if (this.sampleTimer) {
      clearInterval(this.sampleTimer);
      this.sampleTimer = setInterval(() => this.sampleLocation(), this.sampleInterval);
    }
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = setInterval(() => this.flushPoints(), this.flushInterval);
    }

    console.log('[LocationTracker] adaptive profile updated', {
      trigger,
      reason: nextProfile.reason,
      sampleInterval: nextProfile.sampleInterval,
      flushInterval: nextProfile.flushInterval,
      maxBatchSize: nextProfile.maxBatchSize,
      batteryLevel: this.batteryLevel,
      networkType: this.networkType,
      speed: Number(this.getMotionSpeedEstimate().toFixed(2))
    });
  }

  async refreshRuntimeSignals(trigger = 'runtime') {
    await Promise.all([
      this.refreshBatteryState(),
      this.refreshNetworkState()
    ]);
    this.applyAdaptiveSchedule(trigger);
  }

  normalizePoint(point) {
    if (!point) return null;

    const lat = Number(point.lat);
    const lng = Number(point.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return null;
    }
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return null;
    }

    const tsValue = Number(point.ts);
    const ts = Number.isFinite(tsValue) && tsValue > 0 ? Math.round(tsValue) : Date.now();
    const accuracyValue = Number(point.accuracyM);
    const speedValue = Number(point.speedMps);
    const headingValue = Number(point.headingDeg);

    return {
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      accuracyM: Number.isFinite(accuracyValue) && accuracyValue >= 0 ? Number(accuracyValue.toFixed(2)) : 0,
      speedMps: Number.isFinite(speedValue) ? Math.max(Number(speedValue.toFixed(2)), 0) : 0,
      headingDeg: Number.isFinite(headingValue) ? (((headingValue % 360) + 360) % 360) : 0,
      coordType: typeof point.coordType === 'string' && point.coordType ? point.coordType : 'GCJ02',
      ts
    };
  }

  buildPointFingerprint(point) {
    if (!point) return '';
    return `${point.ts}:${point.lat}:${point.lng}`;
  }

  readStoredPoints(tripId = this.tripId) {
    const storageKey = this.getPendingStorageKey(tripId);
    if (!storageKey) return [];

    try {
      const stored = uni.getStorageSync(storageKey);
      if (!stored) return [];
      const rawPoints = Array.isArray(stored) ? stored : JSON.parse(stored);
      if (!Array.isArray(rawPoints)) {
        uni.removeStorageSync(storageKey);
        return [];
      }
      const normalized = rawPoints
        .map((item) => this.normalizePoint(item))
        .filter(Boolean)
        .slice(-this.maxPendingPoints);
      if (normalized.length > 0) {
        uni.setStorageSync(storageKey, normalized);
      } else {
        uni.removeStorageSync(storageKey);
      }
      return normalized;
    } catch (error) {
      console.error('[LocationTracker] failed to restore pending points', error);
      uni.removeStorageSync(storageKey);
      return [];
    }
  }

  persistPendingPoints(tripId = this.tripId) {
    const storageKey = this.getPendingStorageKey(tripId);
    if (!storageKey) return;

    const normalized = this.pendingPoints
      .map((item) => this.normalizePoint(item))
      .filter(Boolean)
      .slice(-this.maxPendingPoints);

    this.pendingPoints = normalized;

    if (normalized.length > 0) {
      uni.setStorageSync(storageKey, normalized);
      return;
    }

    uni.removeStorageSync(storageKey);
  }

  clearPendingPoints(tripId = this.tripId) {
    const storageKey = this.getPendingStorageKey(tripId);
    if (storageKey) {
      uni.removeStorageSync(storageKey);
    }
    this.pendingPoints = [];
    this.lastPointFingerprint = '';
  }

  scheduleRetry(tripId = this.tripId, delay = null) {
    if (!tripId || this.retryTimer) return;

    const retryDelay = delay == null
      ? Math.min(this.baseRetryDelay * (2 ** Math.max(this.retryFailures - 1, 0)), this.maxRetryDelay)
      : delay;

    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.flushPoints(tripId);
    }, retryDelay);
  }

  enqueuePoint(rawPoint) {
    const point = this.normalizePoint(rawPoint);
    if (!point) return false;

    const fingerprint = this.buildPointFingerprint(point);
    if (fingerprint && fingerprint === this.lastPointFingerprint) {
      return false;
    }

    const previousPoint = this.pendingPoints[this.pendingPoints.length - 1];
    if (
      previousPoint &&
      previousPoint.ts === point.ts &&
      previousPoint.lat === point.lat &&
      previousPoint.lng === point.lng
    ) {
      this.lastPointFingerprint = fingerprint;
      return false;
    }

    this.pendingPoints.push(point);
    if (this.pendingPoints.length > this.maxPendingPoints) {
      this.pendingPoints = this.pendingPoints.slice(-this.maxPendingPoints);
    }
    this.lastPointFingerprint = fingerprint;
    this.persistPendingPoints();
    return true;
  }

  async checkWxLocationPermission() {
    return new Promise((resolve) => {
      // #ifdef MP-WEIXIN
      uni.getSetting({
        success: (res) => {
          const authSetting = res.authSetting || {};
          const hasPermission = authSetting['scope.userLocationBackground'] || authSetting['scope.userLocation'] || false;
          resolve(hasPermission);
        },
        fail: () => {
          resolve(false);
        }
      });
      // #endif
      // #ifndef MP-WEIXIN
      resolve(false);
      // #endif
    });
  }

  async checkPermissionAndTrip() {
    try {
      const hasPermission = await this.checkWxLocationPermission();
      if (!hasPermission) {
        console.log('[LocationTracker] location permission is disabled');
        return { hasPermission: false, hasActiveTrip: false };
      }

      const activeTrip = await tripApi.getActiveTrip().catch(() => null);
      if (!activeTrip || !activeTrip.tripId) {
        console.log('[LocationTracker] no active trip found');
        return { hasPermission: true, hasActiveTrip: false };
      }

      return { hasPermission: true, hasActiveTrip: true, activeTrip };
    } catch (error) {
      console.error('[LocationTracker] failed to check permission or active trip', error);
      return { hasPermission: false, hasActiveTrip: false };
    }
  }

  async ensureTracking(tripId) {
    if (!tripId) {
      this.stopTracking();
      return false;
    }

    const normalizedTripId = String(tripId);
    const { hasPermission, hasActiveTrip, activeTrip } = await this.checkPermissionAndTrip();

    if (!hasPermission) {
      uni.showModal({
        title: '定位权限未开启',
        content: '需要开启定位权限后才能持续记录轨迹点，是否现在去设置？',
        confirmText: '去设置',
        success: (res) => {
          if (res.confirm) {
            uni.openSetting();
          }
        }
      });
      return false;
    }

    if (!hasActiveTrip || String(activeTrip.tripId) !== normalizedTripId) {
      console.log('[LocationTracker] active trip does not match current page');
      return false;
    }

    if (this.isTracking && String(this.tripId) === normalizedTripId) {
      return true;
    }

    return this.startTracking(normalizedTripId);
  }

  async startTracking(tripId) {
    if (!tripId) return false;

    const normalizedTripId = String(tripId);
    const { hasPermission, hasActiveTrip, activeTrip } = await this.checkPermissionAndTrip();

    if (!hasPermission) {
      console.log('[LocationTracker] start tracking skipped because permission is missing');
      return false;
    }

    if (!hasActiveTrip || String(activeTrip.tripId) !== normalizedTripId) {
      console.log('[LocationTracker] start tracking skipped because active trip is unavailable');
      return false;
    }

    this.stopTracking(false);
    this.tripId = normalizedTripId;
    this.isTracking = true;
    this.isStopping = false;
    this.retryFailures = 0;
    this.clearRetryTimer();
    this.pendingPoints = this.readStoredPoints(normalizedTripId);
    this.lastPointFingerprint = this.buildPointFingerprint(this.pendingPoints[this.pendingPoints.length - 1]);
    this.motionSpeedWindow = [];
    this.attachRuntimeListeners();

    this.requestPermissions();
    await this.refreshRuntimeSignals('start');
    await this.sampleLocation();
    this.sampleTimer = setInterval(() => this.sampleLocation(), this.sampleInterval);
    this.flushTimer = setInterval(() => this.flushPoints(), this.flushInterval);

    if (this.pendingPoints.length >= this.maxBatchSize) {
      this.scheduleRetry(normalizedTripId, 800);
    }

    console.log('[LocationTracker] tracking started for trip', normalizedTripId);
    return true;
  }

  stopTracking(flush = true) {
    if (this.isStopping) {
      console.log('[LocationTracker] duplicate stopTracking call ignored');
      return;
    }

    this.isStopping = true;

    if (this.sampleTimer) {
      clearInterval(this.sampleTimer);
      this.sampleTimer = null;
    }
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    this.clearRetryTimer();

    const tripId = this.tripId;
    const hasPending = this.pendingPoints.length > 0;

    this.isTracking = false;
    this.tripId = null;

    const finishStop = () => {
      if (!this.isTracking) {
        this.pendingPoints = [];
        this.lastPointFingerprint = '';
        this.motionSpeedWindow = [];
      }
      this.isStopping = false;
    };

    if (tripId) {
      this.persistPendingPoints(tripId);
    }

    if (flush && tripId && hasPending) {
      this.flushPoints(tripId).finally(finishStop);
    } else {
      finishStop();
    }

    console.log('[LocationTracker] tracking stopped');
  }

  requestPermissions() {
    // #ifdef MP-WEIXIN
    uni.getSetting({
      success: (res) => {
        if (!res.authSetting['scope.userLocation']) {
          uni.authorize({ scope: 'scope.userLocation' });
        }
        if (uni.getBackgroundLocation && !res.authSetting['scope.userLocationBackground']) {
          uni.authorize({ scope: 'scope.userLocationBackground' });
        }
      }
    });
    // #endif
  }

  async sampleLocation() {
    if (!this.isTracking || !this.tripId) return;

    const hasPermission = await this.checkWxLocationPermission();
    if (!hasPermission) {
      console.log('[LocationTracker] permission revoked, stop tracking');
      this.stopTracking(false);
      return;
    }

    const activeTrip = await tripApi.getActiveTrip().catch(() => null);
    if (!activeTrip || !activeTrip.tripId || String(activeTrip.tripId) !== String(this.tripId)) {
      console.log('[LocationTracker] active trip changed, stop tracking');
      this.stopTracking(false);
      return;
    }

    const now = Date.now();
    if (now - this.lastSampleAt < this.sampleInterval - 200) {
      return;
    }
    this.lastSampleAt = now;

    const onSuccess = (res) => {
      if (!this.isTracking || !this.tripId) return;

      this.recordMotionSpeed(res.speed);
      this.applyAdaptiveSchedule('sample');

      const added = this.enqueuePoint({
        lat: res.latitude,
        lng: res.longitude,
        accuracyM: res.accuracy,
        speedMps: res.speed,
        headingDeg: res.direction,
        coordType: 'GCJ02',
        ts: Date.now()
      });

      if (added && this.pendingPoints.length >= this.maxBatchSize) {
        this.flushPoints();
      }
    };

    const onFail = (err) => {
      console.error('[LocationTracker] failed to sample location', err);
    };

    // #ifdef MP-WEIXIN
    this.refreshRuntimeSignals('periodic');
    if (uni.getBackgroundLocation) {
      uni.getBackgroundLocation({
        type: 'gcj02',
        altitude: true,
        success: onSuccess,
        fail: () => {
          uni.getLocation({ type: 'gcj02', altitude: true, success: onSuccess, fail: onFail });
        }
      });
    } else {
      uni.getLocation({ type: 'gcj02', altitude: true, success: onSuccess, fail: onFail });
    }
    // #endif
  }

  async flushPoints(forceTripId = null) {
    const tripId = forceTripId ? String(forceTripId) : this.tripId;
    if (!tripId) return null;

    if (this.flushPromise) {
      return this.flushPromise;
    }

    if (this.pendingPoints.length === 0) {
      this.pendingPoints = this.readStoredPoints(tripId);
      this.lastPointFingerprint = this.buildPointFingerprint(this.pendingPoints[this.pendingPoints.length - 1]);
    }

    if (this.pendingPoints.length === 0) {
      return null;
    }

    const batch = this.pendingPoints.slice(0, this.maxUploadBatchSize);
    this.pendingPoints = this.pendingPoints.slice(batch.length);
    this.persistPendingPoints(tripId);

    this.flushPromise = trackApi.uploadTrackPoints(tripId, batch)
      .then(() => {
        this.retryFailures = 0;
        console.log(`[LocationTracker] uploaded ${batch.length} track points`);
        if (this.pendingPoints.length > 0) {
          this.scheduleRetry(tripId, 800);
        }
      })
      .catch((error) => {
        console.error('[LocationTracker] failed to upload track points', error);

        const code = String(error?.code || error?.data?.code || '');
        const message = `${error?.message || ''} ${error?.data?.message || ''}`;
        const isReadonlyState =
          code === 'AUTH_001' ||
          /(PROCESSING|FINISHED|PAUSED)/i.test(message) ||
          (message.includes('行程') && (
            message.includes('结束') ||
            message.includes('归档') ||
            message.includes('处理') ||
            message.includes('不可')
          ));

        if (isReadonlyState) {
          console.warn('[LocationTracker] trip is no longer writable, drop local queue');
          this.clearPendingPoints(tripId);
          uni.removeStorageSync('activeTripId');
          return;
        }

        this.pendingPoints = [...batch, ...this.pendingPoints].slice(-this.maxPendingPoints);
        this.persistPendingPoints(tripId);
        this.retryFailures += 1;
        this.scheduleRetry(tripId);
        throw error;
      })
      .finally(() => {
        this.flushPromise = null;
      });

    return this.flushPromise;
  }

  getTrackingStatus() {
    return this.isTracking;
  }

  getCurrentTripId() {
    return this.tripId;
  }

  getAdaptiveProfile() {
    return {
      ...this.runtimeProfile,
      batteryLevel: this.batteryLevel,
      isCharging: this.isCharging,
      networkType: this.networkType,
      speedMps: Number(this.getMotionSpeedEstimate().toFixed(2))
    };
  }
}

export default new LocationTracker();



