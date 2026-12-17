<script setup lang="ts">
/**
 * 手机端「扫码上传」页（免登录）。
 *
 * 20261215-chenweihua：刻意做成零依赖的极简页 —— 不引 Element Plus、不引任何 store，
 * 任意手机（系统相机 / 微信扫一扫）扫开即用。令牌只用于上传，读不到任何文件。
 */
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { type ScanUploadResult, uploadByScanToken } from './api';

const route = useRoute();
const token = ref(typeof route.query.token === 'string' ? route.query.token : '');

const uploading = ref(false);
const progress = ref(0);
const errorMsg = ref('');
const results = ref<ScanUploadResult[]>([]);
const fileInput = ref<HTMLInputElement | null>(null);
const cameraInput = ref<HTMLInputElement | null>(null);

function pickFile() {
  errorMsg.value = '';
  fileInput.value?.click();
}

function takePhoto() {
  errorMsg.value = '';
  cameraInput.value?.click();
}

function formatSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

async function handleFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  // 同一文件连传两次也要能触发 change
  input.value = '';
  if (!files.length) return;

  uploading.value = true;
  progress.value = 0;
  errorMsg.value = '';
  try {
    for (const file of files) {
      // 逐个上传是刻意的：一个令牌有每分钟次数上限，并发会把超限报错变成随机失败
      // eslint-disable-next-line no-await-in-loop
      const result = await uploadByScanToken(token.value, file, percent => {
        progress.value = percent;
      });
      results.value = [result, ...results.value];
    }
  } catch (error) {
    errorMsg.value = error instanceof Error ? error.message : '上传失败，请重试';
  } finally {
    uploading.value = false;
    progress.value = 0;
  }
}
</script>

<template>
  <div class="scan-mobile">
    <div class="scan-mobile-card">
      <h1 class="scan-mobile-title">扫码上传</h1>

      <div v-if="!token" class="scan-mobile-error">链接无效，请回到电脑重新生成二维码</div>

      <template v-else>
        <p class="scan-mobile-tip">选择文件后会直接传回电脑上的表单</p>

        <div class="scan-mobile-actions">
          <button type="button" class="scan-mobile-btn primary" :disabled="uploading" @click="pickFile">
            选择文件
          </button>
          <button type="button" class="scan-mobile-btn" :disabled="uploading" @click="takePhoto">拍照上传</button>
        </div>

        <input ref="fileInput" type="file" multiple class="scan-mobile-hidden" @change="handleFiles" />
        <input
          ref="cameraInput"
          type="file"
          accept="image/*"
          capture="environment"
          class="scan-mobile-hidden"
          @change="handleFiles"
        />

        <div v-if="uploading" class="scan-mobile-progress">
          <div class="scan-mobile-progress-bar" :style="{ width: `${progress}%` }"></div>
          <span class="scan-mobile-progress-text">上传中 {{ progress }}%</span>
        </div>

        <div v-if="errorMsg" class="scan-mobile-error">{{ errorMsg }}</div>

        <ul v-if="results.length" class="scan-mobile-list">
          <li v-for="(item, index) in results" :key="`${item.fileHref}-${index}`" class="scan-mobile-item">
            <span class="scan-mobile-name">{{ item.fileName }}</span>
            <span class="scan-mobile-size">{{ formatSize(item.fileSize) }}</span>
          </li>
        </ul>

        <p v-if="results.length && results[0].remaining === 0" class="scan-mobile-tip">已达到上传数量上限</p>
      </template>
    </div>
  </div>
</template>

<style scoped>
.scan-mobile {
  min-height: 100vh;
  padding: 24px 16px;
  background: #f5f7fa;
  box-sizing: border-box;
}

.scan-mobile-card {
  max-width: 420px;
  margin: 0 auto;
  padding: 20px 16px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 12px rgb(0 0 0 / 8%);
}

.scan-mobile-title {
  margin: 0 0 12px;
  font-size: 18px;
  font-weight: 600;
  color: #303133;
  text-align: center;
}

.scan-mobile-tip {
  margin: 0 0 16px;
  font-size: 13px;
  color: #909399;
  text-align: center;
}

.scan-mobile-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.scan-mobile-btn {
  height: 44px;
  font-size: 15px;
  color: #409eff;
  background: #fff;
  border: 1px solid #409eff;
  border-radius: 6px;
}

.scan-mobile-btn.primary {
  color: #fff;
  background: #409eff;
}

.scan-mobile-btn:disabled {
  opacity: 0.6;
}

.scan-mobile-hidden {
  display: none;
}

.scan-mobile-progress {
  position: relative;
  height: 20px;
  margin-top: 16px;
  overflow: hidden;
  background: #ebeef5;
  border-radius: 10px;
}

.scan-mobile-progress-bar {
  height: 100%;
  background: #409eff;
  transition: width 0.2s;
}

.scan-mobile-progress-text {
  position: absolute;
  inset: 0;
  font-size: 12px;
  line-height: 20px;
  color: #303133;
  text-align: center;
}

.scan-mobile-error {
  margin-top: 16px;
  font-size: 13px;
  color: #f56c6c;
  text-align: center;
}

.scan-mobile-list {
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}

.scan-mobile-item {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 0;
  font-size: 13px;
  border-bottom: 1px solid #f0f2f5;
}

.scan-mobile-name {
  overflow: hidden;
  color: #303133;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scan-mobile-size {
  flex: none;
  color: #909399;
}
</style>
