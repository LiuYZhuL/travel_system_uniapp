<template>
	<view class="page-shell">
		<scroll-view scroll-y class="container">
		<view class="card">
			<view class="field-block">
				<text class="field-label">标题</text>
				<input v-model="noteForm.title" class="field-input" maxlength="50" placeholder="可选，给这条笔记起个标题" />
			</view>
			<view class="field-block no-gap">
				<text class="field-label">正文</text>
				<textarea v-model="noteForm.content" class="field-textarea" maxlength="2000" placeholder="记录这一刻的风景、心情和细节"></textarea>
				<text class="field-hint">{{ noteForm.content.length }}/2000</text>
			</view>
		</view>

		<view class="card">
			<view class="section-header">
				<text class="section-title">录入方式</text>
			</view>
			<view class="mode-switch">
				<view class="mode-option" :class="entryMode === 'SIMPLE' ? 'active' : ''" @click="entryMode = 'SIMPLE'">
					<text class="mode-title">简单录入</text>
					<text class="mode-copy">先写内容和选媒体，快速保存</text>
				</view>
				<view class="mode-option" :class="entryMode === 'DETAIL' ? 'active' : ''" @click="entryMode = 'DETAIL'">
					<text class="mode-title">详细设置</text>
					<text class="mode-copy">补充地点、时间和媒体说明</text>
				</view>
			</view>
		</view>

		<view class="card">
			<view class="section-header">
				<text class="section-title">媒体附件</text>
				<text class="section-count">{{ selectedMedia.length }}</text>
			</view>
			<view class="media-actions">
				<view class="section-action" @click="showMediaOptions">上传新媒体</view>
				<view class="section-action ghost" @click="openTripMediaPicker">从已上传媒体中选择</view>
			</view>
			<view v-if="selectedMedia.length > 0" class="media-grid">
				<view
					v-for="(item, index) in selectedMedia"
					:key="item.id"
					class="media-tile"
				>
					<image v-if="shouldUseImagePreview(item)" class="media-image" :src="getPreviewSrc(item)" mode="aspectFill"></image>
					<video
						v-else-if="item.type === 'video'"
						class="media-video"
						:src="item.path"
						:poster="item.previewPath || ''"
						object-fit="cover"
						:controls="false"
						:show-center-play-btn="false"
						:show-play-btn="false"
						:enable-progress-gesture="false"
						:muted="true"
					></video>
					<view v-else class="media-fallback">
						<text class="media-fallback-copy">无法预览</text>
					</view>
					<view v-if="item.type === 'video'" class="media-badge">视频 {{ formatDuration(item.durationSec) }}</view>
					<view v-if="item.persisted" class="media-tag">{{ item.selectedFromTrip ? '来自当前行程' : '已保存附件' }}</view>
					<view class="media-tile-hit" @click="previewSelectedMedia(item)" @longpress.stop="confirmRemoveSelectedMedia(index)"></view>
				</view>
			</view>
			<text v-if="selectedMedia.length > 0" class="media-gesture-hint">点按附件预览，长按后确认移除</text>
			<view v-else class="empty-inline">
				<text class="empty-inline__text">还没有添加媒体附件</text>
				<text class="empty-inline__hint">支持纯文字笔记，也支持图文或视频笔记</text>
			</view>
		</view>

		<view v-if="entryMode === 'DETAIL' && localDraftMedia.length > 0" class="card">
			<view class="section-header">
				<text class="section-title">新上传媒体说明</text>
				<text class="section-count">{{ localDraftMedia.length }}</text>
			</view>
			<view v-for="item in localDraftMedia" :key="'draft-' + item.id" class="detail-card">
				<view class="detail-head">
					<text class="detail-name">{{ item.name }}</text>
					<text class="detail-type">{{ item.type === 'image' ? '图片' : '视频' }}</text>
				</view>
				<input v-model="item.caption" class="field-input detail-input" maxlength="80" placeholder="可选，给这张图片或视频加一句说明" />
			</view>
		</view>

		<view v-if="entryMode === 'DETAIL'" class="card">
			<view class="section-header">
				<text class="section-title">隐私模式</text>
			</view>
			<view class="privacy-grid">
				<view v-for="item in privacyOptions" :key="item.value" class="privacy-item" :class="noteForm.privacyMode === item.value ? 'active' : ''" @click="noteForm.privacyMode = item.value">
					<text class="privacy-name">{{ item.label }}</text>
					<text class="privacy-copy">{{ item.desc }}</text>
				</view>
			</view>
		</view>

		<view v-if="entryMode === 'DETAIL'" class="card">
			<view class="section-header">
				<text class="section-title">地点信息</text>
				<view class="section-action" @click="showLocationPicker = true">地图选点</view>
			</view>
			<view class="info-panel">
				<text class="info-main">{{ selectedLocationName }}</text>
				<text class="info-sub">{{ locationText }}</text>
			</view>
			<input
				v-model="locationNameInput"
				class="location-name-input"
				maxlength="60"
				placeholder="可手动修改地点名称"
				@input="handleLocationNameInput"
			/>
		</view>

		<view v-if="entryMode === 'DETAIL'" class="card">
			<view class="section-header">
				<text class="section-title">时间锚点</text>
				<view class="section-action ghost" @click="fillNowTime">现在</view>
			</view>
			<view class="time-grid">
				<picker mode="date" :value="anchorDate" @change="handleAnchorDateChange">
					<view class="time-tile">
						<text class="time-label">日期</text>
						<text class="time-value">{{ anchorDate || '未设置' }}</text>
					</view>
				</picker>
				<picker mode="time" :value="anchorTime" @change="handleAnchorTimeChange">
					<view class="time-tile">
						<text class="time-label">时间</text>
						<text class="time-value">{{ anchorTime || '未设置' }}</text>
					</view>
				</picker>
			</view>
		</view>

		<view class="action-card">
			<button class="save-btn" :disabled="!canSave" @click="handleSave">{{ saving ? '保存中...' : '保存笔记' }}</button>
			<button v-if="isEdit" class="delete-btn" @click="handleDelete">删除笔记</button>
		</view>

		</scroll-view>
		<view v-if="showTripMediaPicker" class="trip-media-modal" catchtouchmove="true">
		<view class="trip-media-modal__panel">
			<view class="trip-media-modal__header">
				<view>
					<text class="trip-media-modal__title">选择已上传媒体</text>
					<text class="trip-media-modal__subtitle">从当前行程里挑选已经上传过的图片和视频</text>
				</view>
				<view class="trip-media-modal__header-actions">
					<view class="trip-media-modal__ghost" @click="closeTripMediaPicker">取消</view>
					<view class="trip-media-modal__primary" @click="confirmTripMediaPicker">确认</view>
				</view>
			</view>
			<scroll-view scroll-y class="trip-media-modal__body">
				<view v-if="tripMediaLoading" class="empty-inline">
					<text class="empty-inline__text">正在加载媒体列表...</text>
				</view>
				<view v-else-if="tripMediaLibrary.length === 0" class="empty-inline">
					<text class="empty-inline__text">当前行程还没有可选媒体</text>
				</view>
				<view v-else class="picker-grid">
					<view
						v-for="item in tripMediaLibrary"
						:key="'library-' + item.type + '-' + item.remoteId"
						class="picker-item"
						:class="item.checked ? 'active' : ''"
						@click="toggleTripMediaSelection(item)"
					>
						<image v-if="shouldUseImagePreview(item)" class="media-image" :src="getPreviewSrc(item)" mode="aspectFill"></image>
						<video
							v-else-if="item.type === 'video'"
							class="media-video"
							:src="item.path"
							:poster="item.previewPath || ''"
							object-fit="cover"
							:controls="false"
							:show-center-play-btn="false"
							:show-play-btn="false"
							:enable-progress-gesture="false"
							:muted="true"
						></video>
						<view v-else class="media-fallback">
							<text class="media-fallback-copy">无法预览</text>
						</view>
						<view v-if="item.type === 'video'" class="media-badge">视频 {{ formatDuration(item.durationSec) }}</view>
						<view class="picker-check">{{ item.checked ? '已选' : '选择' }}</view>
					</view>
				</view>
			</scroll-view>
		</view>
	</view>
	<view v-if="showLocationPicker" class="location-modal" catchtouchmove="true">
		<view class="location-modal__panel">
			<view class="location-modal__header">
				<text class="location-modal__title">选择笔记地点</text>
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
					id="note-location-map"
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
import { noteApi, mediaApi, geocodingApi } from '../../api/index.js'
import { ensurePermission } from '../../utils/permissionManager.js'
import { pushTripDetailMutation } from '../../utils/tripDetailMutation.js'

const DEFAULT_MAP_CENTER = { lat: 30.2741, lng: 120.1551 }

export default {
	data() {
		return {
			tripId: '',
			noteId: '',
			isEdit: false,
			saving: false,
			entryMode: 'SIMPLE',
			showLocationPicker: false,
			showTripMediaPicker: false,
			tripMediaLoading: false,
			tripMediaLibrary: [],
			selectedMedia: [],
			selectedLocation: null,
			locationNameInput: '',
			pickerMapCenter: { ...DEFAULT_MAP_CENTER },
			pickerScale: 15,
			pickerSelectedLocation: null,
			pickerLocationNameInput: '',
			pickerMapContext: null,
			pickerCaptureTimer: null,
			pickerResolveSeq: 0,
			anchorDate: '',
			anchorTime: '',
			noteTimeSource: 'NONE',
			noteLocationSource: 'NONE',
			noteForm: {
				title: '',
				content: '',
				privacyMode: 'PUBLIC'
			},
			privacyOptions: [
				{ value: 'PUBLIC', label: '公开', desc: '适合普通游记内容' },
				{ value: 'MASKED', label: '模糊', desc: '会弱化精确地点信息' },
				{ value: 'PRIVATE', label: '私密', desc: '仅自己可见' }
			]
		}
	},
	computed: {
		canSave() {
			return (!!this.noteForm.content.trim() || this.selectedMedia.length > 0) && !this.saving
		},
		selectedLocationName() {
			return (this.locationNameInput || this.selectedLocation?.name || '').trim() || '未设置地点'
		},
		locationText() {
			if (!this.selectedLocation) {
				return '未设置坐标，可在地图上拖动中心点确认'
			}
			const coordText = `${Number(this.selectedLocation.lat).toFixed(6)}, ${Number(this.selectedLocation.lng).toFixed(6)}`
			return this.selectedLocation.address ? `${this.selectedLocation.address} | ${coordText}` : coordText
		},
		pickerLocationDisplayName() {
			return (this.pickerLocationNameInput || this.pickerSelectedLocation?.name || '').trim() || '未选择地点'
		},
		pickerLocationText() {
			if (!this.pickerSelectedLocation) {
				return '拖动地图后，使用中心点作为地点'
			}
			const coordText = `${Number(this.pickerSelectedLocation.lat).toFixed(6)}, ${Number(this.pickerSelectedLocation.lng).toFixed(6)}`
			return this.pickerSelectedLocation.address ? `${this.pickerSelectedLocation.address} | ${coordText}` : coordText
		},
		anchorTs() {
			if (!this.anchorDate || !this.anchorTime) {
				return null
			}
			return new Date(`${this.anchorDate} ${this.anchorTime}`).getTime()
		},
		localDraftMedia() {
			return this.selectedMedia.filter((item) => !item.persisted)
		}
	},
	watch: {
		showLocationPicker(value) {
			if (value) {
				this.openLocationPicker()
				return
			}
			this.pickerMapContext = null
		}
	},
	onLoad(options) {
		this.tripId = options.tripId || ''
		this.noteId = options.noteId || ''
		this.isEdit = !!this.noteId
		if (this.isEdit) {
			this.loadNote()
		}
	},
	methods: {
		createMediaId(prefix = 'note-media') {
			return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`
		},
		extractFileName(path, type) {
			const normalized = String(path || '').replace(/\\/g, '/')
			const name = normalized.split('/').pop()
			if (name) {
				return name
			}
			return type === 'image' ? '图片' : '视频'
		},
		createLocalMediaItem(fileDescriptor, fallbackType) {
			const normalized = typeof fileDescriptor === 'string' ? { path: fileDescriptor, type: fallbackType } : { ...fileDescriptor }
			const type = normalized.type || fallbackType || 'image'
			const path = normalized.path || ''
			return {
				id: this.createMediaId(),
				remoteId: null,
				persisted: false,
				selectedFromTrip: false,
				type,
				path,
				previewPath: type === 'image' ? path : (normalized.previewPath || ''),
				durationSec: Number(normalized.durationSec) || 0,
				name: this.extractFileName(path, type),
				caption: '',
				capturedAt: null,
				location: null,
				exifLoading: false
			}
		},
		createPersistedMediaItem(media, selectedFromTrip = false) {
			const type = media.type === 'video' ? 'video' : 'image'
			const location = media.location ? {
				lat: media.location.lat,
				lng: media.location.lng,
				name: media.location.name || media.locationName || '',
				address: media.location.address || '',
				coordType: media.location.coordType || 'GCJ02'
			} : null
			return {
				id: `persisted-${type}-${media.id}`,
				remoteId: media.id,
				persisted: true,
				selectedFromTrip,
				type,
				path: media.url || '',
				previewPath: type === 'image' ? (media.thumbnailUrl || media.url || '') : (media.thumbnailUrl || ''),
				durationSec: Number(media.duration || 0),
				name: this.extractFileName(media.url || media.thumbnailUrl || '', type),
				caption: media.caption || '',
				capturedAt: media.capturedAt || null,
				location,
				exifLoading: false
			}
		},
		toTripDetailNoteMedia(item) {
			if (!item) return null
			const location = item.location ? {
				lat: item.location.lat,
				lng: item.location.lng,
				name: item.location.name || '',
				address: item.location.address || ''
			} : null
			return {
				id: item.remoteId || item.id,
				type: item.type === 'video' ? 'VIDEO' : 'PHOTO',
				url: item.path || '',
				thumbnailUrl: item.previewPath || item.path || '',
				duration: Number(item.durationSec || 0),
				durationSec: Number(item.durationSec || 0),
				caption: item.caption || '',
				location
			}
		},
		buildTripDetailNotePayload(savedNote, finalNoteId) {
			const selectedMedia = Array.isArray(this.selectedMedia)
				? this.selectedMedia.map((item) => this.toTripDetailNoteMedia(item)).filter(Boolean)
				: []
			return {
				...(savedNote || {}),
				id: savedNote?.id || finalNoteId,
				title: this.noteForm.title || savedNote?.title || '',
				content: this.noteForm.content || savedNote?.content || '',
				locationName: this.locationNameInput || this.selectedLocation?.name || savedNote?.locationName || '',
				location: this.selectedLocation ? {
					lat: this.selectedLocation.lat,
					lng: this.selectedLocation.lng,
					name: this.locationNameInput || this.selectedLocation.name || '',
					address: this.selectedLocation.address || ''
				} : (savedNote?.location || null),
				media: selectedMedia,
				mediaCount: selectedMedia.length,
				createdAt: savedNote?.createdAt || new Date().toISOString()
			}
		},
		getPreviewSrc(file) {
			if (!file) {
				return ''
			}
			if (file.type === 'image') {
				return file.path || file.previewPath || ''
			}
			return file.previewPath || ''
		},
		shouldUseImagePreview(file) {
			if (!file) {
				return false
			}
			if (file.type === 'image') {
				return !!(file.path || file.previewPath)
			}
			return !!file.previewPath
		},
		formatDuration(durationSec) {
			const total = Math.max(0, Number(durationSec) || 0)
			if (!total) {
				return '未识别时长'
			}
			const minutes = Math.floor(total / 60)
			const seconds = total % 60
			return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
		},
		formatAnchorDate(date) {
			return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
		},
		formatAnchorTime(date) {
			return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
		},
		normalizePrivacyMode(value) {
			const normalized = String(value || '').trim().toUpperCase()
			if (normalized === 'MASKED' || normalized === 'PRIVATE') {
				return normalized
			}
			return 'PUBLIC'
		},
		setAnchorFromTimestamp(timestamp, source = 'AUTO_MEDIA') {
			if (!timestamp) {
				this.anchorDate = ''
				this.anchorTime = ''
				this.noteTimeSource = 'NONE'
				return
			}
			const date = new Date(timestamp)
			if (Number.isNaN(date.getTime())) {
				return
			}
			this.anchorDate = this.formatAnchorDate(date)
			this.anchorTime = this.formatAnchorTime(date)
			this.noteTimeSource = source
		},
		normalizeLocation(location) {
			if (!location || location.lat == null || location.lng == null) {
				return null
			}
			return {
				lat: Number(location.lat),
				lng: Number(location.lng),
				name: location.name || '',
				address: location.address || '',
				coordType: location.coordType || 'GCJ02'
			}
		},
		applyMediaDefaults({ force = false } = {}) {
			const mediaList = [...this.selectedMedia]
				.filter((item) => item && (item.capturedAt || item.location))
				.sort((left, right) => {
					const leftTs = left.capturedAt || Number.MAX_SAFE_INTEGER
					const rightTs = right.capturedAt || Number.MAX_SAFE_INTEGER
					return leftTs - rightTs
				})

			if (this.noteTimeSource !== 'USER') {
				const captureCandidate = mediaList.find((item) => item.capturedAt)
				if (captureCandidate) {
					this.setAnchorFromTimestamp(captureCandidate.capturedAt, 'AUTO_MEDIA')
				} else if (force || this.noteTimeSource === 'AUTO_MEDIA') {
					this.setAnchorFromTimestamp(null)
				}
			}

			if (this.noteLocationSource !== 'USER') {
				const locationCandidate = mediaList.find((item) => item.location)
				if (locationCandidate) {
					this.applySelectedLocation(locationCandidate.location, 'AUTO_MEDIA')
				} else if (force || this.noteLocationSource === 'AUTO_MEDIA') {
					this.applySelectedLocation(null)
				}
			}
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
		readImageExifInfo(mediaId) {
			const media = this.selectedMedia.find((item) => item.id === mediaId)
			if (!media || media.type !== 'image' || !media.path) {
				return
			}
			media.exifLoading = true
			uni.getImageInfo({
				src: media.path,
				success: async (info) => {
					const next = { capturedAt: null, location: null, exifLoading: false }
					if (info.exif?.DateTimeOriginal) {
						const parsedDate = this.parseExifDate(info.exif.DateTimeOriginal)
						if (parsedDate && !Number.isNaN(parsedDate.getTime())) {
							next.capturedAt = parsedDate.getTime()
						}
					}
					if (info.exif?.GPSLatitude && info.exif?.GPSLongitude) {
						const lat = this.convertDMSToDD(info.exif.GPSLatitude, info.exif.GPSLatitudeRef)
						const lng = this.convertDMSToDD(info.exif.GPSLongitude, info.exif.GPSLongitudeRef)
						if (lat != null && lng != null) {
							next.location = await this.reverseResolveLocation(lat, lng, 'EXIF 地点', 'WGS84', true)
						}
					}
					const target = this.selectedMedia.find((item) => item.id === mediaId)
					if (!target) {
						return
					}
					target.capturedAt = next.capturedAt
					target.location = next.location
					target.exifLoading = false
					this.applyMediaDefaults()
				},
				fail: () => {
					const target = this.selectedMedia.find((item) => item.id === mediaId)
					if (target) {
						target.exifLoading = false
					}
				}
			})
		},
		addLocalMedia(fileDescriptors, type) {
			const items = (fileDescriptors || []).map((fileDescriptor) => this.createLocalMediaItem(fileDescriptor, type))
			this.selectedMedia.push(...items)
			items.forEach((item) => {
				if (item.type === 'image') {
					this.readImageExifInfo(item.id)
				}
			})
			this.applyMediaDefaults({ force: true })
		},
		removeSelectedMedia(index) {
			this.selectedMedia.splice(index, 1)
			this.applyMediaDefaults({ force: true })
		},
		previewSelectedMedia(item) {
			if (!item) {
				return
			}
			if (item.type === 'video') {
				if (typeof uni.previewMedia === 'function') {
					uni.previewMedia({
						current: 0,
						sources: [{
							url: item.path,
							type: 'video',
							poster: item.previewPath || ''
						}]
					})
					return
				}
				uni.showToast({ title: '当前环境暂不支持视频预览', icon: 'none' })
				return
			}
			const current = this.getPreviewSrc(item)
			const urls = this.selectedMedia
				.filter((media) => media.type === 'image')
				.map((media) => this.getPreviewSrc(media))
				.filter(Boolean)
			if (!current) {
				return
			}
			uni.previewImage({
				urls: urls.length ? urls : [current],
				current
			})
		},
		confirmRemoveSelectedMedia(index) {
			const item = this.selectedMedia[index]
			if (!item) {
				return
			}
			uni.showModal({
				title: '移除附件',
				content: '这会将该媒体从当前笔记附件中移除，确定继续吗？',
				success: ({ confirm }) => {
					if (!confirm) {
						return
					}
					this.removeSelectedMedia(index)
					uni.showToast({ title: '已移除', icon: 'success' })
				}
			})
		},
		showMediaOptions() {
			if (this.selectedMedia.length >= 9) {
				uni.showToast({ title: '最多添加 9 个附件', icon: 'none' })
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
				count: Math.max(1, 9 - this.selectedMedia.length),
				sizeType: ['compressed'],
				sourceType: [sourceType],
				success: (res) => {
					this.addLocalMedia((res.tempFilePaths || []).map((path) => ({ path, type: 'image' })))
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
				count: sourceType === 'album' ? Math.max(1, 9 - this.selectedMedia.length) : 1,
				mediaType: ['video'],
				sourceType: [sourceType],
				maxDuration: 60,
				sizeType: ['compressed'],
				success: (res) => {
					const tempFiles = Array.isArray(res.tempFiles) && res.tempFiles.length ? res.tempFiles : []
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
					this.addLocalMedia(files)
				},
				fail: () => {
					uni.showToast({ title: '选择视频失败', icon: 'none' })
				}
			})
		},
		selectedRemoteMediaKeySet() {
			return new Set(this.selectedMedia.filter((item) => item.persisted && item.remoteId != null).map((item) => `${item.type}-${item.remoteId}`))
		},
		async openTripMediaPicker() {
			this.tripMediaLoading = true
			try {
				const mediaList = await mediaApi.getAll(this.tripId)
				const selectedKeys = this.selectedRemoteMediaKeySet()
				this.tripMediaLibrary = (Array.isArray(mediaList) ? mediaList : []).map((media) => {
					const item = this.createPersistedMediaItem(media, true)
					item.checked = selectedKeys.has(`${item.type}-${item.remoteId}`)
					return item
				})
				this.showTripMediaPicker = true
			} catch (error) {
				console.error('加载行程媒体失败', error)
				uni.showToast({ title: '加载媒体失败', icon: 'none' })
			} finally {
				this.tripMediaLoading = false
			}
		},
		closeTripMediaPicker() {
			this.showTripMediaPicker = false
		},
		toggleTripMediaSelection(item) {
			item.checked = !item.checked
		},
		confirmTripMediaPicker() {
			const checkedItems = this.tripMediaLibrary.filter((item) => item.checked)
			const checkedKeys = new Set(checkedItems.map((item) => `${item.type}-${item.remoteId}`))
			const localDrafts = this.selectedMedia.filter((item) => !item.persisted)
			const persistedKept = this.selectedMedia.filter((item) => item.persisted && checkedKeys.has(`${item.type}-${item.remoteId}`))
			const keptKeys = new Set(persistedKept.map((item) => `${item.type}-${item.remoteId}`))
			const added = checkedItems
				.filter((item) => !keptKeys.has(`${item.type}-${item.remoteId}`))
				.map((item) => ({ ...item }))
			this.selectedMedia = [...localDrafts, ...persistedKept, ...added]
			this.applyMediaDefaults({ force: true })
			this.closeTripMediaPicker()
		},
		async loadNote() {
			try {
				const note = await noteApi.getDetail(this.noteId)
				this.noteForm = {
					title: note.title || '',
					content: note.content || '',
					privacyMode: this.normalizePrivacyMode(note.privacyMode)
				}
				if (note.location?.lat != null && note.location?.lng != null) {
					this.applySelectedLocation({
						lat: note.location.lat,
						lng: note.location.lng,
						name: note.location.name || '已选地点',
						address: note.location.address || '',
						coordType: note.location.coordType || 'GCJ02'
					}, 'USER')
				}
				if (note.anchorTs) {
					this.setAnchorFromTimestamp(note.anchorTs, 'USER')
				}
				this.selectedMedia = (Array.isArray(note.media) ? note.media : []).map((media) => this.createPersistedMediaItem(media, false))
				this.applyMediaDefaults({ force: true })
				if (this.selectedLocation || this.anchorTs || this.selectedMedia.length > 0) {
					this.entryMode = 'DETAIL'
				}
			} catch (error) {
				console.error('加载笔记失败', error)
				uni.showToast({ title: '加载笔记失败', icon: 'none' })
			}
		},
		fillNowTime() {
			this.setAnchorFromTimestamp(Date.now(), 'USER')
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
		applySelectedLocation(location, source = 'AUTO_MEDIA') {
			this.selectedLocation = location ? this.normalizeLocation(location) : null
			this.locationNameInput = this.selectedLocation?.name || ''
			this.noteLocationSource = this.selectedLocation ? source : 'NONE'
		},
		handleLocationNameInput() {
			this.noteLocationSource = 'USER'
		},
		handleAnchorDateChange(event) {
			this.anchorDate = event.detail.value
			this.noteTimeSource = 'USER'
		},
		handleAnchorTimeChange(event) {
			this.anchorTime = event.detail.value
			this.noteTimeSource = 'USER'
		},
		applyPickerLocation(location) {
			this.pickerSelectedLocation = location ? { ...location } : null
			this.pickerLocationNameInput = location?.name || ''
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
		openLocationPicker() {
			const baseLocation = this.selectedLocation || { ...DEFAULT_MAP_CENTER, name: '地图中心点', address: '', coordType: 'GCJ02' }
			this.pickerMapCenter = {
				lat: Number(baseLocation.lat) || DEFAULT_MAP_CENTER.lat,
				lng: Number(baseLocation.lng) || DEFAULT_MAP_CENTER.lng
			}
			this.applyPickerLocation(this.selectedLocation ? { ...this.selectedLocation } : null)
			this.pickerScale = 15
			this.showLocationPicker = true
			this.$nextTick(() => {
				setTimeout(() => {
					this.pickerMapContext = uni.createMapContext('note-location-map', this)
					if (!this.pickerSelectedLocation) {
						this.capturePickerCenter(true)
					}
				}, 120)
			})
		},
		closeLocationPicker() {
			if (this.pickerCaptureTimer) {
				clearTimeout(this.pickerCaptureTimer)
				this.pickerCaptureTimer = null
			}
			this.showLocationPicker = false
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
					this.pickerMapContext = uni.createMapContext('note-location-map', this)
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
			if (!this.pickerSelectedLocation) {
				await this.capturePickerCenter(true)
			}
			if (!this.pickerSelectedLocation) {
				uni.showToast({ title: '请先选择地点', icon: 'none' })
				return
			}
			this.onLocationConfirm({
				...this.pickerSelectedLocation,
				name: (this.pickerLocationNameInput || this.pickerSelectedLocation.name || '').trim() || '已选地点'
			})
		},
		onLocationConfirm(location) {
			this.applySelectedLocation(location, 'USER')
			this.showLocationPicker = false
		},
		buildPersistedMediaIds() {
			return this.selectedMedia.reduce((result, item) => {
				if (!item.persisted || item.remoteId == null) {
					return result
				}
				if (item.type === 'video') {
					result.videoIds.push(item.remoteId)
				} else {
					result.photoIds.push(item.remoteId)
				}
				return result
			}, { photoIds: [], videoIds: [] })
		},
		async uploadPendingMedia(noteId) {
			for (const item of this.selectedMedia.filter((media) => !media.persisted)) {
				await mediaApi.upload(this.tripId, item.path, {
					noteId: String(noteId),
					userCaption: item.caption || ''
				})
			}
		},
		async handleSave() {
			if (!this.canSave) {
				return
			}
			this.saving = true
			try {
				const persisted = this.buildPersistedMediaIds()
				const payload = {
					title: this.noteForm.title.trim() || '旅行笔记',
					content: this.noteForm.content.trim(),
					privacyMode: this.normalizePrivacyMode(this.noteForm.privacyMode),
					anchorTs: this.anchorTs,
					lat: this.selectedLocation?.lat ?? null,
					lng: this.selectedLocation?.lng ?? null,
					locationName: (this.locationNameInput || this.selectedLocation?.name || '').trim(),
					coordType: this.selectedLocation?.coordType || null,
					photoIds: persisted.photoIds,
					videoIds: persisted.videoIds,
					pendingMediaCount: this.localDraftMedia.length
				}
				let savedNote = null
				if (this.isEdit) {
					savedNote = await noteApi.update(this.noteId, payload)
				} else {
					savedNote = await noteApi.create(this.tripId, payload)
				}
				const finalNoteId = savedNote?.id || this.noteId
				if (finalNoteId && this.localDraftMedia.length > 0) {
					await this.uploadPendingMedia(finalNoteId)
				}
				const detailNote = finalNoteId ? await noteApi.getDetail(finalNoteId).catch(() => savedNote) : savedNote
				pushTripDetailMutation(this.tripId, {
					type: 'note-upsert',
					note: this.buildTripDetailNotePayload(detailNote, finalNoteId)
				})
				uni.setStorageSync('trip_ai_refresh_hint_' + this.tripId, 1)
				uni.showToast({ title: '保存成功', icon: 'success' })
				setTimeout(() => {
					uni.navigateBack()
				}, 800)
			} catch (error) {
				console.error('保存笔记失败', error)
				uni.showToast({ title: '保存失败', icon: 'none' })
			} finally {
				this.saving = false
			}
		},
		handleDelete() {
			uni.showModal({
				title: '删除笔记',
				content: '确认删除这条笔记吗？',
				success: async ({ confirm }) => {
					if (!confirm) {
						return
					}
					try {
						await noteApi.delete(this.noteId)
						pushTripDetailMutation(this.tripId, {
							type: 'note-delete',
							noteId: this.noteId
						})
						uni.setStorageSync('trip_ai_refresh_hint_' + this.tripId, 1)
						uni.showToast({ title: '已删除', icon: 'success' })
						setTimeout(() => {
							uni.navigateBack()
						}, 800)
					} catch (error) {
						console.error('删除笔记失败', error)
						uni.showToast({ title: '删除失败', icon: 'none' })
					}
				}
			})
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
	background: linear-gradient(180deg, #f4f6fb 0%, #eef2ff 100%);
	padding: 24rpx;
	box-sizing: border-box;
}

.card,
.action-card {
	background: rgba(255, 255, 255, 0.96);
	border-radius: 30rpx;
	box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
	margin-bottom: 24rpx;
}

.card {
	padding: 28rpx;
}

.action-card {
	padding: 24rpx 24rpx calc(env(safe-area-inset-bottom) + 24rpx);
	border-radius: 32rpx 32rpx 0 0;
	margin-bottom: 0;
}

.field-block {
	margin-bottom: 26rpx;
}

.field-block.no-gap {
	margin-bottom: 0;
}

.field-label,
.section-title,
.privacy-name,
.info-main {
	display: block;
	font-size: 30rpx;
	font-weight: 700;
	color: #172033;
}

.field-label {
	font-size: 26rpx;
	margin-bottom: 14rpx;
}

.field-input,
.field-textarea,
.popup-input {
	width: 100%;
	border-radius: 22rpx;
	background: #f7f8fc;
	font-size: 28rpx;
	color: #172033;
	box-sizing: border-box;
}

.field-input {
	min-height: 84rpx;
	padding: 0 20rpx;
}

.field-textarea {
	height: 300rpx;
	padding: 20rpx;
	line-height: 1.7;
}

.field-hint,
.privacy-copy,
.info-sub,
.time-label,
.time-value {
	display: block;
	font-size: 22rpx;
	line-height: 1.6;
	color: #667085;
}

.field-hint {
	margin-top: 10rpx;
	text-align: right;
}

.section-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-bottom: 18rpx;
}

.section-action {
	min-height: 60rpx;
	padding: 0 20rpx;
	border-radius: 18rpx;
	background: #eef3ff;
	color: #2457f5;
	font-size: 24rpx;
	display: flex;
	align-items: center;
	justify-content: center;
}

.section-action.ghost {
	background: #eef3ff;
	color: #2457f5;
}

.privacy-grid {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 16rpx;
}

.privacy-item {
	padding: 22rpx 16rpx;
	border-radius: 22rpx;
	background: #f7f8fc;
	border: 2rpx solid transparent;
}

.privacy-item.active {
	background: linear-gradient(135deg, #eff4ff 0%, #f7fbff 100%);
	border-color: #2457f5;
}

.info-panel {
	padding: 22rpx;
	border-radius: 22rpx;
	background: linear-gradient(135deg, #eff4ff 0%, #f8fbff 100%);
}

.location-name-input,
.location-modal__name-input {
	width: 100%;
	min-height: 78rpx;
	margin-top: 16rpx;
	padding: 0 20rpx;
	border-radius: 18rpx;
	background: #f7f8fc;
	font-size: 26rpx;
	color: #172033;
	box-sizing: border-box;
}

.time-grid {
	display: grid;
	grid-template-columns: repeat(2, 1fr);
	gap: 16rpx;
}

.time-tile {
	padding: 22rpx;
	border-radius: 22rpx;
	background: #f7f8fc;
}

.time-value {
	font-size: 26rpx;
	font-weight: 600;
	color: #172033;
	margin-top: 8rpx;
}

.save-btn,
.delete-btn {
	width: 100%;
	min-height: 96rpx;
	border-radius: 28rpx;
	border: none;
	font-size: 30rpx;
	font-weight: 700;
}

.save-btn {
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
	color: #fff;
	margin-bottom: 16rpx;
}

.save-btn[disabled] {
	background: #c9cfdb;
}

.delete-btn {
	background: #fff1f0;
	color: #d53f3f;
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
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16rpx;
}

.location-modal__title {
	font-size: 30rpx;
	font-weight: 700;
	color: #172033;
}

.location-modal__header-actions,
.location-modal__toolbar,
.location-modal__footer-actions {
	display: flex;
	gap: 14rpx;
}

.location-modal__toolbar,
.location-modal__footer {
	border-top: 1rpx solid #eef2f7;
}

.location-modal__primary,
.location-modal__ghost {
	min-height: 68rpx;
	padding: 0 22rpx;
	border-radius: 18rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 24rpx;
	font-weight: 600;
}

.location-modal__primary {
	background: #2457f5;
	color: #fff;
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

.location-modal__info {
	padding: 20rpx;
	border-radius: 20rpx;
	background: #f7f8fc;
	margin-bottom: 16rpx;
}

.location-modal__name-input {
	margin-top: 0;
	margin-bottom: 16rpx;
}

.location-modal__info-title {
	display: block;
	font-size: 28rpx;
	font-weight: 700;
	color: #172033;
	margin-bottom: 8rpx;
}

.location-modal__info-copy {
	display: block;
	font-size: 22rpx;
	color: #667085;
	word-break: break-all;
}

.grow {
	flex: 1;
}
.mode-switch {
	display: grid;
	grid-template-columns: repeat(2, 1fr);
	gap: 16rpx;
}

.mode-option,
.detail-card,
.picker-item {
	padding: 22rpx 18rpx;
	border-radius: 22rpx;
	background: #f7f8fc;
	border: 2rpx solid transparent;
}

.mode-option.active,
.picker-item.active {
	background: linear-gradient(135deg, #eff4ff 0%, #f8fbff 100%);
	border-color: #2457f5;
}

.mode-title {
	display: block;
	font-size: 28rpx;
	font-weight: 700;
	color: #172033;
}

.mode-copy,
.section-count,
.empty-inline__hint {
	display: block;
	font-size: 22rpx;
	line-height: 1.6;
	color: #667085;
}

.mode-copy {
	margin-top: 8rpx;
}

.media-actions {
	display: flex;
	gap: 14rpx;
	margin-bottom: 18rpx;
}

.media-grid,
.picker-grid {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 16rpx;
}

.media-gesture-hint {
	display: block;
	margin-top: 14rpx;
	font-size: 22rpx;
	line-height: 1.6;
	color: #667085;
}

.media-tile,
.picker-item {
	position: relative;
	height: 200rpx;
	overflow: hidden;
}

.media-tile-hit {
	position: absolute;
	inset: 0;
	z-index: 4;
}

.media-image,
.media-video {
	width: 100%;
	height: 100%;
}

.media-fallback {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 100%;
	height: 100%;
	background: linear-gradient(135deg, #1f2937 0%, #334155 100%);
}

.media-fallback-copy,
.empty-inline__text {
	font-size: 24rpx;
	color: rgba(255, 255, 255, 0.86);
}

.media-badge,
.media-tag,
.media-remove,
.picker-check {
	position: absolute;
	padding: 8rpx 14rpx;
	border-radius: 999rpx;
	font-size: 20rpx;
}

.media-badge {
	left: 12rpx;
	bottom: 12rpx;
	background: rgba(15, 23, 42, 0.68);
	color: #fff;
}

.media-tag {
	left: 12rpx;
	top: 12rpx;
	background: rgba(255, 255, 255, 0.9);
	color: #172033;
}

.media-remove,
.picker-check {
	right: 12rpx;
	top: 12rpx;
	background: rgba(15, 23, 42, 0.72);
	color: #fff;
}

.empty-inline {
	padding: 24rpx;
	border-radius: 22rpx;
	background: #f7f8fc;
}

.empty-inline__text {
	display: block;
	color: #172033;
}

.detail-head,
.trip-media-modal__header,
.trip-media-modal__header-actions,
.location-footer-actions {
	display: flex;
	align-items: center;
}

.detail-head,
.trip-media-modal__header {
	justify-content: space-between;
	gap: 16rpx;
}

.detail-name {
	flex: 1;
	font-size: 28rpx;
	font-weight: 700;
	color: #172033;
}

.detail-type,
.trip-media-modal__subtitle {
	font-size: 22rpx;
	color: #667085;
}

.detail-input {
	margin-top: 16rpx;
}

.trip-media-modal,
.location-modal {
	position: fixed;
	inset: 0;
	z-index: 1000;
	background: rgba(15, 23, 42, 0.32);
	padding: 24rpx;
	box-sizing: border-box;
}

.trip-media-modal__panel,
.location-modal__panel {
	height: 100%;
	background: #f4f6fb;
	border-radius: 28rpx;
	overflow: hidden;
	display: flex;
	flex-direction: column;
}

.trip-media-modal__header,
.trip-media-modal__body {
	padding: 22rpx 24rpx;
	box-sizing: border-box;
}

.trip-media-modal__title {
	display: block;
	font-size: 30rpx;
	font-weight: 700;
	color: #172033;
}

.trip-media-modal__body {
	flex: 1;
}

.trip-media-modal__primary,
.trip-media-modal__ghost {
	min-height: 68rpx;
	padding: 0 22rpx;
	border-radius: 18rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 24rpx;
	font-weight: 600;
}

.trip-media-modal__primary {
	background: #2457f5;
	color: #fff;
}

.trip-media-modal__ghost {
	background: #eef3ff;
	color: #2457f5;
}
</style>


