<template>
	<view class="note-card" @click="handleClick">
		<view class="note-header">
			<text class="note-title">{{note.title || '笔记'}}</text>
			<text class="note-time">{{formatTime(note.createdAt)}}</text>
		</view>
		
		<view class="note-content">
			<text class="note-text">{{note.content}}</text>
		</view>
		
		<view class="note-footer" v-if="note.location || note.privacyMode !== 'PUBLIC'">
			<view class="note-location" v-if="note.location">
				<text class="location-icon">📍</text>
				<text class="location-text">{{note.location.name || '已标注位置'}}</text>
			</view>
			<view class="note-privacy" v-if="note.privacyMode !== 'PUBLIC'">
				<text class="privacy-icon">{{note.privacyMode === 'PRIVATE' ? '🔒' : '🎭'}}</text>
			</view>
		</view>
	</view>
</template>

<script>
export default {
	name: 'NoteCard',
	props: {
		note: {
			type: Object,
			required: true
		}
	},
	methods: {
		formatTime(timeStr) {
			if (!timeStr) return '';
			const date = new Date(timeStr);
			if (isNaN(date.getTime())) return timeStr;
			const month = (date.getMonth() + 1).toString().padStart(2, '0');
			const day = date.getDate().toString().padStart(2, '0');
			const hours = date.getHours().toString().padStart(2, '0');
			const minutes = date.getMinutes().toString().padStart(2, '0');
			return `${month}-${day} ${hours}:${minutes}`;
		},
		handleClick() {
			this.$emit('click', this.note);
		}
	}
};
</script>

<style>
.note-card {
	background: #fff;
	border-radius: 16rpx;
	padding: 24rpx;
	margin-bottom: 20rpx;
	box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.08);
}

.note-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-bottom: 16rpx;
}

.note-title {
	font-size: 28rpx;
	font-weight: 600;
	color: #333;
	flex: 1;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.note-time {
	font-size: 22rpx;
	color: #999;
	margin-left: 16rpx;
}

.note-content {
	margin-bottom: 16rpx;
}

.note-text {
	font-size: 26rpx;
	color: #666;
	line-height: 1.6;
	display: -webkit-box;
	-webkit-box-orient: vertical;
	-webkit-line-clamp: 3;
	overflow: hidden;
}

.note-footer {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding-top: 12rpx;
	border-top: 1rpx solid #f0f0f0;
}

.note-location {
	display: flex;
	align-items: center;
}

.location-icon {
	font-size: 22rpx;
	margin-right: 8rpx;
}

.location-text {
	font-size: 22rpx;
	color: #007AFF;
}

.note-privacy {
	display: flex;
	align-items: center;
}

.privacy-icon {
	font-size: 22rpx;
}
</style>
