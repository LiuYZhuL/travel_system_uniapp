<template>
	<view class="container trip-shell">
		<scroll-view scroll-x class="page-tabs" show-scrollbar="false">
			<view class="page-tabs-inner">
				<view
					v-for="(tab, index) in pageTabs"
					:key="tab.key"
					class="page-tab"
					:class="{ active: currentPage === index }"
					@click="changePage(index)"
				>
					{{ tab.label }}
				</view>
			</view>
		</scroll-view>

		<view class="page-swiper">
			<view v-show="currentPage === 0" class="page-panel">
				<scroll-view scroll-y class="page-scroll" @touchstart="handlePageTouchStart" @touchend="handlePageTouchEnd" @touchcancel="clearPageTouch">
					<view class="trip-header">
						<view class="header-content">
							<view class="trip-info">
								<view class="trip-title-row">
									<view class="trip-title-copy">
										<text class="trip-status" :class="getStatusClass(tripDetail?.trip?.status)">{{ getStatusText(tripDetail?.trip?.status) }}</text>
										<text class="trip-title">{{ tripDetail?.trip?.title }}</text>
									</view>
									<view class="trip-edit-btn" @click="openEditTripModal">编辑信息</view>
								</view>
								<view class="trip-meta">
									<text class="meta-item">{{ formatTime(tripDetail?.trip?.startTime) }}</text>
									<text class="meta-separator">|</text>
									<text class="meta-item">{{ tripDetail?.trip?.distanceText || '0 km' }}</text>
									<text class="meta-separator">|</text>
									<text class="meta-item">{{ formatDuration(tripDetail?.trip?.durationSec || 0) }}</text>
								</view>
								<view class="trip-basic-list">
									<text class="trip-basic-chip">{{ tripDetail?.trip?.placeCount || 0 }} 个地点</text>
									<text class="trip-basic-chip">{{ notes.length }} 条笔记</text>
									<text class="trip-basic-chip">{{ tripDetail?.trip?.photoCount || 0 }} 张照片</text>
									<text class="trip-basic-chip">{{ tripDetail?.trip?.videoCount || 0 }} 段视频</text>
									<text class="trip-basic-chip">{{ privacyLabel(tripDetail?.trip?.privacyMode) }}</text>
								</view>
								<view class="trip-inline-actions">
									<view class="header-link-btn" :class="{ disabled: !canShareTrip }" @click="openSharePreview">预览分享页</view>
									<view class="header-link-btn secondary" @click="viewReport">行程报告</view>
								</view>
							</view>
							<view class="trip-actions">
								<view v-if="tripDetail?.trip?.status === 'ACTIVE'" class="action-button secondary" @click="pauseTrip">暂停</view>
								<view v-if="tripDetail?.trip?.status === 'PAUSED'" class="action-button primary" @click="resumeTrip">恢复</view>
								<view v-if="tripDetail?.trip?.status === 'ACTIVE' || tripDetail?.trip?.status === 'PAUSED'" class="action-button danger" @click="finishTrip">结束</view>
								<view v-if="tripDetail?.trip?.status === 'PROCESSING'" class="action-button processing-hint">处理中...</view>
							</view>
						</view>
					</view>

					<view class="section map-section">
						<view class="section-header">
							<text class="section-title">轨迹地图</text>
							<view class="section-action-row">
								<view class="section-action" @click="viewFullMap">查看全屏</view>
							</view>
						</view>
						<view
							class="map-container"
							@touchstart="handleDetailMapTouchStart"
							@touchend="handleDetailMapTouchEnd"
							@touchcancel="handleDetailMapTouchEnd"
						>
							<view class="map-placeholder" v-if="!tripDetail?.map">
								<text class="map-icon">地图</text>
								<text class="map-text">地图加载中...</text>
							</view>
							<map
								v-else
								class="map"
								:style="{ height: '400rpx' }"
								:latitude="mapCenter.lat"
								:longitude="mapCenter.lng"
								:scale="15"
								:polyline="polylines"
								:markers="markers"
								:type="'satellite'"
								@markertap="markertap"
								@controltap="controltap"
								@regionchange="regionchange"
							></map>
						</view>
						<text v-if="tripDetail?.map?.routeSyncStatus === 'REFRESHING' || tripDetail?.map?.routeSyncStatus === 'PENDING'" class="map-sync-tip">轨迹正在后台同步，页面会自动刷新最新路径结果</text>
						<view v-if="tripDetail?.map?.matchingDiagnostics?.available" class="match-diagnostics-card">
							<view class="section-header">
								<text class="section-title">匹配量化</text>
								<text class="section-count">{{ tripDetail.map.matchingDiagnostics.algoVersion || 'hybrid' }}</text>
							</view>
							<view class="trip-basic-list diagnostics-chip-list">
								<text class="trip-basic-chip diagnostics-chip">路网命中 {{ tripDetail.map.matchingDiagnostics.roadMatchedRate }}%</text>
								<text class="trip-basic-chip diagnostics-chip">RAW 保留 {{ tripDetail.map.matchingDiagnostics.rawRetainedRate }}%</text>
								<text class="trip-basic-chip diagnostics-chip">平均偏移 {{ tripDetail.map.matchingDiagnostics.avgRoadOffsetMeters }}m</text>
								<text class="trip-basic-chip diagnostics-chip">P90 偏移 {{ tripDetail.map.matchingDiagnostics.p90RoadOffsetMeters }}m</text>
							</view>
						</view>
						<view class="legend-container">
							<view class="legend-item">
								<view class="legend-line" style="background: #FF4444; border-style: dashed;"></view>
								<text class="legend-text">原始轨迹（GPS 漂移）</text>
							</view>
							<view class="legend-item">
								<view class="legend-line" style="background: #FF9500;"></view>
								<text class="legend-text">匹配投影点</text>
							</view>
							<view class="legend-item">
								<view class="legend-line" style="background: #007AFF;"></view>
								<text class="legend-text">路径重构（主轨迹）</text>
							</view>
						</view>
						<view class="map-quick-card" @click="viewHeatmap">
							<view class="map-quick-copy">
								<text class="map-quick-title">查看这次行程的热力图</text>
								<text class="map-quick-text">快速看出停留热点、高频活动区域和最常出现的地点分布。</text>
							</view>
							<text class="map-quick-arrow">→</text>
						</view>
					</view>

					<view class="section">
						<view class="section-header section-header-stack">
							<view class="section-heading">
								<text class="section-title">地点</text>
								<text class="section-count">{{ tripDetail?.places?.length || 0 }} 个地点</text>
							</view>
							<view class="section-button-row">
								<view class="touch-button ghost" @click="handleRegeneratePlaces">{{ placeRefreshing ? '刷新中...' : '重新生成地点' }}</view>
								<view class="touch-button" @click="goToCreatePlace">添加地点</view>
							</view>
						</view>
						<view class="place-list">
							<place-card v-for="place in tripDetail?.places" :key="place.id" :place="place" @click="handlePlaceClick"></place-card>
							<view v-if="!tripDetail?.places || tripDetail.places.length === 0" class="empty-state">
								<text class="empty-text">暂无地点记录</text>
								<text class="empty-hint">结束行程后也可以重新生成地点摘要。</text>
							</view>
						</view>
					</view>

					<view class="section">
						<view class="section-header">
							<text class="section-title">故事流</text>
							<view class="section-action" @click="refreshTripContent({ silent: true })">刷新</view>
						</view>
						<view class="story-stream">
							<view v-for="block in tripDetail?.storyBlocks" :key="block.id" class="story-block">
								<view class="story-block-head">
									<text class="block-time">{{ formatTime(block.sortTime) }}</text>
									<view class="mini-action-btn" @click.stop="openStoryEditor(block)">编辑</view>
								</view>
								<view v-if="block.type === 'TEXT'" class="text-block">
									<view class="text-content"><text>{{ block.text }}</text></view>
								</view>
								<view v-if="block.type === 'PHOTO'" class="photo-block">
									<image class="block-photo" :src="block.coverMedia?.url" mode="aspectFill" @click="previewPhoto(block.coverMedia?.url)"></image>
									<text v-if="storyMediaLocationText(block)" class="note-block-location">{{ storyMediaLocationText(block) }}</text>
									<text v-if="block.coverMedia?.caption" class="story-media-caption">{{ block.coverMedia.caption }}</text>
								</view>
								<view v-if="block.type === 'VIDEO'" class="video-block">
									<video
										class="story-video"
										:src="block.coverMedia?.url"
										:poster="block.coverMedia?.thumbnailUrl || ''"
										controls
										object-fit="cover"
										:show-fullscreen-btn="true"
										@loadedmetadata="handleStoryVideoLoadedMetadata(block, $event)"
									></video>
									<text class="video-text">时长 {{ formatStoryVideoDuration(resolveStoryVideoDuration(block)) }}</text>
									<text v-if="storyMediaLocationText(block)" class="note-block-location">{{ storyMediaLocationText(block) }}</text>
									<text v-if="block.coverMedia?.caption" class="story-media-caption">{{ block.coverMedia.caption }}</text>
								</view>
								<view v-if="block.type === 'PLACE_SUMMARY'" class="place-block">
									<view class="place-block-content">
										<text class="place-block-name">{{ block.locationName }}</text>
										<text class="place-block-duration">停留 {{ block.relatedPlace?.durationText || formatDuration(3600) }}</text>
										<view v-if="block.mediaList && block.mediaList.length > 0" class="place-media-strip">
											<image v-for="media in block.mediaList.slice(0, 3)" :key="media.id" class="place-media-thumb" :src="media.thumbnailUrl || media.url" mode="aspectFill" />
											<text v-if="block.mediaList.length > 3" class="place-media-more">+{{ block.mediaList.length - 3 }}</text>
										</view>
									</view>
								</view>
								<view v-if="block.type === 'NOTE'" class="note-block">
									<view class="note-block-content">
										<text class="note-block-title">{{ block.title || '笔记' }}</text>
										<text class="note-block-text">{{ block.text }}</text>
										<text v-if="block.locationName" class="note-block-location">{{ block.locationName }}</text>
										<view v-if="block.mediaList && block.mediaList.length > 0" class="note-media-cluster">
											<view
												v-for="media in block.mediaList.slice(0, 4)"
												:key="`${block.id}-${media.id}`"
												class="note-media-item"
												@click="previewStoryMedia(media)"
											>
												<image class="note-media-thumb" :src="media.thumbnailUrl || media.url" mode="aspectFill" />
												<view v-if="String(media.type).toUpperCase() === 'VIDEO'" class="note-media-badge">
													<text class="note-media-badge-text">视频</text>
												</view>
											</view>
											<text v-if="block.mediaList.length > 4" class="note-media-more">+{{ block.mediaList.length - 4 }}</text>
										</view>
									</view>
								</view>
							</view>
							<view v-if="!tripDetail?.storyBlocks || tripDetail.storyBlocks.length === 0" class="empty-state">
								<text class="empty-text">暂无故事内容</text>
							</view>
						</view>
					</view>

					<view class="section">
						<view class="section-header">
							<text class="section-title">行程总结</text>
							<view class="ai-actions">
								<view class="section-action" @click="handleAiSummaryAction">{{ aiRefreshing ? '生成中...' : '重新生成' }}</view>
								<view class="section-action" @click="showAiHistory" v-if="tripDetail?.aiSummary">历史</view>
							</view>
						</view>
						<view class="overview-card">
							<view class="summary-header">
								<text class="summary-title">行程概览</text>
							</view>
							<view class="summary-content">
								<text class="summary-text">{{ tripOverviewText }}</text>
								<view v-if="tripOverviewFacts.length > 0" class="overview-facts">
									<text v-for="(fact, index) in tripOverviewFacts" :key="index" class="overview-chip">{{ fact }}</text>
								</view>
							</view>
						</view>
						<view v-if="aiRefreshHintVisible" class="ai-refresh-banner">
							<view class="ai-refresh-copy">
								<text class="ai-refresh-title">有新的笔记或媒体内容，AI 总结可以更新了</text>
								<text class="ai-refresh-text">提示会留在这里，不再频繁弹窗打断浏览。</text>
							</view>
							<view class="ai-refresh-actions">
								<view class="ai-refresh-action" @click="handleAiSummaryAction">立即更新</view>
								<view class="ai-refresh-dismiss" @click="dismissAiRefreshHint">稍后</view>
							</view>
						</view>
						<view v-if="tripDetail?.aiSummary" class="ai-summary-section">
							<view class="summary-header">
								<text class="summary-title">AI 生成</text>
								<text class="summary-time">{{ tripDetail.aiSummary.generatedAt || '' }}</text>
							</view>
							<view class="summary-content">
								<text class="summary-text">{{ tripDetail.aiSummary.overview }}</text>
								<view v-if="tripDetail.aiSummary.highlights && tripDetail.aiSummary.highlights.length > 0" class="summary-highlights">
									<text class="highlights-title">精彩瞬间</text>
									<view class="highlights-list">
										<text v-for="(highlight, index) in tripDetail.aiSummary.highlights" :key="index" class="highlight-item">• {{ highlight }}</text>
									</view>
								</view>
								<text v-if="tripDetail.aiSummary.routeSummary" class="summary-extra">{{ tripDetail.aiSummary.routeSummary }}</text>
								<text v-if="tripDetail.aiSummary.bestMoment" class="summary-extra">最佳时刻：{{ tripDetail.aiSummary.bestMoment }}</text>
							</view>
						</view>
						<view v-else class="ai-summary-empty">
							<text class="empty-text">暂无 AI 总结</text>
							<view class="generate-btn" @click="handleAiSummaryAction">
								<text>{{ aiRefreshing ? '生成中...' : '生成总结' }}</text>
							</view>
						</view>
					</view>
				</scroll-view>
			</view>

			<view v-show="currentPage === 1" class="page-panel">
				<scroll-view scroll-y class="page-scroll" @touchstart="handlePageTouchStart" @touchend="handlePageTouchEnd" @touchcancel="clearPageTouch">
					<view class="subpage-hero">
						<text class="subpage-eyebrow">笔记空间</text>
						<text class="subpage-title">写下旅途里的感受和细节</text>
						<text class="subpage-copy">这里单独放写笔记和笔记列表，左右滑动就能切回详情或媒体页。</text>
						<view class="subpage-actions">
							<view class="touch-button" @click="addNote">写笔记</view>
						</view>
					</view>
					<view class="section">
						<view class="section-header">
							<text class="section-title">全部笔记</text>
							<text class="section-count">{{ notes.length }}</text>
						</view>
						<view v-if="notes.length > 0" class="notes-list">
							<view v-for="note in notes" :key="note.id" class="note-list-item" @click="editNote(note)">
								<view class="note-list-content">
									<text class="note-list-title">{{ note.title || '笔记' }}</text>
									<text class="note-list-text">{{ note.content }}</text>
									<text v-if="note.mediaCount" class="note-list-media">附带 {{ note.mediaCount }} 个媒体</text>
									<view v-if="note.media && note.media.length > 0" class="note-list-media-grid">
										<view
											v-for="media in note.media.slice(0, 4)"
											:key="`${note.id}-${media.type}-${media.id}`"
											class="note-list-media-item"
											@click.stop="previewNoteMedia(note, media)"
										>
											<image class="note-list-media-thumb" :src="media.thumbnailUrl || media.url" mode="aspectFill"></image>
											<view v-if="String(media.type).toUpperCase() === 'VIDEO'" class="note-list-media-mask">
												<text class="note-list-media-mask-text">{{ normalizeDurationSeconds(media.duration ?? media.durationSec) ? formatMediaDuration(media.duration ?? media.durationSec) : '视频' }}</text>
											</view>
										</view>
									</view>
								</view>
								<view class="note-list-meta">
									<text v-if="note.locationName || note.location?.name" class="note-list-location">{{ note.locationName || note.location?.name }}</text>
									<text class="note-list-time">{{ formatTime(note.createdAt) }}</text>
								</view>
							</view>
						</view>
						<view v-else class="empty-state">
							<text class="empty-text">还没有笔记</text>
							<text class="empty-hint">记录一段感受，之后会在这里汇总。</text>
						</view>
					</view>
				</scroll-view>
			</view>

			<view v-show="currentPage === 2" class="page-panel">
				<scroll-view scroll-y class="page-scroll" @touchstart="handlePageTouchStart" @touchend="handlePageTouchEnd" @touchcancel="clearPageTouch">
					<view class="subpage-hero">
						<text class="subpage-eyebrow">媒体资源</text>
						<text class="subpage-title">统一查看和管理这次行程里的照片和视频</text>
						<text class="subpage-copy">这里已经合并原媒体画廊的主要功能，可以直接预览、编辑和删除。</text>
						<view class="subpage-actions">
							<view class="touch-button" @click="uploadMedia">上传媒体</view>
						</view>
					</view>
					<view class="section">
						<view class="toolbar media-toolbar">
							<view class="tabs">
								<view class="tab" :class="{ active: mediaActiveTab === 'all' }" @click="mediaActiveTab = 'all'">全部</view>
								<view class="tab" :class="{ active: mediaActiveTab === 'photo' }" @click="mediaActiveTab = 'photo'">照片</view>
								<view class="tab" :class="{ active: mediaActiveTab === 'video' }" @click="mediaActiveTab = 'video'">视频</view>
							</view>
							<view class="toolbar-action" @click="refreshTripContent({ silent: true })">刷新</view>
						</view>
						<view class="summary-bar media-summary-bar">
							<text class="summary-text">共 {{ filteredTripMedia.length }} 个媒体资源</text>
							<text class="summary-text subtle">按最新拍摄时间排序</text>
						</view>
						<view v-if="filteredTripMedia.length > 0" class="media-list">
							<view v-for="item in filteredTripMedia" :key="`${item.type}-${item.id}`" class="media-card" @longpress.stop="confirmDeleteTripMedia(item)">
								<view class="media-cover" @click="previewTripMedia(item)">
									<image class="cover-image" :src="item.thumbnailUrl || item.url" mode="aspectFill"></image>
									<view v-if="item.type === 'video'" class="video-cover">
										<view class="video-badge">{{ normalizeDurationSeconds(item.duration) ? formatMediaDuration(item.duration) : '视频' }}</view>
										<view class="play-badge">播放</view>
										<video
											v-if="item.url && !normalizeDurationSeconds(item.duration)"
											class="metadata-video"
											:src="item.url"
											:poster="item.thumbnailUrl || ''"
											:controls="false"
											:show-center-play-btn="false"
											:show-play-btn="false"
											:enable-progress-gesture="false"
											:show-fullscreen-btn="false"
											:show-loading="false"
											muted
											@loadedmetadata="handleTripMediaMetadataLoaded(item, $event)"
										></video>
									</view>
								</view>
								<view class="media-body" @click="openMediaSettings(item)">
									<view class="media-head">
										<text class="media-title">{{ item.caption || defaultMediaTitle(item) }}</text>
										<text class="media-time">{{ formatTime(item.capturedAt || item.createdAt) }}</text>
									</view>
									<text class="media-location">{{ item.locationName || '未设置地点' }}</text>
									<view class="media-tags">
										<text class="tag">{{ privacyLabel(item.privacyMode) }}</text>
										<text v-if="item.type === 'photo' && item.isCover" class="tag highlight">封面</text>
										<text v-if="item.noteId" class="tag">已绑定笔记</text>
										<text v-if="item.bindingStatus" class="tag">{{ item.bindingStatus }}</text>
									</view>
								</view>
							</view>
						</view>
						<view v-else class="empty-state">
							<text class="empty-text">还没有媒体资源</text>
							<text class="empty-hint">上传照片或视频后，这里会按时间顺序展示。</text>
						</view>
					</view>
				</scroll-view>
			</view>
		</view>

		<view class="modal-mask" v-if="showAiHistoryModal" @click="showAiHistoryModal = false">
			<view class="modal-content ai-history-modal" @click.stop>
				<view class="modal-header">
					<text class="modal-title">AI 总结历史</text>
					<view class="modal-close" @click="showAiHistoryModal = false">×</view>
				</view>
				<scroll-view scroll-y class="history-list">
					<view v-for="item in aiHistoryList" :key="item.id" class="history-item" :class="{ latest: item.isLatest }">
						<view class="history-header">
							<text class="history-time">{{ item.generatedAt }}</text>
							<text v-if="item.isLatest" class="history-badge">当前</text>
							<view v-else class="history-rollback" @click="rollbackAiSummary(item)">恢复</view>
						</view>
						<text class="history-overview">{{ item.overview }}</text>
						<text v-if="item.regenerateReason" class="history-reason">{{ item.regenerateReason }}</text>
					</view>
				</scroll-view>
			</view>
		</view>

		<view class="modal-mask" v-if="showEditTripModal" @click="closeEditTripModal">
			<view class="modal-content edit-trip-modal" @click.stop>
				<view class="modal-header">
					<text class="modal-title">编辑行程</text>
					<view class="modal-close" @click="closeEditTripModal">×</view>
				</view>
				<view class="edit-trip-body">
					<view class="edit-trip-group">
						<text class="edit-label">行程名称</text>
						<input class="edit-input" v-model="editTripForm.title" maxlength="50" placeholder="给这次旅程起个名字" />
						<text class="edit-help">名称会显示在详情页、列表和分享预览中。</text>
					</view>
					<view class="edit-trip-group">
						<view class="edit-label-row">
							<text class="edit-label no-margin">隐私模式</text>
							<text class="edit-help-inline">决定分享时展示的内容范围</text>
						</view>
						<view class="privacy-options">
							<view
								v-for="item in privacyOptions"
								:key="item.value"
								class="privacy-option"
								:class="{ active: editTripForm.privacyMode === item.value }"
								@click="editTripForm.privacyMode = item.value"
							>
								<view class="privacy-option-top">
									<text class="privacy-name">{{ item.label }}</text>
									<text v-if="editTripForm.privacyMode === item.value" class="privacy-selected">当前选择</text>
								</view>
								<text class="privacy-copy">{{ item.copy }}</text>
							</view>
						</view>
					</view>
				</view>
				<view class="edit-trip-actions">
					<view class="modal-btn edit-trip-btn secondary" @click="closeEditTripModal">取消</view>
					<view class="modal-btn edit-trip-btn primary" @click="saveTripEdit">{{ savingTripEdit ? '保存中...' : '保存修改' }}</view>
				</view>
			</view>
		</view>

		<view class="modal-mask" v-if="showStoryEditor" @click="closeStoryEditor">
			<view class="modal-content settings-card" @click.stop>
				<view class="settings-header">
					<text class="settings-title">编辑故事块</text>
					<text class="settings-subtitle">{{ editingStoryBlock?.type || 'STORY' }}</text>
				</view>
				<view class="field-group">
					<text class="field-label">标题</text>
					<input v-model="storyEditForm.title" class="field-input" maxlength="60" placeholder="给这段内容一个标题" />
				</view>
				<view class="field-group">
					<text class="field-label">说明文字</text>
					<textarea v-model="storyEditForm.text" class="field-textarea" maxlength="300" placeholder="补充你希望在故事流里展示的文字"></textarea>
				</view>
				<view class="preview-actions">
					<view class="modal-btn secondary" @click="closeStoryEditor">取消</view>
					<view class="modal-btn" @click="saveStoryEdit">{{ savingStoryEdit ? '保存中...' : '保存修改' }}</view>
				</view>
			</view>
		</view>

		<view v-if="previewVideoVisible" class="modal-mask" @click="closeVideoPreview">
			<view class="modal-content preview-video-modal" @click.stop>
				<video
					v-if="previewVideoItem"
					class="story-video"
					:src="previewVideoItem.url"
					:poster="previewVideoItem.thumbnailUrl || ''"
					controls
					autoplay
					object-fit="cover"
				></video>
				<view class="edit-trip-actions">
					<view class="modal-btn secondary" @click="closeVideoPreview">关闭</view>
				</view>
			</view>
		</view>

		<view v-if="mediaSettingsVisible" class="modal-mask" @click="closeMediaSettings">
			<view class="modal-content settings-card" @click.stop>
				<view class="settings-header settings-header-with-close">
					<view class="settings-header-copy">
						<text class="settings-title">媒体设置</text>
						<text class="settings-subtitle">说明、隐私和定位都会影响分享页与故事流展示。</text>
					</view>
					<view class="modal-close" @click="closeMediaSettings">×</view>
				</view>

				<text class="field-label">说明</text>
				<textarea v-model="mediaSettingsForm.caption" class="field-textarea" maxlength="200" placeholder="为这条媒体补充一段说明"></textarea>

				<text class="field-label">隐私</text>
				<view class="privacy-row">
					<view
						v-for="option in mediaPrivacyOptions"
						:key="option.value"
						class="privacy-chip"
						:class="{ active: mediaSettingsForm.privacyMode === option.value }"
						@click="mediaSettingsForm.privacyMode = option.value"
					>
						{{ option.label }}
					</view>
				</view>

				<view v-if="editingMediaItem?.type === 'photo'" class="switch-row">
					<text class="field-label no-margin">设为封面</text>
					<switch :checked="mediaSettingsForm.isCover" color="#2457f5" @change="mediaSettingsForm.isCover = $event.detail.value"></switch>
				</view>

				<text class="field-label">地点</text>
				<view class="location-setting-card" @click="openMediaLocationPicker">
					<view class="location-setting-copy">
						<text class="location-setting-title">{{ mediaSettingsForm.locationName || '地图选点' }}</text>
						<text class="location-setting-subtitle">{{ selectedMediaLocationText }}</text>
					</view>
					<view class="location-actions">
						<view class="location-action-btn" @click.stop="openMediaLocationPicker">地图选点</view>
						<view v-if="hasSelectedMediaLocation" class="location-action-btn ghost" @click.stop="clearSelectedMediaLocation">清空位置</view>
					</view>
				</view>

				<view class="preview-actions split-actions">
					<view class="modal-btn secondary" @click="closeMediaSettings">取消</view>
					<view class="modal-btn" @click="saveMediaSettings">{{ savingMediaSettings ? '保存中...' : '保存设置' }}</view>
				</view>
			</view>
		</view>

		<view v-if="showMediaLocationPicker" class="location-modal" catchtouchmove="true">
			<view class="location-modal__panel">
				<view class="location-modal__header">
					<view>
						<text class="location-modal__title">选择媒体地点</text>
						<text class="location-modal__subtitle">{{ editingMediaItem?.caption || defaultMediaTitle(editingMediaItem) }}</text>
					</view>
					<view class="location-modal__header-actions">
						<view class="modal-close" @click="closeMediaLocationPicker">×</view>
					</view>
				</view>
				<view class="location-modal__toolbar">
					<view class="location-modal__ghost grow" @click="moveMediaPickerToCurrentLocation">定位到当前位置</view>
					<view class="location-modal__ghost grow" @click="chooseMediaPickerNativeLocation">系统选点</view>
				</view>
				<view class="location-modal__map-wrap">
					<map
						id="trip-detail-media-location-map"
						class="location-modal__map"
						:latitude="mediaPickerMapCenter.lat"
						:longitude="mediaPickerMapCenter.lng"
						:scale="mediaPickerScale"
						:show-location="true"
						@regionchange="handleMediaPickerRegionChange"
					></map>
					<view class="location-modal__pin">
						<view class="location-modal__pin-dot"></view>
					</view>
				</view>
				<view class="location-modal__footer">
					<view class="location-modal__info">
						<text class="location-modal__info-title">{{ mediaPickerLocationDisplayName }}</text>
						<text class="location-modal__info-copy">{{ mediaPickerLocationText }}</text>
					</view>
					<input
						v-model="mediaPickerLocationNameInput"
						class="location-modal__name-input"
						maxlength="60"
						placeholder="可手动修改地点名称"
					/>
					<view class="location-modal__footer-actions">
						<view class="location-modal__ghost grow" @click="clearMediaPickerSelection">清空</view>
						<view class="location-modal__primary grow" @click="useCurrentMediaPickerCenter">使用当前中心点</view>
					</view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
import { tripApi, noteApi, aiSummaryApi, placeApi, mediaApi, geocodingApi, photoApi, videoApi, storyApi } from '../../api/index.js';
import locationTracker from '../../utils/locationTracker.js';
import tripManager from '../../utils/tripManager.js';
import { ensurePermission } from '../../utils/permissionManager.js';
import { consumeTripDetailMutations } from '../../utils/tripDetailMutation.js';
import PlaceCard from '../../components/place-card.vue';

const DEFAULT_MAP_CENTER = { lat: 30.2741, lng: 120.1551 };

export default {
	components: { PlaceCard },
	data() {
		return {
			tripId: '',
			tripDetail: null,
			notes: [],
			tripMedia: [],
			aiRefreshing: false,
			placeRefreshing: false,
			showAiHistoryModal: false,
			aiHistoryList: [],
			loading: true,
			mapCenter: { ...DEFAULT_MAP_CENTER },
			polylines: [],
			markers: [],
			mapRefreshTimer: null,
			pageVisible: false,
			tripDetailRequestSeq: 0,
			mapRequestSeq: 0,
			backgroundRefreshTimer: null,
			backgroundRefreshPromise: null,
			pendingBackgroundMutationCount: 0,
			lastSilentRefreshAt: 0,
			aiRefreshHintVisible: false,
			aiSummaryPrompted: false,
			storyVideoDurations: {},
			currentPage: 0,
			showEditTripModal: false,
			savingTripEdit: false,
			mediaActiveTab: 'all',
			mediaSettingsVisible: false,
			savingMediaSettings: false,
			editingMediaItem: null,
			showMediaLocationPicker: false,
			mediaPickerMapCenter: { ...DEFAULT_MAP_CENTER },
			mediaPickerScale: 15,
			mediaPickerSelectedLocation: null,
			mediaPickerLocationNameInput: '',
			mediaPickerMapContext: null,
			mediaPickerCaptureTimer: null,
			mediaPickerResolveSeq: 0,
			previewVideoVisible: false,
			previewVideoItem: null,
			showStoryEditor: false,
			savingStoryEdit: false,
			editingStoryBlock: null,
			pageTouchStartX: null,
			pageTouchStartY: null,
			editTripForm: { title: '', privacyMode: 'PUBLIC' },
			storyEditForm: {
				title: '',
				text: '',
				isHidden: false
			},
			mediaSettingsForm: {
				caption: '',
				privacyMode: 'PUBLIC',
				isCover: false,
				locationName: '',
				lat: '',
				lng: ''
			},
			pageTabs: [
				{ key: 'detail', label: '详情' },
				{ key: 'notes', label: '笔记' },
				{ key: 'media', label: '媒体' }
			],
			mediaPrivacyOptions: [
				{ value: 'PUBLIC', label: '公开' },
				{ value: 'MASKED', label: '模糊' },
				{ value: 'PRIVATE', label: '私密' }
			],
			privacyOptions: [
				{ value: 'PUBLIC', label: '公开', copy: '好友打开分享页可看到完整内容' },
				{ value: 'MASKED', label: '模糊', copy: '仅展示基础概览，不展示具体地点和媒体' },
				{ value: 'PRIVATE', label: '私密', copy: '不允许对外分享，仅自己可见' }
			]
		};
	},
	computed: {
		canShareTrip() {
			return this.tripDetail?.trip?.privacyMode !== 'PRIVATE';
		},
		tripOverviewText() {
			return this.buildOverviewSnapshot();
		},
		tripOverviewFacts() {
			const trip = this.tripDetail?.trip || {};
			const facts = [];
			const placeCount = Number(trip.placeCount || this.tripDetail?.places?.length || 0);
			const noteCount = Number(this.notes.length || 0);
			const photoCount = Number(trip.photoCount || 0);
			const videoCount = Number(trip.videoCount || 0);
			if (trip.distanceText) facts.push(`路程 ${trip.distanceText}`);
			if (trip.durationText) facts.push(`时长 ${trip.durationText}`);
			if (placeCount > 0) facts.push(`${placeCount} 个地点`);
			if (noteCount > 0) facts.push(`${noteCount} 条笔记`);
			if (photoCount > 0 || videoCount > 0) facts.push(`${photoCount} 张照片 / ${videoCount} 段视频`);
			return facts.slice(0, 5);
		},
		filteredTripMedia() {
			const list = [...this.tripMedia];
			if (this.mediaActiveTab === 'photo') return list.filter(item => item.type === 'photo');
			if (this.mediaActiveTab === 'video') return list.filter(item => item.type === 'video');
			return list;
		},
		hasSelectedMediaLocation() {
			return this.parseMediaCoordinate(this.mediaSettingsForm.lat) !== null && this.parseMediaCoordinate(this.mediaSettingsForm.lng) !== null;
		},
		selectedMediaLocationText() {
			if (!this.hasSelectedMediaLocation) return '使用地图选择地点';
			const lat = this.parseMediaCoordinate(this.mediaSettingsForm.lat);
			const lng = this.parseMediaCoordinate(this.mediaSettingsForm.lng);
			return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
		},
		mediaPickerLocationDisplayName() {
			return (this.mediaPickerLocationNameInput || this.mediaPickerSelectedLocation?.name || '').trim() || '未选择地点';
		},
		mediaPickerLocationText() {
			if (!this.mediaPickerSelectedLocation) return '拖动地图后，使用中心点作为媒体地点';
			return this.formatMediaLocationText(this.mediaPickerSelectedLocation);
		}
	},
	onLoad(options) {
		this.pageVisible = true;
		this.tripId = options.id || options.tripId || '';
		this.bootstrapTripDetail(options);
		if (options.tab === 'notes') this.currentPage = 1;
		if (options.tab === 'media') this.currentPage = 2;
		if (this.tripId) this.getTripDetail();
	},
	onShow() {
		this.pageVisible = true;
		if (this.tripId && this.tripDetail) {
			const consumedMutation = this.consumePendingTripMutations();
			if (!consumedMutation) {
				this.refreshTripContent({ silent: true });
			}
		}
		this.startMapRefresh();
	},
	onHide() {
		this.pageVisible = false;
		this.stopMapRefresh();
	},
	onUnload() {
		this.pageVisible = false;
		this.tripDetailRequestSeq += 1;
		this.mapRequestSeq += 1;
		if (this.backgroundRefreshTimer) {
			clearTimeout(this.backgroundRefreshTimer);
			this.backgroundRefreshTimer = null;
		}
		this.pendingBackgroundMutationCount = 0;
		this.backgroundRefreshPromise = null;
		this.stopMapRefresh();
	},
	methods: {
		isTripRequestStale(requestTripId, requestSeq) {
			return !this.pageVisible
				|| !this.tripId
				|| String(this.tripId) !== String(requestTripId)
				|| requestSeq !== this.tripDetailRequestSeq;
		},
		isMapRequestStale(requestTripId, requestSeq) {
			return !this.pageVisible
				|| !this.tripId
				|| String(this.tripId) !== String(requestTripId)
				|| requestSeq !== this.mapRequestSeq;
		},
		consumePendingTripMutations() {
			const mutations = consumeTripDetailMutations(this.tripId);
			if (!Array.isArray(mutations) || mutations.length === 0) return false;
			mutations.forEach((mutation) => this.applyTripMutation(mutation));
			this.queueBackgroundTripRefresh('mutation-queue');
			return true;
		},
		applyTripMutation(mutation) {
			const type = mutation?.type;
			if (!type) return;
			if (type === 'note-upsert' && mutation.note) {
				this.upsertTripNoteLocally(mutation.note);
				return;
			}
			if (type === 'note-delete' && mutation.noteId) {
				this.notes = this.notes.filter((item) => String(item.id) !== String(mutation.noteId));
				return;
			}
			if (type === 'place-upsert' && mutation.place) {
				this.upsertTripPlaceLocally(mutation.place);
				return;
			}
			if (type === 'place-delete' && mutation.placeId) {
				const nextPlaces = Array.isArray(this.tripDetail?.places)
					? this.tripDetail.places.filter((item) => String(item.id) !== String(mutation.placeId))
					: [];
				if (this.tripDetail) this.tripDetail.places = nextPlaces;
				return;
			}
			if (type === 'media-uploaded') {
				const photoDelta = Number(mutation.photoCount || 0);
				const videoDelta = Number(mutation.videoCount || 0);
				if (this.tripDetail?.trip) {
					this.tripDetail.trip.photoCount = Math.max(0, Number(this.tripDetail.trip.photoCount || 0) + photoDelta);
					this.tripDetail.trip.videoCount = Math.max(0, Number(this.tripDetail.trip.videoCount || 0) + videoDelta);
				}
			}
		},
		upsertTripNoteLocally(note) {
			const normalized = this.normalizeTripNote(note);
			const nextNotes = Array.isArray(this.notes) ? [...this.notes] : [];
			const index = nextNotes.findIndex((item) => String(item.id) === String(normalized.id));
			if (index >= 0) {
				nextNotes.splice(index, 1, { ...nextNotes[index], ...normalized });
			} else {
				nextNotes.unshift(normalized);
			}
			nextNotes.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
			this.notes = nextNotes;
		},
		upsertTripPlaceLocally(place) {
			const nextPlaces = Array.isArray(this.tripDetail?.places) ? [...this.tripDetail.places] : [];
			const index = nextPlaces.findIndex((item) => String(item.id) === String(place.id));
			if (index >= 0) {
				nextPlaces.splice(index, 1, { ...nextPlaces[index], ...place });
			} else {
				nextPlaces.push(place);
			}
			nextPlaces.sort((a, b) => new Date(a.startTime || 0).getTime() - new Date(b.startTime || 0).getTime());
			if (this.tripDetail) {
				this.tripDetail.places = nextPlaces;
				if (this.tripDetail.trip) this.tripDetail.trip.placeCount = nextPlaces.length;
			}
		},
		refreshDerivedTripState() {
			if (!this.tripDetail?.trip) return;
			this.tripDetail.trip.placeCount = Array.isArray(this.tripDetail?.places) ? this.tripDetail.places.length : 0;
			const mediaList = Array.isArray(this.tripMedia) ? this.tripMedia : [];
			this.tripDetail.trip.photoCount = mediaList.filter((item) => item.type === 'photo').length;
			this.tripDetail.trip.videoCount = mediaList.filter((item) => item.type === 'video').length;
		},
		queueBackgroundTripRefresh(reason = 'local-patch') {
			if (!this.tripId || !this.pageVisible) return;
			this.pendingBackgroundMutationCount += 1;
			const elapsedSinceLastSilentRefresh = this.lastSilentRefreshAt > 0 ? Date.now() - this.lastSilentRefreshAt : Number.MAX_SAFE_INTEGER;
			let delay = reason === 'mutation-queue' ? 3200 : 2400;
			if (this.pendingBackgroundMutationCount >= 6) delay = 600;
			if (elapsedSinceLastSilentRefresh >= 20000) delay = Math.min(delay, 800);
			if (this.backgroundRefreshTimer) clearTimeout(this.backgroundRefreshTimer);
			this.backgroundRefreshTimer = setTimeout(() => {
				this.backgroundRefreshTimer = null;
				this.startBackgroundTripRefresh();
			}, delay);
		},
		startBackgroundTripRefresh() {
			if (this.backgroundRefreshPromise) return this.backgroundRefreshPromise;
			this.backgroundRefreshPromise = this.refreshTripContent({ silent: true })
				.catch(() => {})
				.finally(() => {
					this.pendingBackgroundMutationCount = 0;
					this.backgroundRefreshPromise = null;
				});
			return this.backgroundRefreshPromise;
		},
		async flushQueuedTripRefresh() {
			if (this.backgroundRefreshTimer) {
				clearTimeout(this.backgroundRefreshTimer);
				this.backgroundRefreshTimer = null;
			}
			if (!this.backgroundRefreshPromise) {
				this.startBackgroundTripRefresh();
			}
			if (this.backgroundRefreshPromise) {
				await this.backgroundRefreshPromise;
			}
		},
		wait(ms = 120) {
			return new Promise((resolve) => setTimeout(resolve, ms));
		},
		async ensureNoteReady(noteId) {
			if (!noteId) return false;
			for (let attempt = 0; attempt < 2; attempt += 1) {
				try {
					await noteApi.getDetail(noteId);
					return true;
				} catch (error) {
					if (attempt === 1) return false;
					await this.wait(180);
				}
			}
			return false;
		},
		async ensurePlaceReady(placeId) {
			if (!placeId || !this.tripId) return false;
			for (let attempt = 0; attempt < 2; attempt += 1) {
				try {
					await placeApi.getDetail(this.tripId, placeId);
					return true;
				} catch (error) {
					if (attempt === 1) return false;
					await this.wait(180);
				}
			}
			return false;
		},
		bootstrapTripDetail(options = {}) {
			if (!this.tripId) return;
			const activeTrip = tripManager.getActiveTrip();
			const source = activeTrip && String(activeTrip.tripId) === String(this.tripId) ? activeTrip : null;
			const optionTitle = this.decodeRouteValue(options.title);
			const optionStartTime = this.decodeRouteValue(options.startTime);
			const optionPrivacyMode = this.decodeRouteValue(options.privacyMode);
			const optionStatus = this.decodeRouteValue(options.status);
			const fallbackTrip = {
				id: this.tripId,
				title: optionTitle || source?.title || '未命名行程',
				status: optionStatus || source?.status || 'ACTIVE',
				privacyMode: optionPrivacyMode || source?.privacyMode || 'PUBLIC',
				summaryText: '',
				cover: null,
				startTime: optionStartTime || source?.startTime || '',
				endTime: '',
				distanceM: 0,
				distanceText: '0 km',
				durationSec: 0,
				durationText: '0 分钟',
				photoCount: 0,
				videoCount: 0,
				placeCount: 0
			};
			this.tripDetail = this.mergeTripDetailResponse(null, fallbackTrip);
		},
		decodeRouteValue(value) {
			if (value === null || value === undefined || value === '') return '';
			try {
				return decodeURIComponent(String(value));
			} catch (error) {
				return String(value);
			}
		},
		mergeTripDetailResponse(response, fallbackTrip = null) {
			const previousDetail = this.tripDetail || {};
			const nextTrip = response?.trip || fallbackTrip || previousDetail.trip || null;
			return {
				trip: nextTrip,
				map: response?.map ?? previousDetail.map ?? null,
				places: Array.isArray(response?.places) ? response.places : (previousDetail.places || []),
				storyBlocks: Array.isArray(response?.storyBlocks) ? response.storyBlocks : (previousDetail.storyBlocks || []),
				aiSummary: response?.aiSummary ?? previousDetail.aiSummary ?? null,
				shareAllowed: typeof response?.shareAllowed === 'boolean'
					? response.shareAllowed
					: (typeof previousDetail.shareAllowed === 'boolean' ? previousDetail.shareAllowed : nextTrip?.privacyMode !== 'PRIVATE'),
				shareMode: response?.shareMode || previousDetail.shareMode || nextTrip?.privacyMode || 'PUBLIC',
				shareHint: response?.shareHint || previousDetail.shareHint || ''
			};
		},
		async getTripDetail() {
			await this.refreshTripContent();
		},
		async refreshTripContent({ silent = false } = {}) {
			if (!this.tripId) return;
			const requestTripId = this.tripId;
			const requestSeq = ++this.tripDetailRequestSeq;
			if (!silent) this.loading = true;
			try {
				const [response, notes, media] = await Promise.all([
					tripApi.getDetail(requestTripId),
					noteApi.getList(requestTripId).catch(() => []),
					mediaApi.getAll(requestTripId).catch(() => [])
				]);
				if (this.isTripRequestStale(requestTripId, requestSeq)) return;
				this.tripDetail = this.mergeTripDetailResponse(response);
				this.notes = Array.isArray(notes) ? notes.map(item => this.normalizeTripNote(item)) : [];
				this.storyVideoDurations = {};
				this.tripMedia = Array.isArray(media)
					? media.map(item => this.normalizeTripMedia(item)).sort((a, b) => (b.capturedAt || b.createdAt || 0) - (a.capturedAt || a.createdAt || 0))
					: [];
				this.refreshDerivedTripState();
				if (silent) this.lastSilentRefreshAt = Date.now();
				this.applyMapData(response?.map);
				this.syncAiRefreshHint();
				this.checkFinishedTripAiSummary();
				const status = response?.trip?.status;
				if (status === 'ACTIVE') {
					tripManager.setActiveTrip({
						tripId: this.tripId,
						title: response.trip.title,
						status,
						startTime: response.trip.startTime
					});
					locationTracker.ensureTracking(this.tripId);
				}
				this.startMapRefresh();
			} catch (error) {
				if (this.isTripRequestStale(requestTripId, requestSeq)) return;
				console.error('获取行程详情失败:', error);
				if (!this.tripDetail?.trip) {
					this.bootstrapTripDetail();
				}
				if (!silent) uni.showToast({ title: '获取行程详情失败', icon: 'none' });
			} finally {
				if (!silent && !this.isTripRequestStale(requestTripId, requestSeq)) this.loading = false;
			}
		},
		normalizeTripMedia(item) {
			return {
				id: item.id,
				type: String(item.type || '').toLowerCase() === 'video' ? 'video' : 'photo',
				url: item.url || '',
				thumbnailUrl: item.thumbnailUrl || item.url || '',
				locationName: item.location?.name || item.locationName || '',
				capturedAt: item.capturedAt,
				createdAt: item.createdAt,
				duration: this.normalizeDurationSeconds(item.duration ?? item.durationSec),
				caption: item.caption || '',
				lat: item.location?.lat ?? item.lat ?? '',
				lng: item.location?.lng ?? item.lng ?? '',
				processingStatus: item.processingStatus || '',
				bindingStatus: item.bindingStatus || '',
				privacyMode: item.privacyMode || 'PUBLIC',
				isCover: !!item.isCover,
				noteId: item.noteId || null,
				resolution: item.resolution || ''
			};
		},
		normalizeTripNote(item) {
			const mediaList = Array.isArray(item?.media) ? item.media : [];
			return {
				...item,
				title: item?.title || '',
				content: item?.content || item?.text || item?.body || '',
				locationName: item?.locationName || item?.location?.name || '',
				media: mediaList,
				mediaCount: Number(item?.mediaCount ?? mediaList.length ?? 0)
			};
		},
		parseMediaCoordinate(value) {
			if (value === '' || value === null || value === undefined) return null;
			const parsed = Number(value);
			return Number.isFinite(parsed) ? parsed : null;
		},
		normalizeDurationSeconds(value) {
			const total = Math.round(Number(value) || 0);
			return total > 0 ? total : 0;
		},
		privacyLabel(mode) {
			return {
				PUBLIC: '公开',
				MASKED: '模糊',
				PRIVATE: '私密'
			}[mode] || '公开';
		},
		storyMediaLocationText(block) {
			const media = block?.coverMedia || (Array.isArray(block?.mediaList) ? block.mediaList[0] : null);
			const privacyMode = String(media?.privacyMode || block?.privacyMode || 'PUBLIC').toUpperCase();
			const locationName = media?.locationName || block?.locationName || '';
			const hasLocation = !!(locationName || media?.point || block?.point);
			if (!hasLocation) return '';
			if (privacyMode === 'MASKED') return '位置已模糊';
			if (privacyMode === 'PRIVATE') return '位置私密';
			return locationName;
		},
		defaultMediaTitle(item) {
			if (!item) return '媒体资源';
			return item.type === 'video' ? '未命名视频' : '未命名照片';
		},
		buildOverviewSnapshot() {
			const trip = this.tripDetail?.trip || {};
			const placeCount = Number(trip.placeCount || this.tripDetail?.places?.length || 0);
			const noteCount = Number(this.notes.length || 0);
			const photoCount = Number(trip.photoCount || 0);
			const videoCount = Number(trip.videoCount || 0);
			const parts = [];
			if (trip.startTime) parts.push(`开始于 ${this.formatTime(trip.startTime)}`);
			if (trip.distanceText || trip.durationText) {
				parts.push(`累计行进 ${trip.distanceText || '0 km'}，历时 ${trip.durationText || this.formatDuration(trip.durationSec || 0)}`);
			}
			parts.push(`共记录了 ${placeCount} 个地点、${photoCount} 张照片、${videoCount} 段视频和 ${noteCount} 条笔记`);
			if (trip.status === 'FINISHED') parts.push('这段行程已经完成，适合回看路线、地点停留和内容沉淀');
			if (trip.status === 'ACTIVE') parts.push('行程仍在进行中，路线和内容还会继续增加');
			if (trip.status === 'PAUSED') parts.push('当前处于暂停状态，已有记录会继续保留在这次行程里');
			return `${parts.filter(Boolean).join('。')}。`;
		},
		buildStructuredOverview() {
			const trip = this.tripDetail?.trip || {};
			const placeCount = Number(trip.placeCount || this.tripDetail?.places?.length || 0);
			const noteCount = Number(this.notes.length || 0);
			const photoCount = Number(trip.photoCount || 0);
			const videoCount = Number(trip.videoCount || 0);
			const mediaCount = photoCount + videoCount;
			const parts = [];
			if (trip.startTime) parts.push(`这段行程开始于 ${this.formatTime(trip.startTime)}。`);
			if (trip.distanceText || trip.durationText) {
				parts.push(`累计行进 ${trip.distanceText || '0 km'}，持续 ${trip.durationText || this.formatDuration(trip.durationSec || 0)}。`);
			}
			parts.push(`共整理出 ${placeCount} 个地点、${mediaCount} 个媒体资源和 ${noteCount} 条笔记。`);
			if (trip.status === 'FINISHED') parts.push('这里更强调事实概览，方便快速了解这次行程的轨迹和内容。');
			if (trip.status === 'ACTIVE') parts.push('当前仍在进行中，地点和媒体数量还会继续增加。');
			if (trip.status === 'PAUSED') parts.push('当前处于暂停状态，已有记录会继续保留在本次行程中。');
			return parts.join('');
		},
		getAiRefreshHintKey() {
			return this.tripId ? `trip_ai_refresh_hint_${this.tripId}` : '';
		},
		syncAiRefreshHint() {
			const key = this.getAiRefreshHintKey();
			if (!key) {
				this.aiRefreshHintVisible = false;
				return;
			}
			const hasHint = !!uni.getStorageSync(key);
			const status = this.tripDetail?.trip?.status;
			this.aiRefreshHintVisible = hasHint && (status === 'FINISHED' || !!this.tripDetail?.aiSummary);
		},
		clearAiRefreshHint() {
			const key = this.getAiRefreshHintKey();
			if (key) uni.removeStorageSync(key);
			this.aiRefreshHintVisible = false;
		},
		dismissAiRefreshHint() {
			this.aiRefreshHintVisible = false;
		},
		checkFinishedTripAiSummary() {
			if (this.aiSummaryPrompted) return;
			if (this.tripDetail?.trip?.status !== 'FINISHED') return;
			this.aiSummaryPrompted = true;
		},
		async handleRegeneratePlaces() {
			if (this.placeRefreshing) return;
			this.placeRefreshing = true;
			try {
				await placeApi.regenerate(this.tripId);
				uni.showToast({ title: '地点已重新生成', icon: 'success' });
				await this.refreshTripContent({ silent: true });
			} catch (error) {
				console.error('重新生成地点失败:', error);
				uni.showToast({ title: '重新生成失败', icon: 'none' });
			} finally {
				this.placeRefreshing = false;
			}
		},
		goToCreatePlace() {
			uni.navigateTo({ url: `/pages/place-detail/place-detail?tripId=${this.tripId}` });
		},
		handleAiSummaryAction() {
			if (this.aiRefreshing) return;
			uni.showModal({
				title: '重新生成 AI 总结',
				content: '将根据当前行程数据重新生成 AI 总结，旧版本会保留在历史记录中。',
				confirmText: '生成',
				success: ({ confirm }) => {
					if (confirm) this.refreshAiSummary();
				}
			});
		},
		async refreshAiSummary() {
			if (!this.tripId || this.aiRefreshing) return;
			this.aiRefreshing = true;
			try {
				const summary = await aiSummaryApi.regenerate(this.tripId, '用户手动重新生成');
				if (!this.tripDetail) this.tripDetail = {};
				if (!this.tripDetail.trip) this.tripDetail.trip = {};
				this.tripDetail.aiSummary = summary;
				this.tripDetail.trip.summaryText = summary?.overview || this.tripDetail.trip.summaryText;
				this.clearAiRefreshHint();
				uni.showToast({ title: 'AI 总结已更新', icon: 'success' });
			} catch (error) {
				console.error('刷新 AI 总结失败:', error);
				uni.showToast({ title: '刷新总结失败', icon: 'none' });
			} finally {
				this.aiRefreshing = false;
			}
		},
		async showAiHistory() {
			try {
				this.aiHistoryList = await aiSummaryApi.getHistory(this.tripId);
				this.showAiHistoryModal = true;
			} catch (error) {
				console.error('获取 AI 历史失败:', error);
				uni.showToast({ title: '获取历史失败', icon: 'none' });
			}
		},
		async rollbackAiSummary(item) {
			uni.showModal({
				title: '恢复此版本',
				content: '确定要恢复到这个版本的 AI 总结吗？',
				success: async ({ confirm }) => {
					if (!confirm) return;
					try {
						const result = await aiSummaryApi.rollback(this.tripId, item.id);
						if (!this.tripDetail) this.tripDetail = {};
						if (!this.tripDetail.trip) this.tripDetail.trip = {};
						this.tripDetail.aiSummary = result;
						this.tripDetail.trip.summaryText = result?.overview || this.tripDetail.trip.summaryText;
						this.aiHistoryList = await aiSummaryApi.getHistory(this.tripId);
						uni.showToast({ title: '已恢复', icon: 'success' });
					} catch (error) {
						console.error('恢复 AI 总结失败:', error);
						uni.showToast({ title: '恢复失败', icon: 'none' });
					}
				}
			});
		},
		changePage(index) {
			if (index < 0 || index >= this.pageTabs.length) return;
			this.currentPage = index;
		},
		handlePageTouchStart(event) {
			const touch = event?.changedTouches?.[0] || event?.touches?.[0];
			if (!touch) return;
			this.pageTouchStartX = Number(touch.clientX ?? touch.pageX ?? 0);
			this.pageTouchStartY = Number(touch.clientY ?? touch.pageY ?? 0);
		},
		handlePageTouchEnd(event) {
			const touch = event?.changedTouches?.[0] || event?.touches?.[0];
			if (!touch || this.pageTouchStartX === null || this.pageTouchStartY === null) {
				this.clearPageTouch();
				return;
			}
			const endX = Number(touch.clientX ?? touch.pageX ?? 0);
			const endY = Number(touch.clientY ?? touch.pageY ?? 0);
			const deltaX = endX - this.pageTouchStartX;
			const deltaY = endY - this.pageTouchStartY;
			this.clearPageTouch();
			if (Math.abs(deltaY) > 60 || Math.abs(deltaX) < 80 || Math.abs(deltaX) <= Math.abs(deltaY)) {
				return;
			}
			if (deltaX < 0) {
				this.changePage(this.currentPage + 1);
				return;
			}
			this.changePage(this.currentPage - 1);
		},
		clearPageTouch() {
			this.pageTouchStartX = null;
			this.pageTouchStartY = null;
		},
		handlePageSwiperChange(event) {
			const nextPage = Number(event?.detail?.current ?? 0);
			if (nextPage >= 0 && nextPage < this.pageTabs.length) {
				this.currentPage = nextPage;
			}
		},
		openEditTripModal() {
			this.editTripForm = {
				title: this.tripDetail?.trip?.title || '',
				privacyMode: this.tripDetail?.trip?.privacyMode || 'PUBLIC'
			};
			this.showEditTripModal = true;
		},
		closeEditTripModal() {
			this.showEditTripModal = false;
		},
		async saveTripEdit() {
			if (this.savingTripEdit || !this.tripId) return;
			const title = (this.editTripForm.title || '').trim();
			if (!title) {
				uni.showToast({ title: '请先填写行程名称', icon: 'none' });
				return;
			}
			this.savingTripEdit = true;
			try {
				await tripApi.update(this.tripId, {
					title,
					privacyMode: this.editTripForm.privacyMode
				});
				if (this.tripDetail?.trip) {
					this.tripDetail.trip = {
						...this.tripDetail.trip,
						title,
						privacyMode: this.editTripForm.privacyMode
					};
				}
				this.showEditTripModal = false;
				uni.showToast({ title: '行程已更新', icon: 'success' });
				this.queueBackgroundTripRefresh();
			} catch (error) {
				console.error('更新行程失败:', error);
				uni.showToast({ title: '更新行程失败', icon: 'none' });
			} finally {
				this.savingTripEdit = false;
			}
		},
		resolveStoryBlockRef(block) {
			const rawId = String(block?.id || '');
			if (rawId.startsWith('trip-start-')) return { refType: 'TRIP_START', refId: Number(this.tripId) || null };
			if (rawId.startsWith('trip-end-')) return { refType: 'TRIP_END', refId: Number(this.tripId) || null };
			if (rawId.startsWith('place-')) return { refType: 'PLACE_SUMMARY', refId: Number(rawId.replace('place-', '')) || null };
			if (rawId.startsWith('photo-')) return { refType: 'PHOTO', refId: Number(rawId.replace('photo-', '')) || null };
			if (rawId.startsWith('video-')) return { refType: 'VIDEO', refId: Number(rawId.replace('video-', '')) || null };
			if (rawId.startsWith('note-')) return { refType: 'TRIP_NOTE', refId: Number(rawId.replace('note-', '')) || null };
			return null;
		},
		openStoryEditor(block) {
			const ref = this.resolveStoryBlockRef(block);
			if (!block || !ref?.refId) {
				uni.showToast({ title: '这个故事块暂不支持编辑', icon: 'none' });
				return;
			}
			this.editingStoryBlock = block;
			this.storyEditForm = {
				title: block.title || '',
				text: block.text || '',
				isHidden: false
			};
			this.showStoryEditor = true;
		},
		closeStoryEditor() {
			this.showStoryEditor = false;
			this.editingStoryBlock = null;
			this.storyEditForm = {
				title: '',
				text: '',
				isHidden: false
			};
		},
		async saveStoryEdit() {
			if (!this.tripId || !this.editingStoryBlock || this.savingStoryEdit) return;
			const ref = this.resolveStoryBlockRef(this.editingStoryBlock);
			if (!ref?.refId) {
				uni.showToast({ title: '无法识别故事块来源', icon: 'none' });
				return;
			}
			this.savingStoryEdit = true;
			try {
				await storyApi.upsertOverride(this.tripId, {
					refType: ref.refType,
					refId: ref.refId,
					title: (this.storyEditForm.title || '').trim(),
					textContent: (this.storyEditForm.text || '').trim(),
					isHidden: false
				});
				if (Array.isArray(this.tripDetail?.storyBlocks)) {
					const target = this.tripDetail.storyBlocks.find((item) => String(item.id) === String(this.editingStoryBlock.id));
					if (target) {
						this.$set(target, 'title', (this.storyEditForm.title || '').trim());
						this.$set(target, 'text', (this.storyEditForm.text || '').trim());
					}
				}
				uni.showToast({ title: '故事流已更新', icon: 'success' });
				this.closeStoryEditor();
				this.queueBackgroundTripRefresh();
			} catch (error) {
				console.error('保存故事流编辑失败:', error);
				uni.showToast({ title: '保存失败', icon: 'none' });
			} finally {
				this.savingStoryEdit = false;
			}
		},
		async refreshMap(forceRefreshDetail = false) {
			if (!this.tripId) return;
			const requestTripId = this.tripId;
			const requestSeq = ++this.mapRequestSeq;
			try {
				const mapData = await tripApi.getMap(requestTripId);
				if (this.isMapRequestStale(requestTripId, requestSeq)) return;
				if (this.tripDetail) this.tripDetail.map = mapData;
				this.applyMapData(mapData);
				if (forceRefreshDetail || mapData?.routeSyncStatus === 'REFRESHING' || mapData?.routeSyncStatus === 'PENDING') {
					await this.refreshTripContent({ silent: true });
				}
			} catch (error) {
				if (this.isMapRequestStale(requestTripId, requestSeq)) return;
				console.error('刷新地图失败:', error);
			}
		},
		startMapRefresh() {
			this.stopMapRefresh();
			const status = this.tripDetail?.trip?.status;
			const routeSyncStatus = this.tripDetail?.map?.routeSyncStatus;
			const shouldPollRoute = routeSyncStatus === 'REFRESHING' || routeSyncStatus === 'PENDING';
			if (!['ACTIVE', 'PAUSED', 'PROCESSING'].includes(status) && !shouldPollRoute) return;
			const interval = status === 'PROCESSING' || shouldPollRoute ? 5000 : 30000;
			this.mapRefreshTimer = setInterval(() => {
				this.refreshMap(status === 'PROCESSING');
			}, interval);
		},
		stopMapRefresh() {
			if (this.mapRefreshTimer) {
				clearInterval(this.mapRefreshTimer);
				this.mapRefreshTimer = null;
			}
		},
		previewPhoto(url) {
			if (!url) return;
			uni.previewImage({ urls: [url], current: 0 });
		},
		previewStoryMedia(media) {
			if (!media?.url) return;
			if (String(media.type).toUpperCase() === 'VIDEO') {
				this.previewVideoItem = {
					url: media.url,
					thumbnailUrl: media.thumbnailUrl || '',
					type: 'video',
					duration: this.normalizeDurationSeconds(media.duration ?? media.durationSec)
				};
				this.previewVideoVisible = true;
				return;
			}
			this.previewPhoto(media.url);
		},
		previewTripMedia(item) {
			if (!item?.url) return;
			if (item.type === 'video') {
				this.previewVideoItem = item;
				this.previewVideoVisible = true;
				return;
			}
			const urls = this.tripMedia.filter(media => media.type === 'photo' && media.url).map(media => media.url);
			uni.previewImage({ urls: urls.length ? urls : [item.url], current: item.url });
		},
		previewNoteMedia(note, media) {
			if (!media?.url) return;
			if (String(media.type).toUpperCase() === 'VIDEO') {
				this.previewVideoItem = {
					...media,
					type: 'video',
					duration: this.normalizeDurationSeconds(media.duration ?? media.durationSec)
				};
				this.previewVideoVisible = true;
				return;
			}
			const urls = (note?.media || []).filter(item => String(item.type).toUpperCase() !== 'VIDEO' && item.url).map(item => item.url);
			uni.previewImage({ urls: urls.length ? urls : [media.url], current: media.url });
		},
		closeVideoPreview() {
			this.previewVideoVisible = false;
			this.previewVideoItem = null;
		},
		handleTripMediaMetadataLoaded(item, event) {
			const duration = this.normalizeDurationSeconds(event?.detail?.duration ?? event?.detail?.durationSec ?? event?.target?.duration);
			if (!duration || !item) return;
			const target = this.tripMedia.find(media => media.id === item.id && media.type === item.type);
			if (target && target.duration !== duration) this.$set(target, 'duration', duration);
			if (this.previewVideoItem?.id === item.id && this.previewVideoItem?.type === item.type) {
				this.$set(this.previewVideoItem, 'duration', duration);
			}
			if (this.editingMediaItem?.id === item.id && this.editingMediaItem?.type === item.type) {
				this.$set(this.editingMediaItem, 'duration', duration);
			}
		},
		openMediaSettings(item) {
			if (!item) return;
			this.editingMediaItem = item;
			this.mediaSettingsForm = {
				caption: item.caption || '',
				privacyMode: item.privacyMode || 'PUBLIC',
				isCover: !!item.isCover,
				locationName: item.locationName || '',
				lat: item.lat === '' || item.lat === null || item.lat === undefined ? '' : String(item.lat),
				lng: item.lng === '' || item.lng === null || item.lng === undefined ? '' : String(item.lng)
			};
			this.mediaSettingsVisible = true;
		},
		closeMediaSettings() {
			this.closeMediaLocationPicker();
			this.mediaSettingsVisible = false;
			this.editingMediaItem = null;
			this.mediaSettingsForm = {
				caption: '',
				privacyMode: 'PUBLIC',
				isCover: false,
				locationName: '',
				lat: '',
				lng: ''
			};
		},
		async saveMediaSettings() {
			if (!this.editingMediaItem || this.savingMediaSettings) return;
			this.savingMediaSettings = true;
			try {
				const isPhoto = this.editingMediaItem.type === 'photo';
				const infoPayload = {
					userCaption: this.mediaSettingsForm.caption,
					privacyMode: this.mediaSettingsForm.privacyMode
				};
				if (isPhoto) {
					infoPayload.isCover = this.mediaSettingsForm.isCover;
					await photoApi.updateInfo(this.editingMediaItem.id, infoPayload);
				} else {
					await videoApi.updateInfo(this.editingMediaItem.id, infoPayload);
				}
				const lat = this.parseMediaCoordinate(this.mediaSettingsForm.lat);
				const lng = this.parseMediaCoordinate(this.mediaSettingsForm.lng);
				const hasCoordinate = lat !== null && lng !== null;
				const assistPayload = hasCoordinate ? {
					locationName: this.mediaSettingsForm.locationName || null,
					manualLat: lat,
					manualLng: lng,
					coordType: 'GCJ02',
					locationMode: 'MANUAL'
				} : {
					locationName: null,
					locationMode: 'NONE'
				};
				if (isPhoto) {
					await photoApi.updateAssist(this.editingMediaItem.id, assistPayload);
				} else {
					await videoApi.updateAssist(this.editingMediaItem.id, assistPayload);
				}
				const target = this.tripMedia.find((media) => media.id === this.editingMediaItem.id && media.type === this.editingMediaItem.type);
				if (target) {
					target.caption = this.mediaSettingsForm.caption;
					target.privacyMode = this.mediaSettingsForm.privacyMode;
					target.locationName = hasCoordinate ? (this.mediaSettingsForm.locationName || '') : '';
					target.lat = hasCoordinate ? lat : '';
					target.lng = hasCoordinate ? lng : '';
					if (isPhoto) target.isCover = !!this.mediaSettingsForm.isCover;
				}
				uni.showToast({ title: '媒体设置已保存', icon: 'success' });
				this.closeMediaSettings();
				this.queueBackgroundTripRefresh();
			} catch (error) {
				console.error('保存媒体设置失败:', error);
				uni.showToast({ title: '保存失败', icon: 'none' });
			} finally {
				this.savingMediaSettings = false;
			}
		},
		deleteTripMedia(item) {
			if (!item) return;
			uni.showModal({
				title: '删除媒体',
				content: '删除后无法恢复，确定继续吗？',
				success: async ({ confirm }) => {
					if (!confirm) return;
					try {
						if (item.type === 'photo') {
							await photoApi.delete(item.id);
						} else {
							await videoApi.delete(item.id);
						}
						this.tripMedia = this.tripMedia.filter(media => !(media.id === item.id && media.type === item.type));
						if (this.previewVideoItem?.id === item.id && this.previewVideoItem?.type === item.type) {
							this.closeVideoPreview();
						}
						if (this.editingMediaItem?.id === item.id && this.editingMediaItem?.type === item.type) {
							this.closeMediaSettings();
						}
						this.refreshDerivedTripState();
						uni.showToast({ title: '已删除', icon: 'success' });
						this.queueBackgroundTripRefresh();
					} catch (error) {
						console.error('删除媒体失败:', error);
						uni.showToast({ title: '删除失败', icon: 'none' });
					}
				}
			});
		},
		confirmDeleteTripMedia(item) {
			if (!item) return;
			this.deleteTripMedia(item);
		},
		formatMediaDuration(seconds) {
			const total = this.normalizeDurationSeconds(seconds);
			if (!total) return '0:00';
			const mins = Math.floor(total / 60);
			const secs = total % 60;
			return `${mins}:${String(secs).padStart(2, '0')}`;
		},
		clearSelectedMediaLocation() {
			this.mediaSettingsForm.locationName = '';
			this.mediaSettingsForm.lat = '';
			this.mediaSettingsForm.lng = '';
		},
		openMediaLocationPicker() {
			if (!this.editingMediaItem) return;
			const lat = this.parseMediaCoordinate(this.mediaSettingsForm.lat);
			const lng = this.parseMediaCoordinate(this.mediaSettingsForm.lng);
			const hasCoordinate = lat !== null && lng !== null;
			const baseLocation = hasCoordinate ? {
				lat,
				lng,
				name: this.mediaSettingsForm.locationName || '已选地点',
				address: '',
				coordType: 'GCJ02'
			} : {
				...this.getMediaPickerFallbackCenter(),
				name: '地图中心点',
				address: '',
				coordType: 'GCJ02'
			};
			this.mediaPickerMapCenter = {
				lat: Number(baseLocation.lat) || DEFAULT_MAP_CENTER.lat,
				lng: Number(baseLocation.lng) || DEFAULT_MAP_CENTER.lng
			};
			this.applyMediaPickerLocation(hasCoordinate ? { ...baseLocation } : null);
			this.mediaPickerScale = 15;
			this.showMediaLocationPicker = true;
			this.$nextTick(() => {
				setTimeout(() => {
					this.mediaPickerMapContext = uni.createMapContext('trip-detail-media-location-map', this);
					if (!this.mediaPickerSelectedLocation) this.captureMediaPickerCenter(true);
				}, 120);
			});
		},
		applyMediaPickerLocation(location) {
			this.mediaPickerSelectedLocation = location ? { ...location } : null;
			this.mediaPickerLocationNameInput = location?.name || '';
		},
		closeMediaLocationPicker() {
			if (this.mediaPickerCaptureTimer) {
				clearTimeout(this.mediaPickerCaptureTimer);
				this.mediaPickerCaptureTimer = null;
			}
			this.showMediaLocationPicker = false;
			this.mediaPickerSelectedLocation = null;
			this.mediaPickerLocationNameInput = '';
			this.mediaPickerMapContext = null;
		},
		buildMediaResolvedLocation(lat, lng, geoResult, fallbackName = '已选地点', coordType = 'GCJ02') {
			return {
				lat,
				lng,
				name: geoResult?.name || geoResult?.poiName || fallbackName || '已选地点',
				address: geoResult?.address || '',
				coordType
			};
		},
		async reverseResolveMediaLocation(lat, lng, fallbackName = '已选地点', coordType = 'GCJ02', silent = true) {
			try {
				const result = await geocodingApi.reverse(lat, lng, coordType);
				return this.buildMediaResolvedLocation(lat, lng, result, fallbackName, coordType);
			} catch (error) {
				if (!silent) uni.showToast({ title: '地点解析失败', icon: 'none' });
				return this.buildMediaResolvedLocation(lat, lng, null, fallbackName, coordType);
			}
		},
		formatMediaLocationText(location) {
			if (!location) return '无坐标信息';
			const coordText = `${Number(location.lat).toFixed(6)}, ${Number(location.lng).toFixed(6)}`;
			return location.address ? `${location.address} | ${coordText}` : coordText;
		},
		getMediaPickerFallbackCenter() {
			const lat = Number(this.mediaPickerMapCenter?.lat);
			const lng = Number(this.mediaPickerMapCenter?.lng);
			if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
			return { ...DEFAULT_MAP_CENTER };
		},
		handleMediaPickerRegionChange(event) {
			if (event.type !== 'end') return;
			if (typeof event.detail?.scale === 'number') this.mediaPickerScale = event.detail.scale;
			if (this.mediaPickerCaptureTimer) clearTimeout(this.mediaPickerCaptureTimer);
			this.mediaPickerCaptureTimer = setTimeout(() => {
				this.captureMediaPickerCenter(true);
			}, 180);
		},
		getMediaPickerCenterLocation() {
			return new Promise((resolve) => {
				if (!this.mediaPickerMapContext || !this.mediaPickerMapContext.getCenterLocation) {
					this.mediaPickerMapContext = uni.createMapContext('trip-detail-media-location-map', this);
				}
				if (!this.mediaPickerMapContext || !this.mediaPickerMapContext.getCenterLocation) {
					const fallback = this.getMediaPickerFallbackCenter();
					resolve({ latitude: fallback.lat, longitude: fallback.lng });
					return;
				}
				this.mediaPickerMapContext.getCenterLocation({
					success: (res) => resolve(res),
					fail: () => {
						const fallback = this.getMediaPickerFallbackCenter();
						resolve({ latitude: fallback.lat, longitude: fallback.lng });
					}
				});
			});
		},
		async captureMediaPickerCenter(silent = false) {
			const center = await this.getMediaPickerCenterLocation();
			if (!center) {
				if (!silent) uni.showToast({ title: '读取地图中心失败', icon: 'none' });
				return;
			}
			this.mediaPickerMapCenter = { lat: center.latitude, lng: center.longitude };
			const seq = ++this.mediaPickerResolveSeq;
			const resolvedLocation = await this.reverseResolveMediaLocation(center.latitude, center.longitude, '地图中心点', 'GCJ02', true);
			if (seq !== this.mediaPickerResolveSeq) return;
			this.applyMediaPickerLocation(resolvedLocation);
			if (!silent) uni.showToast({ title: '已更新中心点', icon: 'success' });
		},
		async moveMediaPickerToCurrentLocation() {
			const granted = await ensurePermission('scope.userLocation', {
				title: '位置权限',
				content: '地图选点需要访问当前位置'
			});
			if (!granted) return;
			uni.getLocation({
				type: 'gcj02',
				success: async (res) => {
					this.mediaPickerMapCenter = { lat: res.latitude, lng: res.longitude };
					const resolvedLocation = await this.reverseResolveMediaLocation(res.latitude, res.longitude, '当前位置', 'GCJ02', true);
					this.applyMediaPickerLocation(resolvedLocation);
				},
				fail: () => {
					uni.showToast({ title: '定位失败', icon: 'none' });
				}
			});
		},
		async chooseMediaPickerNativeLocation() {
			const granted = await ensurePermission('scope.userLocation', {
				title: '位置权限',
				content: '系统选点需要访问位置能力'
			});
			if (!granted) return;
			uni.chooseLocation({
				success: (res) => {
					this.mediaPickerMapCenter = { lat: res.latitude, lng: res.longitude };
					this.applyMediaPickerLocation({
						lat: res.latitude,
						lng: res.longitude,
						name: res.name || '系统选点',
						address: res.address || '',
						coordType: 'GCJ02'
					});
				}
			});
		},
		clearMediaPickerSelection() {
			this.applyMediaPickerLocation(null);
		},
		async useCurrentMediaPickerCenter() {
			await this.captureMediaPickerCenter(true);
			if (!this.mediaPickerSelectedLocation) {
				uni.showToast({ title: '请先选择地点', icon: 'none' });
				return;
			}
			await this.confirmMediaLocationPicker();
		},
		async confirmMediaLocationPicker() {
			if (!this.mediaPickerSelectedLocation) {
				await this.captureMediaPickerCenter(true);
			}
			if (!this.mediaPickerSelectedLocation) {
				uni.showToast({ title: '请先选择地点', icon: 'none' });
				return;
			}
			const selectedLocation = {
				...this.mediaPickerSelectedLocation,
				name: (this.mediaPickerLocationNameInput || this.mediaPickerSelectedLocation.name || '').trim() || '已选地点',
				coordType: this.mediaPickerSelectedLocation.coordType || 'GCJ02'
			};
			this.mediaSettingsForm.locationName = selectedLocation.name || '';
			this.mediaSettingsForm.lat = selectedLocation.lat == null ? '' : String(selectedLocation.lat);
			this.mediaSettingsForm.lng = selectedLocation.lng == null ? '' : String(selectedLocation.lng);
			this.closeMediaLocationPicker();
		},
		getStoryVideoDurationKey(block) {
			if (!block) return '';
			const mediaId = block.coverMedia?.id || block.refId || block.id || '';
			return `${block.type || 'VIDEO'}-${mediaId}`;
		},
		resolveStoryVideoDuration(block) {
			const cacheKey = this.getStoryVideoDurationKey(block);
			const cachedDuration = cacheKey ? this.storyVideoDurations[cacheKey] : 0;
			if (cachedDuration) return cachedDuration;
			return this.normalizeDurationSeconds(block?.coverMedia?.durationSec ?? block?.coverMedia?.duration);
		},
		handleStoryVideoLoadedMetadata(block, event) {
			const cacheKey = this.getStoryVideoDurationKey(block);
			if (!cacheKey) return;
			const duration = this.normalizeDurationSeconds(event?.detail?.duration ?? event?.detail?.durationSec ?? event?.target?.duration);
			if (!duration) return;
			this.$set(this.storyVideoDurations, cacheKey, duration);
			if (block?.coverMedia && !this.normalizeDurationSeconds(block.coverMedia.durationSec)) {
				this.$set(block.coverMedia, 'durationSec', duration);
			}
		},
		formatStoryVideoDuration(seconds) {
			const total = this.normalizeDurationSeconds(seconds);
			if (!total) return '0s';
			if (total < 60) return `${total}s`;
			if (total < 3600) {
				const mins = Math.floor(total / 60);
				const secs = total % 60;
				return `${mins}分${String(secs).padStart(2, '0')}秒`;
			}
			const hours = Math.floor(total / 3600);
			const mins = Math.floor((total % 3600) / 60);
			const secs = total % 60;
			return `${hours}时${String(mins).padStart(2, '0')}分${String(secs).padStart(2, '0')}秒`;
		},
		applyMapData(mapData) {
			if (!mapData) {
				this.mapCenter = { ...DEFAULT_MAP_CENTER };
				this.polylines = [];
				this.markers = [];
				return;
			}
			let centerPoints = null;
			if (mapData.reconstructedSegments?.[0]?.points?.length) centerPoints = mapData.reconstructedSegments[0].points;
			else if (mapData.reconstructedPolyline?.points?.length) centerPoints = mapData.reconstructedPolyline.points;
			else if (mapData.matchedSegments?.[0]?.points?.length) centerPoints = mapData.matchedSegments[0].points;
			else if (mapData.matchedPolyline?.points?.length) centerPoints = mapData.matchedPolyline.points;
			else if (mapData.rawSegments?.[0]?.points?.length) centerPoints = mapData.rawSegments[0].points;
			else if (mapData.rawPolyline?.points?.length) centerPoints = mapData.rawPolyline.points;
			if (centerPoints?.length) {
				const firstPoint = centerPoints[0];
				this.mapCenter = {
					lat: parseFloat(firstPoint.lat) || DEFAULT_MAP_CENTER.lat,
					lng: parseFloat(firstPoint.lng) || DEFAULT_MAP_CENTER.lng
				};
			}
			this.polylines = this.buildPolylines(mapData);
			const markerSources = [
				...(Array.isArray(mapData.markers) ? mapData.markers : []),
				...(Array.isArray(mapData.mediaMarkers) ? mapData.mediaMarkers : [])
			];
			this.markers = markerSources.map((marker, index) => ({
				id: marker.id || index,
				latitude: parseFloat(marker.point?.lat || marker.lat) || 0,
				longitude: parseFloat(marker.point?.lng || marker.lng) || 0,
				title: marker.title || '',
				iconPath: this.resolveMarkerIcon(marker),
				width: marker.coverUrl || marker.iconUrl ? 42 : 30,
				height: marker.coverUrl || marker.iconUrl ? 42 : 30
			})).filter(marker => marker.latitude && marker.longitude);
		},
		resolveMarkerIcon(marker) {
			return marker?.coverUrl || marker?.iconUrl || '/static/logo.png';
		},
		buildPolylines(mapData) {
			const polylines = [];
			const pushPolyline = (points, color, width, dottedLine = false) => {
				const converted = this.convertToMapPoints(points);
				if (!converted.length) return;
				polylines.push({
					points: converted,
					color,
					width,
					borderWidth: 2,
					borderColor: '#FFFFFF',
					dottedLine
				});
			};
			if (Array.isArray(mapData.rawSegments)) {
				mapData.rawSegments.forEach(segment => pushPolyline(segment.points, segment.color || '#FF4444', segment.width || 3, segment.dottedLine !== false));
			} else if (mapData.rawPolyline?.points?.length) {
				pushPolyline(mapData.rawPolyline.points, '#FF4444', 3, true);
			}
			if (Array.isArray(mapData.matchedSegments)) {
				mapData.matchedSegments.forEach(segment => pushPolyline(segment.points, segment.color || '#FF9500', segment.width || 4, segment.dottedLine === true));
			} else if (mapData.matchedPolyline?.points?.length) {
				pushPolyline(mapData.matchedPolyline.points, '#FF9500', 4);
			}
			if (Array.isArray(mapData.reconstructedSegments)) {
				mapData.reconstructedSegments.forEach(segment => pushPolyline(segment.points, segment.color || '#007AFF', segment.width || 6, segment.dottedLine === true));
			} else if (mapData.reconstructedPolyline?.points?.length) {
				pushPolyline(mapData.reconstructedPolyline.points, '#007AFF', 6);
			}
			return polylines;
		},
		convertToMapPoints(points) {
			if (!Array.isArray(points)) return [];
			return points.map(point => {
				if (!point) return null;
				let lat = null;
				let lng = null;
				if (point.lat !== undefined && point.lng !== undefined) {
					lat = parseFloat(point.lat);
					lng = parseFloat(point.lng);
				} else if (point.latitude !== undefined && point.longitude !== undefined) {
					lat = parseFloat(point.latitude);
					lng = parseFloat(point.longitude);
				}
				if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0 || lng === 0) return null;
				return { latitude: lat, longitude: lng };
			}).filter(Boolean);
		},
		formatTime(value) {
			if (!value) return '未知';
			const date = new Date(value);
			if (Number.isNaN(date.getTime())) return '未知';
			return date.toLocaleString('zh-CN', {
				year: 'numeric',
				month: '2-digit',
				day: '2-digit',
				hour: '2-digit',
				minute: '2-digit'
			});
		},
		formatDuration(seconds) {
			const total = Math.max(0, Math.round(Number(seconds) || 0));
			if (!total) return '0 分钟';
			if (total < 60) return `${total} 秒`;
			if (total < 3600) return `${Math.floor(total / 60)} 分钟`;
			const hours = Math.floor(total / 3600);
			const minutes = Math.floor((total % 3600) / 60);
			return `${hours} 小时 ${minutes} 分钟`;
		},
		getStatusClass(status) {
			if (!status) return '';
			return {
				ACTIVE: 'active',
				PAUSED: 'paused',
				PROCESSING: 'processing',
				FINISHED: 'finished'
			}[status] || String(status).toLowerCase();
		},
		getStatusText(status) {
			if (!status) return '';
			return {
				ACTIVE: '进行中',
				PAUSED: '暂停中',
				PROCESSING: '处理中',
				FINISHED: '已完成'
			}[status] || status;
		},
		async pauseTrip() {
			uni.showModal({
				title: '暂停行程',
				content: '确定要暂停当前行程吗？',
				success: async ({ confirm }) => {
					if (!confirm) return;
					try {
						await tripApi.pause(this.tripId);
						if (this.tripDetail?.trip) this.tripDetail.trip.status = 'PAUSED';
						tripManager.setActiveTrip(null);
						locationTracker.stopTracking();
						uni.showToast({ title: '行程已暂停', icon: 'success' });
						this.queueBackgroundTripRefresh();
					} catch (error) {
						uni.showToast({ title: '暂停行程失败', icon: 'none' });
					}
				}
			});
		},
		async resumeTrip() {
			try {
				await tripApi.resume(this.tripId);
				if (this.tripDetail?.trip) this.tripDetail.trip.status = 'ACTIVE';
				tripManager.setActiveTrip({
					tripId: this.tripId,
					title: this.tripDetail?.trip?.title,
					status: 'ACTIVE',
					startTime: this.tripDetail?.trip?.startTime
				});
				locationTracker.ensureTracking(this.tripId);
				uni.showToast({ title: '行程已恢复', icon: 'success' });
				this.queueBackgroundTripRefresh();
			} catch (error) {
				uni.showToast({ title: '恢复行程失败', icon: 'none' });
			}
		},
		async finishTrip() {
			uni.showModal({
				title: '结束行程',
				content: '确定要结束当前行程吗？结束后无法恢复。',
				success: async ({ confirm }) => {
					if (!confirm) return;
					try {
						locationTracker.stopTracking(true);
						await new Promise(resolve => setTimeout(resolve, 500));
						await tripApi.finish(this.tripId);
						tripManager.setActiveTrip(null);
						uni.showToast({ title: '行程已结束', icon: 'success' });
						setTimeout(() => {
							uni.redirectTo({ url: `/pages/trip-detail/trip-detail?id=${this.tripId}` });
						}, 1500);
					} catch (error) {
						console.error('结束行程失败', error);
						uni.showToast({ title: '结束行程失败', icon: 'none' });
					}
				}
			});
		},
		viewFullMap() {
			uni.navigateTo({ url: `/pages/trip-map/trip-map?tripId=${this.tripId}` });
		},
		viewHeatmap() {
			uni.navigateTo({ url: `/pages/trip-heatmap/trip-heatmap?tripId=${this.tripId}` });
		},
		openSharePreview() {
			if (!this.canShareTrip) {
				uni.showToast({ title: '当前行程不可分享', icon: 'none' });
				return;
			}
			uni.navigateTo({ url: `/pages/trip-share/trip-share?tripId=${this.tripId}` });
		},
		async handlePlaceClick(place) {
			if (!place?.id) {
				uni.showToast({ title: '地点信息不完整', icon: 'none' });
				return;
			}
			if (this.backgroundRefreshTimer || this.backgroundRefreshPromise) {
				await this.flushQueuedTripRefresh();
			}
			const ready = await this.ensurePlaceReady(place.id);
			if (!ready) {
				uni.showToast({ title: '地点仍在同步，请稍后再试', icon: 'none' });
				this.queueBackgroundTripRefresh();
				return;
			}
			uni.navigateTo({ url: `/pages/place-detail/place-detail?tripId=${this.tripId}&placeId=${place.id}` });
		},
		async editNote(note) {
			if (!note?.id) {
				uni.showToast({ title: '笔记信息不完整', icon: 'none' });
				return;
			}
			if (this.backgroundRefreshTimer || this.backgroundRefreshPromise) {
				await this.flushQueuedTripRefresh();
			}
			const ready = await this.ensureNoteReady(note.id);
			if (!ready) {
				uni.showToast({ title: '笔记仍在同步，请稍后再试', icon: 'none' });
				this.queueBackgroundTripRefresh();
				return;
			}
			uni.navigateTo({ url: `/pages/note-edit/note-edit?tripId=${this.tripId}&noteId=${note.id}` });
		},
		addNote() {
			uni.navigateTo({ url: `/pages/note-edit/note-edit?tripId=${this.tripId}` });
		},
		uploadMedia() {
			uni.navigateTo({ url: `/pages/media-upload/media-upload?tripId=${this.tripId}` });
		},
		viewReport() {
			uni.navigateTo({ url: `/pages/trip-report/trip-report?tripId=${this.tripId}` });
		},
		handleDetailMapTouchStart() {},
		handleDetailMapTouchEnd() {},
		markertap(event) {
			console.log('标记点点击', event);
		},
		controltap(event) {
			console.log('控件点击', event);
		},
		regionchange(event) {
			void event;
		}
	}
};
</script>

  <style>
  	.container {
  		min-height: 100vh;
  		background: linear-gradient(180deg, #f4f6fb 0%, #eef2ff 100%);
  		padding-bottom: 136rpx;
  	}

  	.trip-header {
  		margin: 24rpx 24rpx 0;
  		padding: 34rpx 30rpx;
  		border-radius: 30rpx;
  		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
  		color: #fff;
  		box-shadow: 0 18rpx 40rpx rgba(36, 87, 245, 0.16);
  	}

  	.header-content {
  		display: flex;
  		flex-direction: column;
  		gap: 20rpx;
  	}

  	.trip-info {
  		flex: 1;
  	}

  	.trip-status {
  		display: inline-block;
  		padding: 8rpx 18rpx;
  		border-radius: 999rpx;
  		font-size: 21rpx;
  		font-weight: 700;
  		margin-bottom: 16rpx;
  		background: rgba(255, 255, 255, 0.16);
  		backdrop-filter: blur(6rpx);
  	}

  	.trip-status.processing {
  		animation: pulse 1.5s ease-in-out infinite;
  	}

  	@keyframes pulse {
  		0%, 100% { opacity: 1; }
  		50% { opacity: 0.62; }
  	}

  	.trip-title {
  		display: block;
  		margin-bottom: 16rpx;
  		font-size: 38rpx;
  		font-weight: 700;
  	}

  	.trip-meta {
  		display: flex;
  		align-items: center;
  		flex-wrap: wrap;
  		gap: 14rpx;
  		font-size: 22rpx;
  		color: rgba(255, 255, 255, 0.82);
  	}

  	.meta-separator {
  		color: rgba(255, 255, 255, 0.46);
  	}

  	.trip-actions,
  	.ai-actions,
  	.section-button-row {
  		display: flex;
  		gap: 14rpx;
  		flex-wrap: wrap;
  	}

  	.trip-actions {
  		margin-top: 6rpx;
  	}

  	.action-button,
  	.touch-button {
  		min-height: 68rpx;
  		padding: 0 24rpx;
  		border-radius: 20rpx;
  		font-size: 24rpx;
  		font-weight: 600;
  		display: inline-flex;
  		align-items: center;
  		justify-content: center;
  		box-sizing: border-box;
  	}

  	.action-button {
  		flex: 1;
  	}

  	.action-button.primary,
  	.touch-button {
  		background: rgba(255, 255, 255, 0.94);
  		color: #2457f5;
  	}

	.action-button.secondary,
	.touch-button.ghost {
		background: #f3f6fb;
		color: #475467;
		border: 1rpx solid #d9e2f2;
	}

  	.action-button.danger {
  		background: rgba(255, 123, 123, 0.22);
  		color: #fff;
  	}

  	.action-button.processing-hint {
  		background: rgba(255, 255, 255, 0.18);
  		color: rgba(255, 255, 255, 0.78);
  		pointer-events: none;
  	}

  	.content {
  		padding: 24rpx;
  	}

  	.section-tabs {
  		margin-bottom: 18rpx;
  		white-space: nowrap;
  	}

  	.section-tabs-inner {
  		display: inline-flex;
  		gap: 14rpx;
  		padding-right: 24rpx;
  	}

  	.section-tab {
  		min-width: 120rpx;
  		height: 68rpx;
  		padding: 0 26rpx;
  		border-radius: 999rpx;
  		background: rgba(255, 255, 255, 0.9);
  		box-shadow: 0 12rpx 28rpx rgba(31, 41, 55, 0.05);
  		font-size: 24rpx;
  		font-weight: 600;
  		color: #667085;
  		display: inline-flex;
  		align-items: center;
  		justify-content: center;
  		box-sizing: border-box;
  	}

  	.section-tab.active {
  		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
  		color: #fff;
  	}

  	.section {
  		margin-bottom: 24rpx;
  		padding: 30rpx 28rpx;
  		border-radius: 30rpx;
  		background: rgba(255, 255, 255, 0.96);
  		box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
  	}

  	.section-header,
  	.section-heading {
  		display: flex;
  		justify-content: space-between;
  		align-items: center;
  		gap: 16rpx;
  	}

  	.section-header {
  		margin-bottom: 24rpx;
  	}

  	.section-header-stack {
  		display: flex;
  		flex-direction: column;
  		gap: 18rpx;
  		margin-bottom: 24rpx;
  	}

	.media-entry-card {
		margin-bottom: 24rpx;
		padding: 24rpx;
		border-radius: 28rpx;
		background: linear-gradient(135deg, #eef4ff 0%, #f8fbff 100%);
		border: 1rpx solid rgba(36, 87, 245, 0.1);
		display: flex;
		flex-direction: column;
		gap: 18rpx;
	}

	.media-entry-copy {
		display: flex;
		flex-direction: column;
		gap: 10rpx;
	}

	.media-entry-eyebrow {
		font-size: 22rpx;
		color: #2457f5;
		font-weight: 700;
	}

	.media-entry-title {
		font-size: 30rpx;
		font-weight: 700;
		color: #172033;
	}

	.media-entry-text {
		font-size: 24rpx;
		line-height: 1.7;
		color: #667085;
	}

	.media-entry-metrics,
	.media-entry-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 12rpx;
	}

	.media-entry-chip {
		padding: 10rpx 18rpx;
		border-radius: 999rpx;
		background: rgba(255, 255, 255, 0.92);
		font-size: 22rpx;
		color: #2457f5;
	}

	.media-entry-btn {
		min-height: 68rpx;
		padding: 0 24rpx;
		border-radius: 20rpx;
		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
		color: #fff;
		font-size: 24rpx;
		font-weight: 600;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
	}

	.media-entry-btn.secondary {
		background: rgba(255, 255, 255, 0.92);
		color: #2457f5;
	}

  	.section-title {
  		font-size: 30rpx;
  		font-weight: 700;
  		color: #172033;
  	}

  	.section-action,
  	.section-count {
  		font-size: 24rpx;
  		color: #667085;
  	}

	.section-action {
		min-height: 68rpx;
		padding: 0 26rpx;
		border-radius: 999rpx;
		background: #eef3ff;
		color: #2457f5;
		font-size: 24rpx;
		font-weight: 600;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
	}

	.section-action-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 16rpx;
	}

  	.map-container,
  	.map {
  		height: 400rpx;
  		border-radius: 24rpx;
  		overflow: hidden;
  	}

	.legend-container {
		display: flex;
		justify-content: space-around;
		margin-top: 18rpx;
  		padding: 20rpx 24rpx;
  		border-radius: 24rpx;
		background: #f7f9ff;
	}

	.map-quick-card {
		margin-top: 18rpx;
		padding: 22rpx 24rpx;
		border-radius: 24rpx;
		background: linear-gradient(135deg, #eef4ff 0%, #f8fbff 100%);
		border: 1rpx solid rgba(36, 87, 245, 0.1);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 20rpx;
	}

	.map-quick-copy {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 8rpx;
	}

	.map-quick-title {
		font-size: 26rpx;
		font-weight: 700;
		color: #172033;
	}

	.map-quick-text {
		font-size: 22rpx;
		line-height: 1.6;
		color: #667085;
	}

	.map-quick-arrow {
		font-size: 28rpx;
		font-weight: 700;
		color: #2457f5;
	}

  	.legend-item {
  		display: flex;
  		align-items: center;
  		gap: 12rpx;
  	}

  	.legend-line {
  		width: 40rpx;
  		height: 6rpx;
  		border-radius: 3rpx;
  	}

  	.legend-text,
  	.story-media-caption,
  	.photo-caption,
  	.video-text,
  	.video-caption,
  	.summary-extra,
  	.highlight-item {
  		font-size: 24rpx;
  		color: #667085;
  		line-height: 1.6;
  	}

  	.map-sync-tip {
  		display: block;
  		margin-top: 16rpx;
  		font-size: 24rpx;
  		color: #b76a00;
  	}

  	.map-placeholder {
  		height: 100%;
  		display: flex;
  		flex-direction: column;
  		align-items: center;
  		justify-content: center;
  		background: #f5f7fb;
  	}

  	.map-icon {
  		font-size: 80rpx;
  		margin-bottom: 20rpx;
  	}

  	.map-text {
  		font-size: 24rpx;
  		color: #98a2b3;
  	}

  	.story-video {
  		width: 100%;
  		height: 360rpx;
  		margin-top: 12rpx;
  		border-radius: 20rpx;
  		background: #050816;
  	}

  	.place-list,
  	.story-stream,
  	.notes-list,
  	.highlights-list {
  		display: flex;
  		flex-direction: column;
  		gap: 16rpx;
  	}

  	.story-stream {
  		gap: 24rpx;
  	}

  	.story-block {
  		padding: 0 0 24rpx;
  		border-bottom: 1rpx solid #edf1f7;
  	}

	.story-block-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 18rpx;
		margin-bottom: 16rpx;
	}

  	.story-block:last-child {
  		border-bottom: none;
  		padding-bottom: 0;
  	}

  	.block-time,
  	.place-block-duration,
  	.note-list-time,
  	.summary-generated,
  	.history-time,
  	.history-reason {
  		font-size: 22rpx;
  		color: #98a2b3;
  	}

	.block-time {
		display: block;
		margin-bottom: 0;
		padding-top: 8rpx;
	}

	.text-block,
	.overview-card,
	.place-block,
	.note-block,
	.note-list-item,
	.ai-refresh-banner,
	.ai-summary-section,
	.history-item {
		padding: 22rpx;
  		border-radius: 22rpx;
  		background: #f7f9ff;
  	}

  	.text-content,
  	.summary-text,
  	.history-overview {
  		font-size: 24rpx;
  		color: #172033;
  		line-height: 1.7;
  	}

  	.photo-block,
  	.video-block {
  		gap: 16rpx;
  	}

  	.block-photo {
  		width: 100%;
  		height: 300rpx;
  		margin-bottom: 12rpx;
  		border-radius: 20rpx;
  	}

  	.place-block {
  		background: #eef5ff;
  	}

  	.place-block-name,
  	.note-list-title,
  	.note-block-title,
  	.highlights-title,
  	.modal-title {
  		font-size: 28rpx;
  		font-weight: 700;
  		color: #172033;
  	}

  	.place-block-name {
  		display: block;
  		margin-bottom: 8rpx;
  		color: #2457f5;
  	}

  	.place-media-strip {
  		margin-top: 16rpx;
  		display: flex;
  		align-items: center;
  		gap: 12rpx;
  	}

  	.place-media-thumb {
  		width: 96rpx;
  		height: 96rpx;
  		border-radius: 16rpx;
  		background: #e9edf5;
  	}

  	.place-media-more,
  	.note-list-location,
  	.summary-title {
  		font-size: 22rpx;
  		color: #667085;
  	}

  	.note-block {
  		border-left: 6rpx solid #2457f5;
  	}

	.note-block-content,
	.summary-content {
		display: flex;
		flex-direction: column;
		gap: 10rpx;
	}

	.overview-card {
		margin-bottom: 18rpx;
		background: linear-gradient(135deg, #f7faff 0%, #eef4ff 100%);
		border: 1rpx solid rgba(36, 87, 245, 0.08);
	}

	.overview-facts {
		display: flex;
		flex-wrap: wrap;
		gap: 12rpx;
		margin-top: 8rpx;
	}

	.overview-chip {
		padding: 10rpx 18rpx;
		border-radius: 999rpx;
		background: rgba(255, 255, 255, 0.9);
		font-size: 22rpx;
		color: #2457f5;
	}

  	.note-block-text,
  	.note-list-text {
  		font-size: 24rpx;
  		color: #667085;
  		line-height: 1.6;
  		display: -webkit-box;
  		-webkit-box-orient: vertical;
  		overflow: hidden;
  	}

  	.note-block-text {
  		-webkit-line-clamp: 3;
  	}

  	.note-block-location {
  		font-size: 22rpx;
  		color: #2457f5;
  		margin-top: 4rpx;
  	}

	.note-media-cluster {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12rpx;
		margin-top: 8rpx;
	}

	.note-media-item {
		position: relative;
		height: 160rpx;
		border-radius: 18rpx;
		overflow: hidden;
		background: #dbe4ff;
	}

	.note-media-thumb {
		width: 100%;
		height: 100%;
	}

	.note-media-badge {
		position: absolute;
		right: 12rpx;
		bottom: 12rpx;
		padding: 6rpx 12rpx;
		border-radius: 999rpx;
		background: rgba(15, 23, 42, 0.72);
	}

	.note-media-badge-text,
	.note-media-more {
		font-size: 20rpx;
		color: #fff;
	}

	.note-media-more {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0 16rpx;
		height: 56rpx;
		border-radius: 999rpx;
		background: #2457f5;
		align-self: end;
	}

  	.note-list-item {
  		display: flex;
  		justify-content: space-between;
  		align-items: flex-start;
  		border-left: 4rpx solid #2457f5;
  	}

  	.note-list-content {
  		flex: 1;
  		overflow: hidden;
  	}

  	.note-list-title {
  		display: block;
  		margin-bottom: 8rpx;
  		font-size: 26rpx;
  	}

	.note-list-text {
		-webkit-line-clamp: 2;
		word-break: break-word;
	}

	.note-list-media {
		display: inline-flex;
		margin-top: 10rpx;
		padding: 6rpx 14rpx;
		border-radius: 999rpx;
		background: #eef3ff;
		font-size: 22rpx;
		color: #2457f5;
	}

	.note-list-meta {
		display: flex;
		flex-direction: column;
  		align-items: flex-end;
  		gap: 8rpx;
		margin-left: 16rpx;
		flex-shrink: 0;
		padding-top: 4rpx;
	}

	.ai-refresh-banner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 20rpx;
		margin-bottom: 18rpx;
		background: linear-gradient(135deg, #eef4ff 0%, #f8fbff 100%);
		border: 1rpx solid rgba(36, 87, 245, 0.12);
	}

	.ai-refresh-copy {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 8rpx;
	}

	.ai-refresh-title {
		font-size: 26rpx;
		font-weight: 700;
		color: #172033;
	}

	.ai-refresh-text {
		font-size: 22rpx;
		line-height: 1.6;
		color: #667085;
	}

	.ai-refresh-actions {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 10rpx;
	}

	.ai-refresh-action,
	.ai-refresh-dismiss {
		min-height: 56rpx;
		padding: 0 18rpx;
		border-radius: 999rpx;
		font-size: 24rpx;
		font-weight: 600;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
	}

	.ai-refresh-action {
		background: #eef3ff;
		color: #2457f5;
	}

	.ai-refresh-dismiss {
		background: rgba(148, 163, 184, 0.12);
		color: #98a2b3;
	}

  	.summary-header,
  	.history-header,
  	.modal-header {
  		display: flex;
  		align-items: center;
  		gap: 12rpx;
  	}

  	.summary-header,
  	.history-header {
  		margin-bottom: 16rpx;
  	}

  	.summary-icon {
  		font-size: 32rpx;
  	}

  	.summary-time {
  		font-size: 22rpx;
  		color: #98a2b3;
  		margin-left: auto;
  	}

  	.ai-summary-empty,
  	.empty-state {
  		display: flex;
  		flex-direction: column;
  		align-items: center;
  		justify-content: center;
  		padding: 56rpx 0;
  	}

  	.generate-btn {
  		margin-top: 20rpx;
  		padding: 18rpx 40rpx;
  		border-radius: 999rpx;
  		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
  		box-shadow: 0 18rpx 32rpx rgba(36, 87, 245, 0.2);
  	}

  	.generate-btn text {
  		font-size: 26rpx;
  		color: #fff;
  		font-weight: 600;
  	}

  	.ai-history-modal {
  		max-height: 70vh;
  		border-radius: 28rpx 28rpx 0 0;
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
  		border-radius: 28rpx;
  		overflow: hidden;
  		box-shadow: 0 24rpx 60rpx rgba(15, 23, 42, 0.18);
  	}

  	.modal-header {
  		justify-content: space-between;
  		padding: 28rpx 30rpx;
  		border-bottom: 1rpx solid #edf1f7;
  	}

	.modal-close {
		min-width: 72rpx;
		min-height: 72rpx;
		padding: 0 16rpx;
		border-radius: 20rpx;
		background: rgba(148, 163, 184, 0.12);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		font-size: 40rpx;
		font-weight: 600;
		color: #98a2b3;
	}

  	.history-list {
  		max-height: 60vh;
  		padding: 20rpx;
  	}

  	.edit-trip-modal {
  		max-width: 700rpx;
  		background: linear-gradient(180deg, #ffffff 0%, #f8fbff 100%);
  	}

  	.edit-trip-body {
  		padding: 24rpx 30rpx 18rpx;
  		display: flex;
  		flex-direction: column;
  		gap: 22rpx;
  	}

  	.edit-trip-group {
  		padding: 24rpx;
  		border-radius: 26rpx;
  		background: rgba(255, 255, 255, 0.92);
  		box-shadow: inset 0 0 0 1rpx rgba(219, 228, 255, 0.9);
  	}

  	.edit-label-row {
  		display: flex;
  		align-items: baseline;
  		justify-content: space-between;
  		gap: 16rpx;
  		margin-bottom: 16rpx;
  	}

  	.edit-label {
  		display: block;
  		margin-bottom: 14rpx;
  		font-size: 26rpx;
  		font-weight: 700;
  		color: #172033;
  	}

  	.edit-label.no-margin {
  		margin-bottom: 0;
  	}

  	.edit-help,
  	.edit-help-inline {
  		display: block;
  		font-size: 22rpx;
  		line-height: 1.6;
  		color: #667085;
  	}

  	.edit-help {
  		margin-top: 10rpx;
  	}

  	.edit-input {
  		width: 100%;
  		height: 94rpx;
  		padding: 0 24rpx;
  		border-radius: 22rpx;
  		background: #f5f8ff;
  		border: 2rpx solid rgba(36, 87, 245, 0.08);
  		font-size: 28rpx;
  		color: #172033;
  		box-sizing: border-box;
  	}

  	.privacy-options {
  		display: flex;
  		flex-direction: column;
  		gap: 14rpx;
  	}

  	.privacy-option {
  		padding: 22rpx 24rpx;
  		border-radius: 22rpx;
  		background: #f7f9ff;
  		border: 2rpx solid rgba(36, 87, 245, 0.08);
  	}

  	.privacy-option.active {
  		border-color: rgba(36, 87, 245, 0.3);
  		background: linear-gradient(135deg, #eef3ff 0%, #f7faff 100%);
  		box-shadow: 0 14rpx 28rpx rgba(36, 87, 245, 0.1);
  	}

  	.privacy-option-top {
  		display: flex;
  		align-items: center;
  		justify-content: space-between;
  		gap: 16rpx;
  	}

  	.privacy-name {
  		display: block;
  		font-size: 26rpx;
  		font-weight: 700;
  		color: #172033;
  		margin-bottom: 8rpx;
  	}

  	.privacy-selected {
  		display: inline-flex;
  		align-items: center;
  		justify-content: center;
  		padding: 6rpx 14rpx;
  		border-radius: 999rpx;
  		background: rgba(36, 87, 245, 0.12);
  		font-size: 20rpx;
  		font-weight: 600;
  		color: #2457f5;
  	}

  	.privacy-copy {
  		display: block;
  		font-size: 22rpx;
  		line-height: 1.6;
  		color: #667085;
  	}

  	.edit-trip-actions {
  		display: flex;
  		justify-content: space-between;
  		align-items: center;
  		gap: 18rpx;
  		padding: 8rpx 30rpx 30rpx;
  	}

  	.edit-trip-btn {
  		min-width: 184rpx;
  	}

  	.history-item {
  		margin-bottom: 16rpx;
  		border-left: 4rpx solid #d5dbea;
  	}

  	.history-item.latest {
  		border-left-color: #2457f5;
  		background: #eef3ff;
  	}

  	.history-time {
  		flex: 1;
  	}

  	.history-badge {
  		font-size: 22rpx;
  		color: #fff;
  		background: #2457f5;
  		padding: 6rpx 12rpx;
  		border-radius: 999rpx;
  	}

	.history-rollback {
		min-height: 64rpx;
		padding: 0 24rpx;
		border-radius: 999rpx;
		background: #eef3ff;
		font-size: 24rpx;
		color: #2457f5;
		font-weight: 600;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

  	.summary-generated,
  	.history-reason {
  		display: block;
  		margin-top: 8rpx;
  	}

  	.summary-generated {
  		margin-bottom: 12rpx;
  	}

  	.summary-highlights {
  		margin-top: 16rpx;
  	}

  	.highlights-title {
  		display: block;
  		margin-bottom: 12rpx;
  		font-size: 24rpx;
  	}

  	.highlight-item {
  		padding-left: 18rpx;
  	}

  	.empty-icon {
  		font-size: 64rpx;
  		margin-bottom: 16rpx;
  	}

  	.empty-text {
  		font-size: 28rpx;
  		color: #667085;
  		margin-bottom: 8rpx;
  	}

  	.empty-hint {
  		font-size: 24rpx;
  		color: #98a2b3;
  	}

  	.bottom-bar {
  		position: fixed;
  		left: 0;
  		right: 0;
  		bottom: 0;
  		padding: 20rpx 20rpx calc(20rpx + env(safe-area-inset-bottom));
  		background: rgba(244, 246, 251, 0.94);
  		backdrop-filter: blur(8rpx);
  		z-index: 99;
  		white-space: nowrap;
  	}

  	.bottom-bar-inner {
  		display: inline-flex;
  		gap: 16rpx;
  		padding-right: 28rpx;
  	}

	.bottom-action {
		min-width: 134rpx;
		min-height: 96rpx;
  		padding: 0 24rpx;
  		border-radius: 28rpx;
  		background: rgba(255, 255, 255, 0.96);
  		box-shadow: 0 14rpx 30rpx rgba(31, 41, 55, 0.06);
  		display: inline-flex;
  		flex-direction: column;
  		align-items: center;
  		justify-content: center;
		gap: 8rpx;
		box-sizing: border-box;
	}

	.bottom-action.disabled {
		opacity: 0.45;
	}

  	.share-action {
  		border: none;
  		margin: 0;
  		line-height: normal;
  	}

  	.share-action[disabled] {
  		opacity: 0.48;
  	}

  	.action-icon {
  		font-size: 32rpx;
  	}

	.action-text {
		font-size: 21rpx;
		color: #667085;
		line-height: 1;
	}

	.trip-shell {
		height: 100vh;
		display: flex;
		flex-direction: column;
		padding-bottom: 0;
	}

	.page-tabs {
		padding: 24rpx 24rpx 0;
		white-space: nowrap;
	}

	.page-tabs-inner {
		display: inline-flex;
		gap: 14rpx;
		padding-right: 24rpx;
	}

	.page-tab {
		min-width: 120rpx;
		height: 68rpx;
		padding: 0 26rpx;
		border-radius: 999rpx;
		background: rgba(255, 255, 255, 0.9);
		box-shadow: 0 12rpx 28rpx rgba(31, 41, 55, 0.05);
		font-size: 24rpx;
		font-weight: 600;
		color: #667085;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
	}

	.page-tab.active {
		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
		color: #fff;
	}

	.page-swiper {
		flex: 1;
		min-height: 0;
		overflow: hidden;
	}

	.page-panel {
		height: 100%;
	}

	.page-scroll {
		height: 100%;
		box-sizing: border-box;
		padding-bottom: 36rpx;
	}

	.page-scroll .section {
		margin: 24rpx 24rpx 0;
	}

	.page-scroll .section:last-child {
		margin-bottom: 24rpx;
	}

	.trip-title-row {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 18rpx;
	}

	.trip-title-copy {
		flex: 1;
		min-width: 0;
	}

	.trip-edit-btn,
	.header-link-btn,
	.mini-action-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 72rpx;
		padding: 0 26rpx;
		border-radius: 22rpx;
		font-size: 24rpx;
		font-weight: 600;
		box-sizing: border-box;
	}

	.trip-edit-btn,
	.header-link-btn,
	.mini-action-btn {
		background: rgba(255, 255, 255, 0.92);
		color: #2457f5;
	}

	.header-link-btn.secondary,
	.mini-action-btn.secondary {
		background: rgba(255, 255, 255, 0.18);
		color: #fff;
		border: 1rpx solid rgba(255, 255, 255, 0.22);
	}

	.header-link-btn.disabled {
		opacity: 0.45;
	}

	.trip-basic-list,
	.trip-inline-actions,
	.media-overview-chips,
	.inline-media-actions,
	.subpage-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 12rpx;
	}

	.trip-basic-list,
	.trip-inline-actions {
		margin-top: 18rpx;
	}

	.trip-basic-chip {
		padding: 10rpx 18rpx;
		border-radius: 999rpx;
		background: rgba(255, 255, 255, 0.16);
		font-size: 22rpx;
		color: rgba(255, 255, 255, 0.88);
	}

	.subpage-hero,
	.media-overview-card {
		margin: 24rpx 24rpx 0;
		padding: 28rpx;
		border-radius: 28rpx;
		background: rgba(255, 255, 255, 0.96);
		box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
	}

	.subpage-eyebrow {
		display: block;
		font-size: 22rpx;
		font-weight: 700;
		color: #2457f5;
	}

	.subpage-title {
		display: block;
		margin-top: 10rpx;
		font-size: 34rpx;
		font-weight: 700;
		color: #172033;
	}

	.subpage-copy {
		display: block;
		margin-top: 12rpx;
		font-size: 24rpx;
		line-height: 1.7;
		color: #667085;
	}

	.subpage-actions {
		margin-top: 18rpx;
	}

	.media-overview-title {
		display: block;
		font-size: 28rpx;
		font-weight: 700;
		color: #172033;
		margin-bottom: 16rpx;
	}

	.toolbar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 16rpx;
	}

	.media-toolbar {
		margin-bottom: 18rpx;
	}

	.tabs {
		display: flex;
		gap: 12rpx;
		flex-wrap: wrap;
	}

	.tab,
	.toolbar-action,
	.action-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 84rpx;
		padding: 0 28rpx;
		border-radius: 24rpx;
		font-size: 25rpx;
		font-weight: 600;
		box-sizing: border-box;
	}

	.tab {
		background: rgba(255, 255, 255, 0.96);
		box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
		color: #667085;
	}

	.tab.active,
	.toolbar-action,
	.action-btn {
		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
		color: #fff;
	}

	.summary-bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 16rpx;
		padding-bottom: 16rpx;
	}

	.summary-text.subtle {
		color: #98a2b3;
	}

	.media-list {
		display: flex;
		flex-direction: column;
		gap: 18rpx;
	}

	.media-card {
		display: flex;
		gap: 18rpx;
		padding: 18rpx;
		border-radius: 28rpx;
		background: rgba(255, 255, 255, 0.96);
		box-shadow: 0 18rpx 40rpx rgba(31, 41, 55, 0.06);
	}

	.media-cover {
		width: 220rpx;
		height: 220rpx;
		border-radius: 22rpx;
		overflow: hidden;
		flex-shrink: 0;
		background: #dbe4ff;
	}

	.video-cover {
		position: relative;
		width: 100%;
		height: 100%;
	}

	.metadata-video {
		position: absolute;
		right: 0;
		bottom: 0;
		width: 2rpx;
		height: 2rpx;
		opacity: 0;
		pointer-events: none;
	}

	.cover-image {
		width: 100%;
		height: 100%;
	}

	.video-badge,
	.play-badge,
	.tag {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 6rpx 14rpx;
		border-radius: 999rpx;
		font-size: 20rpx;
	}

	.video-badge {
		position: absolute;
		left: 12rpx;
		bottom: 12rpx;
		background: rgba(15, 23, 42, 0.72);
		color: #fff;
	}

	.play-badge {
		position: absolute;
		right: 12rpx;
		bottom: 12rpx;
		background: rgba(255, 255, 255, 0.88);
		color: #102542;
	}

	.media-body {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 12rpx;
		justify-content: center;
	}

	.media-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 12rpx;
	}

	.media-title {
		flex: 1;
		font-size: 28rpx;
		font-weight: 700;
		color: #172033;
		line-height: 1.5;
	}

	.media-time,
	.media-location {
		font-size: 22rpx;
		line-height: 1.6;
		color: #667085;
	}

	.media-tags {
		display: flex;
		gap: 10rpx;
		flex-wrap: wrap;
	}

	.tag {
		background: #edf2ff;
		color: #2457f5;
	}

	.tag.highlight {
		background: #fff4d6;
		color: #a06300;
	}

	.media-actions,
	.preview-actions,
	.privacy-row {
		display: flex;
		gap: 12rpx;
		flex-wrap: wrap;
	}

	.media-actions {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 14rpx;
	}

	.preview-actions {
		gap: 16rpx;
	}

	.split-actions {
		justify-content: space-between;
		align-items: center;
	}

	.split-actions .modal-btn {
		min-width: 220rpx;
	}

	.privacy-row {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 14rpx;
	}

	.modal-btn,
	.action-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 84rpx;
		padding: 0 28rpx;
		border-radius: 24rpx;
		font-size: 25rpx;
		font-weight: 600;
		box-sizing: border-box;
		text-align: center;
	}

	.modal-btn {
		background: linear-gradient(135deg, #102542 0%, #2457f5 100%);
		color: #fff;
	}

	.action-btn.secondary,
	.modal-btn.secondary {
		background: #eef3ff;
		color: #2457f5;
	}

	.modal-btn.danger {
		background: #fff1f2;
		color: #d92d20;
	}

	.action-btn.danger {
		background: #fff1f2;
		color: #d92d20;
	}

	.note-list-media-grid {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 10rpx;
		margin-top: 14rpx;
	}

	.note-list-media-item {
		position: relative;
		height: 120rpx;
		border-radius: 16rpx;
		overflow: hidden;
		background: #dbe4ff;
	}

	.note-list-media-thumb {
		width: 100%;
		height: 100%;
	}

	.note-list-media-mask {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		padding: 10rpx 12rpx;
		background: linear-gradient(180deg, rgba(15, 23, 42, 0) 0%, rgba(15, 23, 42, 0.76) 100%);
		display: flex;
		justify-content: flex-end;
	}

	.note-list-media-mask-text {
		font-size: 20rpx;
		color: #fff;
	}

	.settings-card {
		width: 100%;
		max-width: 680rpx;
		padding: 32rpx;
		border-radius: 32rpx;
		background: linear-gradient(180deg, #ffffff 0%, #f8fbff 100%);
		box-shadow: 0 28rpx 60rpx rgba(15, 23, 42, 0.16);
		box-sizing: border-box;
	}

	.match-diagnostics-card {
		margin: 18rpx 0;
		padding: 22rpx 24rpx;
		border-radius: 22rpx;
		background: rgba(255, 255, 255, 0.92);
		box-shadow: 0 14rpx 30rpx rgba(31, 41, 55, 0.05);
	}

	.diagnostics-chip-list {
		margin-top: 12rpx;
	}

	.diagnostics-chip {
		background: #eef3ff;
		color: #2457f5;
	}

	.settings-header {
		display: flex;
		flex-direction: column;
		gap: 10rpx;
		margin-bottom: 20rpx;
	}

	.settings-header-with-close {
		flex-direction: row;
		align-items: flex-start;
		justify-content: space-between;
		gap: 18rpx;
	}

	.settings-header-copy {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 10rpx;
	}

	.settings-title {
		display: block;
		font-size: 32rpx;
		font-weight: 700;
		color: #172033;
	}

	.settings-subtitle {
		display: block;
		font-size: 22rpx;
		line-height: 1.7;
		color: #667085;
	}

	.field-group {
		display: flex;
		flex-direction: column;
		gap: 12rpx;
		margin-bottom: 24rpx;
	}

	.field-label {
		font-size: 26rpx;
		font-weight: 700;
		color: #172033;
	}

	.field-hint {
		display: block;
		margin-top: 8rpx;
		font-size: 22rpx;
		line-height: 1.6;
		color: #667085;
	}

	.field-input {
		width: 100%;
		height: 92rpx;
		padding: 0 24rpx;
		border-radius: 24rpx;
		background: #f7faff;
		border: 2rpx solid rgba(36, 87, 245, 0.08);
		font-size: 26rpx;
		color: #172033;
		box-sizing: border-box;
	}

	.field-textarea {
		width: 100%;
		height: 180rpx;
		padding: 22rpx 24rpx;
		border-radius: 24rpx;
		background: #f7faff;
		border: 2rpx solid rgba(36, 87, 245, 0.08);
		font-size: 24rpx;
		line-height: 1.7;
		color: #172033;
		box-sizing: border-box;
	}

	.privacy-chip {
		min-height: 88rpx;
		padding: 12rpx 18rpx;
		border-radius: 24rpx;
		background: #f0f4ff;
		font-size: 24rpx;
		font-weight: 600;
		color: #4f5f7a;
		display: flex;
		align-items: center;
		justify-content: center;
		text-align: center;
		box-sizing: border-box;
	}

	.privacy-chip.active {
		background: #2457f5;
		color: #fff;
	}

	.switch-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: 20rpx;
		gap: 16rpx;
	}

	.location-setting-card {
		display: flex;
		flex-direction: column;
		gap: 18rpx;
		padding: 24rpx;
		border-radius: 24rpx;
		background: linear-gradient(135deg, #f7faff 0%, #eef4ff 100%);
		border: 1rpx solid rgba(36, 87, 245, 0.08);
	}

	.location-setting-copy {
		min-width: 0;
	}

	.location-setting-title {
		display: block;
		font-size: 27rpx;
		font-weight: 700;
		color: #172033;
	}

	.location-setting-subtitle {
		display: block;
		margin-top: 8rpx;
		font-size: 22rpx;
		line-height: 1.6;
		color: #667085;
	}

	.location-actions {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 14rpx;
	}

	.location-action-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 80rpx;
		padding: 0 24rpx;
		border-radius: 22rpx;
		font-size: 24rpx;
		font-weight: 600;
		background: #2457f5;
		color: #fff;
		text-align: center;
	}

	.location-action-btn.ghost {
		background: #eef3ff;
		color: #2457f5;
	}

	.location-modal {
		position: fixed;
		inset: 0;
		background: rgba(15, 23, 42, 0.32);
		z-index: 1200;
		padding: 28rpx 20rpx calc(env(safe-area-inset-bottom) + 20rpx);
		box-sizing: border-box;
	}

	.location-modal__panel {
		height: calc(100vh - env(safe-area-inset-bottom) - 48rpx);
		max-height: 100%;
		background: linear-gradient(180deg, #ffffff 0%, #f4f7fd 100%);
		border-radius: 32rpx;
		overflow: hidden;
		display: flex;
		flex-direction: column;
	}

	.location-modal__header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 16rpx;
		padding: 28rpx 24rpx 20rpx;
		background: #ffffff;
	}

	.location-modal__title {
		display: block;
		font-size: 32rpx;
		font-weight: 700;
		color: #172033;
	}

	.location-modal__subtitle {
		display: block;
		margin-top: 8rpx;
		font-size: 22rpx;
		color: #667085;
	}

	.location-modal__header-actions,
	.location-modal__toolbar,
	.location-modal__footer-actions {
		display: flex;
		gap: 16rpx;
		flex-wrap: wrap;
	}

	.location-modal__ghost,
	.location-modal__primary {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 84rpx;
		padding: 0 28rpx;
		border-radius: 24rpx;
		font-size: 24rpx;
		font-weight: 600;
		box-sizing: border-box;
		text-align: center;
	}

	.location-modal__ghost {
		background: #eef3ff;
		color: #2457f5;
	}

	.location-modal__primary {
		background: #2457f5;
		color: #fff;
	}

	.location-modal__ghost.grow,
	.location-modal__primary.grow {
		flex: 1;
	}

	.location-modal__toolbar {
		padding: 20rpx 24rpx;
		background: #ffffff;
		border-top: 1rpx solid #eef2f7;
		border-bottom: 1rpx solid #eef2f7;
	}

	.location-modal__map-wrap {
		position: relative;
		flex: 1;
		min-height: 760rpx;
		background: #dbe7ff;
	}

	.location-modal__map {
		width: 100%;
		height: 760rpx;
	}

	.location-modal__pin {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -100%);
		pointer-events: none;
	}

	.location-modal__pin-dot {
		width: 30rpx;
		height: 30rpx;
		border-radius: 999rpx;
		background: #2457f5;
		border: 8rpx solid rgba(255, 255, 255, 0.92);
		box-shadow: 0 12rpx 24rpx rgba(36, 87, 245, 0.24);
	}

	.location-modal__footer {
		padding: 24rpx;
		background: #ffffff;
		display: flex;
		flex-direction: column;
		gap: 20rpx;
		border-top: 1rpx solid #eef2f7;
	}

	.location-modal__info-title {
		display: block;
		font-size: 28rpx;
		font-weight: 700;
		color: #172033;
	}

	.location-modal__info-copy {
		display: block;
		margin-top: 8rpx;
		font-size: 22rpx;
		line-height: 1.6;
		color: #667085;
	}

	.location-modal__name-input {
		width: 100%;
		height: 92rpx;
		padding: 0 24rpx;
		border-radius: 24rpx;
		background: #f5f7fb;
		border: 2rpx solid rgba(36, 87, 245, 0.08);
		font-size: 26rpx;
		color: #172033;
		box-sizing: border-box;
	}

	.inline-media-list {
		display: flex;
		flex-direction: column;
		gap: 16rpx;
	}

	.inline-media-card {
		display: flex;
		gap: 18rpx;
		padding: 20rpx;
		border-radius: 24rpx;
		background: #f7f9ff;
	}

	.inline-media-cover {
		position: relative;
		width: 190rpx;
		height: 190rpx;
		border-radius: 20rpx;
		overflow: hidden;
		flex-shrink: 0;
		background: #dbe4ff;
	}

	.inline-media-thumb {
		width: 100%;
		height: 100%;
	}

	.inline-media-badge {
		position: absolute;
		left: 12rpx;
		bottom: 12rpx;
		padding: 6rpx 12rpx;
		border-radius: 999rpx;
		background: rgba(15, 23, 42, 0.72);
		font-size: 20rpx;
		color: #fff;
	}

	.inline-media-body {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 10rpx;
	}

	.inline-media-title {
		font-size: 28rpx;
		font-weight: 700;
		color: #172033;
		line-height: 1.5;
	}

	.inline-media-meta {
		font-size: 22rpx;
		line-height: 1.6;
		color: #667085;
	}

	.preview-video-modal {
		width: 100%;
	}
  </style>




