<template>
	<view class="container">
		<view class="form-card">
			<view class="form-item">
				<text class="form-label">行程名称</text>
				<input
					class="form-input"
					v-model="tripForm.title"
					placeholder="给这次旅行起个名字吧"
					maxlength="50"
				/>
				<text class="char-count">{{tripForm.title.length}}/50</text>
			</view>

			<view class="form-item">
				<text class="form-label">隐私模式</text>
				<view class="privacy-options">
					<view
						class="privacy-option"
						:class="{ active: tripForm.privacyMode === 'PUBLIC' }"
						@click="tripForm.privacyMode = 'PUBLIC'"
					>
						<text class="option-icon">🌍</text>
						<text class="option-text">公开</text>
					</view>
					<view
						class="privacy-option"
						:class="{ active: tripForm.privacyMode === 'MASKED' }"
						@click="tripForm.privacyMode = 'MASKED'"
					>
						<text class="option-icon">🎭</text>
						<text class="option-text">模糊</text>
					</view>
					<view
						class="privacy-option"
						:class="{ active: tripForm.privacyMode === 'PRIVATE' }"
						@click="tripForm.privacyMode = 'PRIVATE'"
					>
						<text class="option-icon">🔒</text>
						<text class="option-text">私密</text>
					</view>
				</view>
				<text class="form-hint">
					{{ privacyModeHint }}
				</text>
			</view>

			<view class="form-item">
				<text class="form-label">出发时间</text>
				<picker
					mode="multiSelector"
					:value="dateTimePickerValue"
					:range="dateTimeRange"
					@change="onDateTimeChange"
					@columnchange="onColumnChange"
				>
					<view class="picker-display">
						<text class="picker-value">{{ displayStartTime }}</text>
						<text class="picker-arrow">选择</text>
					</view>
				</picker>
				<view class="time-actions">
					<text class="time-action" @click="setCurrentTime">使用当前时间</text>
				</view>
			</view>
		</view>

		<view class="tips-card">
			<view class="tips-header">
				<text class="tips-icon">💡</text>
				<text class="tips-title">创建行程小贴士</text>
			</view>
			<view class="tips-content">
				<text class="tips-item">1. 行程创建后会自动开始记录轨迹，你可以随时暂停或恢复。</text>
				<text class="tips-item">2. 出发时间可以稍后修改，也可以直接使用当前时间。</text>
				<text class="tips-item">3. 隐私模式控制行程的可见范围，公开模式适合分享，私密模式仅自己可见。</text>
			</view>
		</view>

		<view class="action-section">
			<button class="create-btn" :disabled="!canCreate" @click="handleCreate">
				{{ creating ? '创建中...' : '开始行程' }}
			</button>
		</view>

		<view class="modal-mask" v-if="showActiveTripModal" @click.stop>
			<view class="modal-content">
				<view class="modal-header">
					<text class="modal-title">已有进行中的行程</text>
				</view>
				<view class="modal-body">
					<view class="active-trip-info" v-if="existingActiveTrip">
						<text class="trip-title-label">当前行程：</text>
						<text class="trip-title-value">{{ existingActiveTrip.title || '未命名行程' }}</text>
						<text class="trip-time-label">开始时间：</text>
						<text class="trip-time-value">{{ formatTime(existingActiveTrip.startTime) }}</text>
					</view>
					<text class="modal-hint">同一时间只能有一个进行中的行程，请先处理当前行程。</text>
				</view>
				<view class="modal-actions">
					<view class="modal-btn secondary" @click="goToActiveTrip">查看当前行程</view>
					<view class="modal-btn primary" @click="finishAndCreate">结束并创建新行程</view>
				</view>
				<view class="modal-close" @click="showActiveTripModal = false">取消</view>
			</view>
		</view>
	</view>
</template>

<script>
	import { tripApi } from '../../api/index.js';
	import tripManager from '../../utils/tripManager.js';
	import locationTracker from '../../utils/locationTracker.js';

	export default {
		data() {
			return {
				tripForm: { title: '', privacyMode: 'PUBLIC', startTime: '' },
				creating: false,
				dateTimePickerValue: [0, 0, 0, 0, 0],
				dateTimeRange: [[], [], [], [], []],
				selectedDate: null,
				showActiveTripModal: false,
				existingActiveTrip: null
			}
		},
		computed: {
			canCreate() { return this.tripForm.title.trim().length > 0 && !this.creating; },
			privacyModeHint() {
				const hints = {
					'PUBLIC': '公开模式：行程内容对所有人可见，适合分享旅行经历',
					'MASKED': '模糊模式：会弱化地点等敏感细节，适合部分公开',
					'PRIVATE': '私密模式：仅自己可见，适合私人旅行记录'
				};
				return hints[this.tripForm.privacyMode];
			},
			displayStartTime() { return this.tripForm.startTime || '请选择出发时间'; }
		},
		onLoad() { this.initDateTimePicker(); },
		methods: {
			initDateTimePicker() {
				const now = new Date();
				const year = now.getFullYear();
				const month = now.getMonth();
				const day = now.getDate();
				const hour = now.getHours();
				const minute = now.getMinutes();
				const years = []; for (let i = year - 1; i <= year + 1; i++) years.push(i + '年');
				const months = []; for (let i = 1; i <= 12; i++) months.push(i + '月');
				const days = []; const daysInMonth = new Date(year, month + 1, 0).getDate(); for (let i = 1; i <= daysInMonth; i++) days.push(i + '日');
				const hours = []; for (let i = 0; i < 24; i++) hours.push((i < 10 ? '0' + i : i) + '时');
				const minutes = []; for (let i = 0; i < 60; i++) minutes.push((i < 10 ? '0' + i : i) + '分');
				this.dateTimeRange = [years, months, days, hours, minutes];
				this.dateTimePickerValue = [1, month, day - 1, hour, minute];
				this.selectedDate = new Date(year, month, day, hour, minute);
			},
			onColumnChange(e) {
				const column = e.detail.column; const value = e.detail.value;
				if (column === 0 || column === 1) {
					const yearIndex = column === 0 ? value : this.dateTimePickerValue[0];
					const monthIndex = column === 1 ? value : this.dateTimePickerValue[1];
					const year = parseInt(this.dateTimeRange[0][yearIndex]);
					const month = parseInt(this.dateTimeRange[1][monthIndex]);
					const daysInMonth = new Date(year, month, 0).getDate();
					const days = []; for (let i = 1; i <= daysInMonth; i++) days.push(i + '日');
					this.$set(this.dateTimeRange, 2, days);
				}
			},
			onDateTimeChange(e) {
				const values = e.detail.value; this.dateTimePickerValue = values;
				const year = parseInt(this.dateTimeRange[0][values[0]]); const month = parseInt(this.dateTimeRange[1][values[1]]); const day = parseInt(this.dateTimeRange[2][values[2]]); const hour = parseInt(this.dateTimeRange[3][values[3]]); const minute = parseInt(this.dateTimeRange[4][values[4]]);
				this.selectedDate = new Date(year, month - 1, day, hour, minute);
				const pad = (n) => n < 10 ? '0' + n : n;
				this.tripForm.startTime = `${year}-${pad(month)}-${pad(day)} ${pad(hour)}:${pad(minute)}:00`;
			},
			setCurrentTime() {
				const now = new Date(); const pad = (n) => n < 10 ? '0' + n : n;
				this.tripForm.startTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:00`;
				this.dateTimePickerValue = [1, now.getMonth(), now.getDate() - 1, now.getHours(), now.getMinutes()];
				this.selectedDate = now;
			},
			formatTime(dateString) {
				if (!dateString) return '未知时间';
				const date = new Date(dateString);
				return date.toLocaleString('zh-CN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
			},
			async handleCreate() {
				if (!this.canCreate) return;
				try {
					const activeTrip = await tripApi.getActiveTrip().catch(() => null);
					if (activeTrip && activeTrip.tripId) {
						this.existingActiveTrip = activeTrip;
						this.showActiveTripModal = true;
						return;
					}
					await this.createTrip();
				} catch (error) {
					console.error('检查进行中行程失败，直接创建', error);
					await this.createTrip();
				}
			},
			goToActiveTrip() {
				if (this.existingActiveTrip && this.existingActiveTrip.tripId) {
					uni.redirectTo({ url: `/pages/trip-detail/trip-detail?id=${this.existingActiveTrip.tripId}` });
				}
			},
			async finishAndCreate() {
				if (!this.existingActiveTrip || !this.existingActiveTrip.tripId) return;
				uni.showLoading({ title: '处理中...' });
				try {
					await tripApi.finish(this.existingActiveTrip.tripId);
					await tripManager.syncWithBackend();
					this.showActiveTripModal = false;
					this.existingActiveTrip = null;
					await this.createTrip();
				} catch (error) {
					console.error('结束并创建新行程失败:', error);
					uni.showToast({ title: '结束并创建新行程失败', icon: 'none' });
				} finally {
					uni.hideLoading();
				}
			},
			async createTrip() {
				if (!this.canCreate) return;
				this.creating = true;
				try {
					const title = this.tripForm.title.trim();
					const privacyMode = this.tripForm.privacyMode;
					const startTime = this.tripForm.startTime || null;
					const result = await tripApi.create({ title, privacyMode, startTime });
					const activeTrip = await tripApi.getActiveTrip().catch(() => ({ tripId: result.tripId, title, status: 'ACTIVE', startTime }));
					tripManager.setActiveTrip(activeTrip || { tripId: result.tripId, title, status: 'ACTIVE', startTime });
					locationTracker.ensureTracking(result.tripId);
					uni.showToast({ title: '行程创建成功', icon: 'success' });
					setTimeout(() => {
						const query = [
							`id=${result.tripId}`,
							`title=${encodeURIComponent(title)}`,
							`privacyMode=${encodeURIComponent(privacyMode)}`,
							'status=ACTIVE',
							`startTime=${encodeURIComponent(startTime || '')}`
						].join('&');
						uni.redirectTo({ url: `/pages/trip-detail/trip-detail?${query}` });
					}, 800);
				} catch (error) {
					console.error('创建行程失败:', error);
					uni.showToast({ title: '创建行程失败', icon: 'none' });
				} finally {
					this.creating = false;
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

	.form-card,
	.tips-card {
		background: rgba(255, 255, 255, 0.96);
		border-radius: 30rpx;
		padding: 30rpx 28rpx;
		margin-bottom: 24rpx;
		box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
	}

	.form-item {
		margin-bottom: 40rpx;
	}

	.form-item:last-child {
		margin-bottom: 0;
	}

	.form-label {
		font-size: 30rpx;
		color: #172033;
		font-weight: 700;
		margin-bottom: 18rpx;
		display: block;
	}

	.form-input {
		width: 100%;
		height: 88rpx;
		border: none;
		border-radius: 22rpx;
		padding: 0 24rpx;
		font-size: 28rpx;
		box-sizing: border-box;
		background: #f5f7fb;
		color: #172033;
	}

	.char-count {
		font-size: 24rpx;
		color: #98a2b3;
		text-align: right;
		display: block;
		margin-top: 12rpx;
	}

	.privacy-options {
		display: flex;
		gap: 16rpx;
	}

	.privacy-option {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 30rpx 16rpx;
		border: 2rpx solid transparent;
		border-radius: 24rpx;
		background: #f7f9ff;
		transition: all 0.3s;
	}

	.privacy-option.active {
		border-color: rgba(36, 87, 245, 0.2);
		background: #eef3ff;
		box-shadow: 0 12rpx 28rpx rgba(36, 87, 245, 0.08);
	}

	.option-icon {
		font-size: 44rpx;
		margin-bottom: 12rpx;
	}

	.option-text {
		font-size: 24rpx;
		color: #667085;
		font-weight: 600;
	}

	.privacy-option.active .option-text {
		color: #2457f5;
	}

	.form-hint {
		font-size: 24rpx;
		color: #667085;
		margin-top: 16rpx;
		display: block;
		line-height: 1.7;
	}

	.picker-display {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 88rpx;
		border-radius: 22rpx;
		padding: 0 24rpx;
		background: #f5f7fb;
	}

	.picker-value {
		font-size: 28rpx;
		color: #172033;
	}

	.picker-arrow {
		font-size: 24rpx;
		color: #2457f5;
		font-weight: 600;
	}

	.time-actions {
		margin-top: 16rpx;
	}

	.time-action {
		min-height: 64rpx;
		padding: 0 22rpx;
		border-radius: 999rpx;
		background: #eef3ff;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		font-size: 24rpx;
		color: #2457f5;
		font-weight: 600;
	}

	.tips-header {
		display: flex;
		align-items: center;
		margin-bottom: 22rpx;
	}

	.tips-icon {
		font-size: 32rpx;
		margin-right: 12rpx;
	}

	.tips-title {
		font-size: 30rpx;
		color: #172033;
		font-weight: 700;
	}

	.tips-content {
		display: flex;
		flex-direction: column;
		gap: 16rpx;
	}

	.tips-item {
		font-size: 24rpx;
		color: #667085;
		line-height: 1.7;
	}

	.action-section {
		padding: 20rpx 0 calc(20rpx + env(safe-area-inset-bottom));
	}

	.create-btn {
		width: 100%;
		min-height: 96rpx;
		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
		border-radius: 28rpx;
		color: #fff;
		font-size: 32rpx;
		font-weight: 700;
		border: none;
		box-shadow: 0 18rpx 32rpx rgba(36, 87, 245, 0.22);
	}

	.create-btn[disabled] {
		background: #cbd5e1;
		box-shadow: none;
	}

	.modal-mask {
		position: fixed;
		inset: 0;
		background: rgba(15, 23, 42, 0.52);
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
		box-shadow: 0 24rpx 60rpx rgba(15, 23, 42, 0.18);
	}

	.modal-header {
		padding: 30rpx 32rpx 18rpx;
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
		background: #f7f9ff;
		border-radius: 22rpx;
		padding: 22rpx 24rpx;
		margin-bottom: 18rpx;
	}

	.trip-title-label, .trip-time-label {
		font-size: 22rpx;
		color: #98a2b3;
		display: block;
		margin-top: 12rpx;
	}

	.trip-title-value, .trip-time-value {
		font-size: 28rpx;
		color: #172033;
		font-weight: 600;
		display: block;
		margin-top: 6rpx;
	}

	.modal-hint {
		font-size: 24rpx;
		color: #667085;
		line-height: 1.7;
		text-align: center;
		display: block;
	}

	.modal-actions {
		display: flex;
		gap: 14rpx;
		padding: 0 32rpx 20rpx;
	}

	.modal-btn {
		flex: 1;
		padding: 24rpx 16rpx;
		text-align: center;
		font-size: 26rpx;
		font-weight: 600;
		border-radius: 20rpx;
	}

	.modal-btn.secondary {
		color: #667085;
		background: #f5f7fb;
	}

	.modal-btn.primary {
		color: #fff;
		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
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
