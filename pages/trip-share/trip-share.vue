<template>
	<scroll-view scroll-y class="container">
		<view class="hero-card">
			<text class="hero-eyebrow">旅行分享</text>
			<text class="hero-title">{{ trip?.title || '行程分享' }}</text>
			<text class="hero-copy">{{ shareHint || '把这段旅程分享给朋友。' }}</text>
		</view>

		<view v-if="loading" class="state-card">
			<text class="state-title">正在加载分享内容...</text>
		</view>

		<view v-else-if="!shareAllowed" class="state-card">
			<text class="state-title">当前行程未开放分享</text>
			<text class="state-copy">{{ shareHint || '分享者暂时关闭了该行程的外部访问。' }}</text>
		</view>

		<view v-else>
			<view v-if="trip?.cover?.url" class="cover-card">
				<image class="cover-image" :class="{ 'masked-media': isMaskedMedia(trip.cover) }" :src="trip.cover.url" mode="aspectFill"></image>
				<view v-if="isMaskedMedia(trip.cover)" class="masked-tip">图片已按隐私设置模糊处理</view>
			</view>

			<view class="stats-grid">
				<view class="stat-card">
					<text class="stat-value">{{ trip?.distanceText || '0 km' }}</text>
					<text class="stat-label">路程距离</text>
				</view>
				<view class="stat-card">
					<text class="stat-value">{{ trip?.durationText || '0 分钟' }}</text>
					<text class="stat-label">持续时间</text>
				</view>
				<view class="stat-card">
					<text class="stat-value">{{ trip?.placeCount || 0 }}</text>
					<text class="stat-label">地点数量</text>
				</view>
			</view>

			<view class="card">
				<text class="section-title">行程概述</text>
				<text class="summary-text">{{ shareSummaryText }}</text>
				<text v-if="tripDateText" class="meta-line">{{ tripDateText }}</text>
			</view>

			<view v-if="hasRouteMap" class="card">
				<view class="section-head">
					<text class="section-title">旅行轨迹</text>
					<text v-if="mapData?.routeSyncStatus === 'REFRESHING' || mapData?.routeSyncStatus === 'PENDING'" class="sync-badge">同步中</text>
				</view>
				<map
					class="share-map"
					:latitude="mapCenter.lat"
					:longitude="mapCenter.lng"
					:scale="13"
					:polyline="polylines"
					:markers="markers"
				></map>
				<text class="map-tip">轨迹图会根据行程隐私设置展示，当前为公开可见。</text>
			</view>

			<view v-else-if="shareMode !== 'PUBLIC'" class="card">
				<text class="section-title">旅行轨迹</text>
				<text class="summary-text">当前分享模式不会展示精确轨迹图，以保护行程隐私。</text>
			</view>

			<view v-if="places.length > 0" class="card">
				<text class="section-title">经过地点</text>
				<view class="place-list">
					<view v-for="place in places" :key="place.id" class="place-row">
						<text class="place-name">{{ place.poiName || '地点' }}</text>
						<text class="place-sub">{{ formatPlaceLine(place) }}</text>
					</view>
				</view>
			</view>

			<view v-if="storyBlocks.length > 0" class="card">
				<text class="section-title">故事流</text>
				<view class="story-list">
					<view v-for="block in storyBlocks" :key="block.id" class="story-row">
						<text class="story-time">{{ block.displayTimeText || block.sortTime || '' }}</text>
						<text class="story-title">{{ block.title || block.locationName || block.type || '内容片段' }}</text>
						<text v-if="storyBlockLocationText(block)" class="story-location">{{ storyBlockLocationText(block) }}</text>
						<text v-if="block.text" class="story-text">{{ block.text }}</text>
						<image
							v-if="block.coverMedia?.url && (block.type === 'PHOTO' || block.type === 'PLACE_SUMMARY')"
							class="story-image"
							:class="{ 'masked-media': isMaskedMedia(block.coverMedia) }"
							:src="block.coverMedia.thumbnailUrl || block.coverMedia.url"
							mode="aspectFill"
							@click="previewImage(block.coverMedia)"
						></image>
						<view v-if="block.type === 'VIDEO' && block.coverMedia?.url" class="story-video-card">
							<video
								class="story-video"
								:src="block.coverMedia.url"
								:poster="block.coverMedia.thumbnailUrl || ''"
								controls
								object-fit="cover"
							></video>
						</view>
						<view v-if="hasStoryMedia(block)" class="story-media-grid">
							<view
								v-for="media in storyMediaList(block)"
								:key="`${block.id}-${media.id}`"
								class="story-media-item"
								@click="previewStoryMedia(media)"
							>
								<image
									v-if="media.thumbnailUrl || media.url"
									class="story-media-thumb"
									:class="{ 'masked-media': isMaskedMedia(media) }"
									:src="media.thumbnailUrl || media.url"
									mode="aspectFill"
								></image>
								<view v-if="String(media.type).toUpperCase() === 'VIDEO'" class="story-media-mask">
									<text class="story-media-mask-text">视频</text>
								</view>
								<view v-else-if="isMaskedMedia(media)" class="story-media-mask">
									<text class="story-media-mask-text">模糊</text>
								</view>
							</view>
						</view>
					</view>
				</view>
			</view>

			<view v-if="aiSummary?.overview" class="card">
				<text class="section-title">AI 总结</text>
				<text class="summary-text">{{ aiSummary.overview }}</text>
			</view>

			<view class="card share-cta-card">
				<text class="section-title">准备分享</text>
				<text class="summary-text">先预览这一页，确认展示内容没有问题，再继续分享给朋友。</text>
				<button class="share-cta-btn" open-type="share">分享这次行程</button>
			</view>
		</view>
	</scroll-view>
</template>

<script>
import { publicTripApi } from '../../api/index.js'

export default {
	data() {
		return {
			tripId: '',
			loading: true,
			shareAllowed: false,
			shareHint: '',
			shareMode: 'PUBLIC',
			trip: null,
			places: [],
			storyBlocks: [],
			aiSummary: null,
			mapData: null,
			mapCenter: { lat: 30.2741, lng: 120.1551 },
			polylines: [],
			markers: [],
			routeTimer: null
		}
	},
	computed: {
		tripDateText() {
			const start = this.trip?.startTime || ''
			const end = this.trip?.endTime || ''
			if (start && end) return `${start} - ${end}`
			return start || end || ''
		},
		shareSummaryText() {
			return this.buildShareOverview()
		},
		hasRouteMap() {
			return this.shareMode === 'PUBLIC' && !!this.mapData
		}
	},
	onLoad(options) {
		this.tripId = options.tripId || ''
		this.loadShareDetail()
	},
	onShow() {
		if (this.tripId) {
			this.loadShareDetail(true)
		}
	},
	onUnload() {
		this.stopRoutePolling()
	},
	onShareAppMessage() {
		return {
			title: this.trip?.title || '分享一段旅行',
			path: `/pages/trip-share/trip-share?tripId=${this.tripId}`,
			imageUrl: this.trip?.cover?.url || ''
		}
	},
	methods: {
		async loadShareDetail(silent = false) {
			if (!this.tripId) {
				this.loading = false
				return
			}
			if (!silent) this.loading = true
			try {
				const detail = await publicTripApi.getShareDetail(this.tripId)
				this.shareAllowed = detail?.shareAllowed !== false
				this.shareHint = detail?.shareHint || ''
				this.shareMode = detail?.shareMode || 'PUBLIC'
				this.trip = detail?.trip || null
				this.places = Array.isArray(detail?.places) ? detail.places : []
				this.storyBlocks = Array.isArray(detail?.storyBlocks) ? detail.storyBlocks.slice(0, 10) : []
				this.aiSummary = detail?.aiSummary || null
				this.mapData = detail?.map || null
				this.applyMapData(this.mapData)
				this.syncRoutePolling()
			} catch (error) {
				this.shareAllowed = false
				this.shareHint = '分享内容暂时无法打开，请稍后再试。'
				this.mapData = null
				this.polylines = []
				this.markers = []
				this.stopRoutePolling()
			} finally {
				this.loading = false
			}
		},
		syncRoutePolling() {
			const status = this.mapData?.routeSyncStatus
			if (status === 'REFRESHING' || status === 'PENDING') {
				this.startRoutePolling()
				return
			}
			this.stopRoutePolling()
		},
		startRoutePolling() {
			this.stopRoutePolling()
			this.routeTimer = setInterval(() => {
				this.loadShareDetail(true)
			}, 5000)
		},
		stopRoutePolling() {
			if (this.routeTimer) {
				clearInterval(this.routeTimer)
				this.routeTimer = null
			}
		},
		applyMapData(mapData) {
			if (!mapData) {
				this.polylines = []
				this.markers = []
				return
			}
			this.mapCenter = this.resolveMapCenter(mapData)
			this.polylines = this.buildPolylines(mapData)
			const markerSources = [
				...(Array.isArray(mapData.markers) ? mapData.markers : []),
				...(Array.isArray(mapData.mediaMarkers) ? mapData.mediaMarkers : [])
			]
			this.markers = markerSources.map((marker, index) => ({
				id: marker.id || index,
				latitude: Number(marker.point?.lat || marker.lat) || 0,
				longitude: Number(marker.point?.lng || marker.lng) || 0,
				title: marker.title || '',
				iconPath: marker.coverUrl || marker.iconUrl || '/static/logo.png',
				width: marker.coverUrl || marker.iconUrl ? 40 : 28,
				height: marker.coverUrl || marker.iconUrl ? 40 : 28
			})).filter(item => item.latitude && item.longitude)
		},
		resolveMapCenter(mapData) {
			if (mapData?.center?.lat && mapData?.center?.lng) {
				return {
					lat: Number(mapData.center.lat) || 30.2741,
					lng: Number(mapData.center.lng) || 120.1551
				}
			}
			const candidateLists = [
				mapData?.reconstructedSegments?.[0]?.points,
				mapData?.reconstructedPolyline?.points,
				mapData?.matchedSegments?.[0]?.points,
				mapData?.matchedPolyline?.points,
				mapData?.rawSegments?.[0]?.points,
				mapData?.rawPolyline?.points
			]
			for (const points of candidateLists) {
				if (Array.isArray(points) && points.length > 0) {
					return {
						lat: Number(points[0].lat || points[0].latitude) || 30.2741,
						lng: Number(points[0].lng || points[0].longitude) || 120.1551
					}
				}
			}
			return { lat: 30.2741, lng: 120.1551 }
		},
		buildPolylines(mapData) {
			const polylines = []
			const appendPolyline = (points, color, width, dottedLine = false) => {
				const list = this.convertToMapPoints(points)
				if (list.length > 0) {
					polylines.push({
						points: list,
						color,
						width,
						borderWidth: 2,
						borderColor: '#ffffff',
						dottedLine
					})
				}
			}
			if (Array.isArray(mapData?.rawSegments) && mapData.rawSegments.length > 0) {
				mapData.rawSegments.forEach(segment => appendPolyline(segment.points, segment.color || '#FF5D5D', segment.width || 4, segment.dottedLine !== false))
			} else {
				appendPolyline(mapData?.rawPolyline?.points, '#FF5D5D', 4, true)
			}
			if (Array.isArray(mapData?.matchedSegments) && mapData.matchedSegments.length > 0) {
				mapData.matchedSegments.forEach(segment => appendPolyline(segment.points, segment.color || '#FF9F1C', segment.width || 5, !!segment.dottedLine))
			} else {
				appendPolyline(mapData?.matchedPolyline?.points, '#FF9F1C', 5)
			}
			if (Array.isArray(mapData?.reconstructedSegments) && mapData.reconstructedSegments.length > 0) {
				mapData.reconstructedSegments.forEach(segment => appendPolyline(segment.points, segment.color || '#1D4ED8', segment.width || 6, !!segment.dottedLine))
			} else {
				appendPolyline(mapData?.reconstructedPolyline?.points, '#1D4ED8', 6)
			}
			return polylines
		},
		convertToMapPoints(points) {
			if (!Array.isArray(points)) return []
			return points.map(point => {
				const latitude = Number(point?.lat || point?.latitude)
				const longitude = Number(point?.lng || point?.longitude)
				if (!latitude || !longitude) return null
				return { latitude, longitude }
			}).filter(Boolean)
		},
		formatPlaceLine(place) {
			const parts = []
			if (place.city) parts.push(place.city)
			if (place.district && place.district !== place.city) parts.push(place.district)
			if (place.durationText) parts.push(place.durationText)
			return parts.join(' · ')
		},
		isMaskedMedia(media) {
			if (!media) return false
			return media.shareMasked === true || String(media.privacyMode || '').toUpperCase() === 'MASKED'
		},
		storyBlockLocationText(block) {
			const media = block?.coverMedia || (Array.isArray(block?.mediaList) ? block.mediaList[0] : null)
			const privacyMode = String(media?.privacyMode || block?.privacyMode || 'PUBLIC').toUpperCase()
			const locationName = media?.locationName || block?.locationName || ''
			const hasLocation = !!(locationName || media?.point || block?.point)
			if (privacyMode === 'MASKED' && (hasLocation || this.isMaskedMedia(media))) {
				return '位置已模糊'
			}
			if (privacyMode === 'PRIVATE') {
				return ''
			}
			return locationName
		},
		buildShareOverview() {
			const trip = this.trip || {}
			const photoCount = Number(trip.photoCount || 0)
			const videoCount = Number(trip.videoCount || 0)
			const placeCount = Number(trip.placeCount || this.places.length || 0)
			const mediaCount = photoCount + videoCount
			const parts = []
			if (trip.startTime) {
				parts.push(`这段旅程开始于 ${trip.startTime}。`)
			}
			if (trip.distanceText || trip.durationText) {
				parts.push(`累计行进 ${trip.distanceText || '0 km'}，持续 ${trip.durationText || '0 分钟'}。`)
			}
			parts.push(`共整理出 ${placeCount} 个地点和 ${mediaCount} 个媒体内容。`)
			if (parts.length === 0) {
				return (trip.summaryText || this.shareHint || '').trim()
			}
			return parts.join('')
		},
		hasStoryMedia(block) {
			return this.storyMediaList(block).length > 0
		},
		storyMediaList(block) {
			if (!Array.isArray(block?.mediaList)) return []
			const coverMedia = block?.coverMedia || null
			return block.mediaList
				.filter(media => !this.isSameStoryMedia(media, coverMedia))
				.slice(0, 4)
		},
		isSameStoryMedia(media, coverMedia) {
			if (!media || !coverMedia) return false
			const sameId = media.id != null && coverMedia.id != null && String(media.id) === String(coverMedia.id)
			const sameUrl = media.url && coverMedia.url && String(media.url) === String(coverMedia.url)
			const sameType = String(media.type || '').toUpperCase() === String(coverMedia.type || '').toUpperCase()
			return sameType && (sameId || sameUrl)
		},
		previewImage(media) {
			const url = typeof media === 'string' ? media : (media?.url || '')
			if (!url || this.isMaskedMedia(media)) return
			uni.previewImage({ urls: [url], current: url })
		},
		previewStoryMedia(media) {
			if (!media?.url) return
			if (String(media.type).toUpperCase() === 'PHOTO') {
				this.previewImage(media)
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
.cover-card,
.state-card,
.stat-card {
	background: rgba(255, 255, 255, 0.96);
	border-radius: 30rpx;
	box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
}

.hero-card {
	padding: 34rpx 30rpx;
	margin-bottom: 24rpx;
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
}

.hero-eyebrow {
	display: block;
	margin-bottom: 10rpx;
	font-size: 22rpx;
	color: rgba(255, 255, 255, 0.72);
}

.hero-title {
	display: block;
	margin-bottom: 10rpx;
	font-size: 38rpx;
	font-weight: 700;
	color: #fff;
}

.hero-copy {
	display: block;
	font-size: 24rpx;
	line-height: 1.7;
	color: rgba(255, 255, 255, 0.84);
}

.state-card,
.card {
	padding: 28rpx;
	margin-bottom: 24rpx;
}

.section-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16rpx;
}

.state-title,
.section-title {
	display: block;
	font-size: 30rpx;
	font-weight: 700;
	color: #172033;
}

.state-copy,
.summary-text,
.meta-line,
.place-sub,
.story-text,
.story-time,
.map-tip {
	display: block;
	font-size: 24rpx;
	line-height: 1.7;
	color: #667085;
}

.state-copy,
.summary-text,
.meta-line,
.map-tip {
	margin-top: 12rpx;
}

.sync-badge {
	padding: 8rpx 16rpx;
	border-radius: 999rpx;
	background: #eef4ff;
	color: #2457f5;
	font-size: 22rpx;
	font-weight: 600;
}

.cover-card {
	margin-bottom: 24rpx;
	overflow: hidden;
	position: relative;
}

.cover-image {
	width: 100%;
	height: 360rpx;
}

.stats-grid {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 16rpx;
	margin-bottom: 24rpx;
}

.stat-card {
	padding: 24rpx 18rpx;
	text-align: center;
}

.stat-value {
	display: block;
	margin-bottom: 8rpx;
	font-size: 30rpx;
	font-weight: 700;
	color: #172033;
}

.stat-label {
	display: block;
	font-size: 22rpx;
	color: #667085;
}

.share-map {
	width: 100%;
	height: 420rpx;
	margin-top: 20rpx;
	border-radius: 24rpx;
	overflow: hidden;
}

.place-list,
.story-list {
	display: flex;
	flex-direction: column;
	gap: 16rpx;
	margin-top: 18rpx;
}

.place-row,
.story-row {
	padding: 20rpx;
	border-radius: 22rpx;
	background: #f7f9ff;
}

.place-name,
.story-title {
	display: block;
	font-size: 28rpx;
	font-weight: 700;
	color: #172033;
	margin-bottom: 8rpx;
}

.story-location {
	display: block;
	margin-bottom: 8rpx;
	font-size: 22rpx;
	color: #2457f5;
}

.story-image,
.story-video {
	width: 100%;
	height: 260rpx;
	margin-top: 14rpx;
	border-radius: 18rpx;
}

.story-media-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 12rpx;
	margin-top: 16rpx;
}

.story-media-item {
	position: relative;
	height: 180rpx;
	border-radius: 18rpx;
	overflow: hidden;
	background: #dbe4ff;
}

.story-media-thumb {
	width: 100%;
	height: 100%;
}

.story-media-mask {
	position: absolute;
	right: 12rpx;
	bottom: 12rpx;
	padding: 6rpx 12rpx;
	border-radius: 999rpx;
	background: rgba(15, 23, 42, 0.72);
}

.story-media-mask-text {
	font-size: 20rpx;
	color: #fff;
}

.masked-media {
	filter: blur(18rpx);
	transform: scale(1.04);
}

.masked-tip {
	position: absolute;
	left: 20rpx;
	right: 20rpx;
	bottom: 20rpx;
	padding: 10rpx 16rpx;
	border-radius: 999rpx;
	background: rgba(15, 23, 42, 0.62);
	color: #fff;
	font-size: 22rpx;
	text-align: center;
}

.share-cta-card {
	display: flex;
	flex-direction: column;
	gap: 18rpx;
}

.share-cta-btn {
	border: none;
	border-radius: 22rpx;
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
	color: #fff;
	font-size: 26rpx;
	font-weight: 700;
	line-height: 88rpx;
}
</style>
