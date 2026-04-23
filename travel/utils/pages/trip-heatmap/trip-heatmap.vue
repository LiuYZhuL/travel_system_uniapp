<template>
	<scroll-view scroll-y class="container">
		<view class="hero-card">
			<text class="hero-title">{{ pageTitle }}</text>
			<text class="hero-copy">{{ pageSubtitle }}</text>
		</view>

		<view class="card" v-if="!tripId">
			<view class="section-header">
				<text class="section-title">范围</text>
			</view>
			<view class="tab-row">
				<view v-for="item in scopeOptions" :key="item.value" class="tab-chip" :class="currentScope === item.value ? 'active' : ''" @click="changeScope(item.value)">
					{{ item.label }}
				</view>
			</view>
		</view>

		<view class="card">
			<view class="section-header">
				<text class="section-title">热力颗粒度</text>
			</view>
			<view class="tab-row">
				<view v-for="item in gridOptions" :key="item.value" class="tab-chip" :class="gridMeters === item.value ? 'active' : ''" @click="changeGrid(item.value)">
					{{ item.label }}
				</view>
			</view>
		</view>

		<view class="map-card">
			<view v-if="loading" class="loading-state">
				<text class="loading-text">热力图加载中...</text>
			</view>
			<map
				v-else
				class="heatmap"
				:latitude="center.lat"
				:longitude="center.lng"
				:scale="mapScale"
				:circles="circles"
				:markers="markers"
				@markertap="onMarkerTap"
				@regionchange="onMapRegionChange"
			></map>
			<view class="map-legend" v-if="points.length > 0">
				<text class="legend-title">热度</text>
				<view class="legend-gradient"></view>
				<view class="legend-labels">
					<text>低</text>
					<text>中</text>
					<text>高</text>
				</view>
			</view>
		</view>

		<view class="stat-grid" v-if="points.length > 0">
			<view class="stat-card">
				<text class="stat-value">{{ points.length }}</text>
				<text class="stat-label">热区点位</text>
			</view>
			<view class="stat-card">
				<text class="stat-value">{{ totalWeight }}</text>
				<text class="stat-label">累计热度</text>
			</view>
			<view class="stat-card">
				<text class="stat-value">{{ maxWeight }}</text>
				<text class="stat-label">峰值热度</text>
			</view>
		</view>

		<view v-if="points.length > 0" class="card">
			<view class="section-header">
				<text class="section-title">热点摘要</text>
			</view>
			<view class="hot-list">
				<view v-for="(point, index) in hotPoints" :key="index" class="hot-row">
					<text class="hot-rank">{{ index + 1 }}</text>
					<view class="hot-copy">
						<text class="hot-title">{{ formatHotTitle(point, index) }}</text>
						<text class="hot-sub">{{ formatHotSubtitle(point) }}</text>
					</view>
					<text class="hot-weight">{{ point.weight }}</text>
				</view>
			</view>
		</view>

		<view v-if="!loading && points.length === 0" class="empty-card">
			<text class="empty-title">暂无热力图数据</text>
			<text class="empty-copy">开始记录轨迹后，这里会展示停留热点和高频活动区域。</text>
		</view>
	</scroll-view>
</template>

<script>
import { userApi, tripApi } from '../../api/index.js'

export default {
	data() {
		return {
			tripId: '',
			loading: false,
			currentScope: 'ALL',
			gridMeters: 120,
			points: [],
			circles: [],
			markers: [],
			center: { lat: 30.2741, lng: 120.1551 },
			mapScale: 12,
			scopeOptions: [
				{ value: 'ALL', label: '全部' },
				{ value: 'YEAR', label: '年' },
				{ value: 'MONTH', label: '月' },
				{ value: 'WEEK', label: '周' }
			],
			gridOptions: [
				{ value: 80, label: '精细' },
				{ value: 120, label: '平衡' },
				{ value: 200, label: '概览' }
			]
		}
	},
	computed: {
		pageTitle() {
			return this.tripId ? '本次行程热力图' : '整体热力图'
		},
		pageSubtitle() {
			return this.tripId ? '查看单个行程中的停留热点和高频区域。' : '首页查看整体热力图，可按全部、年、月、周切换。'
		},
		totalWeight() {
			return this.points.reduce((sum, item) => sum + (item.weight || 0), 0)
		},
		maxWeight() {
			return this.points.length > 0 ? Math.max(...this.points.map((item) => item.weight || 0)) : 0
		},
		hotPoints() {
			return this.points.slice(0, 5)
		}
	},
	onLoad(options) {
		this.tripId = options.tripId || ''
		this.loadHeatmap()
	},
	methods: {
		async loadHeatmap() {
			this.loading = true
			try {
				const result = this.tripId
					? await tripApi.getHeatmap(this.tripId, this.gridMeters)
					: await userApi.getHeatmap(this.currentScope, this.gridMeters)
				const points = Array.isArray(result?.points) ? result.points : (Array.isArray(result) ? result : [])
				this.points = points.map((item) => ({
					lat: Number(item.lat),
					lng: Number(item.lng),
					weight: Number(item.weight || 0),
					coordType: this.safeText(item.coordType) || 'GCJ02',
					semanticTitle: this.safeText(item.semanticTitle),
					semanticAddress: this.safeText(item.semanticAddress),
					city: this.safeText(item.city),
					district: this.safeText(item.district)
				})).filter((item) => !Number.isNaN(item.lat) && !Number.isNaN(item.lng))
				this.buildMapData()
			} catch (error) {
				console.error('加载热力图失败', error)
				uni.showToast({ title: '加载热力图失败', icon: 'none' })
			} finally {
				this.loading = false
			}
		},
		changeScope(scope) {
			if (this.currentScope === scope) {
				return
			}
			this.currentScope = scope
			this.loadHeatmap()
		},
		changeGrid(grid) {
			if (this.gridMeters === grid) {
				return
			}
			this.gridMeters = grid
			this.loadHeatmap()
		},
		buildMapData() {
			if (this.points.length === 0) {
				this.center = { lat: 30.2741, lng: 120.1551 }
				this.circles = []
				this.markers = []
				return
			}
			const maxWeight = this.maxWeight || 1
			let sumLat = 0
			let sumLng = 0
			let sumWeight = 0
			this.points.forEach((point) => {
				const weight = point.weight || 1
				sumLat += point.lat * weight
				sumLng += point.lng * weight
				sumWeight += weight
			})
			this.center = {
				lat: sumLat / sumWeight,
				lng: sumLng / sumWeight
			}
			this.circles = this.points.map((point, index) => {
				const ratio = (point.weight || 0) / maxWeight
				return {
					id: index,
					latitude: point.lat,
					longitude: point.lng,
					radius: Math.max(30, Math.min(180, 36 + ratio * 140)),
					fillColor: this.getHeatColor(ratio, 0.38),
					color: this.getHeatColor(ratio, 0.16),
					strokeWidth: 2
				}
			})
			this.markers = this.points.slice(0, 6).map((point, index) => ({
				id: index,
				latitude: point.lat,
				longitude: point.lng,
				width: 24,
				height: 24,
				iconPath: '/static/marker-heat.png',
				alpha: 0.9
			}))
		},
		getHeatColor(ratio, alpha) {
			if (ratio < 0.33) {
				return `rgba(60, 168, 255, ${alpha})`
			}
			if (ratio < 0.66) {
				return `rgba(245, 158, 11, ${alpha})`
			}
			return `rgba(239, 68, 68, ${alpha})`
		},
		safeText(value) {
			if (value === null || value === undefined) {
				return ''
			}
			return String(value).trim()
		},
		formatHotTitle(point, index) {
			return point.semanticTitle || `热点 ${index + 1}`
		},
		formatHotSubtitle(point) {
			if (point.semanticAddress) {
				return point.semanticAddress
			}
			const region = [point.city, point.district].filter(Boolean).join(' ')
			if (region) {
				return region
			}
			return `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`
		},
		onMarkerTap(event) {
			const point = this.points[event.detail.markerId]
			if (!point) {
				return
			}
			const detailLines = []
			if (point.semanticAddress) {
				detailLines.push(`附近位置：${point.semanticAddress}`)
			}
			detailLines.push(`坐标(${point.coordType || 'GCJ02'})：${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`)
			detailLines.push(`热度：${point.weight}`)
			uni.showModal({
				title: point.semanticTitle || '热点详情',
				content: detailLines.join('\n'),
				showCancel: false
			})
		},
		onMapRegionChange(event) {
			if (event.type === 'end' && typeof event.detail?.scale === 'number') {
				this.mapScale = event.detail.scale
			}
		}
	}
}
</script>

<style>
.container {
	min-height: 100vh;
	background: linear-gradient(180deg, #f4f6fb 0%, #eef2ff 100%);
	padding: 24rpx;
	box-sizing: border-box;
}

.hero-card,
.card,
.map-card,
.empty-card {
	background: rgba(255, 255, 255, 0.96);
	border-radius: 30rpx;
	box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
	margin-bottom: 24rpx;
}

.hero-card {
	padding: 34rpx 30rpx;
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
	box-shadow: 0 18rpx 40rpx rgba(36, 87, 245, 0.14);
}

.hero-title {
	display: block;
	font-size: 38rpx;
	font-weight: 700;
	color: #fff;
	margin-bottom: 10rpx;
}

.hero-copy {
	display: block;
	font-size: 24rpx;
	line-height: 1.7;
	color: rgba(255, 255, 255, 0.82);
}

.card,
.empty-card {
	padding: 28rpx;
}

.section-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-bottom: 18rpx;
}

.section-title {
	font-size: 30rpx;
	font-weight: 700;
	color: #172033;
}

.tab-row {
	display: flex;
	flex-wrap: wrap;
	gap: 14rpx;
}

.tab-chip {
	min-height: 64rpx;
	padding: 0 24rpx;
	border-radius: 999rpx;
	background: #f5f7fc;
	color: #667085;
	font-size: 24rpx;
	display: flex;
	align-items: center;
	justify-content: center;
}

.tab-chip.active {
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
	color: #fff;
}

.map-card {
	overflow: hidden;
	box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.08);
}

.heatmap {
	width: 100%;
	height: 720rpx;
}

.loading-state {
	height: 720rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	background: linear-gradient(180deg, #f7f8fc 0%, #eef2ff 100%);
}

.loading-text {
	font-size: 28rpx;
	color: #667085;
}

.map-legend {
	padding: 22rpx 24rpx 26rpx;
	background: linear-gradient(180deg, rgba(255,255,255,0.96) 0%, #fff 100%);
	border-top: 1rpx solid #edf1f7;
}

.legend-title {
	display: block;
	font-size: 24rpx;
	font-weight: 600;
	color: #172033;
	margin-bottom: 12rpx;
}

.legend-gradient {
	height: 18rpx;
	border-radius: 999rpx;
	background: linear-gradient(90deg, #3ca8ff 0%, #f59e0b 55%, #ef4444 100%);
}

.legend-labels {
	display: flex;
	justify-content: space-between;
	margin-top: 10rpx;
}

.legend-labels text {
	font-size: 22rpx;
	color: #667085;
}

.stat-grid {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 16rpx;
	margin-bottom: 24rpx;
}

.stat-card {
	padding: 28rpx 22rpx;
	border-radius: 26rpx;
	background: rgba(255, 255, 255, 0.98);
	box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
}

.stat-value {
	display: block;
	font-size: 34rpx;
	font-weight: 700;
	color: #172033;
	margin-bottom: 8rpx;
}

.stat-label,
.hot-sub,
.empty-copy {
	display: block;
	font-size: 24rpx;
	line-height: 1.6;
	color: #667085;
}

.hot-list {
	display: flex;
	flex-direction: column;
	gap: 16rpx;
}

.hot-row {
	display: flex;
	align-items: center;
	gap: 18rpx;
	padding: 20rpx;
	border-radius: 22rpx;
	background: #f7f9ff;
}

.hot-rank,
.hot-weight {
	width: 56rpx;
	height: 56rpx;
	border-radius: 50%;
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
	color: #fff;
	font-size: 24rpx;
	display: flex;
	align-items: center;
	justify-content: center;
}

.hot-copy {
	flex: 1;
}

.hot-title,
.empty-title {
	display: block;
	font-size: 28rpx;
	font-weight: 700;
	color: #172033;
	margin-bottom: 6rpx;
}

.empty-card {
	text-align: center;
	padding-top: 34rpx;
	padding-bottom: 34rpx;
}
</style>
