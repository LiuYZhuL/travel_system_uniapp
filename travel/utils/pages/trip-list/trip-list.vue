﻿﻿﻿﻿﻿<template>
	<view class="container">
		<view class="search-shell">
			<view class="search-bar">
				<view class="search-input">
					<text class="search-icon">🔍</text>
					<input type="text" v-model="searchKeyword" placeholder="搜索行程名称或描述" @input="handleSearch" />
				</view>
				<view class="filter-button" @click="showFilter = !showFilter">
					<text>筛选 ⌄</text>
				</view>
			</view>

			<view class="filter-panel" v-if="showFilter">
				<view class="filter-section">
					<text class="filter-label">行程状态</text>
					<view class="filter-options">
						<view class="filter-option" :class="{ active: selectedStatus === 'ALL' }" @click="selectedStatus = 'ALL'">全部</view>
						<view class="filter-option" :class="{ active: selectedStatus === 'ACTIVE' }" @click="selectedStatus = 'ACTIVE'">进行中</view>
						<view class="filter-option" :class="{ active: selectedStatus === 'PAUSED' }" @click="selectedStatus = 'PAUSED'">暂停中</view>
						<view class="filter-option" :class="{ active: selectedStatus === 'PROCESSING' }" @click="selectedStatus = 'PROCESSING'">处理中</view>
						<view class="filter-option" :class="{ active: selectedStatus === 'FINISHED' }" @click="selectedStatus = 'FINISHED'">已完成</view>
					</view>
				</view>
				<view class="filter-section">
					<text class="filter-label">时间区间</text>
					<view class="date-range">
						<view class="date-input">
							<text>开始日期</text>
							<picker mode="date" :value="startDate" @change="onStartDateChange">
								<view class="date-picker">{{ startDate || '请选择' }}</view>
							</picker>
						</view>
						<view class="date-input">
							<text>结束日期</text>
							<picker mode="date" :value="endDate" @change="onEndDateChange">
								<view class="date-picker">{{ endDate || '请选择' }}</view>
							</picker>
						</view>
					</view>
				</view>
				<view class="filter-section">
					<text class="filter-label">排序方式</text>
					<view class="sort-options">
						<view class="sort-option">
							<text>创建时间</text>
							<view class="sort-buttons">
								<view class="sort-button" :class="{ active: sortBy === 'createdAt' && sortOrder === 'ASC' }" @click="sortBy = 'createdAt'; sortOrder = 'ASC'">↑</view>
								<view class="sort-button" :class="{ active: sortBy === 'createdAt' && sortOrder === 'DESC' }" @click="sortBy = 'createdAt'; sortOrder = 'DESC'">↓</view>
							</view>
						</view>
						<view class="sort-option">
							<text>结束时间</text>
							<view class="sort-buttons">
								<view class="sort-button" :class="{ active: sortBy === 'endTime' && sortOrder === 'ASC' }" @click="sortBy = 'endTime'; sortOrder = 'ASC'">↑</view>
								<view class="sort-button" :class="{ active: sortBy === 'endTime' && sortOrder === 'DESC' }" @click="sortBy = 'endTime'; sortOrder = 'DESC'">↓</view>
							</view>
						</view>
					</view>
				</view>
				<view class="filter-actions">
					<button type="default" class="reset-button" @click="resetFilters">重置</button>
					<button type="primary" class="confirm-button" @click="confirmFilters">确定</button>
				</view>
			</view>
		</view>

		<view class="trip-list">
			<view v-if="activeTrip" class="trip-card active-trip" @click="viewTripDetail(activeTrip.tripId)">
				<view v-if="activeTrip.coverUrl" class="card-cover">
					<image class="cover-image" :src="activeTrip.coverUrl" mode="aspectFill"></image>
					<view class="cover-overlay active-overlay"></view>
				</view>
				<view v-else class="card-cover cover-placeholder active-placeholder"></view>
				<view class="card-body">
					<view class="card-header">
						<text class="trip-status active">进行中</text>
						<text class="trip-time">{{formatTime(activeTrip.startTime)}}</text>
					</view>
					<text class="trip-title">{{activeTrip.title}}</text>
					<text v-if="activeTrip.oneLineSummary" class="trip-summary">{{activeTrip.oneLineSummary}}</text>
					<scroll-view v-if="activeTrip.topPlaces && activeTrip.topPlaces.length > 0" scroll-x class="place-tags">
						<view class="place-tags-inner">
							<text v-for="place in activeTrip.topPlaces" :key="place.name" class="place-tag">📍 {{place.name}}</text>
						</view>
					</scroll-view>
					<view class="card-stats">
						<view class="stat-item"><text class="stat-icon">📏</text><text class="stat-text">{{activeTrip.distanceText || '0 km'}}</text></view>
						<view class="stat-item"><text class="stat-icon">⏱</text><text class="stat-text">{{formatDuration(activeTrip.durationSec || 0)}}</text></view>
						<view v-if="activeTrip.photoCount > 0" class="stat-item"><text class="stat-icon">📷</text><text class="stat-text">{{activeTrip.photoCount}}</text></view>
					</view>
				</view>
				<view class="card-actions">
					<view class="action-button primary" @click.stop="viewTripDetail(activeTrip.tripId)">查看详情</view>
					<view class="action-button secondary" @click.stop="pauseTrip(activeTrip.tripId)">暂停行程</view>
				</view>
			</view>

			<view v-for="trip in trips" :key="resolveTripId(trip)" class="trip-card" @click="viewTripDetail(resolveTripId(trip))">
				<view v-if="trip.coverUrl" class="card-cover">
					<image class="cover-image" :src="trip.coverUrl" mode="aspectFill"></image>
				</view>
				<view v-else class="card-cover cover-placeholder" :class="getStatusClass(trip.status) + '-placeholder'"></view>
				<view class="card-body">
					<view class="card-header">
						<text class="trip-status" :class="getStatusClass(trip.status)">{{getStatusText(trip.status)}}</text>
						<text class="trip-time">{{formatTime(trip.startTime)}}</text>
					</view>
					<text class="trip-title">{{trip.title}}</text>
					<text v-if="trip.oneLineSummary" class="trip-summary">{{trip.oneLineSummary}}</text>
					<scroll-view v-if="trip.topPlaces && trip.topPlaces.length > 0" scroll-x class="place-tags">
						<view class="place-tags-inner">
							<text v-for="place in trip.topPlaces" :key="place.name" class="place-tag">📍 {{place.name}}</text>
						</view>
					</scroll-view>
					<view class="card-stats">
						<view class="stat-item"><text class="stat-icon">📏</text><text class="stat-text">{{trip.distanceText || '0 km'}}</text></view>
						<view class="stat-item"><text class="stat-icon">⏱</text><text class="stat-text">{{formatDuration(trip.durationSec || 0)}}</text></view>
						<view v-if="trip.photoCount > 0" class="stat-item"><text class="stat-icon">📷</text><text class="stat-text">{{trip.photoCount}}</text></view>
					</view>
				</view>
				<view class="card-actions">
					<view v-if="trip.status === 'PAUSED'" class="action-button secondary" @click.stop="resumeTrip(resolveTripId(trip))">恢复行程</view>
					<view v-if="trip.status === 'ACTIVE'" class="action-button secondary" @click.stop="pauseTrip(resolveTripId(trip))">暂停行程</view>
					<view v-if="trip.status === 'ACTIVE' || trip.status === 'PAUSED'" class="action-button danger" @click.stop="finishTrip(resolveTripId(trip))">结束行程</view>
					<view v-if="trip.status === 'PROCESSING'" class="action-button processing-hint">处理中...</view>
				</view>
			</view>

			<view v-if="trips.length === 0 && !activeTrip" class="empty-state">
				<text class="empty-icon">📋</text>
				<text class="empty-text">暂无行程</text>
				<text class="empty-subtext">点击下方按钮创建新行程</text>
			</view>
		</view>

		<view v-if="(trips.length > 0 || activeTrip) && loadingMore" class="load-more-state">
			<text class="load-more-text">加载中...</text>
		</view>
		<view v-else-if="(trips.length > 0 || activeTrip) && !hasMore" class="load-more-state end">
			<text class="load-more-text">已经到底了</text>
		</view>

		<view class="create-button" @click="createNewTrip">
			<text class="create-icon">+</text>
		</view>

		<view class="modal-mask" v-if="showActiveTripModal" @click.stop>
			<view class="modal-content">
				<view class="modal-header"><text class="modal-title">已有进行中的行程</text></view>
				<view class="modal-body">
					<view class="active-trip-info" v-if="conflictActiveTrip">
						<text class="trip-title-label">当前行程：</text>
						<text class="trip-title-value">{{ conflictActiveTrip.title || '未命名行程' }}</text>
						<text class="trip-time-label">开始时间：</text>
						<text class="trip-time-value">{{ formatTime(conflictActiveTrip.startTime) }}</text>
					</view>
					<text class="modal-hint">同一时间只能有一个进行中的行程，请先处理当前行程</text>
				</view>
				<view class="modal-actions">
					<view class="modal-btn secondary" @click="goToActiveTrip">查看当前行程</view>
					<view class="modal-btn primary" @click="finishAndResume">结束并恢复</view>
				</view>
				<view class="modal-close" @click="closeModal">取消</view>
			</view>
		</view>
	</view>
</template>

<script>
	import { tripApi } from '../../api/index.js';
	import tripManager from '../../utils/tripManager.js';
	export default {
		data() {
			return {
				searchKeyword: '', selectedStatus: 'ALL', startDate: '', endDate: '', sortBy: 'createdAt', sortOrder: 'DESC',
				pageNo: 1, pageSize: 10, total: 0,
				trips: [], activeTrip: null, loading: false, loadingMore: false, hasMore: true, showFilter: false,
				showActiveTripModal: false, conflictActiveTrip: null, pendingResumeTripId: null
			};
		},
		onLoad() { this.getTripList(); },
		onShow() { this.getTripList(); },
		onReachBottom() { this.loadMoreTrips(); },
		methods: {
			async fetchTripList(targetPage = 1, options = {}) {
				const { reset = false } = options;
				if (reset) {
					this.loading = true;
					this.loadingMore = false;
				} else {
					if (this.loading || this.loadingMore || !this.hasMore) return;
					this.loadingMore = true;
				}
				try {
					const params = { pageNo: targetPage, pageSize: this.pageSize, keyword: this.searchKeyword.trim() || null, status: this.selectedStatus !== 'ALL' ? this.selectedStatus : null, startDate: this.startDate || null, endDate: this.endDate || null, sortBy: this.sortBy, sortOrder: this.sortOrder };
					const [response, activeTrip] = await Promise.all([tripApi.getList(params.pageNo, params.pageSize, params), tripApi.getActiveTrip().catch(() => null)]);
					this.activeTrip = activeTrip;
					if (activeTrip && activeTrip.tripId) tripManager.setActiveTrip(activeTrip);
					const incomingTrips = (response.list || []).filter(trip => !activeTrip || String(this.resolveTripId(trip)) !== String(activeTrip.tripId));
					this.trips = reset ? incomingTrips : this.mergeTrips(this.trips, incomingTrips);
					this.total = Number(response.total || 0);
					this.pageNo = targetPage;
					const totalPages = this.total > 0 ? Math.ceil(this.total / this.pageSize) : 0;
					this.hasMore = totalPages > 0 ? targetPage < totalPages : incomingTrips.length >= this.pageSize;
				} catch (error) {
					console.error('获取行程列表失败:', error);
					uni.showToast({ title: reset ? '获取行程列表失败' : '加载更多失败', icon: 'none' });
				} finally {
					this.loading = false;
					this.loadingMore = false;
				}
			},
			getTripList() {
				this.pageNo = 1;
				this.hasMore = true;
				return this.fetchTripList(1, { reset: true });
			},
			loadMoreTrips() {
				if (!this.hasMore || this.loading || this.loadingMore) return;
				return this.fetchTripList(this.pageNo + 1);
			},
			mergeTrips(currentTrips, nextTrips) {
				const tripMap = new Map();
				currentTrips.forEach(trip => {
					tripMap.set(String(this.resolveTripId(trip)), trip);
				});
				nextTrips.forEach(trip => {
					tripMap.set(String(this.resolveTripId(trip)), trip);
				});
				return Array.from(tripMap.values());
			},
			handleSearch() { this.getTripList(); },
			onStartDateChange(e) { this.startDate = e.detail.value; },
			onEndDateChange(e) { this.endDate = e.detail.value; },
			resetFilters() { this.selectedStatus = 'ALL'; this.startDate = ''; this.endDate = ''; this.sortBy = 'createdAt'; this.sortOrder = 'DESC'; this.showFilter = false; this.getTripList(); },
			confirmFilters() { this.showFilter = false; this.getTripList(); },
			formatTime(dateString) { if (!dateString) return '未知'; const date = new Date(dateString); return date.toLocaleString('zh-CN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); },
			formatDuration(seconds) { if (!seconds) return '0 分钟'; if (seconds < 60) return `${seconds} 秒`; if (seconds < 3600) return `${Math.floor(seconds / 60)} 分钟`; const hours = Math.floor(seconds / 3600); const minutes = Math.floor((seconds % 3600) / 60); return `${hours} 小时 ${minutes} 分钟`; },
			getStatusClass(status) {
				const normalizedStatus = typeof status === 'string' ? status.toUpperCase() : '';
				const statusMap = { 'ACTIVE': 'active', 'PAUSED': 'paused', 'PROCESSING': 'processing', 'FINISHED': 'finished' };
				return statusMap[normalizedStatus] || 'finished';
			},
			getStatusText(status) {
				const normalizedStatus = typeof status === 'string' ? status.toUpperCase() : '';
				const statusTextMap = { 'ACTIVE': '进行中', 'PAUSED': '暂停中', 'PROCESSING': '处理中', 'FINISHED': '已完成' };
				return statusTextMap[normalizedStatus] || '未知状态';
			},
			resolveTripId(trip) { return trip?.id || trip?.tripId || ''; },
			viewTripDetail(tripId) { uni.navigateTo({ url: `/pages/trip-detail/trip-detail?id=${tripId}` }); },
			async pauseTrip(tripId) { await tripApi.pause(tripId); await tripManager.syncWithBackend(); this.getTripList(); },
			async resumeTrip(tripId) {
				if (this.activeTrip && this.activeTrip.tripId && String(this.activeTrip.tripId) !== String(tripId)) {
					this.conflictActiveTrip = this.activeTrip;
					this.pendingResumeTripId = tripId;
					this.showActiveTripModal = true;
					return;
				}
				await this.doResume(tripId);
			},
			async doResume(tripId) { await tripApi.resume(tripId); await tripManager.syncWithBackend(); this.getTripList(); },
			async finishTrip(tripId) { await tripApi.finish(tripId); await tripManager.syncWithBackend(); this.getTripList(); },
			createNewTrip() { uni.navigateTo({ url: '/pages/trip-create/trip-create' }); },
			goToActiveTrip() { if (this.conflictActiveTrip && this.conflictActiveTrip.tripId) { uni.navigateTo({ url: `/pages/trip-detail/trip-detail?id=${this.conflictActiveTrip.tripId}` }); } this.closeModal(); },
			async finishAndResume() {
				if (!this.conflictActiveTrip || !this.conflictActiveTrip.tripId || !this.pendingResumeTripId) return;
				uni.showLoading({ title: '处理中...' });
				try { await tripApi.finish(this.conflictActiveTrip.tripId); await this.doResume(this.pendingResumeTripId); this.closeModal(); }
				catch (error) { console.error('结束并恢复失败:', error); uni.showToast({ title: '操作失败', icon: 'none' }); }
				finally { uni.hideLoading(); }
			},
			closeModal() { this.showActiveTripModal = false; this.conflictActiveTrip = null; this.pendingResumeTripId = null; }
		}
	};
</script>

<style>
	.container {
		min-height: 100vh;
		background: linear-gradient(180deg, #f4f6fb 0%, #eef2ff 100%);
		padding-bottom: 160rpx;
	}

	.search-shell {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		z-index: 120;
		padding-top: env(safe-area-inset-top);
		background: linear-gradient(180deg, rgba(244, 246, 251, 0.94) 0%, rgba(238, 242, 255, 0.72) 100%);
		backdrop-filter: blur(12rpx);
	}

	.search-bar {
		display: flex;
		align-items: center;
		gap: 16rpx;
		padding: 24rpx 24rpx 0;
		box-sizing: border-box;
	}

	.search-input {
		flex: 1;
		display: flex;
		align-items: center;
		height: 76rpx;
		padding: 0 24rpx;
		border-radius: 24rpx;
		background: rgba(255, 255, 255, 0.94);
		box-shadow: 0 14rpx 30rpx rgba(31, 41, 55, 0.05);
	}

	.search-icon {
		font-size: 28rpx;
		margin-right: 12rpx;
		color: #98a2b3;
	}

	.search-input input {
		flex: 1;
		height: 76rpx;
		font-size: 26rpx;
		color: #172033;
	}

	.filter-button {
		min-height: 84rpx;
		padding: 0 30rpx;
		border-radius: 24rpx;
		background: rgba(255, 255, 255, 0.94);
		color: #2457f5;
		font-size: 26rpx;
		font-weight: 600;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 14rpx 30rpx rgba(31, 41, 55, 0.05);
	}

	.filter-panel {
		margin: 18rpx 24rpx 0;
		padding: 30rpx;
		border-radius: 30rpx;
		background: rgba(255, 255, 255, 0.76);
		border: 1rpx solid rgba(255, 255, 255, 0.72);
		backdrop-filter: blur(20rpx);
		box-shadow: 0 20rpx 44rpx rgba(31, 41, 55, 0.1);
		max-height: calc(100vh - 180rpx - env(safe-area-inset-top));
		overflow-y: auto;
	}

	.filter-section {
		margin-bottom: 30rpx;
	}

	.filter-section:last-child {
		margin-bottom: 0;
	}

	.filter-label {
		display: block;
		margin-bottom: 18rpx;
		font-size: 28rpx;
		font-weight: 700;
		color: #172033;
	}

	.filter-options {
		display: flex;
		flex-wrap: wrap;
		gap: 16rpx;
	}

	.filter-option {
		padding: 14rpx 24rpx;
		border-radius: 999rpx;
		background: #f5f7fb;
		color: #667085;
		font-size: 24rpx;
	}

	.filter-option.active {
		background: #eef3ff;
		color: #2457f5;
		font-weight: 600;
	}

	.date-range {
		display: flex;
		gap: 18rpx;
	}

	.date-input {
		flex: 1;
	}

	.date-input text {
		display: block;
		margin-bottom: 10rpx;
		font-size: 23rpx;
		color: #6b7280;
	}

	.date-picker {
		height: 72rpx;
		padding: 0 22rpx;
		border-radius: 20rpx;
		background: #f5f7fb;
		font-size: 24rpx;
		color: #172033;
		display: flex;
		align-items: center;
		box-sizing: border-box;
	}

	.sort-options {
		display: flex;
		flex-direction: column;
		gap: 18rpx;
	}

	.sort-option {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 20rpx 22rpx;
		border-radius: 22rpx;
		background: #f7f9ff;
	}

	.sort-option text {
		font-size: 25rpx;
		color: #172033;
		font-weight: 600;
	}

	.sort-buttons {
		display: flex;
		gap: 14rpx;
	}

	.sort-button {
		width: 72rpx;
		height: 72rpx;
		border-radius: 20rpx;
		background: #ffffff;
		color: #667085;
		font-size: 28rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: inset 0 0 0 2rpx #edf1f7;
	}

	.sort-button.active {
		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
		color: #fff;
		box-shadow: none;
	}

	.filter-actions {
		display: flex;
		gap: 16rpx;
		margin-top: 34rpx;
	}

	.reset-button,
	.confirm-button {
		flex: 1;
		height: 82rpx;
		line-height: 82rpx;
		border-radius: 999rpx;
		font-size: 28rpx;
		border: none;
	}

	.reset-button {
		background: #f5f7fb;
		color: #667085;
	}

	.confirm-button {
		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
		color: #fff;
	}

	.trip-list {
		padding: calc(128rpx + env(safe-area-inset-top)) 24rpx 0;
	}

	.trip-card {
		margin-bottom: 24rpx;
		border-radius: 30rpx;
		background: rgba(255, 255, 255, 0.96);
		box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
		overflow: hidden;
	}

	.trip-card.active-trip {
		box-shadow: 0 20rpx 44rpx rgba(36, 87, 245, 0.14);
		border: 2rpx solid rgba(36, 87, 245, 0.12);
	}

	.card-cover {
		width: 100%;
		height: 224rpx;
		position: relative;
	}

	.cover-image {
		width: 100%;
		height: 100%;
	}

	.cover-overlay {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, rgba(16, 37, 66, 0.02) 0%, rgba(16, 37, 66, 0.3) 100%);
	}

	.active-overlay {
		background: linear-gradient(180deg, rgba(36, 87, 245, 0.04) 0%, rgba(36, 87, 245, 0.34) 100%);
	}

	.cover-placeholder {
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.active-placeholder {
		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
	}

	.finished-placeholder {
		background: linear-gradient(135deg, #139c5a 0%, #5cc98a 100%);
	}

	.paused-placeholder {
		background: linear-gradient(135deg, #d97706 0%, #f59e0b 100%);
	}

	.processing-placeholder {
		background: linear-gradient(135deg, #2457f5 0%, #6ea8ff 100%);
	}

	.card-body {
		padding: 26rpx 28rpx 18rpx;
	}

	.card-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 14rpx;
		gap: 16rpx;
	}

	.trip-status {
		padding: 8rpx 18rpx;
		border-radius: 999rpx;
		font-size: 21rpx;
		font-weight: 700;
	}

	.trip-status.active {
		background: #eaf1ff;
		color: #2457f5;
	}

	.trip-status.paused {
		background: #fff4df;
		color: #b76a00;
	}

	.trip-status.finished {
		background: #e9f8ef;
		color: #15803d;
	}

	.trip-status.processing {
		background: #edf4ff;
		color: #2457f5;
		animation: pulse 1.5s ease-in-out infinite;
	}

	@keyframes pulse {
		0%, 100% { opacity: 1; }
		50% { opacity: 0.62; }
	}

	.trip-time {
		font-size: 21rpx;
		color: #98a2b3;
	}

	.trip-title {
		display: block;
		margin-bottom: 12rpx;
		font-size: 34rpx;
		font-weight: 700;
		color: #172033;
	}

	.trip-summary {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		overflow: hidden;
		margin-bottom: 14rpx;
		font-size: 24rpx;
		line-height: 1.7;
		color: #667085;
	}

	.place-tags {
		white-space: nowrap;
		margin-bottom: 16rpx;
	}

	.place-tags-inner {
		display: flex;
		gap: 12rpx;
	}

	.place-tag {
		display: inline-block;
		flex-shrink: 0;
		padding: 8rpx 18rpx;
		border-radius: 999rpx;
		background: #f4f7ff;
		color: #2457f5;
		font-size: 22rpx;
	}

	.card-stats {
		display: flex;
		flex-wrap: wrap;
		gap: 16rpx 24rpx;
	}

	.stat-item {
		display: flex;
		align-items: center;
		gap: 8rpx;
		padding: 10rpx 14rpx;
		border-radius: 18rpx;
		background: #f7f9fc;
	}

	.stat-icon {
		font-size: 22rpx;
	}

	.stat-text {
		font-size: 22rpx;
		color: #667085;
	}

	.card-actions {
		display: flex;
		gap: 14rpx;
		padding: 0 28rpx 28rpx;
	}

	.action-button {
		flex: 1;
		height: 68rpx;
		border-radius: 20rpx;
		font-size: 24rpx;
		font-weight: 600;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.action-button.primary {
		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
		color: #fff;
	}

	.action-button.secondary {
		background: #f5f7fb;
		color: #667085;
	}

	.action-button.danger {
		background: #fff1f1;
		color: #e34d59;
	}

	.action-button.processing-hint {
		background: #edf4ff;
		color: #2457f5;
		pointer-events: none;
	}

	.empty-state {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		margin-top: 120rpx;
		padding: 72rpx 40rpx;
		border-radius: 30rpx;
		background: rgba(255, 255, 255, 0.9);
		box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
	}

	.empty-icon {
		font-size: 92rpx;
		margin-bottom: 24rpx;
	}

	.empty-text {
		font-size: 32rpx;
		font-weight: 700;
		color: #172033;
		margin-bottom: 10rpx;
	}

	.empty-subtext {
		font-size: 24rpx;
		color: #98a2b3;
	}

	.load-more-state {
		margin: 4rpx 24rpx 0;
		padding: 18rpx 0 8rpx;
		display: flex;
		justify-content: center;
	}

	.load-more-state.end {
		padding-bottom: 12rpx;
	}

	.load-more-text {
		font-size: 24rpx;
		color: #98a2b3;
	}

	.create-button {
		position: fixed;
		right: 28rpx;
		bottom: calc(48rpx + env(safe-area-inset-bottom));
		width: 104rpx;
		height: 104rpx;
		border-radius: 50%;
		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 18rpx 32rpx rgba(36, 87, 245, 0.28);
		z-index: 99;
	}

	.create-icon {
		font-size: 58rpx;
		font-weight: 500;
		color: #fff;
	}

	.modal-mask {
		position: fixed;
		inset: 0;
		background: rgba(15, 23, 42, 0.5);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 32rpx;
		box-sizing: border-box;
		z-index: 999;
	}

	.modal-content {
		width: 100%;
		background: #fff;
		border-radius: 30rpx;
		overflow: hidden;
		box-shadow: 0 24rpx 60rpx rgba(15, 23, 42, 0.2);
	}

	.modal-header {
		padding: 30rpx 32rpx 20rpx;
		text-align: center;
	}

	.modal-title {
		font-size: 34rpx;
		font-weight: 700;
		color: #172033;
	}

	.modal-body {
		padding: 0 32rpx 28rpx;
	}

	.active-trip-info {
		padding: 22rpx 24rpx;
		border-radius: 22rpx;
		background: #f7f9ff;
		margin-bottom: 18rpx;
	}

	.trip-title-label,
	.trip-time-label {
		display: block;
		margin-top: 12rpx;
		font-size: 22rpx;
		color: #98a2b3;
	}

	.trip-title-value,
	.trip-time-value {
		display: block;
		margin-top: 6rpx;
		font-size: 28rpx;
		font-weight: 600;
		color: #172033;
	}

	.modal-hint {
		display: block;
		font-size: 24rpx;
		line-height: 1.7;
		color: #667085;
		text-align: center;
	}

	.modal-actions {
		display: flex;
		gap: 14rpx;
		padding: 0 32rpx 20rpx;
	}

	.modal-btn {
		flex: 1;
		padding: 24rpx 16rpx;
		border-radius: 20rpx;
		text-align: center;
		font-size: 26rpx;
		font-weight: 600;
	}

	.modal-btn.secondary {
		background: #f5f7fb;
		color: #667085;
	}

	.modal-btn.primary {
		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
		color: #fff;
	}

	.modal-close {
		min-height: 68rpx;
		margin: 0 28rpx 28rpx;
		border-radius: 20rpx;
		background: rgba(148, 163, 184, 0.12);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 24rpx;
		font-weight: 600;
		color: #98a2b3;
	}
</style>
