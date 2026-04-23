<template>
	<view class="container">
		<view class="login-card">
			<image class="logo" src="/static/logo.png"></image>
			<view class="text-area">
				<text class="title">足迹</text>
				<text class="subtitle">记录每一段美好旅程</text>
			</view>
			<view class="feature-list">
				<view class="feature-item">
					<text class="feature-icon">📍</text>
					<text class="feature-text">自动轨迹记录</text>
				</view>
				<view class="feature-item">
					<text class="feature-icon">📷</text>
					<text class="feature-text">智能媒体匹配</text>
				</view>
				<view class="feature-item">
					<text class="feature-icon">🗺️</text>
					<text class="feature-text">地点自动聚合</text>
				</view>
				<view class="feature-item">
					<text class="feature-icon">🤖</text>
					<text class="feature-text">AI行程总结</text>
				</view>
			</view>
			<view class="button-area">
				<button 
					type="primary" 
					class="login-button" 
					@click="wechatLogin"
					:loading="loading"
					:disabled="loading"
				>
					<text class="button-icon">💬</text>
					<text>微信登录</text>
				</button>
			</view>
			<view class="agreement-row" @click="toggleAgreement">
				<view class="agreement-check" :class="{ checked: privacyAgreementAccepted }">
					<text class="agreement-check-icon">{{ privacyAgreementAccepted ? '✓' : '' }}</text>
				</view>
				<text class="agreement-copy">我已阅读并同意《用户协议》和《隐私政策》</text>
			</view>
			<view class="privacy-text">
				<text>登录即表示同意</text>
				<text class="privacy-link">《用户协议》</text>
				<text>和</text>
				<text class="privacy-link">《隐私政策》</text>
			</view>
		</view>
	</view>
</template>

<script>
    import { authApi } from '../../api/index.js';
    const PRIVACY_AGREEMENT_VERSION = '2026-04-23';
    const PRIVACY_AGREEMENT_STORAGE_KEY = `privacyAgreementAccepted:${PRIVACY_AGREEMENT_VERSION}`;
    export default {
        data() {
            return {
                loading: false,
                privacyAgreementAccepted: true
            }
        },
        onLoad(options) {
            // 检查是否已登录
            const token = uni.getStorageSync('token');
            const storedAgreementAccepted = uni.getStorageSync(PRIVACY_AGREEMENT_STORAGE_KEY);
            this.privacyAgreementAccepted = storedAgreementAccepted === '' ? true : !!storedAgreementAccepted;
            if (token) {
                // 已登录，跳转到主页（tabbar页面）
                uni.switchTab({
                    url: '/pages/home/home'
                });
            }
        },
        methods: {
            toggleAgreement() {
                this.privacyAgreementAccepted = !this.privacyAgreementAccepted;
            },
            async wechatLogin() {
                this.loading = true;
                try {
                    // 1. 先获取用户信息（必须在点击事件中直接调用）
                    uni.getUserProfile({
                        desc: '用于完善用户资料',
                        success: (userInfoRes) => {
                            // 2. 获取用户信息成功后，再调用微信登录
                            uni.login({
                                provider: 'weixin',
                                success: async (loginRes) => {
                                    if (loginRes.code) {
                                        try {
                                            // 3. 调用后端登录接口
                                            const data = await authApi.wxLogin({
                                                code: loginRes.code,
                                                nickname: userInfoRes.userInfo.nickName,
                                                avatarUrl: userInfoRes.userInfo.avatarUrl,
                                                privacyAgreementAccepted: this.privacyAgreementAccepted,
                                                privacyAgreementVersion: PRIVACY_AGREEMENT_VERSION
                                            });
                                            // 登录成功，存储token和用户信息
                                            uni.setStorageSync('token', data.token);
                                            uni.setStorageSync('userId', data.userId);
                                            if (data.privacyAgreementAccepted) {
                                                uni.setStorageSync(PRIVACY_AGREEMENT_STORAGE_KEY, true);
                                            }
                                            
                                            // 跳转到主页（tabbar页面）
                                            uni.switchTab({
                                                url: '/pages/home/home'
                                            });
                                            this.loading = false;
                                        } catch (error) {
                                            console.error('登录失败:', error);
                                            uni.showToast({
                                                title: '登录失败：' + (error.message || '未知错误'),
                                                icon: 'none'
                                            });
                                            this.loading = false;
                                        }
                                    } else {
                                        uni.showToast({
                                            title: '获取code失败：' + loginRes.errMsg,
                                            icon: 'none'
                                        });
                                        this.loading = false;
                                    }
                                },
                                fail: (err) => {
                                    uni.showToast({
                                        title: '微信登录失败：' + err.errMsg,
                                        icon: 'none'
                                    });
                                    this.loading = false;
                                }
                            });
                        },
                        fail: (err) => {
                            uni.showToast({
                                title: '获取用户信息失败：' + err.errMsg,
                                icon: 'none'
                            });
                            this.loading = false;
                        }
                    });
                } catch (error) {
                    console.error('登录异常:', error);
                    uni.showToast({
                        title: '登录异常：' + (error.message || '未知错误'),
                        icon: 'none'
                    });
                    this.loading = false;
                }
            }
        }
    }
</script>
<style>
	.container {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-height: 100vh;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		padding: 40rpx;
	}

	.login-card {
		background: rgba(255, 255, 255, 0.95);
		border-radius: 24rpx;
		box-shadow: 0 10rpx 30rpx rgba(0, 0, 0, 0.1);
		padding: 60rpx 40rpx;
		width: 100%;
		max-width: 500rpx;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.logo {
		height: 160rpx;
		width: 160rpx;
		margin-bottom: 40rpx;
		object-fit: contain;
	}

	.text-area {
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-bottom: 50rpx;
	}

	.title {
		font-size: 48rpx;
		color: #333;
		font-weight: bold;
		margin-bottom: 16rpx;
		font-family: 'PingFang SC', 'Helvetica Neue', Arial, sans-serif;
	}

	.subtitle {
		font-size: 24rpx;
		color: #666;
		text-align: center;
	}

	.feature-list {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 24rpx;
		width: 100%;
		margin-bottom: 50rpx;
	}

	.feature-item {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 20rpx;
		background: #f8f9fa;
		border-radius: 12rpx;
	}

	.feature-icon {
		font-size: 40rpx;
		margin-bottom: 12rpx;
	}

	.feature-text {
		font-size: 20rpx;
		color: #666;
		text-align: center;
	}

	.button-area {
		width: 100%;
		margin-bottom: 30rpx;
	}

	.agreement-row {
		width: 100%;
		display: flex;
		align-items: flex-start;
		gap: 16rpx;
		margin-bottom: 20rpx;
		padding: 12rpx 8rpx;
		border-radius: 20rpx;
		background: rgba(102, 126, 234, 0.06);
	}

	.agreement-check {
		width: 44rpx;
		height: 44rpx;
		border-radius: 12rpx;
		border: 2rpx solid #667eea;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		margin-top: 4rpx;
		background: rgba(102, 126, 234, 0.04);
	}

	.agreement-check.checked {
		background: #667eea;
	}

	.agreement-check-icon {
		color: #fff;
		font-size: 24rpx;
		font-weight: 700;
	}

	.agreement-copy {
		flex: 1;
		font-size: 22rpx;
		line-height: 1.6;
		color: #555;
	}

	.login-button {
		width: 100%;
		min-height: 96rpx;
		font-size: 32rpx;
		border-radius: 44rpx;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		border: none;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.button-icon {
		margin-right: 12rpx;
		font-size: 36rpx;
	}

	.privacy-text {
		font-size: 20rpx;
		color: #999;
		text-align: center;
		line-height: 1.5;
	}

	.privacy-link {
		color: #667eea;
		text-decoration: underline;
	}
</style>
