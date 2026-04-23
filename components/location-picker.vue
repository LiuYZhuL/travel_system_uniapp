<template>
	<view class="location-picker" catchtouchmove="true">
		<view class="picker-shell">
			<view class="picker-header">
				<text class="picker-title">{{ title || '选择地点' }}</text>
				<view class="picker-actions">
					<view class="header-btn ghost" @click="handleCancel">取消</view>
					<view class="header-btn" @click="handleConfirm">确认</view>
				</view>
			</view>

			<view class="picker-toolbar">
				<view class="toolbar-btn ghost" @click="moveToCurrentLocation">定位到当前位置</view>
				<view class="toolbar-btn ghost" @click="chooseNativeLocation">系统选点</view>
			</view>

			<view class="map-wrap">
				<map
					id="location-picker-map"
					class="picker-map"
					:latitude="mapCenter.lat"
					:longitude="mapCenter.lng"
					:scale="currentScale"
					:show-location="showLocation"
					@regionchange="handleRegionChange"
				></map>
				<view class="center-pin">
					<view class="pin-dot"></view>
				</view>
				<view class="map-tip">
					<text>拖动地图，把中心点对准目标地点</text>
				</view>
			</view>

			<view class="picker-footer">
				<view class="selected-card">
					<text class="selected-title">{{ selectedLocation?.name || '未选择地点' }}</text>
					<text class="selected-subtitle">{{ selectedLocationText }}</text>
				</view>
				<view class="footer-actions">
					<view class="footer-btn ghost" @click="clearSelection">清空</view>
					<view class="footer-btn" @click="captureCenterLocation">使用当前中心点</view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
import { ensurePermission } from '../utils/permissionManager.js'

export default {
	name: 'LocationPicker',
	props: {
		title: {
			type: String,
			default: '选择地点'
		},
		initialLocation: {
			type: Object,
			default: null
		},
		showLocation: {
			type: Boolean,
			default: true
		},
		mapScale: {
			type: Number,
			default: 15
		}
	},
	data() {
		return {
			mapCenter: { lat: 30.2741, lng: 120.1551 },
			selectedLocation: null,
			currentScale: 15,
			mapContext: null,
			mapContextReady: false,
			selectionCleared: false
		}
	},
	computed: {
		selectedLocationText() {
			if (!this.selectedLocation) {
				return '可拖动地图中心点、系统选点，或定位到当前位置'
			}
			const address = this.selectedLocation.address || '未填写地点说明'
			return `${this.formatCoord(this.selectedLocation.lat)}, ${this.formatCoord(this.selectedLocation.lng)} · ${address}`
		}
	},
	created() {
		if (this.initialLocation?.lat != null && this.initialLocation?.lng != null) {
			this.mapCenter = {
				lat: Number(this.initialLocation.lat),
				lng: Number(this.initialLocation.lng)
			}
			this.selectedLocation = {
				lat: Number(this.initialLocation.lat),
				lng: Number(this.initialLocation.lng),
				name: this.initialLocation.name || '已选择地点',
				address: this.initialLocation.address || ''
			}
		}
		this.currentScale = this.mapScale
	},
	mounted() {
		this.$nextTick(() => {
			this.initMapContext()
			setTimeout(() => {
				this.initMapContext()
				if (!this.selectedLocation) {
					this.captureCenterLocation({ silent: true })
				}
			}, 80)
		})
	},
	methods: {
		initMapContext() {
			this.mapContext = uni.createMapContext('location-picker-map', this)
			this.mapContextReady = !!this.mapContext
		},
		handleRegionChange(e) {
			if (e.type !== 'end') {
				return
			}
			if (typeof e.detail?.scale === 'number') {
				this.currentScale = e.detail.scale
			}
			this.captureCenterLocation({ silent: true })
		},
		fallbackCenterLocation() {
			const lat = Number(this.mapCenter?.lat)
			const lng = Number(this.mapCenter?.lng)
			if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
				return null
			}
			return {
				latitude: lat,
				longitude: lng
			}
		},
		async captureCenterLocation(options = {}) {
			const { silent = false, name = '地图中心点' } = options
			const center = await this.getCenterLocation()
			if (!center) {
				if (!silent) {
					uni.showToast({ title: '读取地图中心点失败', icon: 'none' })
				}
				return
			}
			this.selectedLocation = {
				lat: center.latitude,
				lng: center.longitude,
				name,
				address: ''
			}
			this.selectionCleared = false
			this.mapCenter = {
				lat: center.latitude,
				lng: center.longitude
			}
			if (!silent) {
				uni.showToast({ title: '已更新中心点', icon: 'success' })
			}
		},
		getCenterLocation() {
			return new Promise((resolve) => {
				if (!this.mapContextReady) {
					this.initMapContext()
				}
				if (!this.mapContext || !this.mapContext.getCenterLocation) {
					resolve(this.fallbackCenterLocation())
					return
				}
				this.mapContext.getCenterLocation({
					success: (res) => resolve(res),
					fail: () => resolve(this.fallbackCenterLocation())
				})
			})
		},
		async chooseNativeLocation() {
			const granted = await ensurePermission('scope.userLocation', {
				title: '位置权限',
				content: '系统选点和地图定位需要位置权限。'
			})
			if (!granted) {
				return
			}
			uni.chooseLocation({
				success: (res) => {
					this.selectedLocation = {
						lat: res.latitude,
						lng: res.longitude,
						name: res.name || '系统选点',
						address: res.address || ''
					}
					this.selectionCleared = false
					this.mapCenter = {
						lat: res.latitude,
						lng: res.longitude
					}
				},
				fail: () => {}
			})
		},
		async moveToCurrentLocation() {
			const granted = await ensurePermission('scope.userLocation', {
				title: '位置权限',
				content: '定位当前位置需要位置权限。'
			})
			if (!granted) {
				return
			}
			uni.showLoading({ title: '定位中...' })
			uni.getLocation({
				type: 'gcj02',
				success: (res) => {
					this.mapCenter = { lat: res.latitude, lng: res.longitude }
					this.selectedLocation = {
						lat: res.latitude,
						lng: res.longitude,
						name: '当前位置',
						address: ''
					}
					this.selectionCleared = false
					this.$nextTick(() => {
						this.captureCenterLocation({ silent: true, name: '当前位置' })
					})
				},
				fail: () => {
					uni.showToast({ title: '定位失败', icon: 'none' })
				},
				complete: () => {
					uni.hideLoading()
				}
			})
		},
		clearSelection() {
			this.selectedLocation = null
			this.selectionCleared = true
		},
		handleCancel() {
			this.$emit('cancel')
		},
		async handleConfirm() {
			if (this.selectionCleared) {
				this.$emit('confirm', null)
				return
			}
			if (!this.selectedLocation) {
				await this.captureCenterLocation({ silent: true })
			}
			if (!this.selectedLocation) {
				uni.showToast({ title: '请先选择地点', icon: 'none' })
				return
			}
			this.$emit('confirm', this.selectedLocation)
		},
		formatCoord(value) {
			return Number(value).toFixed(6)
		}
	}
}
</script>

<style>
.location-picker {
	position: fixed;
	inset: 0;
	background: rgba(15, 23, 42, 0.28);
	z-index: 1000;
	padding: 28rpx 20rpx calc(env(safe-area-inset-bottom) + 20rpx);
	box-sizing: border-box;
	overflow: hidden;
}

.picker-shell {
	height: calc(100vh - env(safe-area-inset-bottom) - 48rpx);
	max-height: 100%;
	background: #f4f6fb;
	border-radius: 28rpx;
	overflow: hidden;
	display: flex;
	flex-direction: column;
}

.picker-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 28rpx 24rpx 20rpx;
	background: #ffffff;
}

.picker-title {
	font-size: 32rpx;
	font-weight: 700;
	color: #1f2937;
}

.picker-actions,
.picker-toolbar,
.footer-actions {
	display: flex;
	gap: 14rpx;
}

.header-btn,
.toolbar-btn,
.footer-btn {
	min-height: 72rpx;
	padding: 0 24rpx;
	border-radius: 18rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 24rpx;
	font-weight: 600;
	background: #2457f5;
	color: #fff;
}

.header-btn.ghost,
.toolbar-btn.ghost,
.footer-btn.ghost {
	background: #eef3ff;
	color: #2457f5;
}

.picker-toolbar {
	padding: 18rpx 24rpx;
	background: #ffffff;
	border-top: 1rpx solid #eef2f7;
	border-bottom: 1rpx solid #eef2f7;
}

.toolbar-btn {
	flex: 1;
}

.map-wrap {
	position: relative;
	flex: 1;
	min-height: 760rpx;
	background: #dbe7ff;
}

.picker-map {
	width: 100%;
	height: 760rpx;
}

.center-pin {
	position: absolute;
	left: 50%;
	top: 50%;
	transform: translate(-50%, -100%);
	pointer-events: none;
}

.pin-dot {
	width: 44rpx;
	height: 44rpx;
	border-radius: 50% 50% 50% 0;
	transform: rotate(-45deg);
	background: #ff5f45;
	box-shadow: 0 12rpx 24rpx rgba(255, 95, 69, 0.25);
	border: 6rpx solid #fff;
}

.pin-dot::after {
	content: '';
	position: absolute;
	left: 50%;
	top: 50%;
	width: 10rpx;
	height: 10rpx;
	border-radius: 50%;
	background: #fff;
	transform: translate(-50%, -50%);
}

.map-tip {
	position: absolute;
	left: 24rpx;
	right: 24rpx;
	top: 20rpx;
	padding: 16rpx 20rpx;
	border-radius: 16rpx;
	background: rgba(15, 23, 42, 0.64);
}

.map-tip text {
	font-size: 22rpx;
	color: #fff;
}

.picker-footer {
	padding: 20rpx 24rpx 24rpx;
	background: #ffffff;
	display: flex;
	flex-direction: column;
	gap: 16rpx;
	flex-shrink: 0;
}

.selected-card {
	padding: 20rpx;
	border-radius: 20rpx;
	background: #f6f8fc;
}

.selected-title {
	display: block;
	font-size: 28rpx;
	font-weight: 700;
	color: #1f2937;
	margin-bottom: 8rpx;
}

.selected-subtitle {
	display: block;
	font-size: 22rpx;
	line-height: 1.5;
	color: #667085;
	word-break: break-all;
}

.footer-btn {
	flex: 1;
}
</style>
