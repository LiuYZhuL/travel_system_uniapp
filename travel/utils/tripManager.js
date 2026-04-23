import { tripApi } from '../api/index.js';

class TripManager {
  constructor() {
    this.activeTripId = uni.getStorageSync('activeTripId') || null;
    this.activeTrip = uni.getStorageSync('activeTripInfo') || null;
    this.syncInterval = null;
    this.listeners = new Set();
  }

  init() {
    this.startSync();
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    this.listeners.forEach((listener) => {
      try {
        listener(this.activeTripId, this.activeTrip);
      } catch (e) {
        console.error('[TripManager] listener error', e);
      }
    });
  }

  getActiveTripId() {
    return this.activeTripId;
  }

  getActiveTrip() {
    return this.activeTrip;
  }

  setActiveTrip(trip) {
    this.activeTrip = trip || null;
    this.activeTripId = trip && trip.tripId ? String(trip.tripId) : null;
    if (this.activeTripId) {
      uni.setStorageSync('activeTripId', this.activeTripId);
      uni.setStorageSync('activeTripInfo', this.activeTrip);
    } else {
      uni.removeStorageSync('activeTripId');
      uni.removeStorageSync('activeTripInfo');
    }
    this.notify();
  }

  setActiveTripId(tripId) {
    if (!tripId) {
      this.setActiveTrip(null);
      return;
    }
    this.setActiveTrip({ tripId: String(tripId) });
  }

  async syncWithBackend() {
    try {
      const response = await tripApi.getActiveTrip();
      if (response && response.tripId) {
        this.setActiveTrip(response);
        return response;
      }
      this.setActiveTrip(null);
      return null;
    } catch (error) {
      console.error('[TripManager] sync failed', error);
      return this.activeTrip;
    }
  }

  startSync(interval = 60000) {
    this.stopSync();
    this.syncWithBackend();
    this.syncInterval = setInterval(() => this.syncWithBackend(), interval);
  }

  stopSync() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }
}

export default new TripManager();
