<template>
	<view class="container">
		<view v-if="!isLoggedIn" class="login-state">
			<view class="login-card">
				<image class="login-logo" src="/static/logo.png"></image>
				<text class="login-title">旅行主页</text>
				<text class="login-copy">登录后可以查看最近行程、正在进行中的行程和整体热力图。</text>
				<button class="login-btn" @click="goToLogin">微信登录</button>
			</view>
		</view>

		<view v-else>
			<view class="hero-card">
				<view class="hero-head">
					<view class="profile-row">
						<image class="avatar" :src="profile.avatarUrl || '/static/avatar.jpg'"></image>
						<view class="profile-copy">
							<text class="nickname">{{ profile.nickname || '旅行者' }}</text>
							<text class="summary-line">{{ stats.tripCount || 0 }} 个行程 · {{ formatDistance(stats.totalDistanceM) }} · {{ formatDuration(stats.totalDurationSec) }}</text>
						</view>
					</view>
					<view class="settings-btn" @click="goToSettings()">设置</view>
				</view>
				<view class="stat-grid">
					<view class="stat-item">
						<text class="stat-value">{{ stats.tripCount || 0 }}</text>
						<text class="stat-label">行程</text>
					</view>
					<view class="stat-item">
						<text class="stat-value">{{ stats.totalPhotoCount || 0 }}</text>
						<text class="stat-label">照片</text>
					</view>
					<view class="stat-item">
						<text class="stat-value">{{ stats.totalVideoCount || 0 }}</text>
						<text class="stat-label">视频</text>
					</view>
					<view class="stat-item">
						<text class="stat-value small">{{ formatDistance(stats.totalDistanceM) }}</text>
						<text class="stat-label">总距离</text>
					</view>
				</view>
			</view>

			<view v-if="activeTrip" class="card active-card" @click="viewTripDetail(resolveTripId(activeTrip))">
				<view class="section-header">
					<text class="section-title">正在进行中的行程</text>
					<view class="section-action">查看详情</view>
				</view>
				<text class="trip-title">{{ activeTrip.title || '未命名行程' }}</text>
				<text class="trip-meta">开始于 {{ formatTime(activeTrip.startTime) }}</text>
				<text class="trip-meta">状态：{{ activeTrip.status || 'ACTIVE' }}</text>
			</view>

			<view class="card">
				<view class="section-header">
					<text class="section-title">最近行程</text>
					<view class="section-action" @click="viewTripList">查看全部</view>
				</view>
				<view v-if="recentTrips.length > 0" class="trip-list">
					<view v-for="trip in recentTrips" :key="resolveTripId(trip)" class="trip-row" @click="viewTripDetail(resolveTripId(trip))">
						<view class="trip-row-copy">
							<text class="trip-row-title">{{ trip.title || '未命名行程' }}</text>
							<text class="trip-row-meta">{{ formatTime(trip.startTime) }}</text>
						</view>
						<view class="trip-row-side">
							<text class="trip-row-distance">{{ trip.distanceText || formatDistance(trip.distanceM) }}</text>
							<text class="trip-row-status">{{ trip.status || '-' }}</text>
						</view>
					</view>
				</view>
				<view v-else class="empty-block">
					<text class="empty-title">还没有最近行程</text>
					<text class="empty-copy">创建第一个行程后，这里会显示最近记录。</text>
				</view>
			</view>

			<view class="card heatmap-card" @click="viewHeatmap">
				<view class="section-header">
					<text class="section-title">整体热力图</text>
					<view class="section-action">打开热力图</view>
				</view>
				<view v-if="heatPreview.length > 0" class="heat-preview">
					<view v-for="(point, index) in heatPreview" :key="index" class="heat-bar">
						<view class="heat-bar-fill" :style="{ width: point.width + '%' }"></view>
					</view>
				</view>
				<view class="heat-summary">
					<text class="heat-number">{{ heatmapPointCount }}</text>
					<text class="heat-label">本次预览热区点位</text>
				</view>
				<text class="card-hint">首页展示整体热力图入口；进入后可切换全部、年、月、周范围。</text>
			</view>
		</view>
	</view>
</template>

<script>
import { userApi, tripApi } from '../../api/index.js'
import tripManager from '../../utils/tripManager.js'

export default {
	data() {
		return {
			isLoggedIn: false,
			profile: {},
			stats: {},
			activeTrip: null,
			recentTrips: [],
			heatPreview: [],
			heatmapPointCount: 0
		}
	},
	onLoad() {
		this.loadPage()
	},
	onShow() {
		this.loadPage()
	},
	methods: {
		async loadPage() {
			const token = uni.getStorageSync('token')
			this.isLoggedIn = !!token
			if (!this.isLoggedIn) {
				this.profile = {}
				this.stats = {}
				this.activeTrip = null
				this.recentTrips = []
				return
			}
			try {
				const [homeData, activeTrip, tripResponse, heatmap] = await Promise.all([
					userApi.getHome(),
					tripApi.getActiveTrip().catch(() => null),
					tripApi.getList(1, 4, { sortBy: 'startTime', sortOrder: 'desc' }).catch(() => ({ list: [] })),
					userApi.getHeatmap('MONTH', 120).catch(() => ({ points: [] }))
				])
				this.profile = homeData?.profile || {}
				this.stats = homeData?.stats || {}
				this.activeTrip = activeTrip || null
				if (this.activeTrip?.tripId) {
					tripManager.setActiveTrip(this.activeTrip)
				}
				const list = Array.isArray(tripResponse?.list) ? tripResponse.list : []
				this.recentTrips = list.filter((trip) => String(this.resolveTripId(trip)) !== String(this.resolveTripId(this.activeTrip))).slice(0, 3)
				const points = Array.isArray(heatmap?.points) ? heatmap.points : []
				this.heatmapPointCount = points.length
				const maxWeight = Math.max(...points.map((item) => item.weight || 0), 1)
				this.heatPreview = points.slice(0, 6).map((item) => ({ width: Math.max(18, Math.round(((item.weight || 0) / maxWeight) * 100)) }))
			} catch (error) {
				console.error('加载首页失败', error)
				uni.showToast({ title: '加载首页失败', icon: 'none' })
			}
		},
		resolveTripId(trip) {
			return trip?.tripId || trip?.id || ''
		},
		formatDistance(meters) {
			if (!meters) {
				return '0 km'
			}
			return meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1)} km`
		},
		formatDuration(seconds) {
			if (!seconds) {
				return '0 分钟'
			}
			if (seconds < 3600) {
				return `${Math.max(1, Math.floor(seconds / 60))} 分钟`
			}
			const hours = Math.floor(seconds / 3600)
			const minutes = Math.floor((seconds % 3600) / 60)
			return `${hours} 小时 ${minutes} 分钟`
		},
		formatTime(dateString) {
			if (!dateString) {
				return '时间未知'
			}
			return new Date(dateString).toLocaleString('zh-CN', {
				year: 'numeric',
				month: '2-digit',
				day: '2-digit',
				hour: '2-digit',
				minute: '2-digit'
			})
		},
		goToLogin() {
			uni.redirectTo({ url: '/pages/login/login' })
		},
		goToSettings() {
			uni.navigateTo({ url: '/pages/settings/settings' })
		},
		startNewTrip() {
			if (this.activeTrip?.tripId) {
				uni.showToast({ title: '已有进行中的行程', icon: 'none' })
				this.viewTripDetail(this.activeTrip.tripId)
				return
			}
			uni.navigateTo({ url: '/pages/trip-create/trip-create' })
		},
		viewTripList() {
			uni.switchTab({ url: '/pages/trip-list/trip-list' })
		},
		viewTripDetail(tripId) {
			if (!tripId) {
				return
			}
			uni.navigateTo({ url: `/pages/trip-detail/trip-detail?id=${tripId}` })
		},
		viewHeatmap() {
			uni.navigateTo({ url: '/pages/trip-heatmap/trip-heatmap' })
		}
	}
}
</script>

<style>
.container {
	min-height: 100vh;
	background: linear-gradient(180deg, #f4f6fb 0%, #eef2ff 100%);
}

.login-state {
	min-height: 100vh;
	padding: 48rpx 28rpx;
	box-sizing: border-box;
	display: flex;
	align-items: center;
	justify-content: center;
}

.login-card,
.card,
.hero-card {
	margin: 24rpx;
	border-radius: 30rpx;
	background: rgba(255, 255, 255, 0.96);
	box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
}

.login-card {
	padding: 56rpx 40rpx;
	text-align: center;
}

.login-logo {
	width: 160rpx;
	height: 160rpx;
	margin-bottom: 24rpx;
}

.login-title {
	display: block;
	font-size: 40rpx;
	font-weight: 700;
	color: #172033;
	margin-bottom: 12rpx;
}

.login-copy {
	display: block;
	font-size: 26rpx;
	line-height: 1.7;
	color: #667085;
	margin-bottom: 30rpx;
}

.login-btn {
	height: 88rpx;
	line-height: 88rpx;
	border-radius: 999rpx;
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
	color: #fff;
	font-size: 30rpx;
	border: none;
}

.hero-card {
	padding: 30rpx;
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
}

.hero-head,
.profile-row,
.section-header,
.trip-row,
.trip-row-side,
.permission-grid,
.quick-grid,
.heat-summary {
	display: flex;
}

.hero-head,
.section-header,
.trip-row {
	justify-content: space-between;
	align-items: center;
}

.profile-row {
	align-items: center;
	gap: 20rpx;
}

.avatar {
	width: 108rpx;
	height: 108rpx;
	border-radius: 50%;
	border: 4rpx solid rgba(255, 255, 255, 0.2);
}

.profile-copy {
	flex: 1;
}

.nickname {
	display: block;
	font-size: 36rpx;
	font-weight: 700;
	color: #fff;
	margin-bottom: 8rpx;
}

.summary-line {
	display: block;
	font-size: 22rpx;
	line-height: 1.6;
	color: rgba(255, 255, 255, 0.82);
}

.settings-btn,
.section-action {
	min-height: 68rpx;
	padding: 0 26rpx;
	border-radius: 20rpx;
	font-size: 26rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-weight: 600;
}

.settings-btn {
	background: rgba(255, 255, 255, 0.14);
	color: #fff;
}

.stat-grid,
.permission-grid,
.quick-grid {
	display: grid;
	gap: 16rpx;
}

.stat-grid {
	grid-template-columns: repeat(4, 1fr);
	margin-top: 24rpx;
}

.stat-item {
	padding: 22rpx 12rpx;
	border-radius: 22rpx;
	background: rgba(255, 255, 255, 0.14);
	text-align: center;
}

.stat-value {
	display: block;
	font-size: 32rpx;
	font-weight: 700;
	color: #fff;
}

.stat-value.small {
	font-size: 24rpx;
}

.stat-label {
	display: block;
	font-size: 20rpx;
	color: rgba(255, 255, 255, 0.78);
	margin-top: 6rpx;
}

.card {
	padding: 28rpx;
}

.section-title {
	font-size: 30rpx;
	font-weight: 700;
	color: #172033;
}

.section-action {
	background: #eef3ff;
	color: #2457f5;
}

.permission-card {
	background: linear-gradient(135deg, #fff9ef 0%, #ffffff 100%);
}

.permission-grid {
	grid-template-columns: repeat(2, 1fr);
	margin-bottom: 14rpx;
}

.permission-item {
	padding: 22rpx;
	border-radius: 22rpx;
}

.permission-item.ready {
	background: #eefaf2;
}

.permission-item.pending {
	background: #fff2ec;
}

.permission-name {
	display: block;
	font-size: 26rpx;
	font-weight: 600;
	color: #172033;
	margin-bottom: 8rpx;
}

.permission-status,
.card-hint,
.trip-meta,
.trip-row-meta,
.trip-row-distance,
.trip-row-status,
.quick-copy,
.heat-label,
.empty-copy {
	display: block;
	font-size: 24rpx;
	line-height: 1.6;
	color: #667085;
}

.quick-grid {
	grid-template-columns: repeat(2, 1fr);
}

.quick-item {
	padding: 26rpx;
	border-radius: 24rpx;
	background: #f7f8fc;
}

.quick-item.primary {
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
}

.quick-title {
	display: block;
	font-size: 28rpx;
	font-weight: 700;
	color: #172033;
	margin-bottom: 10rpx;
}

.quick-item.primary .quick-title,
.quick-item.primary .quick-copy {
	color: #fff;
}

.active-card {
	background: linear-gradient(135deg, #eff4ff 0%, #ffffff 100%);
}

.trip-title,
.trip-row-title,
.empty-title {
	display: block;
	font-size: 28rpx;
	font-weight: 700;
	color: #172033;
}

.trip-list {
	display: flex;
	flex-direction: column;
	gap: 16rpx;
}

.trip-row {
	padding: 26rpx 24rpx;
	border-radius: 22rpx;
	background: #f7f8fc;
}

.trip-row-copy {
	flex: 1;
	min-width: 0;
}

.trip-row-side {
	flex-direction: column;
	align-items: flex-end;
	margin-left: 16rpx;
}

.empty-block {
	padding: 28rpx;
	border-radius: 22rpx;
	background: #f7f8fc;
}

.heatmap-card {
	background: linear-gradient(135deg, #fff5ec 0%, #ffffff 100%);
}

.heat-preview {
	display: flex;
	flex-direction: column;
	gap: 12rpx;
	margin-bottom: 18rpx;
}

.heat-bar {
	height: 18rpx;
	border-radius: 999rpx;
	background: #f2f4f7;
	overflow: hidden;
}

.heat-bar-fill {
	height: 100%;
	border-radius: 999rpx;
	background: linear-gradient(90deg, #3ca8ff 0%, #f59e0b 55%, #ef4444 100%);
}

.heat-summary {
	align-items: baseline;
	gap: 14rpx;
	margin-bottom: 8rpx;
}

.heat-number {
	font-size: 42rpx;
	font-weight: 700;
	color: #172033;
}
</style>
