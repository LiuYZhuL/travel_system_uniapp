<template>
	<view class="place-card" @click="handleClick">
		<view class="card-main">
			<view class="thumb-wrap" :class="{ placeholder: !coverUrl }">
				<image v-if="coverUrl" class="thumb-image" :src="coverUrl" mode="aspectFill"></image>
				<text v-else class="thumb-placeholder">P</text>
			</view>

			<view class="card-body">
				<view class="title-row">
					<text class="place-name">{{ displayPlaceName }}</text>
					<text class="place-duration">{{ displayDuration }}</text>
				</view>

				<text class="meta-line">{{ locationText }}</text>
				<text class="meta-line">{{ timeRangeText }}</text>

				<view v-if="hasMedia" class="stats-row">
					<view v-if="place.photoCount > 0" class="stat-pill">
						<text class="stat-label">照片</text>
						<text class="stat-value">{{ place.photoCount }}</text>
					</view>
					<view v-if="place.videoCount > 0" class="stat-pill">
						<text class="stat-label">视频</text>
						<text class="stat-value">{{ place.videoCount }}</text>
					</view>
				</view>

				<view v-if="tagList.length > 0" class="tag-row">
					<text v-for="(tag, index) in tagList" :key="`${tag}-${index}`" class="tag-chip">{{ tag }}</text>
				</view>
			</view>

			<view class="card-arrow">
				<text class="arrow-text">›</text>
			</view>
		</view>
	</view>
</template>

<script>
export default {
	name: 'PlaceCard',
	props: {
		place: {
			type: Object,
			required: true
		}
	},
	computed: {
		displayPlaceName() {
			return this.decodeDisplayText(this.place?.poiName || '未命名地点')
		},
		displayDuration() {
			return this.decodeDisplayText(this.place?.durationText || '短暂停留')
		},
		coverUrl() {
			return this.place?.coverMedia?.thumbnailUrl || this.place?.coverMedia?.url || this.place?.coverMedia?.objectKey || ''
		},
		hasMedia() {
			return (this.place?.photoCount || 0) > 0 || (this.place?.videoCount || 0) > 0
		},
		tagList() {
			if (!Array.isArray(this.place?.userTags)) return []
			return this.place.userTags.slice(0, 3)
		},
		locationText() {
			const parts = []
			if (this.place?.city) parts.push(this.place.city)
			if (this.place?.district && this.place.district !== this.place.city) {
				parts.push(this.place.district)
			}
			return parts.length > 0 ? this.decodeDisplayText(parts.join(' / ')) : '地点信息待补充'
		},
		timeRangeText() {
			const start = this.formatTime(this.place?.startTime)
			const end = this.formatTime(this.place?.endTime)
			if (start && end) return `${start} - ${end}`
			return start || end || '时间信息待补充'
		}
	},
	methods: {
		decodeDisplayText(value) {
			if (value === null || value === undefined) return ''
			return String(value)
				.replace(/&gt;|&gr;/gi, '>')
				.replace(/&lt;/gi, '<')
				.replace(/&amp;/gi, '&')
				.replace(/&quot;/gi, '"')
				.replace(/&#39;/gi, "'")
		},
		formatTime(timeStr) {
			if (!timeStr) return ''
			const date = new Date(timeStr)
			if (Number.isNaN(date.getTime())) return String(timeStr)
			const hours = `${date.getHours()}`.padStart(2, '0')
			const minutes = `${date.getMinutes()}`.padStart(2, '0')
			return `${hours}:${minutes}`
		},
		handleClick() {
			this.$emit('click', this.place)
		}
	}
}
</script>

<style>
.place-card {
	border-radius: 24rpx;
	background: linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, #fdfefe 100%);
	box-shadow: 0 14rpx 34rpx rgba(15, 23, 42, 0.08);
	overflow: hidden;
}

.card-main {
	display: flex;
	align-items: stretch;
	gap: 20rpx;
	padding: 22rpx;
}

.thumb-wrap {
	width: 152rpx;
	min-width: 152rpx;
	height: 152rpx;
	border-radius: 22rpx;
	overflow: hidden;
	background: #e9eefb;
	display: flex;
	align-items: center;
	justify-content: center;
}

.thumb-wrap.placeholder {
	background: linear-gradient(135deg, #dbe5ff 0%, #edf3ff 100%);
}

.thumb-image {
	width: 100%;
	height: 100%;
}

.thumb-placeholder {
	font-size: 48rpx;
	font-weight: 700;
	color: #3562f4;
}

.card-body {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	gap: 12rpx;
}

.title-row {
	display: flex;
	flex-direction: column;
	gap: 10rpx;
}

.place-name {
	font-size: 30rpx;
	line-height: 1.35;
	font-weight: 700;
	color: #172033;
}

.place-duration {
	align-self: flex-start;
	padding: 8rpx 14rpx;
	border-radius: 999rpx;
	background: #dfe9ff;
	font-size: 22rpx;
	font-weight: 700;
	color: #173b9f;
}

.meta-line {
	font-size: 24rpx;
	line-height: 1.5;
	color: #334155;
}

.stats-row {
	display: flex;
	flex-wrap: wrap;
	gap: 12rpx;
}

.stat-pill {
	display: flex;
	align-items: center;
	gap: 8rpx;
	padding: 8rpx 14rpx;
	border-radius: 999rpx;
	background: #e3ebff;
}

.stat-label {
	font-size: 22rpx;
	color: #334155;
}

.stat-value {
	font-size: 22rpx;
	font-weight: 700;
	color: #102542;
}

.tag-row {
	display: flex;
	flex-wrap: wrap;
	gap: 10rpx;
}

.tag-chip {
	padding: 6rpx 14rpx;
	border-radius: 999rpx;
	background: #fff3e6;
	font-size: 22rpx;
	color: #b86600;
}

.card-arrow {
	display: flex;
	align-items: center;
	justify-content: center;
	min-width: 52rpx;
}

.arrow-text {
	font-size: 22rpx;
	font-weight: 700;
	color: #2457f5;
}
</style>
