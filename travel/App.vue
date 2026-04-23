<script>
import locationTracker from './utils/locationTracker.js';
import tripManager from './utils/tripManager.js';

export default {
  created() {
    this.unsubscribeTrip = null;
  },
  onLaunch() {
    const token = uni.getStorageSync('token');
    if (!token) {
      uni.reLaunch({ url: '/pages/login/login' });
      return;
    }
    tripManager.init();
    this.unsubscribeTrip = tripManager.subscribe((tripId) => {
      locationTracker.ensureTracking(tripId);
    });
    locationTracker.ensureTracking(tripManager.getActiveTripId());
  },
  onShow() {
    tripManager.syncWithBackend().then(() => {
      locationTracker.ensureTracking(tripManager.getActiveTripId());
    });
  },
  onHide() {
    // 后台继续定位，不主动停止
  },
  onUnload() {
    if (this.unsubscribeTrip) this.unsubscribeTrip();
    locationTracker.stopTracking();
    tripManager.stopSync();
  }
}
</script>

<style>
page {
  background: #f7f8fa;
}
</style>
