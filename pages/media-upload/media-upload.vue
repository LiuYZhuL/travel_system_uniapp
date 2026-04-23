<template>
	<view class="page-shell">
		<scroll-view scroll-y class="container">
			<view class="hero-card">
				<text class="hero-title">上传旅途媒体</text>
				<text class="hero-subtitle">每个图片或视频都可以单独决定坐标、地点名称和拍摄时间。</text>
			</view>

			<view class="card">
				<view class="section-header">
					<text class="section-title">录入方式</text>
				</view>
				<view class="mode-switch">
					<view class="mode-option" :class="entryMode === 'SIMPLE' ? 'active' : ''" @click="entryMode = 'SIMPLE'">
						<text class="mode-option__title">简单录入</text>
						<text class="mode-option__copy">先传文件，跳过逐项设置</text>
					</view>
					<view class="mode-option" :class="entryMode === 'DETAIL' ? 'active' : ''" @click="entryMode = 'DETAIL'">
						<text class="mode-option__title">详细设置</text>
						<text class="mode-option__copy">逐项编辑地点、时间和说明</text>
					</view>
				</view>
			</view>

			<view class="card">
				<view class="section-header">
					<text class="section-title">媒体文件</text>
					<text class="section-count">{{ selectedFiles.length }}/9</text>
				</view>
				<view class="picker-grid">
					<view class="picker-tile" @click="showMediaOptions">
						<text class="picker-icon">+</text>
						<text class="picker-label">添加媒体</text>
					</view>
					<view v-for="(file, index) in selectedFiles" :key="file.id" class="media-tile">
						<image v-if="shouldUseImagePreview(file)" class="tile-cover" :src="getPreviewSrc(file)" mode="aspectFill"></image>
						<video
							v-else-if="file.type === 'video'"
							class="tile-video"
							:src="file.path"
							:poster="file.previewPath || ''"
							object-fit="cover"
							:controls="false"
							:show-center-play-btn="false"
							:show-play-btn="false"
							:enable-progress-gesture="false"
							:muted="true"
						></video>
						<view v-else class="tile-cover video-fallback">
							<text class="video-fallback__icon">NO PREVIEW</text>
							<text class="video-fallback__copy">无法加载预览</text>
						</view>
						<view v-if="file.type === 'video'" class="video-cover">
							<text class="video-flag">视频 {{ formatDuration(file.durationSec) }}</text>
						</view>
						<view class="remove-btn" @click="removeFile(index)">删除</view>
					</view>
				</view>
			</view>

			<view v-if="selectedFiles.length > 0 && entryMode === 'DETAIL'" class="card">
				<view class="section-header">
					<text class="section-title">逐项设置</text>
					<text class="section-count">{{ selectedFiles.length }} 项</text>
				</view>
				<view v-for="(file, index) in selectedFiles" :key="'detail-' + file.id" class="detail-card">
					<view class="detail-head">
						<text class="detail-name">{{ file.name }}</text>
						<text class="detail-type">{{ file.type === 'image' ? '照片' : '视频' }}</text>
					</view>

					<view class="detail-preview">
						<image v-if="shouldUseImagePreview(file)" class="detail-preview__image" :src="getPreviewSrc(file)" mode="aspectFill"></image>
						<video
							v-else-if="file.type === 'video'"
							class="detail-preview__video"
							:src="file.path"
							:poster="file.previewPath || ''"
							object-fit="cover"
							:controls="false"
							:show-center-play-btn="false"
							:show-play-btn="false"
							:enable-progress-gesture="false"
							:muted="true"
						></video>
						<view v-else class="detail-preview__fallback">
							<text class="detail-preview__fallback-icon">NO PREVIEW</text>
							<text class="detail-preview__fallback-copy">当前文件无法加载预览</text>
						</view>
						<view v-if="file.type === 'video'" class="detail-preview__badge">
							<text class="detail-preview__badge-copy">视频 {{ formatDuration(file.durationSec) }}</text>
						</view>
					</view>

					<input
						v-model="file.caption"
						class="detail-input"
						maxlength="80"
						placeholder="可填写一句说明，便于后续生成 AI 总结"
					/>

					<view v-if="file.type === 'image'" class="cover-row">
						<text class="cover-label">设为封面</text>
						<switch :checked="!!file.isCover" color="#2457f5" @change="setCoverSelection(index, $event.detail.value)" />
					</view>

					<view class="detail-section">
						<view class="detail-section__header">
							<text class="detail-section__title">地点信息</text>
							<view class="inline-actions">
								<view class="text-btn" @click="openLocationPicker(file.id)">地图选点</view>
								<view v-if="file.hasExifLocation" class="text-btn ghost" @click="useExifLocation(file.id)">使用 EXIF</view>
								<view v-if="file.location" class="text-btn ghost" @click="clearFileLocation(file.id)">清空</view>
							</view>
						</view>
						<view class="info-panel">
							<text class="info-main">{{ getFileLocationDisplayName(file) }}</text>
							<text class="info-sub">{{ getFileLocationText(file) }}</text>
						</view>
						<input
							v-model="file.locationNameInput"
							class="location-name-input"
							maxlength="60"
							placeholder="可手动修改地点名称"
							:disabled="!file.location"
						/>
						<view v-if="file.hasExifLocation" class="assist-block">
							<text class="assist-copy">EXIF 识别：{{ formatLocationText(file.exifLocation) }}</text>
							<text class="assist-badge">{{ file.locationMode === 'EXIF' ? '当前使用 EXIF' : '可切换为 EXIF' }}</text>
						</view>
						<view v-else-if="file.type === 'image'" class="assist-block muted">
							<text class="assist-copy">{{ file.exifLoading ? '正在读取 EXIF 坐标...' : '未检测到 EXIF 坐标，可自行打点。' }}</text>
						</view>
					</view>

					<view class="detail-section">
						<view class="detail-section__header">
							<text class="detail-section__title">拍摄时间</text>
							<view class="inline-actions">
								<view class="text-btn ghost" @click="setFileNowTime(file.id)">现在</view>
								<view v-if="file.hasExifTime" class="text-btn ghost" @click="useExifTime(file.id)">使用 EXIF 时间</view>
							</view>
						</view>
						<view class="time-grid">
							<picker mode="date" :value="file.captureDate" @change="handleCaptureDateChange(file.id, $event.detail.value)">
								<view class="time-tile">
									<text class="time-label">日期</text>
									<text class="time-value">{{ file.captureDate || '未设置' }}</text>
								</view>
							</picker>
							<picker mode="time" :value="file.captureTime" @change="handleCaptureTimeChange(file.id, $event.detail.value)">
								<view class="time-tile">
									<text class="time-label">时间</text>
									<text class="time-value">{{ file.captureTime || '未设置' }}</text>
								</view>
							</picker>
						</view>
						<text class="panel-hint">{{ getFileTimeHint(file) }}</text>
					</view>
				</view>
			</view>

			<view class="action-card">
				<button class="upload-btn" :disabled="!canUpload" @click="handleUpload">
					{{ uploading ? '上传中...' : '开始上传' }}
				</button>
				<view v-if="uploading" class="upload-progress">
					<progress class="progress-bar" :percent="uploadProgress" stroke-width="6" activeColor="#2457f5" />
					<text class="progress-text">{{ uploadProgress }}%</text>
				</view>
			</view>
		</scroll-view>

		<view v-if="showLocationPickerModal" class="location-modal" catchtouchmove="true">
			<view class="location-modal__panel">
				<view class="location-modal__header">
					<view>
						<text class="location-modal__title">选择地点</text>
						<text class="location-modal__subtitle">{{ activePickerFile ? activePickerFile.name : '当前媒体' }}</text>
					</view>
					<view class="location-modal__header-actions">
						<view class="location-modal__ghost" @click="closeLocationPicker">取消</view>
						<view class="location-modal__primary" @click="confirmLocationPicker">确定</view>
					</view>
				</view>
				<view class="location-modal__toolbar">
					<view class="location-modal__ghost grow" @click="movePickerToCurrentLocation">定位到当前位置</view>
					<view class="location-modal__ghost grow" @click="choosePickerNativeLocation">系统选点</view>
				</view>
				<view class="location-modal__map-wrap">
					<map
						id="media-location-map"
						class="location-modal__map"
						:latitude="pickerMapCenter.lat"
						:longitude="pickerMapCenter.lng"
						:scale="pickerScale"
						:show-location="true"
						@regionchange="handlePickerRegionChange"
					></map>
					<view class="location-modal__pin">
						<view class="location-modal__pin-dot"></view>
					</view>
				</view>
				<view class="location-modal__footer">
					<view class="location-modal__info">
						<text class="location-modal__info-title">{{ pickerLocationDisplayName }}</text>
						<text class="location-modal__info-copy">{{ pickerLocationText }}</text>
					</view>
					<input
						v-model="pickerLocationNameInput"
						class="location-modal__name-input"
						maxlength="60"
						placeholder="可手动修改地点名称"
					/>
					<view class="location-modal__footer-actions">
						<view class="location-modal__ghost grow" @click="clearPickerSelection">清空</view>
						<view class="location-modal__primary grow" @click="capturePickerCenter()">使用当前中心点</view>
					</view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
import { mediaApi, geocodingApi } from '../../api/index.js'
import { ensurePermission } from '../../utils/permissionManager.js'
import { pushTripDetailMutation } from '../../utils/tripDetailMutation.js'

const DEFAULT_MAP_CENTER = { lat: 30.2741, lng: 120.1551 }

export default {
	data() {
		return {
			tripId: '',
			entryMode: 'SIMPLE',
			selectedFiles: [],
			uploading: false,
			uploadProgress: 0,
			showLocationPickerModal: false,
			activePickerFileId: '',
			pickerMapCenter: { ...DEFAULT_MAP_CENTER },
			pickerScale: 15,
			pickerSelectedLocation: null,
			pickerLocationNameInput: '',
			pickerMapContext: null,
			pickerCaptureTimer: null,
			pickerResolveSeq: 0
		}
	},
	computed: {
		canUpload() {
			return this.selectedFiles.length > 0 && !this.uploading
		},
		activePickerFile() {
			return this.selectedFiles.find((file) => file.id === this.activePickerFileId) || null
		},
		pickerLocationDisplayName() {
			return (this.pickerLocationNameInput || this.pickerSelectedLocation?.name || '').trim() || '未选择地点'
		},
		pickerLocationText() {
			if (!this.pickerSelectedLocation) {
				return '拖动地图后，使用中心点作为地点'
			}
			return this.formatLocationText(this.pickerSelectedLocation)
		}
	},
	onLoad(options) {
		this.tripId = options.tripId || ''
	},
	methods: {
		createFileId() {
			return `media-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`
		},
		formatDate(date) {
			return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
		},
		formatTime(date) {
			return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
		},
		extractFileName(path, type) {
			const normalized = String(path || '').replace(/\\/g, '/')
			const name = normalized.split('/').pop()
			if (name) {
				return name
			}
			return type === 'image' ? '照片' : '视频'
		},
		createFileItem(fileDescriptor, fallbackType) {
			const normalized = typeof fileDescriptor === 'string'
				? { path: fileDescriptor, type: fallbackType }
				: { ...fileDescriptor }
			const type = normalized.type || fallbackType || 'image'
			const path = normalized.path || ''
			return {
				id: this.createFileId(),
				path,
				type,
				name: this.extractFileName(path, type),
				previewPath: type === 'image' ? path : (normalized.previewPath || ''),
				durationSec: Number(normalized.durationSec) || 0,
				caption: '',
				isCover: false,
				locationMode: 'NONE',
				location: null,
				locationNameInput: '',
				hasExifLocation: false,
				exifLocation: null,
				exifLoading: false,
				captureDate: '',
				captureTime: '',
				captureSource: 'NONE',
				hasExifTime: false,
				exifCaptureDate: '',
				exifCaptureTime: ''
			}
		},
		getFileIndex(fileId) {
			return this.selectedFiles.findIndex((file) => file.id === fileId)
		},
		getFile(fileId) {
			const index = this.getFileIndex(fileId)
			return index >= 0 ? this.selectedFiles[index] : null
		},
		updateFile(fileId, updater) {
			const index = this.getFileIndex(fileId)
			if (index < 0) {
				return
			}
			const current = this.selectedFiles[index]
			const next = typeof updater === 'function' ? updater({ ...current }) : { ...current, ...updater }
			this.selectedFiles.splice(index, 1, next)
		},
		getPreviewSrc(file) {
			if (!file) {
				return ''
			}
			if (file.type === 'image') {
				return file.path || ''
			}
			return file.previewPath || ''
		},
		shouldUseImagePreview(file) {
			if (!file) {
				return false
			}
			if (file.type === 'image') {
				return !!file.path
			}
			return !!file.previewPath
		},
		formatDuration(durationSec) {
			const total = Math.max(0, Number(durationSec) || 0)
			if (!total) {
				return '视频'
			}
			const minutes = Math.floor(total / 60)
			const seconds = total % 60
			return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
		},
		showMediaOptions() {
			if (this.selectedFiles.length >= 9) {
				uni.showToast({ title: '最多上传 9 个文件', icon: 'none' })
				return
			}
			uni.showActionSheet({
				itemList: ['拍照上传', '从相册选照片', '录制视频', '从相册选视频'],
				success: async ({ tapIndex }) => {
					if (tapIndex === 0) await this.chooseImage('camera')
					if (tapIndex === 1) await this.chooseImage('album')
					if (tapIndex === 2) await this.chooseVideo('camera')
					if (tapIndex === 3) await this.chooseVideo('album')
				}
			})
		},
		async chooseImage(sourceType) {
			if (sourceType === 'camera') {
				const granted = await ensurePermission('scope.camera', {
					title: '相机权限',
					content: '拍照上传需要相机权限。'
				})
				if (!granted) {
					return
				}
			}
			uni.chooseImage({
				count: 9 - this.selectedFiles.length,
				sizeType: ['compressed'],
				sourceType: [sourceType],
				success: (res) => {
					this.addFiles((res.tempFilePaths || []).map((path) => ({ path, type: 'image' })))
				}
			})
		},
		async chooseVideo(sourceType) {
			if (sourceType === 'camera') {
				const granted = await ensurePermission('scope.camera', {
					title: '相机权限',
					content: '录制视频需要相机权限。'
				})
				if (!granted) {
					return
				}
			}
			uni.chooseMedia({
				count: sourceType === 'album' ? Math.max(1, 9 - this.selectedFiles.length) : 1,
				mediaType: ['video'],
				sourceType: [sourceType],
				maxDuration: 60,
				sizeType: ['compressed'],
				success: (res) => {
					const tempFiles = Array.isArray(res.tempFiles) && res.tempFiles.length
						? res.tempFiles
						: (res.tempFilePath ? [res] : [])
					const files = tempFiles.map((item) => ({
						path: item.tempFilePath || item.path || '',
						type: 'video',
						previewPath: item.thumbTempFilePath || item.thumbPath || '',
						durationSec: item.duration || 0
					})).filter((item) => item.path)
					if (!files.length) {
						uni.showToast({ title: '没有拿到视频文件', icon: 'none' })
						return
					}
					this.addFiles(files)
				},
				fail: () => {
					uni.showToast({ title: '选择视频失败', icon: 'none' })
				}
			})
		},
		addFiles(fileDescriptors, type) {
			const items = (fileDescriptors || []).map((fileDescriptor) => this.createFileItem(fileDescriptor, type))
			this.selectedFiles.push(...items)
			items.forEach((item) => {
				if (item.type === 'image') {
					this.readExifInfo(item.id)
				}
			})
		},
		removeFile(index) {
			const file = this.selectedFiles[index]
			if (file && file.id === this.activePickerFileId) {
				this.closeLocationPicker()
			}
			this.selectedFiles.splice(index, 1)
		},
		setCoverSelection(index, checked) {
			this.selectedFiles = this.selectedFiles.map((file, currentIndex) => ({
				...file,
				isCover: file.type === 'image' && currentIndex === index ? !!checked : false
			}))
		},
		readExifInfo(fileId) {
			const file = this.getFile(fileId)
			if (!file) {
				return
			}
			this.updateFile(fileId, { exifLoading: true })
			uni.getImageInfo({
				src: file.path,
				success: async (info) => {
					const patch = { exifLoading: false }
					let resolvedExifLocation = null
					if (info.exif?.GPSLatitude && info.exif?.GPSLongitude) {
						const lat = this.convertDMSToDD(info.exif.GPSLatitude, info.exif.GPSLatitudeRef)
						const lng = this.convertDMSToDD(info.exif.GPSLongitude, info.exif.GPSLongitudeRef)
						if (lat != null && lng != null) {
							resolvedExifLocation = await this.reverseResolveLocation(lat, lng, 'EXIF 坐标', 'WGS84', true)
							patch.hasExifLocation = true
							patch.exifLocation = resolvedExifLocation
						}
					}
					if (info.exif?.DateTimeOriginal) {
						const date = this.parseExifDate(info.exif.DateTimeOriginal)
						if (date) {
							patch.hasExifTime = true
							patch.exifCaptureDate = this.formatDate(date)
							patch.exifCaptureTime = this.formatTime(date)
						}
					}
					this.updateFile(fileId, (current) => {
						const next = {
							...current,
							...patch
						}
						if (resolvedExifLocation && current.locationMode === 'NONE') {
							next.location = { ...resolvedExifLocation }
							next.locationMode = 'EXIF'
							next.locationNameInput = resolvedExifLocation.name || ''
						}
						if (patch.hasExifTime && (current.captureSource === 'NONE' || current.captureSource === 'EXIF')) {
							next.captureDate = patch.exifCaptureDate
							next.captureTime = patch.exifCaptureTime
							next.captureSource = 'EXIF'
						}
						return next
					})
				},
				fail: () => {
					this.updateFile(fileId, { exifLoading: false })
				}
			})
		},
		convertDMSToDD(dms, ref) {
			if (!dms || dms.length < 3) {
				return null
			}
			let dd = dms[0] + dms[1] / 60 + dms[2] / 3600
			if (ref === 'S' || ref === 'W') {
				dd = -dd
			}
			return dd
		},
		parseExifDate(dateStr) {
			const parts = String(dateStr || '').split(' ')
			if (parts.length < 2) {
				return null
			}
			const dateParts = parts[0].split(':').map(Number)
			const timeParts = parts[1].split(':').map(Number)
			if (dateParts.length < 3 || timeParts.length < 3) {
				return null
			}
			return new Date(dateParts[0], dateParts[1] - 1, dateParts[2], timeParts[0], timeParts[1], timeParts[2])
		},
		buildResolvedLocation(lat, lng, geoResult, fallbackName = '已选地点', coordType = 'GCJ02') {
			return {
				lat,
				lng,
				name: String(geoResult?.name || geoResult?.poiName || fallbackName || '已选地点'),
				address: String(geoResult?.address || ''),
				coordType
			}
		},
		async reverseResolveLocation(lat, lng, fallbackName, coordType = 'GCJ02', silent = true) {
			try {
				const result = await geocodingApi.reverse(lat, lng, coordType)
				return this.buildResolvedLocation(lat, lng, result, fallbackName, coordType)
			} catch (error) {
				if (!silent) {
					uni.showToast({ title: '获取地点语义失败', icon: 'none' })
				}
				return this.buildResolvedLocation(lat, lng, null, fallbackName, coordType)
			}
		},
		formatLocationText(location) {
			if (!location) {
				return '无坐标信息'
			}
			const coordText = `${Number(location.lat).toFixed(6)}, ${Number(location.lng).toFixed(6)}`
			return location.address ? `${location.address} | ${coordText}` : coordText
		},
		getFileLocationDisplayName(file) {
			return (file.locationNameInput || file.location?.name || '').trim() || '无坐标信息'
		},
		getFileLocationText(file) {
			if (!file.location) {
				return file.hasExifLocation ? '检测到 EXIF 坐标，可直接使用或改为手动选点' : '无坐标信息，可自行选择地点'
			}
			return this.formatLocationText(file.location)
		},
		getFileTimeHint(file) {
			if (!file.captureDate || !file.captureTime) {
				return file.hasExifTime ? '检测到 EXIF 时间，可直接使用或自行修改。' : '未设置拍摄时间，后端将保留原始元数据或空值。'
			}
			if (file.captureSource === 'EXIF') {
				return '当前显示的是 EXIF 识别出的拍摄时间。'
			}
			if (file.captureSource === 'USER_INPUT') {
				return '当前显示的是你手动确认的拍摄时间。'
			}
			return '拍摄时间已设置。'
		},
		applyLocationToFile(fileId, location, mode) {
			this.updateFile(fileId, (file) => ({
				...file,
				location: location ? { ...location } : null,
				locationMode: location ? mode : 'NONE',
				locationNameInput: location ? (location.name || '') : ''
			}))
		},
		openLocationPicker(fileId) {
			const file = this.getFile(fileId)
			if (!file) {
				return
			}
			const baseLocation = file.location || file.exifLocation || { ...DEFAULT_MAP_CENTER, name: '地图中心点', address: '', coordType: 'GCJ02' }
			this.activePickerFileId = fileId
			this.pickerMapCenter = {
				lat: Number(baseLocation.lat) || DEFAULT_MAP_CENTER.lat,
				lng: Number(baseLocation.lng) || DEFAULT_MAP_CENTER.lng
			}
			this.applyPickerLocation(file.location ? { ...file.location } : null)
			this.pickerScale = 15
			this.showLocationPickerModal = true
			this.$nextTick(() => {
				setTimeout(() => {
					this.pickerMapContext = uni.createMapContext('media-location-map', this)
					if (!this.pickerSelectedLocation) {
						this.capturePickerCenter(true)
					}
				}, 120)
			})
		},
		applyPickerLocation(location) {
			this.pickerSelectedLocation = location ? { ...location } : null
			this.pickerLocationNameInput = location?.name || ''
		},
		closeLocationPicker() {
			if (this.pickerCaptureTimer) {
				clearTimeout(this.pickerCaptureTimer)
				this.pickerCaptureTimer = null
			}
			this.showLocationPickerModal = false
			this.activePickerFileId = ''
			this.pickerSelectedLocation = null
			this.pickerLocationNameInput = ''
			this.pickerMapContext = null
		},
		getPickerFallbackCenter() {
			const lat = Number(this.pickerMapCenter?.lat)
			const lng = Number(this.pickerMapCenter?.lng)
			if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
				return null
			}
			return { latitude: lat, longitude: lng }
		},
		handlePickerRegionChange(e) {
			if (e.type !== 'end') {
				return
			}
			if (typeof e.detail?.scale === 'number') {
				this.pickerScale = e.detail.scale
			}
			if (this.pickerCaptureTimer) {
				clearTimeout(this.pickerCaptureTimer)
			}
			this.pickerCaptureTimer = setTimeout(() => {
				this.capturePickerCenter(true)
			}, 180)
		},
		getPickerCenterLocation() {
			return new Promise((resolve) => {
				if (!this.pickerMapContext || !this.pickerMapContext.getCenterLocation) {
					this.pickerMapContext = uni.createMapContext('media-location-map', this)
				}
				if (!this.pickerMapContext || !this.pickerMapContext.getCenterLocation) {
					resolve(this.getPickerFallbackCenter())
					return
				}
				this.pickerMapContext.getCenterLocation({
					success: (res) => resolve(res),
					fail: () => resolve(this.getPickerFallbackCenter())
				})
			})
		},
		async capturePickerCenter(silent = false) {
			const center = await this.getPickerCenterLocation()
			if (!center) {
				if (!silent) {
					uni.showToast({ title: '读取地图中心失败', icon: 'none' })
				}
				return
			}
			this.pickerMapCenter = {
				lat: center.latitude,
				lng: center.longitude
			}
			const seq = ++this.pickerResolveSeq
			const resolvedLocation = await this.reverseResolveLocation(center.latitude, center.longitude, '地图中心点', 'GCJ02', true)
			if (seq !== this.pickerResolveSeq) {
				return
			}
			this.applyPickerLocation(resolvedLocation)
			if (!silent) {
				uni.showToast({ title: '已更新中心点', icon: 'success' })
			}
		},
		async movePickerToCurrentLocation() {
			const granted = await ensurePermission('scope.userLocation', {
				title: '位置权限',
				content: '地图选点需要当前位置权限'
			})
			if (!granted) {
				return
			}
			uni.getLocation({
				type: 'gcj02',
				success: async (res) => {
					this.pickerMapCenter = { lat: res.latitude, lng: res.longitude }
					const resolvedLocation = await this.reverseResolveLocation(res.latitude, res.longitude, '当前位置', 'GCJ02', true)
					this.applyPickerLocation(resolvedLocation)
				},
				fail: () => {
					uni.showToast({ title: '定位失败', icon: 'none' })
				}
			})
		},
		async choosePickerNativeLocation() {
			const granted = await ensurePermission('scope.userLocation', {
				title: '位置权限',
				content: '系统选点需要位置权限'
			})
			if (!granted) {
				return
			}
			uni.chooseLocation({
				success: (res) => {
					this.pickerMapCenter = { lat: res.latitude, lng: res.longitude }
					this.applyPickerLocation({
						lat: res.latitude,
						lng: res.longitude,
						name: res.name || '系统选点',
						address: res.address || '',
						coordType: 'GCJ02'
					})
				}
			})
		},
		clearPickerSelection() {
			this.applyPickerLocation(null)
		},
		async confirmLocationPicker() {
			if (!this.activePickerFileId) {
				return
			}
			if (!this.pickerSelectedLocation) {
				await this.capturePickerCenter(true)
			}
			if (!this.pickerSelectedLocation) {
				uni.showToast({ title: '请先选择地点', icon: 'none' })
				return
			}
			this.applyLocationToFile(this.activePickerFileId, {
				...this.pickerSelectedLocation,
				name: (this.pickerLocationNameInput || this.pickerSelectedLocation.name || '').trim() || '已选地点',
				coordType: this.pickerSelectedLocation.coordType || 'GCJ02'
			}, 'MANUAL')
			this.closeLocationPicker()
		},
		useExifLocation(fileId) {
			const file = this.getFile(fileId)
			if (!file?.exifLocation) {
				return
			}
			this.applyLocationToFile(fileId, { ...file.exifLocation }, 'EXIF')
		},
		clearFileLocation(fileId) {
			this.updateFile(fileId, (file) => ({
				...file,
				location: null,
				locationMode: 'NONE',
				locationNameInput: ''
			}))
		},
		setFileNowTime(fileId) {
			const now = new Date()
			this.updateFile(fileId, (file) => ({
				...file,
				captureDate: this.formatDate(now),
				captureTime: this.formatTime(now),
				captureSource: 'USER_INPUT'
			}))
		},
		useExifTime(fileId) {
			this.updateFile(fileId, (file) => {
				if (!file.hasExifTime) {
					return file
				}
				return {
					...file,
					captureDate: file.exifCaptureDate,
					captureTime: file.exifCaptureTime,
					captureSource: 'EXIF'
				}
			})
		},
		handleCaptureDateChange(fileId, value) {
			this.updateFile(fileId, (file) => ({
				...file,
				captureDate: value,
				captureSource: 'USER_INPUT'
			}))
		},
		handleCaptureTimeChange(fileId, value) {
			this.updateFile(fileId, (file) => ({
				...file,
				captureTime: value,
				captureSource: 'USER_INPUT'
			}))
		},
		getCapturedAt(file) {
			if (!file.captureDate || !file.captureTime) {
				return null
			}
			return new Date(`${file.captureDate} ${file.captureTime}`).getTime()
		},
		shouldSendCapturedAt(file) {
			return file.captureSource === 'USER_INPUT' && !!this.getCapturedAt(file)
		},
		async handleUpload() {
			if (!this.canUpload) {
				return
			}
			this.uploading = true
			this.uploadProgress = 0
			const total = this.selectedFiles.length
			const photoCount = this.selectedFiles.filter((item) => item.type === 'image').length
			const videoCount = this.selectedFiles.filter((item) => item.type === 'video').length
			let uploaded = 0
			try {
				for (const file of this.selectedFiles) {
					const location = file.location
					const locationMode = file.locationMode || 'NONE'
					const locationName = locationMode !== 'NONE'
						? (file.locationNameInput || location?.name || '').trim()
						: ''
					const formData = {
						userCaption: file.caption || '',
						isCover: file.type === 'image' && file.isCover ? 'true' : 'false',
						capturedAt: this.shouldSendCapturedAt(file) ? String(this.getCapturedAt(file)) : '',
						lat: locationMode === 'MANUAL' && location ? String(location.lat) : '',
						lng: locationMode === 'MANUAL' && location ? String(location.lng) : '',
						locationName,
						locationMode,
						coordType: locationMode === 'MANUAL' && location ? (location.coordType || 'GCJ02') : ''
					}
					await mediaApi.upload(this.tripId, file.path, formData)
					uploaded += 1
					this.uploadProgress = Math.round((uploaded / total) * 100)
				}
				pushTripDetailMutation(this.tripId, {
					type: 'media-uploaded',
					photoCount,
					videoCount
				})
				uni.setStorageSync('trip_ai_refresh_hint_' + this.tripId, 1)
				uni.showToast({ title: '上传成功', icon: 'success' })
				setTimeout(() => {
					uni.navigateBack()
				}, 900)
			} catch (error) {
				console.error('上传媒体失败', error)
				uni.showToast({ title: '上传失败', icon: 'none' })
			} finally {
				this.uploading = false
			}
		}
	}
}
</script>

<style>
.page-shell {
	min-height: 100vh;
}

.container {
	min-height: 100vh;
	background: linear-gradient(180deg, #f7f8fc 0%, #eef2ff 100%);
	padding: 24rpx;
	box-sizing: border-box;
}

.hero-card,
.card,
.action-card {
	background: rgba(255, 255, 255, 0.96);
	border-radius: 28rpx;
	box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
	margin-bottom: 24rpx;
}

.hero-card {
	padding: 32rpx 28rpx;
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
}

.hero-title {
	display: block;
	font-size: 38rpx;
	font-weight: 700;
	color: #fff;
	margin-bottom: 10rpx;
}

.hero-subtitle {
	display: block;
	font-size: 24rpx;
	line-height: 1.6;
	color: rgba(255, 255, 255, 0.82);
}

.card {
	padding: 28rpx;
}

.mode-switch {
	display: grid;
	grid-template-columns: repeat(2, 1fr);
	gap: 16rpx;
}

.mode-option {
	padding: 22rpx 20rpx;
	border-radius: 22rpx;
	background: #f7f8fc;
	border: 2rpx solid transparent;
}

.mode-option.active {
	background: linear-gradient(135deg, #eff4ff 0%, #f8fbff 100%);
	border-color: #2457f5;
}

.mode-option__title {
	display: block;
	font-size: 28rpx;
	font-weight: 700;
	color: #172033;
}

.mode-option__copy {
	display: block;
	margin-top: 8rpx;
	font-size: 22rpx;
	line-height: 1.6;
	color: #667085;
}

.action-card {
	padding: 24rpx 24rpx calc(env(safe-area-inset-bottom) + 24rpx);
	border-radius: 32rpx 32rpx 0 0;
	margin-bottom: 0;
}

.section-header,
.detail-section__header,
.detail-head,
.cover-row,
.assist-block,
.inline-actions,
.location-modal__header,
.location-modal__toolbar,
.location-modal__header-actions,
.location-modal__footer-actions {
	display: flex;
	align-items: center;
}

.section-header,
.detail-head,
.detail-section__header {
	justify-content: space-between;
	gap: 16rpx;
}

.section-header {
	margin-bottom: 20rpx;
}

.section-title,
.detail-section__title {
	font-size: 30rpx;
	font-weight: 700;
	color: #172033;
}

.section-count {
	font-size: 24rpx;
	color: #7b8497;
}

.picker-grid {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 16rpx;
}

.picker-tile,
.media-tile {
	position: relative;
	height: 200rpx;
	border-radius: 22rpx;
	overflow: hidden;
}

.picker-tile {
	border: 2rpx dashed #bfc7d9;
	background: #f6f8fd;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
}

.picker-icon {
	font-size: 54rpx;
	color: #2457f5;
	line-height: 1;
}

.picker-label {
	margin-top: 10rpx;
	font-size: 24rpx;
	color: #2457f5;
}

.tile-cover,
.tile-video,
.detail-preview__video {
	width: 100%;
	height: 100%;
}

.video-cover {
	position: relative;
	pointer-events: none;
}

.video-fallback,
.detail-preview__fallback {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	background: linear-gradient(135deg, #1f2937 0%, #334155 100%);
	color: rgba(255, 255, 255, 0.92);
}

.video-fallback__icon,
.detail-preview__fallback-icon {
	font-size: 28rpx;
	font-weight: 700;
	letter-spacing: 2rpx;
}

.video-fallback__copy,
.detail-preview__fallback-copy {
	margin-top: 10rpx;
	font-size: 22rpx;
	color: rgba(255, 255, 255, 0.72);
}

.video-flag {
	position: absolute;
	left: 12rpx;
	bottom: 12rpx;
	padding: 8rpx 14rpx;
	border-radius: 999rpx;
	background: rgba(15, 23, 42, 0.68);
	color: #fff;
	font-size: 20rpx;
}

.remove-btn {
	position: absolute;
	right: 12rpx;
	top: 12rpx;
	min-width: 92rpx;
	min-height: 60rpx;
	padding: 0 18rpx;
	border-radius: 999rpx;
	background: rgba(15, 23, 42, 0.72);
	color: #fff;
	font-size: 22rpx;
	font-weight: 600;
	display: flex;
	align-items: center;
	justify-content: center;
}

.detail-card {
	padding: 22rpx;
	border-radius: 22rpx;
	background: #f7f8fc;
	margin-bottom: 16rpx;
}

.detail-card:last-child {
	margin-bottom: 0;
}

.detail-name {
	max-width: 7em;
	overflow: hidden;
	text-overflow: ellipsis;
	flex: 1;
	font-size: 28rpx;
	font-weight: 700;
	color: #172033;
}

.detail-type {
	font-size: 22rpx;
	color: #667085;
}

.detail-preview {
	position: relative;
	margin-top: 16rpx;
	height: 220rpx;
	border-radius: 20rpx;
	overflow: hidden;
	background: #e5e7eb;
}

.detail-preview__image,
.detail-preview__fallback,
.detail-preview__video {
	width: 100%;
	height: 100%;
}

.detail-preview__badge {
	position: absolute;
	right: 16rpx;
	bottom: 16rpx;
	display: flex;
	align-items: center;
	gap: 8rpx;
	padding: 8rpx 16rpx;
	border-radius: 999rpx;
	background: rgba(15, 23, 42, 0.7);
	color: #fff;
}

.detail-preview__badge-copy {
	font-size: 22rpx;
}

.detail-input,
.location-name-input,
.location-modal__name-input {
	width: 100%;
	min-height: 78rpx;
	padding: 0 20rpx;
	border-radius: 18rpx;
	background: #fff;
	font-size: 26rpx;
	color: #172033;
	box-sizing: border-box;
}

.detail-input {
	margin-top: 16rpx;
}

.cover-row {
	justify-content: space-between;
	margin-top: 18rpx;
}

.cover-label,
.assist-copy,
.panel-hint {
	font-size: 24rpx;
	color: #667085;
	line-height: 1.6;
}

.detail-section {
	margin-top: 22rpx;
	padding-top: 22rpx;
	border-top: 1rpx solid rgba(203, 213, 225, 0.55);
}

.detail-section__title {
	font-size: 28rpx;
}

.inline-actions {
	flex-wrap: wrap;
	justify-content: flex-end;
	gap: 14rpx;
}

.info-panel,
.location-modal__info {
	padding: 20rpx;
	border-radius: 20rpx;
	background: linear-gradient(135deg, #eff4ff 0%, #f8fbff 100%);
	margin-top: 16rpx;
}

.info-main,
.location-modal__info-title {
	display: block;
	font-size: 28rpx;
	font-weight: 700;
	color: #172033;
	margin-bottom: 8rpx;
}

.info-sub,
.location-modal__info-copy {
	display: block;
	font-size: 22rpx;
	color: #667085;
	word-break: break-all;
}

.location-name-input {
	margin-top: 16rpx;
}

.location-name-input[disabled] {
	opacity: 0.6;
}

.assist-block {
	justify-content: space-between;
	gap: 16rpx;
	margin-top: 16rpx;
	padding: 18rpx 20rpx;
	border-radius: 20rpx;
	background: #eef3ff;
}

.assist-block.muted {
	background: #edf1f7;
}

.assist-badge {
	flex-shrink: 0;
	padding: 6rpx 16rpx;
	border-radius: 999rpx;
	background: rgba(36, 87, 245, 0.12);
	color: #2457f5;
	font-size: 22rpx;
}

.text-btn,
.location-modal__primary,
.location-modal__ghost {
	min-height: 64rpx;
	padding: 0 22rpx;
	border-radius: 18rpx;
	font-size: 24rpx;
	display: flex;
	align-items: center;
	justify-content: center;
}

.text-btn {
	background: #eef3ff;
	color: #2457f5;
}

.text-btn.ghost {
	background: #eef3ff;
	color: #2457f5;
}

.time-grid {
	display: grid;
	grid-template-columns: repeat(2, 1fr);
	gap: 16rpx;
	margin-top: 16rpx;
	margin-bottom: 12rpx;
}

.time-tile {
	padding: 22rpx;
	border-radius: 22rpx;
	background: #fff;
}

.time-label {
	display: block;
	font-size: 22rpx;
	color: #667085;
	margin-bottom: 8rpx;
}

.time-value {
	display: block;
	font-size: 28rpx;
	font-weight: 600;
	color: #172033;
}

.upload-btn {
	width: 100%;
	min-height: 96rpx;
	border-radius: 28rpx;
	border: none;
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
	color: #fff;
	font-size: 32rpx;
	font-weight: 700;
}

.upload-btn[disabled] {
	background: #c9cfdb;
}

.upload-progress {
	display: flex;
	align-items: center;
	gap: 14rpx;
	margin-top: 18rpx;
}

.progress-bar {
	flex: 1;
}

.progress-text {
	font-size: 24rpx;
	color: #2457f5;
}

.location-modal {
	position: fixed;
	inset: 0;
	z-index: 1000;
	background: rgba(15, 23, 42, 0.32);
	padding: 24rpx;
	box-sizing: border-box;
}

.location-modal__panel {
	height: 100%;
	background: #f4f6fb;
	border-radius: 28rpx;
	overflow: hidden;
	display: flex;
	flex-direction: column;
}

.location-modal__header,
.location-modal__toolbar,
.location-modal__footer {
	padding: 22rpx 24rpx;
	background: #fff;
}

.location-modal__header {
	justify-content: space-between;
	gap: 16rpx;
}

.location-modal__title {
	display: block;
	font-size: 30rpx;
	font-weight: 700;
	color: #172033;
}

.location-modal__subtitle {
	max-width: 7em;
	overflow: hidden;
	text-overflow: ellipsis;
	display: block;
	margin-top: 6rpx;
	font-size: 22rpx;
	color: #667085;
}

.location-modal__toolbar,
.location-modal__footer {
	border-top: 1rpx solid #eef2f7;
	gap: 14rpx;
}

.location-modal__primary {
	background: #2457f5;
	color: #fff;
	font-weight: 600;
}

.location-modal__ghost {
	background: #eef3ff;
	color: #2457f5;
}

.location-modal__map-wrap {
	position: relative;
	flex: 1;
	min-height: 720rpx;
}

.location-modal__map {
	width: 100%;
	height: 100%;
}

.location-modal__pin {
	position: absolute;
	left: 50%;
	top: 50%;
	transform: translate(-50%, -100%);
	pointer-events: none;
}

.location-modal__pin-dot {
	width: 44rpx;
	height: 44rpx;
	border-radius: 50% 50% 50% 0;
	transform: rotate(-45deg);
	background: #ff5f45;
	border: 6rpx solid #fff;
	box-shadow: 0 12rpx 24rpx rgba(255, 95, 69, 0.25);
}

.location-modal__pin-dot::after {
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

.location-modal__name-input {
	margin-top: 16rpx;
	margin-bottom: 16rpx;
}

.grow {
	flex: 1;
}
</style>
