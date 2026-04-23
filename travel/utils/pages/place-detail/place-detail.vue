<template>
	<view class="container">
		<scroll-view scroll-y class="page-scroll">
			<view class="hero-card">
				<text class="hero-title">{{ isEdit ? '编辑地点' : '新建地点' }}</text>
				<text class="hero-subtitle">在此页面编辑地点信息，行程详情页保持简洁。</text>
			</view>

			<view class="form-card">
				<view class="form-item">
					<text class="form-label">地点名称</text>
					<input v-model="form.poiName" class="form-input" maxlength="60" placeholder="例如：酒店大堂、湖边观景点" />
				</view>

				<view class="form-item">
					<text class="form-label">备注</text>
					<textarea v-model="form.userNotes" class="form-textarea" maxlength="300" placeholder="为这个停留点添加简短备注"></textarea>
				</view>

				<view class="form-item">
					<text class="form-label">标签</text>
					<input v-model="tagInput" class="form-input" maxlength="80" placeholder="用逗号分隔多个标签" />
				</view>
			</view>

			<view class="form-card">
				<view class="section-row" @click="showLocationPicker = true">
					<view class="section-copy">
						<text class="section-title">位置</text>
						<text class="section-desc">{{ selectedLocationText }}</text>
					</view>
					<text class="section-arrow">编辑</text>
				</view>

				<view class="time-grid">
					<view class="time-cell">
						<text class="form-label">开始日期</text>
						<picker mode="date" :value="form.startDate" @change="handleDateChange('startDate', $event)">
							<view class="picker-field">{{ form.startDate || '请选择' }}</view>
						</picker>
					</view>
					<view class="time-cell">
						<text class="form-label">开始时间</text>
						<picker mode="time" :value="form.startTimeText" @change="handleDateChange('startTimeText', $event)">
							<view class="picker-field">{{ form.startTimeText || '请选择' }}</view>
						</picker>
					</view>
					<view class="time-cell">
						<text class="form-label">结束日期</text>
						<picker mode="date" :value="form.endDate" @change="handleDateChange('endDate', $event)">
							<view class="picker-field">{{ form.endDate || '请选择' }}</view>
						</picker>
					</view>
					<view class="time-cell">
						<text class="form-label">结束时间</text>
						<picker mode="time" :value="form.endTimeText" @change="handleDateChange('endTimeText', $event)">
							<view class="picker-field">{{ form.endTimeText || '请选择' }}</view>
						</picker>
					</view>
				</view>
			</view>

			<view class="form-card">
				<text class="form-label">隐私</text>
				<view class="privacy-row">
					<view
						v-for="item in privacyOptions"
						:key="item.value"
						class="privacy-pill"
						:class="{ active: form.privacyLevel === item.value }"
						@click="form.privacyLevel = item.value"
					>
						<text class="privacy-name">{{ item.label }}</text>
						<text class="privacy-note">{{ item.desc }}</text>
					</view>
				</view>
			</view>

			<view v-if="members.length > 0" class="form-card">
				<text class="form-label">关联内容</text>
				<view class="member-list">
					<view v-for="(member, index) in members" :key="`${member.memberType}-${member.memberId}-${index}`" class="member-item">
						<text class="member-type">{{ memberLabel(member.memberType) }}</text>
						<text class="member-meta">ID {{ member.memberId }}</text>
					</view>
				</view>
			</view>
		</scroll-view>

		<view class="bottom-bar">
			<view v-if="isEdit" class="bottom-btn ghost danger" @click="handleDelete">删除</view>
			<view class="bottom-btn ghost" @click="handleCancel">取消</view>
			<view class="bottom-btn primary" @click="handleSave">{{ saving ? '保存中...' : '保存地点' }}</view>
		</view>

		<location-picker
			v-if="showLocationPicker"
			:title="'选择地点'"
			:initial-location="locationPickerValue"
			@confirm="handleLocationConfirm"
			@cancel="showLocationPicker = false"
		/>
	</view>
</template>

<script>
import { placeApi } from '../../api/index.js'
import LocationPicker from '../../components/location-picker.vue'
import { pushTripDetailMutation } from '../../utils/tripDetailMutation.js'

export default {
	components: { LocationPicker },
	data() {
		return {
			tripId: '',
			placeId: '',
			isEdit: false,
			loading: false,
			saving: false,
			showLocationPicker: false,
			members: [],
			tagInput: '',
			form: {
				poiName: '',
				userNotes: '',
				privacyLevel: 'PUBLIC',
				startDate: '',
				startTimeText: '',
				endDate: '',
				endTimeText: '',
				lat: null,
				lng: null
			},
			privacyOptions: [
				{ value: 'PUBLIC', label: '公开', desc: '正常展示' },
				{ value: 'MASKED', label: '模糊', desc: '降低精度' },
				{ value: 'PRIVATE', label: '私密', desc: '仅自己可见' }
			]
		}
	},
	computed: {
		locationPickerValue() {
			if (this.form.lat == null || this.form.lng == null) return null
			return {
				lat: this.form.lat,
				lng: this.form.lng,
				name: this.form.poiName || '已选择地点'
			}
		},
		selectedLocationText() {
			if (this.form.lat == null || this.form.lng == null) {
				return '点击选择位置'
			}
			return `${this.formatCoord(this.form.lat)}, ${this.formatCoord(this.form.lng)}`
		}
	},
	onLoad(options) {
		this.tripId = options.tripId || ''
		this.placeId = options.placeId || ''
		this.isEdit = !!this.placeId
		if (this.isEdit) {
			this.loadPlaceDetail()
			return
		}
		const now = new Date()
		this.form.startDate = this.formatDate(now)
		this.form.endDate = this.formatDate(now)
		this.form.startTimeText = this.formatClock(now)
		this.form.endTimeText = this.formatClock(now)
	},
	methods: {
		memberLabel(type) {
			if (type === 'PHOTO') return '照片'
			if (type === 'VIDEO') return '视频'
			return '轨迹点'
		},
		async loadPlaceDetail() {
			this.loading = true
			try {
				const detail = await placeApi.getDetail(this.tripId, this.placeId)
				const place = detail?.place || {}
				this.members = Array.isArray(detail?.members) ? detail.members : []
				this.form.poiName = place.poiName || ''
				this.form.userNotes = place.userNotes || ''
				this.form.privacyLevel = place.privacyLevel || 'PUBLIC'
				this.tagInput = Array.isArray(place.userTags) ? place.userTags.join(',') : ''
				this.form.lat = place.centerPoint?.lat ?? null
				this.form.lng = place.centerPoint?.lng ?? null
				const start = place.startTime ? new Date(place.startTime) : new Date()
				const end = place.endTime ? new Date(place.endTime) : start
				this.form.startDate = this.formatDate(start)
				this.form.startTimeText = this.formatClock(start)
				this.form.endDate = this.formatDate(end)
				this.form.endTimeText = this.formatClock(end)
			} catch (error) {
				console.error('加载地点详情失败:', error)
				uni.showToast({ title: '加载失败', icon: 'none' })
			} finally {
				this.loading = false
			}
		},
		handleDateChange(field, event) {
			this.form[field] = event.detail.value
		},
		handleLocationConfirm(location) {
			if (!location) {
				this.form.lat = null
				this.form.lng = null
				this.showLocationPicker = false
				return
			}
			this.form.lat = location.lat
			this.form.lng = location.lng
			if (!this.form.poiName && location.name && location.name !== '当前位置') {
				this.form.poiName = location.name
			}
			this.showLocationPicker = false
		},
		async handleSave() {
			if (this.saving) return
			if (this.form.lat == null || this.form.lng == null) {
				uni.showToast({ title: '请先选择位置', icon: 'none' })
				return
			}
			const start = this.composeDateTime(this.form.startDate, this.form.startTimeText)
			const end = this.composeDateTime(this.form.endDate, this.form.endTimeText)
			if (!start || !end) {
				uni.showToast({ title: '请完善时间信息', icon: 'none' })
				return
			}
			if (end.getTime() < start.getTime()) {
				uni.showToast({ title: '结束时间早于开始时间', icon: 'none' })
				return
			}

			this.saving = true
			const payload = {
				poiName: this.form.poiName || undefined,
				userNotes: this.form.userNotes || '',
				userTags: this.normalizeTags(),
				privacyLevel: this.form.privacyLevel,
				lat: this.form.lat,
				lng: this.form.lng,
				coordType: 'GCJ02',
				startTime: this.formatDateTime(start),
				endTime: this.formatDateTime(end)
			}
			try {
				let result = null
				if (this.isEdit) {
					result = await placeApi.update(this.tripId, this.placeId, payload)
				} else {
					result = await placeApi.create(this.tripId, payload)
				}
				pushTripDetailMutation(this.tripId, {
					type: 'place-upsert',
					place: result?.place || null
				})
				uni.setStorageSync(this.getAiRefreshStorageKey(), 1)
				uni.showToast({ title: '保存成功', icon: 'success' })
				setTimeout(() => {
					uni.navigateBack()
				}, 500)
			} catch (error) {
				console.error('保存地点失败:', error)
				uni.showToast({ title: '保存失败', icon: 'none' })
			} finally {
				this.saving = false
			}
		},
		handleDelete() {
			uni.showModal({
				title: '删除地点',
				content: '此操作不可撤销，确认删除？',
				success: async ({ confirm }) => {
					if (!confirm) return
					try {
						await placeApi.delete(this.tripId, this.placeId)
						pushTripDetailMutation(this.tripId, {
							type: 'place-delete',
							placeId: this.placeId
						})
						uni.setStorageSync(this.getAiRefreshStorageKey(), 1)
						uni.showToast({ title: '已删除', icon: 'success' })
						setTimeout(() => {
							uni.navigateBack()
						}, 500)
					} catch (error) {
						console.error('删除地点失败:', error)
						uni.showToast({ title: '删除失败', icon: 'none' })
					}
				}
			})
		},
		handleCancel() {
			uni.navigateBack()
		},
		normalizeTags() {
			return this.tagInput
				.split(/[,;]/)
				.map(item => item.trim())
				.filter(Boolean)
		},
		getAiRefreshStorageKey() {
			return `trip_ai_refresh_hint_${this.tripId}`
		},
		formatCoord(value) {
			return Number(value).toFixed(6)
		},
		formatDate(date) {
			const year = date.getFullYear()
			const month = `${date.getMonth() + 1}`.padStart(2, '0')
			const day = `${date.getDate()}`.padStart(2, '0')
			return `${year}-${month}-${day}`
		},
		formatClock(date) {
			const hour = `${date.getHours()}`.padStart(2, '0')
			const minute = `${date.getMinutes()}`.padStart(2, '0')
			return `${hour}:${minute}`
		},
		formatDateTime(date) {
			return `${this.formatDate(date)} ${this.formatClock(date)}:00`
		},
		composeDateTime(dateText, timeText) {
			if (!dateText || !timeText) return null
			return new Date(`${dateText}T${timeText}:00`)
		}
	}
}
</script>

<style>
.container {
	min-height: 100vh;
	background: #f4f6fb;
	padding-bottom: 140rpx;
}

.page-scroll {
	height: 100vh;
	box-sizing: border-box;
	padding: 28rpx 24rpx 0;
}

.hero-card {
	padding: 30rpx 28rpx;
	border-radius: 28rpx;
	background: linear-gradient(135deg, #1f5eff 0%, #4f7dff 100%);
	color: #fff;
	margin-bottom: 24rpx;
}

.hero-title {
	display: block;
	font-size: 36rpx;
	font-weight: 700;
	margin-bottom: 12rpx;
}

.hero-subtitle {
	display: block;
	font-size: 24rpx;
	line-height: 1.6;
	opacity: 0.92;
}

.form-card {
	background: #fff;
	border-radius: 24rpx;
	padding: 26rpx 24rpx;
	margin-bottom: 22rpx;
	box-shadow: 0 8rpx 22rpx rgba(15, 23, 42, 0.05);
}

.form-item + .form-item {
	margin-top: 24rpx;
}

.form-label {
	display: block;
	font-size: 24rpx;
	font-weight: 600;
	color: #374151;
	margin-bottom: 14rpx;
}

.form-input,
.form-textarea,
.picker-field {
	width: 100%;
	min-height: 88rpx;
	padding: 0 22rpx;
	border-radius: 18rpx;
	background: #f6f8fc;
	font-size: 28rpx;
	color: #111827;
	box-sizing: border-box;
	display: flex;
	align-items: center;
}

.form-textarea {
	padding: 20rpx 22rpx;
	min-height: 220rpx;
}

.section-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 20rpx;
	padding: 18rpx 0 30rpx;
	min-height: 92rpx;
}

.section-copy {
	flex: 1;
	min-width: 0;
}

.section-title {
	display: block;
	font-size: 28rpx;
	font-weight: 600;
	color: #1f2937;
	margin-bottom: 8rpx;
}

.section-desc {
	display: block;
	font-size: 24rpx;
	line-height: 1.5;
	color: #6b7280;
	word-break: break-all;
}

.section-arrow {
	min-width: 84rpx;
	min-height: 64rpx;
	padding: 0 20rpx;
	border-radius: 18rpx;
	background: #eef3ff;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	font-size: 24rpx;
	font-weight: 600;
	color: #2457f5;
}

.time-grid {
	display: grid;
	grid-template-columns: repeat(2, 1fr);
	gap: 18rpx;
}

.time-cell {
	min-width: 0;
}

.privacy-row {
	display: flex;
	flex-direction: column;
	gap: 14rpx;
}

.privacy-pill {
	min-height: 112rpx;
	padding: 22rpx 24rpx;
	border-radius: 18rpx;
	background: #f6f8fc;
	border: 2rpx solid transparent;
	display: flex;
	flex-direction: column;
	justify-content: center;
}

.privacy-pill.active {
	background: #eef3ff;
	border-color: #2f62ff;
}

.privacy-name {
	display: block;
	font-size: 28rpx;
	font-weight: 600;
	color: #1f2937;
	margin-bottom: 6rpx;
}

.privacy-note {
	display: block;
	font-size: 22rpx;
	color: #6b7280;
}

.member-list {
	display: flex;
	flex-direction: column;
	gap: 12rpx;
}

.member-item {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 16rpx;
	padding: 18rpx 20rpx;
	border-radius: 16rpx;
	background: #f8fafc;
}

.member-type {
	font-size: 26rpx;
	color: #1f2937;
}

.member-meta {
	font-size: 22rpx;
	color: #6b7280;
}

.bottom-bar {
	position: fixed;
	left: 0;
	right: 0;
	bottom: 0;
	display: flex;
	gap: 14rpx;
	padding: 20rpx 20rpx calc(env(safe-area-inset-bottom) + 20rpx);
	background: rgba(244, 246, 251, 0.94);
	backdrop-filter: blur(8rpx);
	border-top: 1rpx solid #ebedf0;
}

.bottom-btn {
	flex: 1;
	min-height: 96rpx;
	border-radius: 28rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 28rpx;
	font-weight: 600;
}

.bottom-btn.primary {
	background: #2457f5;
	color: #fff;
}

.bottom-btn.ghost {
	background: #eef2f7;
	color: #425466;
}

.bottom-btn.danger {
	color: #c2410c;
	background: #fff1eb;
}
</style>
