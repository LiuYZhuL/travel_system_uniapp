const PERMISSION_META = {
	'scope.userLocation': {
		label: '位置',
		desc: '用于记录轨迹、选择地点和展示热力图'
	},
	'scope.userLocationBackground': {
		label: '后台定位',
		desc: '用于行程进行中持续记录轨迹'
	},
	'scope.camera': {
		label: '相机',
		desc: '用于拍照或录制视频上传'
	},
	'scope.writePhotosAlbum': {
		label: '保存到相册',
		desc: '用于将生成的图片或结果保存到系统相册'
	}
}

function getPermissionLabel(scope) {
	return PERMISSION_META[scope]?.label || scope
}

function getPermissionDesc(scope) {
	return PERMISSION_META[scope]?.desc || '用于当前功能'
}

export function getPermissionSnapshot() {
	return new Promise((resolve) => {
		// #ifdef MP-WEIXIN
		uni.getSetting({
			success: (res) => {
				const auth = res.authSetting || {}
				resolve({
					location: !!auth['scope.userLocation'],
					backgroundLocation: !!auth['scope.userLocationBackground'],
					camera: !!auth['scope.camera'],
					albumWrite: !!auth['scope.writePhotosAlbum'],
					raw: auth
				})
			},
			fail: () => {
				resolve({
					location: false,
					backgroundLocation: false,
					camera: false,
					albumWrite: false,
					raw: {}
				})
			}
		})
		// #endif
		// #ifndef MP-WEIXIN
		resolve({
			location: true,
			backgroundLocation: true,
			camera: true,
			albumWrite: true,
			raw: {}
		})
		// #endif
	})
}

export function openPermissionSettings() {
	return new Promise((resolve) => {
		// #ifdef MP-WEIXIN
		uni.openSetting({
			success: async () => {
				resolve(await getPermissionSnapshot())
			},
			fail: async () => {
				resolve(await getPermissionSnapshot())
			}
		})
		// #endif
		// #ifndef MP-WEIXIN
		uni.showToast({ title: '当前平台无需单独授权', icon: 'none' })
		getPermissionSnapshot().then(resolve)
		// #endif
	})
}

export function ensurePermission(scope, options = {}) {
	const title = options.title || `${getPermissionLabel(scope)}权限`
	const content = options.content || `${getPermissionDesc(scope)}，请先授权。`

	return new Promise((resolve) => {
		// #ifdef MP-WEIXIN
		uni.getSetting({
			success: (res) => {
				const auth = res.authSetting || {}
				if (auth[scope] === true) {
					resolve(true)
					return
				}

				if (auth[scope] === false) {
					uni.showModal({
						title,
						content,
						confirmText: '去设置',
						success: ({ confirm }) => {
							if (!confirm) {
								resolve(false)
								return
							}
							uni.openSetting({
								success: (settingRes) => resolve(settingRes.authSetting?.[scope] === true),
								fail: () => resolve(false)
							})
						}
					})
					return
				}

				uni.authorize({
					scope,
					success: () => resolve(true),
					fail: () => resolve(false)
				})
			},
			fail: () => resolve(false)
		})
		// #endif
		// #ifndef MP-WEIXIN
		resolve(true)
		// #endif
	})
}
