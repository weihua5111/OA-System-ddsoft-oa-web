<script lang="ts">
/**
 * PdfViewer - 高性能 PDF 预览组件
 *
 * 功能特性：
 * - PDF 文件渲染 (基于 pdf.js)
 * - 多页/单页切换模式
 * - 翻页导航 (上一页、下一页、页码跳转)
 * - 缩放控制 (放大/缩小/适应宽度/适应高度)
 * - 全屏预览模式
 * - 打印功能
 * - 下载功能
 * - 加载进度指示
 * - 懒加载优化
 *
 * @example
 * ```vue
 * <PdfViewer
 *   :url="pdfUrl"
 *   title="文档.pdf"
 *   :show-download="true"
 *   :show-print="true"
 *   @load="onLoad"
 *   @error="onError"
 * />
 * ```
 */
import { computed, defineComponent, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import {
  NButton,
  NButtonGroup,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NProgress,
  NScrollbar,
  NSelect,
  NSlider,
  NSpace,
  NSpin,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import * as pdfjsLib from 'pdfjs-dist';
import { downloadByUrl } from '@sa/utils';

// 设置 PDF.js worker (Vite 环境使用 mjs)
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

export interface PdfViewerProps {
  /** PDF 文件 URL */
  url?: string;
  /** PDF 文件二进制数据(ArrayBuffer) */
  data?: ArrayBuffer;
  /** PDF Blob 对象 */
  blob?: Blob;
  /** 文档标题 (用于下载文件名) */
  title?: string;
  /** 初始缩放比例 (0.1 - 5.0) */
  initialScale?: number;
  /** 是否显示下载按钮 */
  showDownload?: boolean;
  /** 是否显示打印按钮 */
  showPrint?: boolean;
  /** 是否显示全屏按钮 */
  showFullscreen?: boolean;
  /** 是否显示页码输入 */
  showPageInput?: boolean;
  /** 默认显示模式: 'single' | 'continuous' */
  displayMode?: 'single' | 'continuous';
  /** 容器高度 */
  height?: string;
  /** 加载时是否显示封面 */
  showCover?: boolean;
  /** 封面图片 URL */
  coverUrl?: string;
  /** 是否禁用懒加载 */
  disableLazyLoad?: boolean;
  /** 懒加载时每次渲染的页数 */
  lazyLoadBatchSize?: number;
}

const pdfViewerProps = {
  url: { type: String, default: '' },
  data: { type: [ArrayBuffer, Blob, Uint8Array] as unknown as () => ArrayBuffer, default: null },
  blob: { type: Blob, default: null },
  title: { type: String, default: '' },
  initialScale: { type: Number, default: 1.0 },
  showDownload: { type: Boolean, default: true },
  showPrint: { type: Boolean, default: true },
  showFullscreen: { type: Boolean, default: true },
  showPageInput: { type: Boolean, default: true },
  displayMode: { type: String as () => 'single' | 'continuous', default: 'continuous' },
  height: { type: String, default: '100%' },
  showCover: { type: Boolean, default: false },
  coverUrl: { type: String, default: '' },
  disableLazyLoad: { type: Boolean, default: false },
  lazyLoadBatchSize: { type: Number, default: 5 }
};

export default defineComponent({
  name: 'PdfViewer',

  props: pdfViewerProps,

  emits: ['load', 'error', 'pageChange', 'scaleChange', 'download', 'print'],

  setup(props, { emit, expose }) {
    const message = useMessage();

    // ==================== 状态变量 ====================

    /** 加载状态 */
    const loading = ref(false);
    const loadingProgress = ref(0);
    const loadingText = ref('正在加载...');

    /** PDF 文档 */
    let pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;

    /** 页数信息 */
    const pageCount = ref(0);
    const currentPage = ref(1);

    /** 缩放 */
    const scale = ref(props.initialScale);
    const minScale = 0.25;
    const maxScale = 4.0;
    const scaleStep = 0.1;

    /** 显示模式 */
    const displayMode = ref<'single' | 'continuous'>(props.displayMode);

    /** 容器引用 */
    const containerRef = ref<HTMLDivElement | null>(null);
    const canvasContainerRef = ref<HTMLDivElement | null>(null);

    /** Canvas 列表 */
    const canvasMap = shallowRef<Map<number, HTMLCanvasElement>>(new Map());
    const renderedPages = shallowRef<Set<number>>(new Set());

    /** 全屏状态 */
    const isFullscreen = ref(false);

    /** 懒加载相关 */
    const lazyLoadQueue = shallowRef<number[]>([]);
    const isLazyLoading = ref(false);

    // ==================== 计算属性 ====================

    /** 缩放选项 */
    const scaleOptions: SelectOption[] = [
      { label: '25%', value: 0.25 },
      { label: '50%', value: 0.5 },
      { label: '75%', value: 0.75 },
      { label: '100%', value: 1.0 },
      { label: '125%', value: 1.25 },
      { label: '150%', value: 1.5 },
      { label: '200%', value: 2.0 },
      { label: '300%', value: 3.0 },
      { label: '400%', value: 4.0 }
    ];

    /** 当前页码文本 */
    const currentPageText = computed(() => `${currentPage.value} / ${pageCount.value}`);

    /** 是否有上一页 */
    const hasPrevPage = computed(() => currentPage.value > 1);

    /** 是否有下一页 */
    const hasNextPage = computed(() => currentPage.value < pageCount.value);

    // ==================== 核心方法 ====================

    /**
     * 加载 PDF 文档
     */
    async function loadPdf() {
      if (!props.url && !props.data && !props.blob) {
        return;
      }

      loading.value = true;
      loadingProgress.value = 0;
      loadingText.value = '正在解析 PDF...';

      try {
        cleanupPdf();

        let loadingTask: pdfjsLib.PDFDocumentLoadingTask;

        if (props.blob) {
          const arrayBuffer = await props.blob.arrayBuffer();
          loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        } else if (props.data) {
          const dataToUse = props.data instanceof Uint8Array ? props.data : new Uint8Array(props.data);
          loadingTask = pdfjsLib.getDocument({ data: dataToUse });
        } else {
          loadingTask = pdfjsLib.getDocument(props.url);
        }

        loadingTask.onProgress = (progress: { loaded: number; total: number }) => {
          if (progress.total > 0) {
            loadingProgress.value = Math.round((progress.loaded / progress.total) * 100);
            loadingText.value = `正在加载... ${loadingProgress.value}%`;
          }
        };

        pdfDoc = await loadingTask.promise;
        pageCount.value = pdfDoc.numPages;

        loadingText.value = '渲染页面中...';

        emit('load', pageCount.value);

        initLazyLoadQueue();

        if (displayMode.value === 'single') {
          await renderPage(currentPage.value);
        } else {
          await renderAllVisiblePages();
        }
      } catch (error) {
        console.error('PDF 加载失败:', error);
        message.error('PDF 文件加载失败');
        emit('error', error as Error);
      } finally {
        loading.value = false;
      }
    }

    /**
     * 初始化懒加载队列
     */
    function initLazyLoadQueue() {
      lazyLoadQueue.value = Array.from({ length: pageCount.value }, (_, i) => i + 1);
      const currentIdx = lazyLoadQueue.value.indexOf(currentPage.value);
      if (currentIdx > -1) {
        const before = lazyLoadQueue.value.slice(0, currentIdx).reverse();
        const after = lazyLoadQueue.value.slice(currentIdx + 1);
        lazyLoadQueue.value = [currentPage.value, ...interleave(before, after)];
      }
    }

    /**
     * 交错合并数组
     */
    function interleave<T>(arr1: T[], arr2: T[]): T[] {
      const result: T[] = [];
      const maxLen = Math.max(arr1.length, arr2.length);
      for (let i = 0; i < maxLen; i++) {
        if (i < arr1.length) result.push(arr1[i]);
        if (i < arr2.length) result.push(arr2[i]);
      }
      return result;
    }

    /**
     * 懒加载页面
     */
    async function lazyLoadPages() {
      if (isLazyLoading.value || lazyLoadQueue.value.length === 0 || props.disableLazyLoad) {
        return;
      }

      isLazyLoading.value = true;

      const batchSize = props.lazyLoadBatchSize;
      const batch = lazyLoadQueue.value.splice(0, batchSize);

      for (const pageNum of batch) {
        if (!renderedPages.value.has(pageNum)) {
          await renderPage(pageNum);
        }
      }

      isLazyLoading.value = false;

      if (lazyLoadQueue.value.length > 0) {
        requestAnimationFrame(() => lazyLoadPages());
      }
    }

    /**
     * 渲染指定页面
     */
    async function renderPage(pageNum: number): Promise<void> {
      if (!pdfDoc || !canvasContainerRef.value) return;

      try {
        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: scale.value });

        let canvas = canvasMap.value.get(pageNum);
        if (!canvas) {
          canvas = document.createElement('canvas');
          canvas.className = 'pdf-page-canvas';
          canvas.dataset.pageNum = String(pageNum);

          if (displayMode.value === 'single') {
            canvasContainerRef.value.innerHTML = '';
            canvasContainerRef.value.appendChild(canvas);
          } else {
            const existingPages = canvasContainerRef.value.querySelectorAll('.pdf-page-canvas');
            const insertBefore = existingPages[pageNum - 1]?.nextSibling;
            canvasContainerRef.value.insertBefore(canvas, insertBefore);
          }

          canvasMap.value.set(pageNum, canvas);
        }

        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        const renderContext = {
          canvasContext: context,
          viewport
        };

        await page.render(renderContext).promise;
        renderedPages.value.add(pageNum);

        emit('pageChange', pageNum);
      } catch (error) {
        console.error(`页面 ${pageNum} 渲染失败:`, error);
      }
    }

    /**
     * 渲染所有可见页面(连续模式)
     */
    async function renderAllVisiblePages() {
      if (!props.disableLazyLoad) {
        await lazyLoadPages();
      } else {
        for (let i = 1; i <= pageCount.value; i++) {
          await renderPage(i);
        }
      }
    }

    /**
     * 清理 PDF 资源
     */
    function cleanupPdf() {
      if (pdfDoc) {
        pdfDoc.destroy();
        pdfDoc = null;
      }
      pageCount.value = 0;
      currentPage.value = 1;
      canvasMap.value.clear();
      renderedPages.value.clear();
      lazyLoadQueue.value = [];
      if (canvasContainerRef.value) {
        canvasContainerRef.value.innerHTML = '';
      }
    }

    // ==================== 导航方法 ====================

    function prevPage() {
      if (currentPage.value > 1) {
        currentPage.value--;
        scrollToPage(currentPage.value);
        if (displayMode.value === 'single') {
          renderPage(currentPage.value);
        }
      }
    }

    function nextPage() {
      if (currentPage.value < pageCount.value) {
        currentPage.value++;
        scrollToPage(currentPage.value);
        if (displayMode.value === 'single') {
          renderPage(currentPage.value);
        }
      }
    }

    function goToPage(pageNum: number) {
      if (pageNum >= 1 && pageNum <= pageCount.value) {
        currentPage.value = pageNum;
        scrollToPage(pageNum);
        if (displayMode.value === 'single') {
          renderPage(pageNum);
        }
      }
    }

    function scrollToPage(pageNum: number) {
      nextTick().then(() => {
        const canvas = canvasMap.value.get(pageNum);
        if (canvas) {
          canvas.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }

    // ==================== 缩放方法 ====================

    function zoomIn() {
      if (scale.value < maxScale) {
        scale.value = Math.min(+(scale.value + scaleStep).toFixed(2), maxScale);
        reRenderAllPages();
      }
    }

    function zoomOut() {
      if (scale.value > minScale) {
        scale.value = Math.max(+(scale.value - scaleStep).toFixed(2), minScale);
        reRenderAllPages();
      }
    }

    function resetZoom() {
      scale.value = 1.0;
      reRenderAllPages();
    }

    async function fitWidth() {
      if (!containerRef.value || !pdfDoc) return;

      await nextTick();
      const containerWidth = containerRef.value.clientWidth - 40;
      const page = await pdfDoc.getPage(currentPage.value);
      const viewport = page.getViewport({ scale: 1.0 });

      scale.value = +(containerWidth / viewport.width).toFixed(2);
      reRenderAllPages();
    }

    async function fitHeight() {
      if (!containerRef.value || !pdfDoc) return;

      await nextTick();
      const containerHeight = containerRef.value.clientHeight - 40;
      const page = await pdfDoc.getPage(currentPage.value);
      const viewport = page.getViewport({ scale: 1.0 });

      scale.value = +(containerHeight / viewport.height).toFixed(2);
      reRenderAllPages();
    }

    function reRenderAllPages() {
      renderedPages.value.clear();
      renderAllVisiblePages();
      emit('scaleChange', scale.value);
    }

    watch(scale, () => {
      emit('scaleChange', scale.value);
    });

    // ==================== 全屏方法 ====================

    function toggleFullscreen() {
      if (!containerRef.value) return;

      if (!document.fullscreenElement) {
        containerRef.value.requestFullscreen?.();
        isFullscreen.value = true;
      } else {
        document.exitFullscreen?.();
        isFullscreen.value = false;
      }
    }

    function handleFullscreenChange() {
      isFullscreen.value = Boolean(document.fullscreenElement);
    }

    // ==================== 打印下载 ====================

    function printPdf() {
      if (!props.url && !props.blob) {
        message.warning('无法获取文件，请先加载 PDF');
        return;
      }

      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';

      document.body.appendChild(iframe);

      const iframeWindow = iframe.contentWindow;
      if (!iframeWindow) {
        message.error('打印失败');
        return;
      }

      iframe.onload = () => {
        iframeWindow.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1000);
      };

      if (props.blob) {
        iframe.src = URL.createObjectURL(props.blob);
      } else if (props.url) {
        iframe.src = props.url;
      }

      emit('print');
    }

    function downloadPdf() {
      if (!props.url && !props.blob) {
        message.warning('无法获取文件');
        return;
      }

      const fileName = props.title || 'document.pdf';

      if (props.blob) {
        downloadByUrl({
          url: URL.createObjectURL(props.blob),
          filename: fileName
        });
      } else if (props.url) {
        downloadByUrl({
          url: props.url,
          filename: fileName
        });
      }

      emit('download');
    }

    // ==================== 滚动监听 ====================

    function handleScroll() {
      if (displayMode.value !== 'continuous' || !containerRef.value) return;

      const scrollTop = containerRef.value.scrollTop;
      const scrollContainerHeight = containerRef.value.clientHeight;
      const centerY = scrollTop + scrollContainerHeight / 2;

      let nearestPage = 1;
      let nearestDistance = Infinity;

      canvasMap.value.forEach((canvas, pageNum) => {
        const rect = canvas.getBoundingClientRect();
        const containerRect = containerRef.value!.getBoundingClientRect();
        const canvasTop = rect.top - containerRect.top;
        const canvasCenter = canvasTop + rect.height / 2;
        const distance = Math.abs(canvasCenter - centerY);

        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestPage = pageNum;
        }
      });

      if (nearestPage !== currentPage.value) {
        currentPage.value = nearestPage;
      }
    }

    function handleScrollForLazyLoad() {
      if (props.disableLazyLoad || !containerRef.value) return;

      const { scrollTop, scrollHeight, clientHeight } = containerRef.value;
      const scrollPercentage = (scrollTop + clientHeight) / scrollHeight;

      if (scrollPercentage > 0.8 && lazyLoadQueue.value.length > 0) {
        lazyLoadPages();
      }
    }

    // ==================== 键盘快捷键 ====================

    function handleKeydown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      switch (e.key) {
        case 'ArrowLeft':
        case 'PageUp':
          prevPage();
          e.preventDefault();
          break;
        case 'ArrowRight':
        case 'PageDown':
          nextPage();
          e.preventDefault();
          break;
        case 'Home':
          goToPage(1);
          e.preventDefault();
          break;
        case 'End':
          goToPage(pageCount.value);
          e.preventDefault();
          break;
        case '+':
        case '=':
          if (e.ctrlKey || e.metaKey) {
            zoomIn();
            e.preventDefault();
          }
          break;
        case '-':
          if (e.ctrlKey || e.metaKey) {
            zoomOut();
            e.preventDefault();
          }
          break;
        case '0':
          if (e.ctrlKey || e.metaKey) {
            resetZoom();
            e.preventDefault();
          }
          break;
        case 'f':
        case 'F11':
          toggleFullscreen();
          e.preventDefault();
          break;
      }
    }

    // ==================== 生命周期 ====================

    onMounted(() => {
      document.addEventListener('fullscreenchange', handleFullscreenChange);
      document.addEventListener('keydown', handleKeydown);
      if (containerRef.value) {
        containerRef.value.addEventListener('scroll', handleScroll);
        containerRef.value.addEventListener('scroll', handleScrollForLazyLoad);
      }

      if (props.url || props.data || props.blob) {
        loadPdf();
      }
    });

    onBeforeUnmount(() => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('keydown', handleKeydown);
      if (containerRef.value) {
        containerRef.value.removeEventListener('scroll', handleScroll);
        containerRef.value.removeEventListener('scroll', handleScrollForLazyLoad);
      }
      cleanupPdf();
    });

    watch(displayMode, async newMode => {
      if (newMode === 'single') {
        if (canvasContainerRef.value) {
          canvasContainerRef.value.innerHTML = '';
          canvasMap.value.clear();
        }
        await renderPage(currentPage.value);
      } else {
        await renderAllVisiblePages();
      }
    });

    watch(
      () => props.url,
      () => {
        if (props.url) loadPdf();
      }
    );

    watch(
      () => props.data,
      () => {
        if (props.data) loadPdf();
      }
    );

    watch(
      () => props.blob,
      () => {
        if (props.blob) loadPdf();
      }
    );

    // ==================== 暴露方法 ====================

    expose({
      prevPage,
      nextPage,
      goToPage,
      zoomIn,
      zoomOut,
      resetZoom,
      fitWidth,
      fitHeight,
      toggleFullscreen,
      printPdf,
      downloadPdf,
      loadPdf,
      getPageCount: () => pageCount.value,
      getCurrentPage: () => currentPage.value,
      getScale: () => scale.value
    });

    return {
      loading,
      loadingProgress,
      loadingText,
      pageCount,
      currentPage,
      scale,
      minScale,
      maxScale,
      scaleOptions,
      displayMode,
      containerRef,
      canvasContainerRef,
      isFullscreen,
      hasPrevPage,
      hasNextPage,
      currentPageText,
      prevPage,
      nextPage,
      goToPage,
      zoomIn,
      zoomOut,
      resetZoom,
      fitWidth,
      fitHeight,
      toggleFullscreen,
      printPdf,
      downloadPdf,
      loadPdf
    };
  },

  computed: {
    hasContent(): boolean {
      return Boolean(this.url || this.data || this.blob);
    }
  },

  template: `
    <div ref="containerRef" class="pdf-viewer" :class="{ 'pdf-viewer--fullscreen': isFullscreen }">
      <!-- 工具栏 -->
      <div class="pdf-viewer-toolbar">
        <NSpace :size="12" align="center" :wrap="false">
          <!-- 页码导航 -->
          <NButtonGroup size="small">
            <NTooltip :delay="300">
              <template #trigger>
                <NButton
                  :disabled="!hasPrevPage"
                  quaternary
                  @click="prevPage"
                 :aria-label="$t('common.ariaLabel.back')">
                  <template #icon>
                    <Icon icon="material-symbols:chevron-left" aria-hidden="true" />
                  </template>
                </NButton>
              </template>
              上一页
            </NTooltip>

            <div class="page-info">
              <NInputNumber
                v-if="showPageInput"
                v-model:value="currentPage"
                size="small"
                :min="1"
                :max="pageCount"
                :show-button="false"
                style="width: 60px; text-align: center;"
                @change="goToPage"
              />
              <span class="page-separator">/</span>
              <span>{{ pageCount }}</span>
            </div>

            <NTooltip :delay="300">
              <template #trigger>
                <NButton
                  :disabled="!hasNextPage"
                  quaternary
                  @click="nextPage"
                 :aria-label="$t('common.ariaLabel.next')">
                  <template #icon>
                    <Icon icon="material-symbols:chevron-right" aria-hidden="true" />
                  </template>
                </NButton>
              </template>
              下一页
            </NTooltip>
          </NButtonGroup>

          <!-- 缩放控制 -->
          <NButtonGroup size="small">
            <NTooltip :delay="300">
              <template #trigger>
                <NButton quaternary :disabled="scale <= minScale" @click="zoomOut">
                  <template #icon>
                    <Icon icon="material-symbols:zoom-out" aria-hidden="true" />
                  </template>
                </NButton>
              </template>
              缩小
            </NTooltip>

            <NSelect
              v-model:value="scale"
              :options="scaleOptions"
              size="small"
              style="width: 100px;"
            />

            <NTooltip :delay="300">
              <template #trigger>
                <NButton quaternary :disabled="scale >= maxScale" @click="zoomIn">
                  <template #icon>
                    <Icon icon="material-symbols:zoom-in" aria-hidden="true" />
                  </template>
                </NButton>
              </template>
              放大
            </NTooltip>

            <NTooltip :delay="300">
              <template #trigger>
                <NButton quaternary @click="fitWidth">
                  <template #icon>
                    <Icon icon="material-symbols:fit-width" aria-hidden="true" />
                  </template>
                </NButton>
              </template>
              适应宽度
            </NTooltip>

            <NTooltip :delay="300">
              <template #trigger>
                <NButton quaternary @click="fitHeight">
                  <template #icon>
                    <Icon icon="material-symbols:fit-screen" aria-hidden="true" />
                  </template>
                </NButton>
              </template>
              适应高度
            </NTooltip>
          </NButtonGroup>

          <!-- 显示模式切换 -->
          <NButtonGroup size="small">
            <NTooltip :delay="300">
              <template #trigger>
                <NButton
                  :type="displayMode === 'single' ? 'primary' : 'default'"
                  quaternary
                  @click="displayMode = 'single'"
                >
                  <template #icon>
                    <Icon icon="material-symbols:preview" aria-hidden="true" />
                  </template>
                </NButton>
              </template>
              单页
            </NTooltip>

            <NTooltip :delay="300">
              <template #trigger>
                <NButton
                  :type="displayMode === 'continuous' ? 'primary' : 'default'"
                  quaternary
                  @click="displayMode = 'continuous'"
                >
                  <template #icon>
                    <Icon icon="material-symbols:view-day" aria-hidden="true" />
                  </template>
                </NButton>
              </template>
              连续
            </NTooltip>
          </NButtonGroup>

          <!-- 操作按钮 -->
          <NSpace :size="8">
            <NTooltip v-if="showPrint" :delay="300">
              <template #trigger>
                <NButton size="small" quaternary @click="printPdf" :aria-label="$t('common.ariaLabel.print')">
                  <template #icon>
                    <Icon icon="material-symbols:print" aria-hidden="true" />
                  </template>
                </NButton>
              </template>
              打印
            </NTooltip>

            <NTooltip v-if="showDownload" :delay="300">
              <template #trigger>
                <NButton size="small" quaternary @click="downloadPdf" :aria-label="$t('common.ariaLabel.download')">
                  <template #icon>
                    <Icon icon="material-symbols:download" aria-hidden="true" />
                  </template>
                </NButton>
              </template>
              下载
            </NTooltip>

            <NTooltip v-if="showFullscreen" :delay="300">
              <template #trigger>
                <NButton size="small" quaternary @click="toggleFullscreen" :aria-label="$t('common.ariaLabel.fullscreen')">
                  <template #icon>
                    <Icon :icon="isFullscreen ? 'material-symbols:fullscreen-exit' : 'material-symbols:fullscreen'" aria-hidden="true" />
                  </template>
                </NButton>
              </template>
              {{ isFullscreen ? '退出全屏' : '全屏' }}
            </NTooltip>
          </NSpace>
        </NSpace>
      </div>

      <!-- PDF 内容区 -->
      <div class="pdf-viewer-content">
        <!-- 封面图 -->
        <div v-if="showCover && coverUrl && loading" class="pdf-viewer-cover">
          <img :src="coverUrl" alt="封面" class="pdf-viewer-cover-img" />
        </div>

        <!-- 加载状态 -->
        <div v-if="loading" class="pdf-viewer-loading">
          <NSpin size="large" />
          <div class="loading-text">{{ loadingText }}</div>
          <NProgress
            v-if="loadingProgress > 0"
            type="line"
            :percentage="loadingProgress"
            :show-indicator="false"
            style="width: 200px; margin-top: 12px;"
          />
        </div>

        <!-- PDF 页面容器 -->
        <div
          ref="canvasContainerRef"
          class="pdf-viewer-canvas-container"
          :class="{ 'pdf-viewer-canvas-container--single': displayMode === 'single' }"
        />

        <!-- 空状态 -->
        <NEmpty
          v-if="!loading && !hasContent"
          description="暂无 PDF 文件"
          style="margin-top: 100px;"
        >
          <template #icon>
            <Icon icon="material-symbols:picture-as-pdf" style="font-size: 64px; color: var(--n-text-color-3);" aria-hidden="true" />
          </template>
        </NEmpty>

        <NEmpty
          v-if="!loading && hasContent && pageCount === 0"
          description="PDF 文件加载失败"
          style="margin-top: 100px;"
        >
          <template #extra>
            <NButton size="small" @click="loadPdf">重新加载</NButton>
          </template>
        </NEmpty>
      </div>
    </div>
  `
});

export type { PdfViewerProps };

/* ==================== 组件样式 ==================== */
const pdfViewerStyles = `
.pdf-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  overflow: hidden;
}

.pdf-viewer--fullscreen {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 9999;
  border-radius: 0;
}

/* 工具栏 */
.pdf-viewer-toolbar {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  border-bottom: 1px solid var(--n-border-color);
  background: #fafafa;
  flex-shrink: 0;
}

/* 页码信息 */
.page-info {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  font-size: 13px;
  color: var(--n-text-color-2);
}

.page-separator {
  color: var(--n-text-color-3);
  margin: 0 2px;
}

/* 内容区 */
.pdf-viewer-content {
  flex: 1;
  overflow: auto;
  position: relative;
  background: #525659;
  padding: 20px;
}

/* Canvas 容器 */
.pdf-viewer-canvas-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  min-height: 100%;
}

.pdf-viewer-canvas-container--single {
  align-items: center;
  justify-content: flex-start;
}

/* PDF 页面 Canvas */
.pdf-page-canvas {
  background: white;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  display: block;
}

/* 封面图 */
.pdf-viewer-cover {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 10;
}

.pdf-viewer-cover-img {
  max-width: 80%;
  max-height: 60vh;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
  background: white;
}

/* 加载状态 */
.pdf-viewer-loading {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: white;
  text-align: center;
}

.loading-text {
  margin-top: 16px;
  font-size: 14px;
}

/* 响应式调整 */
@media (max-width: 768px) {
  .pdf-viewer-toolbar {
    flex-wrap: wrap;
    gap: 8px;
  }
}
`;

// 动态注入样式
if (typeof document !== 'undefined') {
  const styleId = 'pdf-viewer-styles';
  let styleEl = document.getElementById(styleId);
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent = pdfViewerStyles;
    document.head.appendChild(styleEl);
  }
}
</script>
