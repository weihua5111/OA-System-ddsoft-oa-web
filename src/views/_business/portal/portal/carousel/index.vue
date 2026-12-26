<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NDialogProvider,
  NEmpty,
  NForm,
  NFormItem,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NRadio,
  NRadioGroup,
  NScrollbar,
  NSelect,
  NSpace,
  NSwitch,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import {
  addCarouselImage,
  createCarousel,
  deleteCarousel,
  deleteCarouselImage,
  fetchAllCarousels,
  fetchCarouselById,
  sortCarouselImages,
  updateCarousel,
  updateCarouselImage,
  uploadCarouselImage
} from '@/service/api/carousel';
import type { CarouselDetail, CarouselImage } from '@/service/api/carousel';
import { $t } from '@/locales';
import CarouselViewer from './components/CarouselViewer.vue';
import { CAROUSEL_STYLE_OPTIONS } from './components/carouselTypes';
import type { CarouselDisplayConfig, CarouselImageItem } from './components/carouselTypes';

const message = useMessage();
const dialog = useDialog();
const loading = ref(false);
const saving = ref(false);
const carouselList = ref<CarouselDetail[]>([]);
const currentCarouselId = ref<string | number | null>(null);
const currentDetail = ref<CarouselDetail | null>(null);
const showConfigDialog = ref(false);
const showNameDialog = ref(false);
const showImagePreview = ref(false);
const previewImageUrl = ref('');
const editingName = ref('');
const containerWidth = ref(1200);
const containerHeight = ref(400);
const previewContainer = ref<HTMLElement | null>(null);

const config = reactive<CarouselDisplayConfig>({
  styleId: '1',
  gridColumns: 5,
  playSettings: { autoPlay: true, displayTime: 3, transitionSpeed: 0.8 },
  images: []
});

const currentCarousel = computed(() => carouselList.value.find(item => item.id === currentCarouselId.value) || null);

/** 统一附件 fileHref 已由后端静态映射暴露，展示时只补根路径，不能再拼接 /api。 */
function getImageUrl(url: string) {
  if (!url || /^https?:\/\//.test(url)) return url;
  return url.startsWith('/') ? url : `/${url}`;
}

function imageToItem(image: CarouselImage): CarouselImageItem {
  return {
    id: image.id || `temp-${Date.now()}-${Math.random()}`,
    url: image.imageUrl || '',
    description: image.description || '',
    showDescription: image.showDescription !== false,
    link: image.linkUrl || '',
    openMode: image.openMode || 'current'
  };
}

function applyDetail(detail: CarouselDetail) {
  currentDetail.value = detail;
  config.styleId = String(detail.styleId || 1);
  config.gridColumns = detail.gridColumns || 5;
  config.playSettings.autoPlay = detail.autoPlay !== false;
  config.playSettings.displayTime = (detail.displayTime || 3000) / 1000;
  config.playSettings.transitionSpeed = detail.transitionSpeed || 0.8;
  config.images = (detail.images || []).map(imageToItem);
}

async function loadCarouselList(selectId?: string | number) {
  loading.value = true;
  try {
    carouselList.value = await fetchAllCarousels({ status: 1 });
    const targetId = selectId || currentCarouselId.value || carouselList.value[0]?.id || null;
    currentCarouselId.value = targetId;
    if (targetId) await loadCarouselDetail(targetId);
    else currentDetail.value = null;
  } catch (error) {
    console.error(error);
    message.error($t('portal.carousel.loadListFailed'));
  } finally {
    loading.value = false;
  }
}

async function loadCarouselDetail(id: string | number) {
  try {
    const detail = await fetchCarouselById(id);
    applyDetail(detail);
    const index = carouselList.value.findIndex(item => item.id === id);
    if (index >= 0) carouselList.value[index] = { ...carouselList.value[index], ...detail };
  } catch (error) {
    console.error(error);
    message.error($t('portal.carousel.loadDetailFailed'));
  }
}

async function selectCarousel(id?: string | number) {
  if (!id || currentCarouselId.value === id) return;
  currentCarouselId.value = id;
  await loadCarouselDetail(id);
}

async function addCarousel() {
  try {
    const result = await createCarousel({
      title: $t('portal.carousel.defaultTitle', { n: carouselList.value.length + 1 }),
      imageUrl: '',
      styleId: 1,
      gridColumns: 5,
      autoPlay: true,
      displayTime: 3000,
      transitionSpeed: 0.8,
      status: 1
    });
    message.success($t('portal.carousel.createSuccess'));
    await loadCarouselList(result.id);
  } catch (error) {
    console.error(error);
    message.error($t('portal.carousel.createFailed'));
  }
}

function confirmDelete(id?: string | number) {
  if (!id) return;
  dialog.warning({
    title: $t('common.tip'),
    content: $t('portal.carousel.deleteConfirm'),
    positiveText: $t('portal.common.ok'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await deleteCarousel(id);
        message.success($t('common.deleteSuccess'));
        currentCarouselId.value = null;
        await loadCarouselList();
      } catch (error) {
        console.error(error);
        message.error($t('portal.common.deleteFailed'));
      }
    }
  });
}

function editCarouselName(carousel: CarouselDetail) {
  currentCarouselId.value = carousel.id || null;
  editingName.value = carousel.title || carousel.name || '';
  showNameDialog.value = true;
}

async function saveCarouselName() {
  if (!currentCarouselId.value || !editingName.value.trim()) {
    message.warning($t('portal.carousel.nameRequired'));
    return;
  }
  try {
    await updateCarousel(currentCarouselId.value, { title: editingName.value.trim(), imageUrl: '' });
    showNameDialog.value = false;
    message.success($t('portal.carousel.nameUpdateSuccess'));
    await loadCarouselList(currentCarouselId.value);
  } catch (error) {
    console.error(error);
    message.error($t('portal.carousel.nameUpdateFailed'));
  }
}

async function openConfig() {
  if (!currentCarouselId.value) return;
  await loadCarouselDetail(currentCarouselId.value);
  resetConfigDrag();
  showConfigDialog.value = true;
  // 等待弹窗 DOM 渲染后绑定标题栏拖拽事件
  await nextTick();
  const modal = document.querySelector('.config-dialog .n-card-header');
  if (modal) {
    // addEventListener 的监听参数是 Event，具体 MouseEvent 处理函数需精确断言（运行时不变）
    modal.addEventListener('mousedown', onConfigHeaderMouseDown as EventListener);
  }
}

async function uploadImageFile(file: File) {
  if (!['image/jpeg', 'image/jpg', 'image/png', 'image/gif'].includes(file.type)) {
    throw new Error($t('portal.carousel.imageTypeError'));
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error($t('portal.carousel.imageSizeError'));
  }
  return uploadCarouselImage(file);
}

async function addImage(options: UploadCustomRequestOptions) {
  const file = options.file.file;
  if (!file) return;
  if (!currentCarouselId.value) return;

  try {
    const uploaded = await uploadImageFile(file);
    const result = await addCarouselImage({
      carouselId: currentCarouselId.value,
      imageUrl: uploaded.url,
      description: '',
      showDescription: true,
      linkUrl: '',
      openMode: 'current',
      sortOrder: config.images.length,
      status: 1
    });
    config.images.push({
      id: result.id,
      url: uploaded.url,
      description: '',
      showDescription: true,
      link: '',
      openMode: 'current'
    });
    options.onFinish();
    message.success($t('portal.carousel.imageAddSuccess'));
  } catch (error) {
    console.error(error);
    options.onError();
    message.error(error instanceof Error ? error.message : $t('portal.carousel.imageAddFailed'));
  }
}

async function replaceImage(options: UploadCustomRequestOptions, item: CarouselImageItem) {
  const file = options.file.file;
  if (!file) return;
  try {
    const uploaded = await uploadImageFile(file);
    item.url = uploaded.url;
    options.onFinish();
    message.success($t('portal.carousel.imageUploadSuccess'));
  } catch (error) {
    console.error(error);
    options.onError();
    message.error(error instanceof Error ? error.message : $t('portal.carousel.imageUploadFailed'));
  }
}

function removeImage(index: number) {
  const image = config.images[index];
  const id = image.id;
  if (!id || String(id).startsWith('temp-')) {
    config.images.splice(index, 1);
    return;
  }
  dialog.warning({
    title: $t('common.tip'),
    content: $t('portal.carousel.imageDeleteConfirm'),
    positiveText: $t('portal.common.ok'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await deleteCarouselImage(id);
        config.images.splice(index, 1);
        message.success($t('portal.carousel.imageDeleteSuccess'));
      } catch (error) {
        console.error(error);
        message.error($t('portal.carousel.imageDeleteFailed'));
      }
    }
  });
}

/**
 * 保存配置后主页预览会随 config 响应式刷新：
 * 1. 先更新轮播图基础信息；
 * 2. 再逐张更新已持久化图片的描述、链接、排序；
 * 3. 最后写入排序顺序并重新加载详情，确保预览与数据库一致。
 */
async function saveConfig() {
  if (!currentCarouselId.value || !currentDetail.value) return;
  saving.value = true;
  try {
    const carouselName = (currentDetail.value.title || currentDetail.value.name || '').trim();
    if (!carouselName) throw new Error($t('portal.carousel.carouselNameRequired'));

    await updateCarousel(currentCarouselId.value, {
      title: carouselName,
      imageUrl: '',
      styleId: Number(config.styleId),
      gridColumns: config.gridColumns,
      autoPlay: config.playSettings.autoPlay,
      displayTime: config.playSettings.displayTime * 1000,
      transitionSpeed: config.playSettings.transitionSpeed
    });

    // 上传成功后才会取得持久化 ID；临时项不能提交给后端更新和排序接口。
    const persistentImages = config.images.filter(item => item.id && !String(item.id).startsWith('temp-'));
    await Promise.all(
      persistentImages.map((item, index) =>
        updateCarouselImage({
          id: item.id,
          carouselId: currentCarouselId.value!,
          imageUrl: item.url,
          description: item.description,
          showDescription: item.showDescription,
          linkUrl: item.link,
          openMode: item.openMode,
          sortOrder: index,
          status: 1
        })
      )
    );
    await sortCarouselImages(
      currentCarouselId.value,
      persistentImages.map(item => item.id)
    );
    showConfigDialog.value = false;
    message.success($t('portal.carousel.configSaved'));
    await loadCarouselList(currentCarouselId.value);
  } catch (error) {
    console.error(error);
    message.error($t('portal.carousel.configSaveFailed'));
  } finally {
    saving.value = false;
  }
}

function handlePreviewClick(item: CarouselImageItem) {
  if (item.link) {
    if (item.openMode === 'new') window.open(item.link, '_blank');
    else window.location.href = item.link;
    return;
  }
  previewImageUrl.value = getImageUrl(item.url);
  showImagePreview.value = true;
}

function updateContainerSize() {
  if (previewContainer.value) containerWidth.value = previewContainer.value.clientWidth;
}

onMounted(async () => {
  await loadCarouselList();
  await nextTick();
  updateContainerSize();
  window.addEventListener('resize', updateContainerSize);
});
onUnmounted(() => {
  window.removeEventListener('resize', updateContainerSize);
  // 清理可能残留的拖拽全局监听
  document.removeEventListener('mousemove', onConfigDragMove);
  document.removeEventListener('mouseup', onConfigDragEnd);
});

/**
 * —— 可拖拽弹窗支持 ——
 *
 * NModal preset="card" 默认居中且不可移动，配置面板较宽时可能遮挡预览区域。
 * 这里通过监听弹窗 header 的鼠标事件，实现拖拽移动弹窗位置。
 */
/** 当前弹窗位移，通过 transform 应用到弹窗容器 */
const configDragOffset = ref({ x: 0, y: 0 });
/** 拖拽起点坐标，用于计算增量 */
let dragStartX = 0;
let dragStartY = 0;
/** 拖拽前已有的位移，用于计算本次拖拽后的新位移 */
let dragOriginX = 0;
let dragOriginY = 0;

/**
 * 鼠标按下时记录起点，并绑定全局 mousemove/mouseup。
 * 通过 e.target.closest('.n-card-header') 确保只有点击标题栏才能拖拽，
 * 不影响表单元素交互。
 */
function onConfigHeaderMouseDown(e: MouseEvent) {
  const headerEl = (e.target as HTMLElement).closest('.n-card-header');
  if (!headerEl) return;
  // 避免点击标题栏按钮时也触发拖拽
  if ((e.target as HTMLElement).closest('button')) return;

  dragStartX = e.clientX;
  dragStartY = e.clientY;
  dragOriginX = configDragOffset.value.x;
  dragOriginY = configDragOffset.value.y;

  document.addEventListener('mousemove', onConfigDragMove);
  document.addEventListener('mouseup', onConfigDragEnd);
  e.preventDefault();
}

/** 鼠标移动时计算增量并更新弹窗位移 */
function onConfigDragMove(e: MouseEvent) {
  const dx = e.clientX - dragStartX;
  const dy = e.clientY - dragStartY;
  configDragOffset.value = { x: dragOriginX + dx, y: dragOriginY + dy };
}

/** 鼠标松开时移除全局监听 */
function onConfigDragEnd() {
  document.removeEventListener('mousemove', onConfigDragMove);
  document.removeEventListener('mouseup', onConfigDragEnd);
}

/** 打开/关闭配置弹窗时重置位移，避免下次打开时位置偏移 */
function resetConfigDrag() {
  configDragOffset.value = { x: 0, y: 0 };
}
</script>

<template>
  <div class="carousel-page">
    <NDialogProvider>
      <div class="page-content">
        <NCard class="carousel-list h-full" :bordered="false" content-style="padding: 0; height: 100%;">
          <div class="list-header">
            <span>{{ $t('portal.carousel.listTitle', { count: carouselList.length }) }}</span>
            <NButton type="primary" size="small" @click="addCarousel">{{ $t('portal.common.createNew') }}</NButton>
          </div>
          <NScrollbar class="list-body">
            <div
              v-for="carousel in carouselList"
              :key="carousel.id"
              class="list-item"
              :class="{ active: currentCarouselId === carousel.id }"
              role="button"
              tabindex="0"
              @click="selectCarousel(carousel.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="item-info">
                <div class="item-name">{{ carousel.title }}</div>
                <div class="item-meta">
                  {{
                    $t('portal.carousel.itemMeta', {
                      style: carousel.styleId || 1,
                      count: carousel.imageCount || carousel.images?.length || 0
                    })
                  }}
                </div>
              </div>
              <div class="item-actions">
                <NButton text type="primary" size="small" @click.stop="editCarouselName(carousel)">
                  {{ $t('common.edit') }}
                </NButton>
                <NButton text type="error" size="small" @click.stop="confirmDelete(carousel.id)">
                  {{ $t('common.delete') }}
                </NButton>
              </div>
            </div>
            <NEmpty
              v-if="!loading && carouselList.length === 0"
              :description="$t('portal.carousel.emptyList')"
              class="empty-tip"
            />
          </NScrollbar>
        </NCard>

        <NCard class="carousel-detail h-full" :bordered="false" content-style="padding: 0; height: 100%;">
          <div v-if="currentCarousel && currentDetail" class="detail-content">
            <div class="preview-section">
              <div class="section-header">
                <span>{{ $t('portal.carousel.previewEffect') }}</span>
                <NButton type="primary" size="small" @click="openConfig">{{ $t('common.config') }}</NButton>
              </div>
              <div ref="previewContainer" class="carousel-container">
                <CarouselViewer
                  :config="config"
                  :width="containerWidth"
                  :height="containerHeight"
                  @click="handlePreviewClick"
                />
              </div>
            </div>
            <div class="info-section">
              <div class="info-item">
                <label>{{ $t('portal.carousel.nameLabel') }}</label>
                <span>{{ currentCarousel.title }}</span>
              </div>
              <div class="info-item">
                <label>{{ $t('portal.carousel.createTimeLabel') }}</label>
                <span>{{ currentDetail.createTime || '-' }}</span>
              </div>
              <div class="info-item">
                <label>{{ $t('portal.carousel.styleTypeLabel') }}</label>
                <span>{{ $t('portal.carousel.styleValue', { style: config.styleId }) }}</span>
              </div>
              <div class="info-item">
                <label>{{ $t('portal.carousel.imageCountLabel') }}</label>
                <span>{{ $t('portal.carousel.imageCountValue', { count: config.images.length }) }}</span>
              </div>
            </div>
          </div>
          <div v-else class="empty-detail"><NEmpty :description="$t('portal.carousel.emptyDetail')" /></div>
        </NCard>
      </div>

      <NModal
        v-model:show="showConfigDialog"
        preset="card"
        :title="$t('portal.carousel.configTitle')"
        class="config-dialog"
        :style="{ width: '1000px', transform: `translate(${configDragOffset.x}px, ${configDragOffset.y}px)` }"
        :mask-closable="false"
      >
        <NForm label-placement="left" label-width="120">
          <NFormItem :label="$t('portal.carousel.styleLabel')">
            <NRadioGroup v-model:value="config.styleId">
              <NSpace>
                <NRadio v-for="item in CAROUSEL_STYLE_OPTIONS" :key="item.value" :value="item.value">
                  {{ item.label }}
                </NRadio>
              </NSpace>
            </NRadioGroup>
          </NFormItem>
          <NFormItem :label="$t('portal.carousel.playSettingsLabel')">
            <NSpace align="center" :size="12" style="flex-wrap: nowrap">
              <NSpace v-if="config.styleId === '2' || config.styleId === '4'" align="center">
                <span>{{ $t('portal.carousel.gridColumns') }}</span>
                <NInputNumber
                  v-model:value="config.gridColumns"
                  :min="1"
                  :max="10"
                  size="small"
                  style="width: 80px"
                  :show-button="false"
                />
              </NSpace>
              <NSpace align="center">
                <span>{{ $t('portal.carousel.autoPlay') }}</span>
                <NSwitch v-model:value="config.playSettings.autoPlay" />
              </NSpace>
              <NSpace align="center">
                <span>{{ $t('portal.carousel.displayTime') }}</span>
                <NInputNumber
                  v-model:value="config.playSettings.displayTime"
                  :min="1"
                  :max="10"
                  size="small"
                  style="width: 70px"
                  :show-button="false"
                />
              </NSpace>
              <NSpace align="center">
                <span>{{ $t('portal.carousel.transitionSpeed') }}</span>
                <NInputNumber
                  v-model:value="config.playSettings.transitionSpeed"
                  :min="0.3"
                  :max="3"
                  :step="0.1"
                  size="small"
                  style="width: 70px"
                  :show-button="false"
                />
              </NSpace>
            </NSpace>
          </NFormItem>
          <NFormItem :label="$t('portal.carousel.imageList')">
            <div class="image-manager">
              <NUpload
                :show-file-list="false"
                accept="image/jpeg,image/jpg,image/png,image/gif"
                :custom-request="addImage"
              >
                <NButton type="primary" size="small">{{ $t('portal.carousel.addImage') }}</NButton>
              </NUpload>
              <div class="image-list">
                <div v-for="(item, index) in config.images" :key="item.id" class="image-item">
                  <div
                    class="image-preview"
                    role="button"
                    tabindex="0"
                    @click="handlePreviewClick(item)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <img v-if="item.url" :src="getImageUrl(item.url)" :alt="item.description" />
                    <span v-else>{{ $t('portal.carousel.noImage') }}</span>
                  </div>
                  <div class="image-controls">
                    <NInput
                      v-model:value="item.url"
                      :placeholder="$t('portal.carousel.imageUrlPlaceholder')"
                      size="small"
                    />
                    <NInput
                      v-model:value="item.description"
                      :placeholder="$t('portal.carousel.imageDescPlaceholder')"
                      size="small"
                    />
                    <NSpace align="center" :size="12">
                      <NUpload
                        :show-file-list="false"
                        accept="image/jpeg,image/jpg,image/png,image/gif"
                        :custom-request="options => replaceImage(options, item)"
                      >
                        <NButton size="tiny" type="primary">{{ $t('portal.carousel.uploadImage') }}</NButton>
                      </NUpload>
                      <NCheckbox v-model:checked="item.showDescription">
                        {{ $t('portal.carousel.showDescription') }}
                      </NCheckbox>
                      <NInput
                        v-model:value="item.link"
                        :placeholder="$t('portal.carousel.linkPlaceholder')"
                        size="small"
                      />
                      <NSelect
                        v-model:value="item.openMode"
                        :options="[
                          { label: $t('portal.carousel.openModeCurrent'), value: 'current' },
                          { label: $t('portal.carousel.openModeNew'), value: 'new' }
                        ]"
                        size="small"
                        style="width: 120px"
                      />
                      <NButton type="error" size="tiny" @click="removeImage(index)">{{ $t('common.delete') }}</NButton>
                    </NSpace>
                  </div>
                </div>
              </div>
            </div>
          </NFormItem>
        </NForm>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="showConfigDialog = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" :loading="saving" @click="saveConfig">{{ $t('common.save') }}</NButton>
          </NSpace>
        </template>
      </NModal>

      <NModal
        v-model:show="showNameDialog"
        preset="card"
        :title="$t('portal.carousel.editNameTitle')"
        style="width: 400px"
      >
        <NInput
          v-model:value="editingName"
          :placeholder="$t('portal.carousel.namePlaceholder')"
          maxlength="50"
          show-count
        />
        <template #footer>
          <NSpace justify="end">
            <NButton @click="showNameDialog = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" @click="saveCarouselName">{{ $t('portal.common.ok') }}</NButton>
          </NSpace>
        </template>
      </NModal>

      <NModal
        v-model:show="showImagePreview"
        preset="card"
        :title="$t('portal.carousel.previewTitle')"
        style="width: 800px"
      >
        <div class="preview-dialog"><NImage :src="previewImageUrl" /></div>
      </NModal>
    </NDialogProvider>
  </div>
</template>

<style scoped>
.carousel-page {
  height: 100%;
  padding: 0;
  box-sizing: border-box;
}
.page-content {
  height: 100%;
  display: flex;
  gap: 20px;
  overflow: hidden;
}
.carousel-list {
  width: 280px;
  flex-shrink: 0;
}
.list-header,
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 20px;
  border-bottom: 1px solid var(--line-color);
  font-weight: 600;
}
.list-body {
  height: calc(100% - 59px);
  padding: 10px;
  box-sizing: border-box;
}
.list-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 15px;
  margin-bottom: 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: pointer;
}
.list-item:hover {
  background: var(--surface-bg-color);
}
.list-item.active {
  background: #ecf5ff;
  border-color: #409eff;
}
.item-info {
  min-width: 0;
}
.item-name {
  font-size: 14px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.item-meta {
  margin-top: 4px;
  color: var(--text-3);
  font-size: 12px;
}
.item-actions {
  display: flex;
  gap: 8px;
  opacity: 0;
}
.list-item:hover .item-actions {
  opacity: 1;
}
.empty-tip {
  padding-top: 40px;
}
.carousel-detail {
  flex: 1;
  overflow: hidden;
}
.detail-content {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.preview-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.carousel-container {
  flex: 1;
  padding: 20px;
  overflow: hidden;
}
.info-section {
  padding: 20px;
  border-top: 1px solid var(--line-color);
  background: var(--hover-bg-color);
}
.info-item {
  display: flex;
  margin-bottom: 10px;
  font-size: 14px;
}
.info-item label {
  width: 100px;
  color: var(--text-3);
}
.empty-detail {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.image-manager {
  width: 100%;
}
.image-list {
  max-height: 400px;
  margin-top: 10px;
  overflow-y: auto;
}
.image-item {
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: 10px;
  margin-bottom: 15px;
  padding: 15px;
  border: 1px solid var(--line-color);
  border-radius: 4px;
  background: var(--surface-bg-color);
}
.image-preview {
  width: 120px;
  height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed var(--line-color);
  background: rgb(var(--container-bg-color));
  cursor: pointer;
  overflow: hidden;
}
.image-preview img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}
.image-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.preview-dialog {
  min-height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-bg-color);
}

/* 可拖拽弹窗：标题栏显示移动光标，提示用户可拖拽 */
.config-dialog :deep(.n-card-header) {
  cursor: move;
  user-select: none;
}

/*
 * 20261112-chenweihua：暗色主题适配（亮色字面量一律保留，只追加 html.dark 覆盖，浅色主题零回归）。
 * 1) .list-item.active 的 #ecf5ff 是"主题色浅底"，暗色下与卡片浅色正文糊成一片，条目名几乎不可辨；
 *    改用 --active-bg-color（暗色=半透明主题蓝），并显式给 --text-1，避免继承到深色正文。
 * 2) #e4e7ed / #dcdfe6 是浅色专用分割线与描边，暗色下会变成刺眼的白线，统一换成 --line-color。
 * 3) #909399 副标题压在浅蓝底上偏淡，暗色改用 --text-2 提升对比。
 * 说明：html.dark 权重高于 .list-item:hover，选中项 hover 时仍保持选中底色，符合预期。
 */
html.dark .list-header,
html.dark .section-header,
html.dark .info-section,
html.dark .image-item,
html.dark .image-preview {
  border-color: var(--line-color);
}
html.dark .list-item.active {
  background: var(--active-bg-color);
  color: var(--text-1);
}
html.dark .item-meta,
html.dark .info-item label {
  color: var(--text-2);
}
</style>
