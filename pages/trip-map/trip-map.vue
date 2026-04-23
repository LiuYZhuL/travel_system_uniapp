<template>
  <view class="container">
    <map
      class="full-map"
      :latitude="mapCenter.lat"
      :longitude="mapCenter.lng"
      :scale="scale"
      :polyline="polylines"
      :markers="markers"
    ></map>
    <view class="overlay overlay-top">
      <view class="hero-card">
        <text class="hero-eyebrow">轨迹总览</text>
        <text class="hero-title">{{ pageTitle }}</text>
        <text class="hero-copy">{{ pageSubtitle }}</text>
      </view>
    </view>
    <view class="overlay overlay-bottom">
      <view class="summary-card">
        <view class="summary-grid">
          <view class="summary-item">
            <text class="summary-value">{{ routeCount }}</text>
            <text class="summary-label">轨迹层级</text>
          </view>
          <view class="summary-item">
            <text class="summary-value">{{ markerCount }}</text>
            <text class="summary-label">标记点位</text>
          </view>
          <view class="summary-item">
            <text class="summary-value">{{ scale }}</text>
            <text class="summary-label">当前缩放</text>
          </view>
        </view>
        <view class="legend-row">
          <view class="legend-item">
            <view class="legend-line raw"></view>
            <text class="legend-text">原始轨迹</text>
          </view>
          <view class="legend-item">
            <view class="legend-line matched"></view>
            <text class="legend-text">匹配轨迹</text>
          </view>
          <view class="legend-item">
            <view class="legend-line reconstructed"></view>
            <text class="legend-text">重建轨迹</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import { tripApi } from '../../api/index.js';

export default {
  data() {
    return {
      tripId: '',
      mapCenter: { lat: 30.2741, lng: 120.1551 },
      scale: 15,
      polylines: [],
      markers: [],
      timer: null
    };
  },
  computed: {
    routeCount() {
      return this.polylines.length;
    },
    markerCount() {
      return this.markers.length;
    },
    pageTitle() {
      return this.markerCount > 0 ? `共 ${this.markerCount} 个轨迹点标记` : '查看本次行程轨迹';
    },
    pageSubtitle() {
      if (this.routeCount > 1) {
        return '原始、匹配和重建轨迹会分层显示，方便你快速比对路线恢复效果。';
      }
      return '地图会自动轮询刷新，适合查看当前行程的实时轨迹走向。';
    }
  },
  onLoad(options) {
    this.tripId = options.tripId;
    this.loadMap();
  },
  onShow() {
    this.startPolling();
  },
  onHide() {
    this.stopPolling();
  },
  onUnload() {
    this.stopPolling();
  },
  methods: {
    async loadMap() {
      const mapData = await tripApi.getMap(this.tripId);
      this.applyMapData(mapData);
    },
    applyMapData(mapData) {
      const center = this.resolveCenter(mapData);
      if (center) {
        this.mapCenter = { lat: Number(center.lat), lng: Number(center.lng) };
      }
      this.polylines = this.buildPolylines(mapData);
      const markerSources = [
        ...(Array.isArray(mapData.markers) ? mapData.markers : []),
        ...(Array.isArray(mapData.mediaMarkers) ? mapData.mediaMarkers : [])
      ];
      this.markers = markerSources
        .map((m, index) => ({
          id: m.id || index,
          latitude: Number(m.point?.lat),
          longitude: Number(m.point?.lng),
          iconPath: this.resolveMarkerIcon(m),
          width: m.coverUrl || m.iconUrl ? 42 : 24,
          height: m.coverUrl || m.iconUrl ? 42 : 24,
          title: m.title || ''
        }))
        .filter(m => !Number.isNaN(m.latitude) && !Number.isNaN(m.longitude) && m.latitude !== 0 && m.longitude !== 0);
    },
    resolveMarkerIcon(marker) {
      return marker.coverUrl || marker.iconUrl || '/static/logo.png';
    },
    resolveCenter(mapData) {
      return mapData.center
        || mapData.reconstructedSegments?.[0]?.points?.[0]
        || mapData.reconstructedPolyline?.points?.[0]
        || mapData.matchedSegments?.[0]?.points?.[0]
        || mapData.matchedPolyline?.points?.[0]
        || mapData.rawSegments?.[0]?.points?.[0]
        || mapData.rawPolyline?.points?.[0]
        || null;
    },
    buildPolylines(mapData) {
      const polylines = [];
      this.pushPolylineSet(polylines, mapData.rawSegments, '#FF4444', 3, true, 'raw');
      if (polylines.length === 0 && mapData.rawPolyline?.points?.length) {
        polylines.push(this.buildPolylineItem(mapData.rawPolyline.points, '#FF4444', 3, true, 0, 'raw'));
      }

      this.pushPolylineSet(polylines, mapData.matchedSegments, '#FF9500', 4, false, 'matched');
      if (!polylines.some(p => p.__type === 'matched') && mapData.matchedPolyline?.points?.length) {
        polylines.push(this.buildPolylineItem(mapData.matchedPolyline.points, '#FF9500', 4, false, 0, 'matched'));
      }

      this.pushPolylineSet(polylines, mapData.reconstructedSegments, '#007AFF', 6, false, 'reconstructed');
      if (!polylines.some(p => p.__type === 'reconstructed') && mapData.reconstructedPolyline?.points?.length) {
        polylines.push(this.buildPolylineItem(mapData.reconstructedPolyline.points, '#007AFF', 6, false, 0, 'reconstructed'));
      }

      return polylines.map(({ __type, ...rest }) => rest);
    },
    pushPolylineSet(target, segments, color, width, dottedLine, type) {
      if (!Array.isArray(segments)) return;
      segments.forEach((segment, idx) => {
        if (segment?.points?.length) {
          target.push(this.buildPolylineItem(segment.points, segment.color || color, segment.width || width, segment.dottedLine === true ? true : dottedLine, idx, type));
        }
      });
    },
    buildPolylineItem(points, color, width, dottedLine, index, type) {
      return {
        __type: type,
        points: points.map(p => ({ latitude: Number(p.lat), longitude: Number(p.lng) })),
        color,
        width,
        dottedLine,
        borderWidth: 2,
        borderColor: '#FFFFFF',
        arrowLine: type === 'reconstructed'
      };
    },
    startPolling() {
      this.stopPolling();
      this.timer = setInterval(() => this.loadMap(), 30000);
    },
    stopPolling() {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }
  }
};
</script>

<style>
.container {
  position: relative;
  width: 100vw;
  height: 100vh;
  background: linear-gradient(180deg, #f4f6fb 0%, #eef2ff 100%);
  overflow: hidden;
}

.full-map {
  width: 100vw;
  height: 100vh;
}

.overlay {
  position: absolute;
  left: 24rpx;
  right: 24rpx;
  z-index: 2;
  pointer-events: none;
}

.overlay-top {
  top: 24rpx;
}

.overlay-bottom {
  bottom: calc(28rpx + env(safe-area-inset-bottom));
}

.hero-card,
.summary-card {
  background: rgba(255, 255, 255, 0.94);
  border-radius: 30rpx;
  box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.12);
  backdrop-filter: blur(14rpx);
}

.hero-card {
  padding: 28rpx 26rpx;
  background: linear-gradient(135deg, rgba(16, 37, 66, 0.92) 0%, rgba(36, 87, 245, 0.88) 100%);
}

.hero-eyebrow {
  display: block;
  margin-bottom: 8rpx;
  font-size: 21rpx;
  font-weight: 600;
  letter-spacing: 2rpx;
  color: rgba(255, 255, 255, 0.68);
}

.hero-title {
  display: block;
  margin-bottom: 8rpx;
  font-size: 34rpx;
  font-weight: 700;
  color: #fff;
}

.hero-copy {
  display: block;
  font-size: 23rpx;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.82);
}

.summary-card {
  padding: 22rpx 24rpx 24rpx;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14rpx;
  margin-bottom: 20rpx;
}

.summary-item {
  padding: 20rpx 16rpx;
  border-radius: 22rpx;
  background: #f7f9ff;
  text-align: center;
}

.summary-value {
  display: block;
  margin-bottom: 6rpx;
  font-size: 30rpx;
  font-weight: 700;
  color: #172033;
}

.summary-label {
  display: block;
  font-size: 22rpx;
  color: #667085;
}

.legend-row {
  display: flex;
  justify-content: space-between;
  gap: 12rpx;
}

.legend-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  min-height: 54rpx;
  border-radius: 18rpx;
  background: #f5f7fb;
}

.legend-line {
  width: 34rpx;
  height: 8rpx;
  border-radius: 999rpx;
}

.legend-line.raw {
  background: #ff4444;
}

.legend-line.matched {
  background: #ff9500;
}

.legend-line.reconstructed {
  background: #007aff;
}

.legend-text {
  font-size: 22rpx;
  color: #667085;
}
</style>
