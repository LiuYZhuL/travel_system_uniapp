function buildStorageKey(tripId) {
	if (!tripId) return ''
	return `trip_detail_mutations_${tripId}`
}

function readMutationList(tripId) {
	const key = buildStorageKey(tripId)
	if (!key) return []
	try {
		const raw = uni.getStorageSync(key)
		if (!raw) return []
		if (Array.isArray(raw)) return raw
		const parsed = JSON.parse(raw)
		return Array.isArray(parsed) ? parsed : []
	} catch (error) {
		console.error('读取行程详情变更失败', error)
		return []
	}
}

export function pushTripDetailMutation(tripId, mutation) {
	const key = buildStorageKey(tripId)
	if (!key || !mutation || typeof mutation !== 'object') return
	const list = readMutationList(tripId)
	list.push({
		...mutation,
		createdAt: Date.now()
	})
	uni.setStorageSync(key, list.slice(-30))
}

export function consumeTripDetailMutations(tripId) {
	const key = buildStorageKey(tripId)
	if (!key) return []
	const list = readMutationList(tripId)
	uni.removeStorageSync(key)
	return list
}
