<template>
  <view class="cropper-page">
    <view class="cropper-header" :style="headerStyle">
      <view class="header-bar">
        <view class="header-btn" @click="cancel">取消</view>
        <view class="header-title">裁剪头像</view>
        <view class="header-spacer"></view>
      </view>
    </view>

    <view class="cropper-body">
      <view class="mask-layer top" :style="{ height: `${maskTop}px` }"></view>

      <view class="mask-middle" :style="{ height: `${cropSize}px` }">
        <view class="mask-layer side" :style="{ width: `${maskSide}px` }"></view>

        <view
          class="crop-shell"
          :style="{ width: `${cropSize}px`, height: `${cropSize}px` }"
          @touchstart.stop.prevent="touchStart"
          @touchmove.stop.prevent="touchMove"
          @touchend.stop.prevent="touchEnd"
          @touchcancel.stop.prevent="touchEnd"
        >
          <view v-if="imageReady" class="crop-viewport">
            <view class="image-wrapper" :style="imageStyle">
              <image class="source-image" :src="imageSrc" :style="sourceImageStyle" mode="aspectFill"></image>
            </view>
          </view>
          <view class="crop-ring"></view>
        </view>

        <view class="mask-layer side" :style="{ width: `${maskSide}px` }"></view>
      </view>

      <view class="mask-layer bottom" :style="{ height: `${maskTop}px` }"></view>
    </view>

    <view class="tips" :style="tipsStyle">拖动图片调整位置，双指或滑杆缩放，裁剪区会始终贴合图片范围</view>

    <view class="control-panel" :style="panelStyle">
      <view class="control-row">
        <view class="control-btn" @click="zoomOut">缩小</view>
        <view class="control-btn ghost" @click="resetTransform">重置</view>
        <view class="control-btn" @click="zoomIn">放大</view>
      </view>
      <view class="slider-row">
        <text class="slider-label">缩放</text>
        <slider
          class="zoom-slider"
          :value="sliderValue"
          :min="0"
          :max="100"
          activeColor="#4f46e5"
          backgroundColor="rgba(255,255,255,0.16)"
          block-color="#ffffff"
          block-size="20"
          @changing="onScaleChanging"
          @change="onScaleChanging"
        />
      </view>
      <view class="submit-btn" @click="confirm">使用这张头像</view>
    </view>

    <canvas
      canvas-id="avatarCropCanvas"
      class="crop-canvas"
      :style="{ width: `${cropSize}px`, height: `${cropSize}px` }"
    ></canvas>
  </view>
</template>

<script>
export default {
  data() {
    return {
      imageSrc: '',
      imageWidth: 0,
      imageHeight: 0,
      imageReady: false,
      viewportWidth: 0,
      viewportHeight: 0,
      cropSize: 280,
      maskTop: 140,
      maskSide: 40,
      scale: 1,
      minScale: 1,
      maxScale: 4,
      translateX: 0,
      translateY: 0,
      startDistance: 0,
      startScale: 1,
      touchMode: '',
      lastTouchX: 0,
      lastTouchY: 0,
      cropping: false,
      statusBarHeight: 0,
      safeAreaBottom: 0,
      headerPaddingTop: 0,
      headerBarHeight: 52,
      panelPaddingBottom: 20
    };
  },
  computed: {
    headerStyle() {
      return {
        paddingTop: `${this.headerPaddingTop}px`
      };
    },
    tipsStyle() {
      return {
        paddingBottom: '8px'
      };
    },
    panelStyle() {
      return {
        paddingBottom: `${this.panelPaddingBottom + this.safeAreaBottom}px`
      };
    },
    imageStyle() {
      return {
        width: `${this.imageWidth}px`,
        height: `${this.imageHeight}px`,
        marginLeft: `${-this.imageWidth / 2}px`,
        marginTop: `${-this.imageHeight / 2}px`,
        transform: `translate3d(${this.translateX}px, ${this.translateY}px, 0) scale(${this.scale})`
      };
    },
    sourceImageStyle() {
      return {
        width: `${this.imageWidth}px`,
        height: `${this.imageHeight}px`
      };
    },
    sliderValue() {
      if (this.maxScale <= this.minScale) {
        return 0;
      }
      return ((this.scale - this.minScale) / (this.maxScale - this.minScale)) * 100;
    }
  },
  onLoad(options) {
    if (options.src) {
      this.imageSrc = decodeURIComponent(options.src);
    }
    this.setupViewport();
    this.loadImageInfo();
  },
  methods: {
    setupViewport() {
      const systemInfo = uni.getSystemInfoSync();
      const safeArea = systemInfo.safeArea || null;
      this.viewportWidth = systemInfo.windowWidth;
      this.viewportHeight = systemInfo.windowHeight;
      this.statusBarHeight = systemInfo.statusBarHeight || 0;
      this.headerPaddingTop = this.statusBarHeight + 6;
      this.safeAreaBottom = safeArea ? Math.max(systemInfo.windowHeight - safeArea.bottom, 0) : 0;

      const headerTotal = this.headerPaddingTop + this.headerBarHeight + 12;
      const panelTotal = 146 + this.safeAreaBottom;
      const tipsTotal = 46;
      const availableHeight = Math.max(systemInfo.windowHeight - headerTotal - panelTotal - tipsTotal, 260);
      const maxSize = Math.min(systemInfo.windowWidth - 40, availableHeight - 18, 420);

      this.cropSize = Math.max(maxSize, 220);
      this.maskSide = Math.max((this.viewportWidth - this.cropSize) / 2, 20);
      this.maskTop = Math.max((availableHeight - this.cropSize) / 2, 10);
    },
    loadImageInfo() {
      if (!this.imageSrc) {
        uni.showToast({ title: '图片地址无效', icon: 'none' });
        return;
      }

      uni.getImageInfo({
        src: this.imageSrc,
        success: (res) => {
          this.imageWidth = res.width;
          this.imageHeight = res.height;
          this.imageReady = true;
          this.resetTransform();
        },
        fail: (error) => {
          console.error('读取图片信息失败', error);
          uni.showToast({ title: '读取图片失败', icon: 'none' });
        }
      });
    },
    resetTransform() {
      if (!this.imageWidth || !this.imageHeight) {
        return;
      }

      const scaleX = this.cropSize / this.imageWidth;
      const scaleY = this.cropSize / this.imageHeight;
      this.minScale = Math.max(scaleX, scaleY);
      this.maxScale = Math.max(this.minScale * 4, this.minScale + 2);
      this.scale = this.minScale;
      this.translateX = 0;
      this.translateY = 0;
    },
    getDistance(touches) {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.sqrt(dx * dx + dy * dy);
    },
    clampTranslate(nextX, nextY, nextScale = this.scale) {
      const scaledWidth = this.imageWidth * nextScale;
      const scaledHeight = this.imageHeight * nextScale;
      const maxOffsetX = Math.max((scaledWidth - this.cropSize) / 2, 0);
      const maxOffsetY = Math.max((scaledHeight - this.cropSize) / 2, 0);

      return {
        x: Math.min(Math.max(nextX, -maxOffsetX), maxOffsetX),
        y: Math.min(Math.max(nextY, -maxOffsetY), maxOffsetY)
      };
    },
    applyScale(nextScale) {
      const scale = Math.min(Math.max(nextScale, this.minScale), this.maxScale);
      const ratio = this.scale ? scale / this.scale : 1;
      const clamped = this.clampTranslate(this.translateX * ratio, this.translateY * ratio, scale);

      this.scale = scale;
      this.translateX = clamped.x;
      this.translateY = clamped.y;
    },
    onScaleChanging(event) {
      const progress = Number(event?.detail?.value || 0) / 100;
      const nextScale = this.minScale + progress * (this.maxScale - this.minScale);
      this.applyScale(nextScale);
    },
    zoomIn() {
      this.applyScale(this.scale + 0.2);
    },
    zoomOut() {
      this.applyScale(this.scale - 0.2);
    },
    touchStart(event) {
      const touches = event.touches || [];
      if (touches.length === 1) {
        this.touchMode = 'move';
        this.lastTouchX = touches[0].clientX;
        this.lastTouchY = touches[0].clientY;
        return;
      }

      if (touches.length === 2) {
        this.touchMode = 'scale';
        this.startDistance = this.getDistance(touches);
        this.startScale = this.scale;
      }
    },
    touchMove(event) {
      const touches = event.touches || [];

      if (this.touchMode === 'move' && touches.length === 1) {
        const dx = touches[0].clientX - this.lastTouchX;
        const dy = touches[0].clientY - this.lastTouchY;
        const clamped = this.clampTranslate(this.translateX + dx, this.translateY + dy);

        this.translateX = clamped.x;
        this.translateY = clamped.y;
        this.lastTouchX = touches[0].clientX;
        this.lastTouchY = touches[0].clientY;
        return;
      }

      if (this.touchMode === 'scale' && touches.length === 2) {
        const distance = this.getDistance(touches);
        if (!distance || !this.startDistance) {
          return;
        }

        this.applyScale(this.startScale * (distance / this.startDistance));
      }
    },
    touchEnd() {
      this.touchMode = '';
    },
    cancel() {
      uni.navigateBack();
    },
    confirm() {
      if (!this.imageReady || this.cropping) {
        return;
      }

      this.cropping = true;
      uni.showLoading({ title: '裁剪中...' });

      this.cropImage()
        .then((tempFilePath) => {
          const eventChannel = this.getOpenerEventChannel ? this.getOpenerEventChannel() : null;
          if (eventChannel) {
            eventChannel.emit('avatarCropped', tempFilePath);
          }
          uni.navigateBack();
        })
        .catch((error) => {
          console.error('裁剪头像失败', error);
          uni.showToast({ title: '裁剪失败', icon: 'none' });
        })
        .finally(() => {
          this.cropping = false;
          uni.hideLoading();
        });
    },
    cropImage() {
      return new Promise((resolve, reject) => {
        const ctx = uni.createCanvasContext('avatarCropCanvas', this);
        const size = this.cropSize;
        const sourceWidth = size / this.scale;
        const sourceHeight = size / this.scale;
        const sourceX = (this.imageWidth / 2) - (sourceWidth / 2) - (this.translateX / this.scale);
        const sourceY = (this.imageHeight / 2) - (sourceHeight / 2) - (this.translateY / this.scale);
        const safeX = Math.min(Math.max(sourceX, 0), Math.max(this.imageWidth - sourceWidth, 0));
        const safeY = Math.min(Math.max(sourceY, 0), Math.max(this.imageHeight - sourceHeight, 0));

        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(this.imageSrc, safeX, safeY, sourceWidth, sourceHeight, 0, 0, size, size);
        ctx.draw(false, () => {
          uni.canvasToTempFilePath({
            canvasId: 'avatarCropCanvas',
            width: size,
            height: size,
            destWidth: 720,
            destHeight: 720,
            fileType: 'jpg',
            quality: 0.92,
            success: (res) => resolve(res.tempFilePath),
            fail: reject
          }, this);
        });
      });
    }
  }
};
</script>

<style>
.cropper-page {
  min-height: 100vh;
  background: #050816;
  display: flex;
  flex-direction: column;
}

.cropper-header {
  background: rgba(8, 12, 24, 0.96);
}

.header-bar {
  height: 52px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #fff;
}

.header-title {
  font-size: 18px;
  font-weight: 700;
}

.header-btn {
  min-width: 84px;
  min-height: 48px;
  padding: 0 14px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.78);
}

.header-spacer {
  min-width: 84px;
  min-height: 48px;
}

.cropper-body {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.mask-layer {
  background: rgba(0, 0, 0, 0.58);
}

.mask-middle {
  display: flex;
}

.mask-layer.side {
  height: 100%;
}

.crop-shell {
  position: relative;
  border-radius: 28px;
  overflow: hidden;
}

.crop-viewport {
  width: 100%;
  height: 100%;
  overflow: hidden;
  position: relative;
  background: #0d1328;
}

.image-wrapper {
  position: absolute;
  left: 50%;
  top: 50%;
  transform-origin: center center;
}

.source-image {
  display: block;
}

.crop-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.96);
  box-sizing: border-box;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.18), inset 0 0 0 1px rgba(255, 255, 255, 0.22);
  pointer-events: none;
}

.tips {
  padding: 16px 24px 0;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.64);
  text-align: center;
  background: #050816;
  line-height: 1.5;
}

.control-panel {
  padding: 16px 18px 20px;
  background: #050816;
}

.control-row {
  display: flex;
  gap: 12px;
}

.control-btn {
  flex: 1;
  min-height: 54px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 600;
}

.control-btn.ghost {
  background: rgba(79, 70, 229, 0.18);
}

.slider-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
}

.slider-label {
  width: 40px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.74);
}

.zoom-slider {
  flex: 1;
}

.submit-btn {
  margin-top: 16px;
  min-height: 56px;
  border-radius: 18px;
  background: linear-gradient(135deg, #4f46e5 0%, #2457f5 100%);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 17px;
  font-weight: 700;
}

.crop-canvas {
  position: fixed;
  left: -9999px;
  top: -9999px;
}
</style>
