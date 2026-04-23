<template>
	<view class="container">
		<scroll-view scroll-y class="report-scroll">
			<view class="report-header" v-if="report">
				<text class="report-title">{{report.overview?.title || '旅行报告'}}</text>
				<text class="report-date">{{report.overview?.startTime}}</text>
			</view>
			
			<view class="overview-section" v-if="report?.overview">
				<view class="section-title">
					<text class="title-icon">📊</text>
					<text class="title-text">行程概览</text>
				</view>
				<view class="overview-grid">
					<view class="overview-item">
						<text class="item-value">{{report.overview.distanceText}}</text>
						<text class="item-label">总距离</text>
					</view>
					<view class="overview-item">
						<text class="item-value">{{report.overview.durationText}}</text>
						<text class="item-label">总时长</text>
					</view>
					<view class="overview-item">
						<text class="item-value">{{report.statistics?.placeCount || 0}}</text>
						<text class="item-label">地点数</text>
					</view>
					<view class="overview-item">
						<text class="item-value">{{report.statistics?.photoCount || 0}}</text>
						<text class="item-label">照片数</text>
					</view>
				</view>
			</view>
			
			<view class="places-section" v-if="report?.places?.length > 0">
				<view class="section-title">
					<text class="title-icon">📍</text>
					<text class="title-text">游览地点</text>
				</view>
				<view class="places-list">
					<view class="place-item" v-for="(place, index) in report.places" :key="index">
						<view class="place-index">
							<text>{{index + 1}}</text>
						</view>
						<view class="place-info">
							<text class="place-name">{{place.name}}</text>
							<text class="place-city" v-if="place.city">{{place.city}}</text>
						</view>
						<view class="place-stats">
							<text class="stat-item" v-if="place.durationText">{{place.durationText}}</text>
							<text class="stat-item" v-if="place.photoCount">📷 {{place.photoCount}}</text>
						</view>
					</view>
				</view>
			</view>
			
			<view class="ai-summary-section" v-if="report?.aiSummary">
				<view class="section-title">
					<text class="title-icon">✨</text>
					<text class="title-text">AI 总结</text>
				</view>
				<view class="ai-content">
					<text class="ai-overview">{{report.aiSummary.overview}}</text>
					<view class="ai-highlights" v-if="report.aiSummary.highlights?.length > 0">
						<text class="highlights-title">亮点</text>
						<view class="highlight-item" v-for="(item, index) in report.aiSummary.highlights" :key="index">
							<text class="highlight-bullet">•</text>
							<text class="highlight-text">{{item}}</text>
						</view>
					</view>
					<view class="ai-moment" v-if="report.aiSummary.bestMoment">
						<text class="moment-label">最佳时刻</text>
						<text class="moment-text">{{report.aiSummary.bestMoment}}</text>
					</view>
				</view>
			</view>
			
			<view class="story-section" v-if="report?.storyBlocks?.length > 0">
				<view class="section-title">
					<text class="title-icon">📖</text>
					<text class="title-text">旅行故事</text>
				</view>
				<view class="story-timeline">
					<view class="story-block" v-for="(block, index) in report.storyBlocks" :key="index">
						<view class="block-time" v-if="block.sortTime">
							<text>{{formatTime(block.sortTime)}}</text>
						</view>
						<view class="block-content">
							<image 
								v-if="block.coverUrl" 
								class="block-cover" 
								:src="block.coverUrl" 
								mode="aspectFill"
							></image>
							<text class="block-title" v-if="block.title">{{block.title}}</text>
							<text class="block-text" v-if="block.textContent">{{block.textContent}}</text>
						</view>
					</view>
				</view>
			</view>
			
			<view class="statistics-section" v-if="report?.statistics">
				<view class="section-title">
					<text class="title-icon">📈</text>
					<text class="title-text">统计数据</text>
				</view>
				<view class="stats-grid">
					<view class="stat-card">
						<text class="stat-value">{{report.statistics.totalDistance || 0}}</text>
						<text class="stat-label">总距离(米)</text>
					</view>
					<view class="stat-card">
						<text class="stat-value">{{formatDuration(report.statistics.totalDuration)}}</text>
						<text class="stat-label">总时长</text>
					</view>
					<view class="stat-card">
						<text class="stat-value">{{report.statistics.photoCount || 0}}</text>
						<text class="stat-label">照片</text>
					</view>
					<view class="stat-card">
						<text class="stat-value">{{report.statistics.videoCount || 0}}</text>
						<text class="stat-label">视频</text>
					</view>
					<view class="stat-card">
						<text class="stat-value">{{report.statistics.noteCount || 0}}</text>
						<text class="stat-label">笔记</text>
					</view>
					<view class="stat-card">
						<text class="stat-value">{{report.statistics.placeCount || 0}}</text>
						<text class="stat-label">地点</text>
					</view>
				</view>
			</view>
			
			<view class="empty-state" v-if="!loading && !report">
				<text class="empty-icon">📋</text>
				<text class="empty-text">暂无报告数据</text>
			</view>
			
			<view class="loading-state" v-if="loading">
				<text class="loading-text">加载中...</text>
			</view>
		</scroll-view>
		
		<view class="action-bar">
			<view class="action-btn share" @click="handleShare">
				<text class="btn-icon">📤</text>
				<text class="btn-text">分享</text>
			</view>
			<view class="action-btn export" @click="handleExport">
				<text class="btn-icon">📄</text>
				<text class="btn-text">导出PDF</text>
			</view>
		</view>
	</view>
</template>

<script>
import { reportApi } from '../../api/index.js';

export default {
	data() {
		return {
			tripId: '',
			report: null,
			loading: false
		}
	},
	onLoad(options) {
		this.tripId = options.tripId;
		this.loadReport();
	},
	methods: {
		async loadReport() {
			this.loading = true;
			try {
				this.report = await reportApi.getTripReport(this.tripId);
			} catch (error) {
				console.error('加载报告失败:', error);
				uni.showToast({ title: '加载报告失败', icon: 'none' });
			} finally {
				this.loading = false;
			}
		},
		
		formatTime(timeStr) {
			if (!timeStr) return '';
			const date = new Date(timeStr);
			const month = (date.getMonth() + 1).toString().padStart(2, '0');
			const day = date.getDate().toString().padStart(2, '0');
			const hour = date.getHours().toString().padStart(2, '0');
			const minute = date.getMinutes().toString().padStart(2, '0');
			return `${month}-${day} ${hour}:${minute}`;
		},
		
		formatDuration(seconds) {
			if (!seconds) return '0分钟';
			const hours = Math.floor(seconds / 3600);
			const minutes = Math.floor((seconds % 3600) / 60);
			if (hours > 0) {
				return `${hours}小时${minutes}分钟`;
			}
			return `${minutes}分钟`;
		},
		
		handleShare() {
			uni.showActionSheet({
				itemList: ['分享到微信', '分享到朋友圈', '保存图片'],
				success: (res) => {
					switch (res.tapIndex) {
						case 0:
							this.shareToWechat();
							break;
						case 1:
							this.shareToMoments();
							break;
						case 2:
							this.saveAsImage();
							break;
					}
				}
			});
		},
		
		shareToWechat() {
			uni.showToast({ title: '分享功能开发中', icon: 'none' });
		},
		
		shareToMoments() {
			uni.showToast({ title: '分享功能开发中', icon: 'none' });
		},
		
		saveAsImage() {
			uni.showToast({ title: '保存图片功能开发中', icon: 'none' });
		},
		
		async handleExport() {
			uni.showLoading({ title: '导出中...' });
			try {
				const result = await reportApi.exportReport(this.tripId);
				uni.hideLoading();
				uni.showToast({ title: '导出成功', icon: 'success' });
			} catch (error) {
				uni.hideLoading();
				console.error('导出失败:', error);
				uni.showToast({ title: '导出失败', icon: 'none' });
			}
		}
	}
}
</script>

<style>
page {
	background: linear-gradient(180deg, #f4f6fb 0%, #eef2ff 100%);
	min-height: 100vh;
}

.container {
	display: flex;
	flex-direction: column;
	min-height: 100vh;
	background: linear-gradient(180deg, #f4f6fb 0%, #eef2ff 100%);
}

.report-scroll {
	flex: 1;
	padding: 24rpx 24rpx 160rpx;
	box-sizing: border-box;
}

.report-header {
	padding: 36rpx 32rpx;
	border-radius: 30rpx;
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
	box-shadow: 0 18rpx 40rpx rgba(36, 87, 245, 0.16);
	margin-bottom: 24rpx;
}

.report-title {
	font-size: 40rpx;
	color: #fff;
	font-weight: 700;
	display: block;
	margin-bottom: 16rpx;
	text-align: center;
}

.report-date {
	font-size: 26rpx;
	color: rgba(255, 255, 255, 0.82);
	display: block;
	text-align: center;
}

.overview-section,
.places-section,
.ai-summary-section,
.story-section,
.statistics-section {
	background: rgba(255, 255, 255, 0.96);
	border-radius: 30rpx;
	padding: 30rpx 28rpx;
	margin-bottom: 24rpx;
	box-sizing: border-box;
	overflow: hidden;
	box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
}

.section-title {
	display: flex;
	align-items: center;
	margin-bottom: 22rpx;
}

.title-icon {
	font-size: 32rpx;
	margin-right: 12rpx;
}

.title-text {
	font-size: 30rpx;
	color: #172033;
	font-weight: 700;
}

.overview-grid {
	display: flex;
	flex-wrap: wrap;
	gap: 14rpx;
}

.overview-item {
	width: calc(50% - 8rpx);
	background: #f7f9ff;
	border-radius: 24rpx;
	padding: 26rpx 20rpx;
	text-align: center;
	box-sizing: border-box;
}

.item-value {
	font-size: 36rpx;
	color: #2457f5;
	font-weight: 700;
	display: block;
	margin-bottom: 8rpx;
}

.item-label {
	font-size: 24rpx;
	color: #98a2b3;
}

.places-list {
	display: flex;
	flex-direction: column;
	gap: 16rpx;
}

.place-item {
	display: flex;
	align-items: center;
	padding: 22rpx;
	background: #f7f9ff;
	border-radius: 22rpx;
}

.place-index {
	width: 48rpx;
	height: 48rpx;
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
	border-radius: 50%;
	display: flex;
	align-items: center;
	justify-content: center;
	margin-right: 16rpx;
	flex-shrink: 0;
}

.place-index text {
	font-size: 24rpx;
	color: #fff;
	font-weight: 700;
}

.place-info {
	flex: 1;
	overflow: hidden;
}

.place-name {
	font-size: 28rpx;
	color: #172033;
	display: block;
	margin-bottom: 4rpx;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.place-city {
	font-size: 22rpx;
	color: #98a2b3;
}

.place-stats {
	display: flex;
	gap: 16rpx;
	flex-shrink: 0;
}

.stat-item {
	font-size: 22rpx;
	color: #667085;
}

.ai-content {
	padding: 24rpx;
	background: #f7f9ff;
	border-radius: 24rpx;
}

.ai-overview {
	font-size: 28rpx;
	color: #172033;
	line-height: 1.8;
	display: block;
	margin-bottom: 24rpx;
}

.highlights-title {
	font-size: 26rpx;
	color: #2457f5;
	font-weight: 700;
	display: block;
	margin-bottom: 16rpx;
}

.highlight-item {
	display: flex;
	margin-bottom: 12rpx;
}

.highlight-bullet {
	font-size: 28rpx;
	color: #2457f5;
	margin-right: 12rpx;
}

.highlight-text {
	font-size: 26rpx;
	color: #667085;
	flex: 1;
	line-height: 1.7;
}

.moment-label {
	font-size: 26rpx;
	color: #2457f5;
	font-weight: 700;
	display: block;
	margin-bottom: 12rpx;
	margin-top: 24rpx;
}

.moment-text {
	font-size: 26rpx;
	color: #667085;
	line-height: 1.6;
}

.story-timeline {
	display: flex;
	flex-direction: column;
	gap: 20rpx;
}

.story-block {
	padding: 22rpx;
	background: #f7f9ff;
	border-radius: 22rpx;
}

.block-time {
	margin-bottom: 12rpx;
}

.block-time text {
	font-size: 22rpx;
	color: #98a2b3;
}

.block-content {
	display: flex;
	flex-direction: column;
	gap: 12rpx;
}

.block-cover {
	width: 100%;
	height: 300rpx;
	border-radius: 18rpx;
}

.block-title {
	font-size: 28rpx;
	color: #172033;
	font-weight: 700;
}

.block-text {
	font-size: 26rpx;
	color: #667085;
	line-height: 1.6;
}

.stats-grid {
	display: flex;
	flex-wrap: wrap;
	gap: 14rpx;
}

.stat-card {
	width: calc(33.33% - 8rpx);
	background: #f7f9ff;
	border-radius: 22rpx;
	padding: 22rpx 16rpx;
	text-align: center;
	box-sizing: border-box;
}

.stat-value {
	font-size: 32rpx;
	color: #2457f5;
	font-weight: 700;
	display: block;
	margin-bottom: 8rpx;
}

.stat-label {
	font-size: 22rpx;
	color: #98a2b3;
}

.empty-state,
.loading-state {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: 120rpx 0;
}

.empty-icon {
	font-size: 80rpx;
	margin-bottom: 20rpx;
}

.empty-text,
.loading-text {
	font-size: 28rpx;
	color: #667085;
}

.action-bar {
	display: flex;
	gap: 20rpx;
	padding: 20rpx 20rpx calc(20rpx + env(safe-area-inset-bottom));
	background: rgba(244, 246, 251, 0.94);
	backdrop-filter: blur(8rpx);
}

.action-btn {
	flex: 1;
	display: flex;
	align-items: center;
	justify-content: center;
	min-height: 96rpx;
	padding: 0 28rpx;
	border-radius: 28rpx;
}

.action-btn.share {
	background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
	box-shadow: 0 18rpx 32rpx rgba(36, 87, 245, 0.2);
}

.action-btn.export {
	background: rgba(255, 255, 255, 0.94);
	border: 2rpx solid #dbe4ff;
}

.btn-icon {
	font-size: 34rpx;
	margin-right: 14rpx;
}

.btn-text {
	font-size: 30rpx;
	font-weight: 700;
}

.action-btn.share .btn-text {
	color: #fff;
	font-weight: 700;
}

.action-btn.export .btn-text {
	color: #2457f5;
}
</style>
