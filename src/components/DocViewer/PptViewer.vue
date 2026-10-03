/** * PptViewer - PPT幻灯片预览组件 */
<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { NButton, NEmpty, NScrollbar, NSpin, NTooltip, useMessage } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  url: '',
  fileName: 'presentation.pptx',
  showDownload: true
});

const emit = defineEmits<{
  (e: 'load', slideCount: number): void;
  (e: 'error', error: Error): void;
}>();

defineOptions({ name: 'PptViewer' });

interface Props {
  url?: string;
  data?: ArrayBuffer;
  fileName?: string;
  showDownload?: boolean;
}

const message = useMessage();

const loading = ref(false);
const errorMessage = ref('');
const slideCount = ref(0);
const currentSlide = ref(1);
const slideContainerRef = ref<HTMLDivElement | null>(null);

// 动态导入PptxGenJS
let PptxGenJS: typeof import('pptxgenjs') | null = null;

async function loadPptxGen() {
  if (!PptxGenJS) {
    PptxGenJS = await import('pptxgenjs');
  }
  return PptxGenJS;
}

async function loadPpt() {
  if (!props.url && !props.data) return;

  loading.value = true;
  errorMessage.value = '';

  try {
    let arrayBuffer: ArrayBuffer;

    if (props.data) {
      arrayBuffer = props.data;
    } else {
      const response = await fetch(props.url);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      arrayBuffer = await response.arrayBuffer();
    }

    const PptxGen = await loadPptxGen();

    // PptxGenJS 用于创建和读取 PPTX 文件
    // 由于前端无法直接读取 PPTX，我们可以尝试解析或显示提示
    // 实际上 pptxgenjs 主要用于创建，不是读取
    // 对于预览，我们可以显示一个占位信息
    // 实际生产环境中，建议使用后端转换为图片或 PDF
    message.warning('PPT 预览需要后端支持，建议使用在线预览服务');
    slideCount.value = 1; // 占位
    emit('load', slideCount.value);
  } catch (error) {
    console.error('PPT 文件加载失败:', error);
    errorMessage.value = error instanceof Error ? error.message : 'PPT 文件加载失败';
    message.error('PPT 文件加载失败');
    emit('error', error as Error);
  } finally {
    loading.value = false;
  }
}

function prevSlide() {
  if (currentSlide.value > 1) {
    currentSlide.value--;
  }
}

function nextSlide() {
  if (currentSlide.value < slideCount.value) {
    currentSlide.value++;
  }
}

function goToSlide(slideNum: number) {
  if (slideNum >= 1 && slideNum <= slideCount.value) {
    currentSlide.value = slideNum;
  }
}

function downloadPpt() {
  if (!props.url) return;
  const link = document.createElement('a');
  link.href = props.url;
  link.download = props.fileName || 'presentation.pptx';
  link.click();
}

function printDocument() {
  if (!props.url) return;
  const printWindow = window.open(props.url, '_blank');
  if (printWindow) {
    printWindow.onload = () => {
      printWindow.print();
    };
  }
}

defineExpose({ loadPpt, prevSlide, nextSlide, goToSlide, downloadPpt, printDocument });

watch(() => props.url, loadPpt);
watch(() => props.data, loadPpt);

onMounted(() => {
  if (props.url || props.data) loadPpt();
});
</script>

<template>
  <div class="ppt-viewer">
    <div class="viewer-toolbar">
      <div class="toolbar-left">
        <span class="toolbar-title">PowerPoint 幻灯片</span>
        <div v-if="slideCount > 0" class="slide-nav">
          <NButton
            size="small"
            quaternary
            :disabled="currentSlide <= 1"
            :aria-label="$t('common.ariaLabel.back')"
            @click="prevSlide"
          >
            <template #icon>
              <Icon icon="material-symbols:chevron-left" aria-hidden="true" />
            </template>
          </NButton>
          <span class="slide-info">{{ currentSlide }} / {{ slideCount }}</span>
          <NButton
            size="small"
            quaternary
            :disabled="currentSlide >= slideCount"
            :aria-label="$t('common.ariaLabel.next')"
            @click="nextSlide"
          >
            <template #icon>
              <Icon icon="material-symbols:chevron-right" aria-hidden="true" />
            </template>
          </NButton>
        </div>
      </div>
      <div class="toolbar-right">
        <NTooltip :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.print')" @click="printDocument">
              <template #icon>
                <Icon icon="material-symbols:print" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          打印
        </NTooltip>
        <NTooltip v-if="showDownload" :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.download')" @click="downloadPpt">
              <template #icon>
                <Icon icon="material-symbols:download" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          下载文档
        </NTooltip>
      </div>
    </div>

    <div ref="slideContainerRef" class="viewer-container">
      <NSpin :show="loading" description="正在加载 PPT...">
        <div v-if="!loading && !errorMessage && slideCount > 0" class="slide-preview">
          <div class="slide-placeholder">
            <div class="placeholder-icon">
              <Icon icon="material-symbols:slideshow" style="font-size: 64px; color: #c5c5c5" aria-hidden="true" />
            </div>
            <div class="placeholder-text">
              <p>第{{ currentSlide }}页 / 共{{ slideCount }}页</p>
              <p class="hint">建议使用全屏模式查看或下载后编辑</p>
            </div>
          </div>
        </div>

        <NEmpty
          v-if="!loading && !errorMessage && slideCount === 0"
          description="暂无幻灯片"
          style="margin-top: 100px"
        />

        <NEmpty v-if="!loading && errorMessage" description="PPT 文件加载失败" style="margin-top: 100px">
          <template #extra>
            <NButton size="small" @click="loadPpt">重新加载</NButton>
          </template>
        </NEmpty>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.ppt-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  overflow: hidden;
}

.viewer-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid var(--n-border-color);
  background: #fafafa;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--n-text-color-1);
  margin-right: 12px;
}

.slide-nav {
  display: flex;
  align-items: center;
  gap: 4px;
}

.slide-info {
  padding: 0 8px;
  font-size: 13px;
  color: var(--n-text-color-2);
}

.viewer-container {
  flex: 1;
  overflow: auto;
  background: #525659;
  padding: 20px;
  display: flex;
  justify-content: center;
  align-items: flex-start;
}

.slide-preview {
  width: 100%;
  max-width: 960px;
}

.slide-placeholder {
  background: white;
  aspect-ratio: 16 / 9;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  border-radius: 4px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
}

.placeholder-icon {
  margin-bottom: 16px;
}

.placeholder-text {
  text-align: center;
  color: #666;
}

.placeholder-text p {
  margin: 4px 0;
}

.placeholder-text .hint {
  font-size: 12px;
  color: #999;
  margin-top: 8px;
}
</style>
