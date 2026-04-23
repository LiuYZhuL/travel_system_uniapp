<template>
  <scroll-view scroll-y class="container">
    <view class="hero-card">
      <view class="profile-row">
        <view class="avatar-wrap" @click="changeAvatar">
          <image class="avatar" :src="avatarUrlWithTimestamp" mode="aspectFill"></image>
          <view class="avatar-corner-tag">更换</view>
          <view v-if="avatarUploading" class="avatar-loading-mask">上传中</view>
        </view>
        <view class="profile-copy">
          <text class="hero-eyebrow">账号设置</text>
          <text class="nickname">{{ userProfile?.nickname || '旅行者' }}</text>
          <text class="profile-id">ID: {{ userProfile?.id || userProfile?.userId || '-' }}</text>
          <view class="inline-link" @click="editNickname">修改昵称</view>
        </view>
      </view>
    </view>

    <view class="card">
      <view class="section-header">
        <view>
          <text class="section-title">默认隐私模式</text>
          <text class="section-subtitle">新建行程、笔记和媒体时优先使用</text>
        </view>
      </view>
      <view class="privacy-grid">
        <view
          v-for="item in privacyOptions"
          :key="item.value"
          class="privacy-item"
          :class="{ active: defaultPrivacyMode === item.value }"
          @click="updateDefaultPrivacy(item.value)"
        >
          <text class="privacy-name">{{ item.label }}</text>
          <text class="privacy-copy">{{ item.copy }}</text>
        </view>
      </view>
    </view>

    <view class="card">
      <view class="section-header">
        <view>
          <text class="section-title">当前行程分享范围</text>
          <text class="section-subtitle">{{ activeTrip?.title || activeTrip?.name || '当前没有进行中的行程' }}</text>
        </view>
      </view>
      <view v-if="activeTrip" class="privacy-grid">
        <view
          v-for="item in privacyOptions"
          :key="`trip-${item.value}`"
          class="privacy-item"
          :class="{ active: activeTripPrivacyMode === item.value }"
          @click="updateActiveTripPrivacy(item.value)"
        >
          <text class="privacy-name">{{ item.label }}</text>
          <text class="privacy-copy">{{ item.tripCopy }}</text>
        </view>
      </view>
      <view v-else class="empty-block">
        <text class="empty-title">暂无进行中的行程</text>
        <text class="empty-copy">开始一段新行程后，可以在这里快速调整它的分享范围。</text>
      </view>
    </view>

    <view class="card">
      <view class="section-header">
        <view>
          <text class="section-title">权限与采样</text>
          <text class="section-subtitle">定位授权会影响轨迹记录、地点识别和地图能力</text>
        </view>
        <text class="section-action" @click="openPermissionCenter">打开系统授权</text>
      </view>

      <view class="permission-list">
        <view class="permission-row">
          <view>
            <text class="row-title">位置权限</text>
            <text class="row-copy">用于轨迹记录、地图选点和地点识别</text>
          </view>
          <text class="row-state" :class="permissionState.location ? 'ready' : 'pending'">
            {{ permissionState.location ? '已开启' : '未开启' }}
          </text>
        </view>
        <view class="permission-row">
          <view>
            <text class="row-title">摄像头</text>
            <text class="row-copy">用于拍照或录制视频上传</text>
          </view>
          <text class="row-state" :class="permissionState.camera ? 'ready' : 'pending'">
            {{ permissionState.camera ? '已开启' : '未开启' }}
          </text>
        </view>
        <view class="permission-row">
          <view>
            <text class="row-title">后台定位</text>
            <text class="row-copy">用于行程进行中持续记录轨迹，微信里通常归在位置消息能力下</text>
          </view>
          <text class="row-state" :class="permissionState.backgroundLocation ? 'ready' : 'pending'">
            {{ permissionState.backgroundLocation ? '已开启' : '建议开启' }}
          </text>
        </view>
      </view>
      <text class="card-hint">微信系统授权页通常只会直接展示“位置消息”和“摄像头”。从相册选择媒体一般按调用选择器时处理，不会作为独立授权开关长期显示。</text>

      <view class="runtime-card">
        <view class="runtime-head">
          <text class="runtime-title">动态采样状态</text>
          <text class="runtime-badge">{{ adaptiveProfile.reasonLabel }}</text>
        </view>
        <view class="runtime-grid">
          <view class="runtime-item">
            <text class="runtime-label">采样周期</text>
            <text class="runtime-value">{{ adaptiveProfile.sampleIntervalSec }}s</text>
          </view>
          <view class="runtime-item">
            <text class="runtime-label">上传周期</text>
            <text class="runtime-value">{{ adaptiveProfile.flushIntervalSec }}s</text>
          </view>
          <view class="runtime-item">
            <text class="runtime-label">批量大小</text>
            <text class="runtime-value">{{ adaptiveProfile.maxBatchSize }}</text>
          </view>
          <view class="runtime-item">
            <text class="runtime-label">估计速度</text>
            <text class="runtime-value">{{ adaptiveProfile.speedMps }}m/s</text>
          </view>
          <view class="runtime-item">
            <text class="runtime-label">电量</text>
            <text class="runtime-value">{{ adaptiveProfile.batteryLevel }}%</text>
          </view>
          <view class="runtime-item">
            <text class="runtime-label">网络</text>
            <text class="runtime-value">{{ adaptiveProfile.networkTypeLabel }}</text>
          </view>
        </view>
      </view>

      <text class="card-hint">采样策略会结合移动速度、电量和网络情况动态调整，不再只按固定周期运行。</text>
    </view>

    <view class="logout-wrap">
      <button class="logout-btn" @click="logout">退出登录</button>
    </view>

    <view class="popup-mask" v-if="showNicknamePopup" @click="cancelNickname">
      <view class="popup-card" @click.stop>
        <text class="popup-title">修改昵称</text>
        <input
          class="popup-input"
          v-model="newNickname"
          placeholder="请输入新的昵称"
          maxlength="20"
          :focus="showNicknamePopup"
        />
        <view class="popup-actions">
          <view class="popup-btn ghost" @click="cancelNickname">取消</view>
          <view class="popup-btn" :class="nicknameSaving ? 'disabled' : ''" @click="confirmNickname">
            {{ nicknameSaving ? '保存中...' : '保存' }}
          </view>
        </view>
      </view>
    </view>
  </scroll-view>
</template>

<script>
import { userApi, authApi, tripApi } from '../../api/index.js'
import locationTracker from '../../utils/locationTracker.js'
import { getPermissionSnapshot, openPermissionSettings } from '../../utils/permissionManager.js'

function formatAdaptiveProfile(rawProfile = {}) {
  const reason = String(rawProfile.reason || 'BALANCED').toUpperCase()
  const networkType = String(rawProfile.networkType || 'unknown').toLowerCase()
  const reasonMap = {
    STATIONARY: '静止优先',
    WALKING: '步行优先',
    URBAN_MOBILITY: '通勤均衡',
    FAST_MOVING: '高速移动',
    BALANCED: '均衡模式'
  }
  const networkMap = {
    wifi: 'Wi-Fi',
    '5g': '5G',
    '4g': '4G',
    '3g': '3G',
    '2g': '2G',
    none: '无网络',
    unknown: '未知'
  }

  const reasonLabel = reason.split('_').map((item) => reasonMap[item] || item).join(' / ')
  return {
    sampleIntervalSec: Math.round(Number(rawProfile.sampleInterval || 0) / 1000) || 0,
    flushIntervalSec: Math.round(Number(rawProfile.flushInterval || 0) / 1000) || 0,
    maxBatchSize: Number(rawProfile.maxBatchSize || 0) || 0,
    speedMps: Number(rawProfile.speedMps || 0).toFixed(1),
    batteryLevel: Number(rawProfile.batteryLevel || 0) || 0,
    reasonLabel,
    networkTypeLabel: networkMap[networkType] || networkType.toUpperCase() || '未知'
  }
}

function resolveTripId(trip) {
  return trip?.tripId || trip?.id || trip?.trip_id || null
}

export default {
  data() {
    return {
      userProfile: null,
      defaultPrivacyMode: 'PRIVATE',
      activeTrip: null,
      activeTripPrivacyMode: 'PRIVATE',
      updatingDefault: false,
      updatingTripPrivacy: false,
      permissionState: {
        location: false,
        backgroundLocation: false,
        camera: false,
        albumWrite: false
      },
      adaptiveProfile: formatAdaptiveProfile(locationTracker.getAdaptiveProfile()),
      showNicknamePopup: false,
      newNickname: '',
      avatarTimestamp: Date.now(),
      avatarUploading: false,
      nicknameSaving: false,
      privacyOptions: [
        {
          value: 'PUBLIC',
          label: '公开',
          copy: '适合愿意完整分享旅途内容的场景。',
          tripCopy: '地图、地点、故事流和媒体都可用于分享预览。'
        },
        {
          value: 'MASKED',
          label: '模糊',
          copy: '会弱化地点与媒体等敏感细节。',
          tripCopy: '保留行程概览，但隐藏具体位置和部分细节。'
        },
        {
          value: 'PRIVATE',
          label: '私密',
          copy: '默认仅自己可见，不提供对外分享。',
          tripCopy: '彻底关闭这次行程的对外分享。'
        }
      ]
    }
  },
  computed: {
    avatarUrlWithTimestamp() {
      if (!this.userProfile?.avatarUrl) {
        return '/static/avatar.jpg'
      }
      const separator = this.userProfile.avatarUrl.includes('?') ? '&' : '?'
      return `${this.userProfile.avatarUrl}${separator}t=${this.avatarTimestamp}`
    }
  },
  onLoad() {
    this.loadPage()
  },
  onShow() {
    this.loadPage()
  },
  methods: {
    async loadPage() {
      try {
        await locationTracker.refreshRuntimeSignals('settings')
        const [profile, activeTrip, permissions] = await Promise.all([
          userApi.getProfile(),
          tripApi.getActiveTrip().catch(() => null),
          getPermissionSnapshot()
        ])
        this.userProfile = profile || null
        this.defaultPrivacyMode = profile?.defaultPrivacyMode || 'PRIVATE'
        this.activeTrip = activeTrip || null
        this.activeTripPrivacyMode = activeTrip
          ? (activeTrip.privacyMode || activeTrip.shareMode || 'PRIVATE')
          : 'PRIVATE'
        this.permissionState = permissions
        this.adaptiveProfile = formatAdaptiveProfile(locationTracker.getAdaptiveProfile())
      } catch (error) {
        console.error('加载设置页失败', error)
        uni.showToast({ title: '加载设置失败', icon: 'none' })
      }
    },
    changeAvatar() {
      if (this.avatarUploading) {
        return
      }
      uni.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
        success: (res) => {
          const filePath = res?.tempFilePaths?.[0]
          if (!filePath) {
            uni.showToast({ title: '未获取到图片', icon: 'none' })
            return
          }
          this.openCropper(filePath)
        },
        fail: (error) => {
          if (error?.errMsg && error.errMsg.includes('cancel')) {
            return
          }
          console.error('选择头像失败', error)
          uni.showToast({ title: '选择图片失败', icon: 'none' })
        }
      })
    },
    openCropper(filePath) {
      uni.navigateTo({
        url: `/pages/cropper/cropper?src=${encodeURIComponent(filePath)}`,
        events: {
          avatarCropped: (croppedPath) => {
            if (croppedPath) {
              this.uploadAvatar(croppedPath)
            }
          }
        }
      })
    },
    async uploadAvatar(filePath) {
      if (this.avatarUploading || !filePath) {
        return
      }
      this.avatarUploading = true
      uni.showLoading({ title: '上传中...' })
      try {
        const result = await userApi.uploadAvatar(filePath)
        const avatarUrl = result?.url || result?.avatarUrl
        if (!avatarUrl) {
          throw new Error('上传结果中缺少头像地址')
        }
        await userApi.updateAvatarUrl(avatarUrl)
        this.userProfile = { ...this.userProfile, avatarUrl }
        this.avatarTimestamp = Date.now()
        uni.showToast({ title: '头像已更新', icon: 'success' })
      } catch (error) {
        console.error('上传头像失败', error)
        uni.showToast({ title: '头像更新失败', icon: 'none' })
      } finally {
        uni.hideLoading()
        this.avatarUploading = false
      }
    },
    editNickname() {
      this.newNickname = this.userProfile?.nickname || ''
      this.showNicknamePopup = true
    },
    cancelNickname() {
      if (this.nicknameSaving) {
        return
      }
      this.showNicknamePopup = false
    },
    async confirmNickname() {
      const nextNickname = (this.newNickname || '').trim()
      if (!nextNickname) {
        uni.showToast({ title: '请输入昵称', icon: 'none' })
        return
      }
      if (this.nicknameSaving) {
        return
      }
      this.nicknameSaving = true
      try {
        await userApi.updateNickname(nextNickname)
        this.userProfile = { ...this.userProfile, nickname: nextNickname }
        this.showNicknamePopup = false
        uni.showToast({ title: '昵称已更新', icon: 'success' })
      } catch (error) {
        console.error('更新昵称失败', error)
        uni.showToast({ title: '昵称更新失败', icon: 'none' })
      } finally {
        this.nicknameSaving = false
      }
    },
    async updateDefaultPrivacy(mode) {
      if (this.updatingDefault || mode === this.defaultPrivacyMode) {
        return
      }
      this.updatingDefault = true
      try {
        await userApi.updatePrivacyMode(mode)
        this.defaultPrivacyMode = mode
        this.userProfile = { ...this.userProfile, defaultPrivacyMode: mode }
        uni.showToast({ title: '默认隐私已更新', icon: 'success' })
      } catch (error) {
        console.error('更新默认隐私失败', error)
        uni.showToast({ title: '更新失败', icon: 'none' })
      } finally {
        this.updatingDefault = false
      }
    },
    async updateActiveTripPrivacy(mode) {
      const tripId = resolveTripId(this.activeTrip)
      if (!tripId || this.updatingTripPrivacy || mode === this.activeTripPrivacyMode) {
        return
      }
      this.updatingTripPrivacy = true
      try {
        await tripApi.update(tripId, { privacyMode: mode })
        this.activeTripPrivacyMode = mode
        this.activeTrip = { ...this.activeTrip, privacyMode: mode }
        uni.showToast({ title: '行程隐私已更新', icon: 'success' })
      } catch (error) {
        console.error('更新行程隐私失败', error)
        uni.showToast({ title: '更新失败', icon: 'none' })
      } finally {
        this.updatingTripPrivacy = false
      }
    },
    async openPermissionCenter() {
      this.permissionState = await openPermissionSettings()
      this.adaptiveProfile = formatAdaptiveProfile(locationTracker.getAdaptiveProfile())
    },
    logout() {
      uni.showModal({
        title: '退出登录',
        content: '确认退出当前账号吗？',
        success: async ({ confirm }) => {
          if (!confirm) {
            return
          }
          try {
            await authApi.logout()
          } catch (error) {
            console.error('退出登录接口失败', error)
          }
          uni.removeStorageSync('token')
          uni.removeStorageSync('userId')
          uni.removeStorageSync('activeTripId')
          uni.reLaunch({ url: '/pages/login/login' })
        }
      })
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
.card {
  background: rgba(255, 255, 255, 0.96);
  border-radius: 30rpx;
  box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
  margin-bottom: 24rpx;
}

.hero-card {
  padding: 30rpx;
  background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
}

.profile-row {
  display: flex;
  align-items: center;
  gap: 22rpx;
}

.avatar-wrap {
  position: relative;
  flex-shrink: 0;
  width: 124rpx;
  height: 124rpx;
  border-radius: 50%;
  box-shadow: 0 16rpx 32rpx rgba(15, 23, 42, 0.18);
}

.avatar {
  width: 124rpx;
  height: 124rpx;
  border-radius: 50%;
  border: 4rpx solid rgba(255, 255, 255, 0.28);
  background: rgba(255, 255, 255, 0.18);
}

.avatar-loading-mask {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: rgba(16, 37, 66, 0.76);
  color: #fff;
  font-size: 24rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar-corner-tag {
  position: absolute;
  right: -10rpx;
  bottom: -6rpx;
  min-width: 52rpx;
  height: 36rpx;
  padding: 0 12rpx;
  border-radius: 999rpx;
  background: rgba(107, 114, 128, 0.42);
  color: rgba(255, 255, 255, 0.92);
  border: 2rpx solid rgba(255, 255, 255, 0.28);
  box-shadow: 0 6rpx 14rpx rgba(15, 23, 42, 0.12);
  backdrop-filter: blur(6rpx);
  font-size: 17rpx;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.profile-copy {
  flex: 1;
  min-width: 0;
}

.hero-eyebrow {
  display: block;
  font-size: 22rpx;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.82);
}

.nickname {
  display: block;
  margin-top: 8rpx;
  font-size: 38rpx;
  font-weight: 700;
  color: #fff;
  line-height: 1.3;
}

.profile-id {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.78);
}

.inline-link {
  min-height: 64rpx;
  margin-top: 14rpx;
  padding: 0 22rpx;
  border-radius: 20rpx;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 24rpx;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.card {
  padding: 28rpx;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 18rpx;
  margin-bottom: 20rpx;
}

.section-title {
  display: block;
  font-size: 30rpx;
  font-weight: 700;
  color: #172033;
}

.section-subtitle,
.card-hint,
.privacy-copy,
.row-copy,
.empty-copy {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.65;
  color: #667085;
}

.section-action {
  flex-shrink: 0;
  min-height: 64rpx;
  padding: 0 22rpx;
  border-radius: 999rpx;
  background: #eef3ff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  font-weight: 600;
  color: #2457f5;
}

.privacy-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16rpx;
}

.privacy-item {
  padding: 24rpx 20rpx;
  border-radius: 24rpx;
  border: 2rpx solid rgba(148, 163, 184, 0.22);
  background: #f8faff;
}

.privacy-item.active {
  border-color: #2457f5;
  background: #eef3ff;
  box-shadow: inset 0 0 0 2rpx rgba(36, 87, 245, 0.08);
}

.privacy-name,
.row-title,
.runtime-title,
.empty-title {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: #172033;
}

.empty-block {
  padding: 24rpx;
  border-radius: 24rpx;
  background: #f8fafc;
}

.permission-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.permission-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20rpx;
  padding: 22rpx 24rpx;
  border-radius: 24rpx;
  background: #f8fafc;
}

.row-state {
  flex-shrink: 0;
  padding: 10rpx 18rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
  font-weight: 700;
}

.row-state.ready {
  background: rgba(22, 163, 74, 0.12);
  color: #15803d;
}

.row-state.pending {
  background: rgba(245, 158, 11, 0.12);
  color: #b45309;
}

.runtime-card {
  margin-top: 24rpx;
  padding: 24rpx;
  border-radius: 26rpx;
  background: linear-gradient(180deg, #f8fbff 0%, #eef3ff 100%);
}

.runtime-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 18rpx;
  margin-bottom: 18rpx;
}

.runtime-badge {
  flex-shrink: 0;
  padding: 8rpx 16rpx;
  border-radius: 999rpx;
  background: rgba(36, 87, 245, 0.12);
  color: #2457f5;
  font-size: 22rpx;
  font-weight: 700;
}

.runtime-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.runtime-item {
  padding: 18rpx 20rpx;
  border-radius: 22rpx;
  background: rgba(255, 255, 255, 0.86);
}

.runtime-label {
  display: block;
  font-size: 22rpx;
  color: #667085;
}

.runtime-value {
  display: block;
  margin-top: 8rpx;
  font-size: 28rpx;
  font-weight: 700;
  color: #172033;
}

.logout-wrap {
  padding: 12rpx 0 40rpx;
}

.logout-btn {
  border: none;
  border-radius: 999rpx;
  background: linear-gradient(135deg, #ff7b7b 0%, #ef4444 100%);
  color: #fff;
  font-size: 30rpx;
  font-weight: 600;
}

.popup-mask {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.52);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32rpx;
  box-sizing: border-box;
  z-index: 20;
}

.popup-card {
  width: 100%;
  max-width: 620rpx;
  padding: 34rpx;
  border-radius: 28rpx;
  background: #fff;
  box-shadow: 0 24rpx 60rpx rgba(15, 23, 42, 0.18);
}

.popup-title {
  display: block;
  font-size: 32rpx;
  font-weight: 700;
  color: #172033;
  margin-bottom: 24rpx;
}

.popup-input {
  height: 88rpx;
  padding: 0 24rpx;
  border-radius: 20rpx;
  background: #f7f9ff;
  font-size: 28rpx;
  color: #172033;
}

.popup-actions {
  display: flex;
  gap: 18rpx;
  margin-top: 28rpx;
}

.popup-btn {
  flex: 1;
  height: 78rpx;
  border-radius: 20rpx;
  background: #2457f5;
  color: #fff;
  font-size: 28rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.popup-btn.ghost {
  background: #eef3ff;
  color: #2457f5;
}

.popup-btn.disabled {
  opacity: 0.62;
}
</style>
