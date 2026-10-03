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
    message.error('加载轮播图列表失败');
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
    message.error('加载轮播图详情失败');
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
      title: `轮播图 ${carouselList.value.length + 1}`,
      imageUrl: '',
      styleId: 1,
      gridColumns: 5,
      autoPlay: true,
      displayTime: 3000,
      transitionSpeed: 0.8,
      status: 1
    });
    message.success('轮播图创建成功');
    await loadCarouselList(result.id);
  } catch (error) {
    console.error(error);
    message.error('轮播图创建失败');
  }
}

function confirmDelete(id?: string | number) {
  if (!id) return;
  dialog.warning({
    title: '提示',
    content: '确定要删除这个轮播图吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteCarousel(id);
        message.success('删除成功');
        currentCarouselId.value = null;
        await loadCarouselList();
      } catch (error) {
        console.error(error);
        message.error('删除失败');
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
    message.warning('名称不能为空');
    return;
  }
  try {
    await updateCarousel(currentCarouselId.value, { title: editingName.value.trim(), imageUrl: '' });
    showNameDialog.value = false;
    message.success('名称修改成功');
    await loadCarouselList(currentCarouselId.value);
  } catch (error) {
    console.error(error);
    message.error('名称修改失败');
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
    modal.addEventListener('mousedown', onConfigHeaderMouseDown);
  }
}

async function uploadImageFile(file: File) {
  if (!['image/jpeg', 'image/jpg', 'image/png', 'image/gif'].includes(file.type)) {
    throw new Error('只支持 jpg、jpeg、png、gif 格式的图片');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('图片大小不能超过5MB');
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
    message.success('图片添加成功');
  } catch (error) {
    console.error(error);
    options.onError();
    message.error(error instanceof Error ? error.message : '图片添加失败');
  }
}

async function replaceImage(options: UploadCustomRequestOptions, item: CarouselImageItem) {
  const file = options.file.file;
  if (!file) return;
  try {
    const uploaded = await uploadImageFile(file);
    item.url = uploaded.url;
    options.onFinish();
    message.success('图片上传成功，请点击保存配置');
  } catch (error) {
    console.error(error);
    options.onError();
    message.error(error instanceof Error ? error.message : '图片上传失败');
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
    title: '提示',
    content: '确定要删除这张图片吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteCarouselImage(id);
        config.images.splice(index, 1);
        message.success('图片删除成功');
      } catch (error) {
        console.error(error);
        message.error('图片删除失败');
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
    if (!carouselName) throw new Error('轮播图名称不能为空');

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
    message.success('配置已保存');
    await loadCarouselList(currentCarouselId.value);
  } catch (error) {
    console.error(error);
    message.error('配置保存失败');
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
  <NDialogProvider>
    <div class="carousel-page">
      <div class="page-content">
        <NCard class="carousel-list h-full" :bordered="false" content-style="padding: 0; height: 100%;">
          <div class="list-header">
            <span>轮播图列表 ({{ carouselList.length }})</span>
            <NButton type="primary" size="small" @click="addCarousel">新建</NButton>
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
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="item-info">
                <div class="item-name">{{ carousel.title }}</div>
                <div class="item-meta">
                  样式{{ carousel.styleId || 1 }} | {{ carousel.imageCount || carousel.images?.length || 0 }}张图片
                </div>
              </div>
              <div class="item-actions">
                <NButton text type="primary" size="small" @click.stop="editCarouselName(carousel)">编辑</NButton>
                <NButton text type="error" size="small" @click.stop="confirmDelete(carousel.id)">删除</NButton>
              </div>
            </div>
            <NEmpty
              v-if="!loading && carouselList.length === 0"
              description="暂无轮播图，点击右上角新建"
              class="empty-tip"
            />
          </NScrollbar>
        </NCard>

        <NCard class="carousel-detail h-full" :bordered="false" content-style="padding: 0; height: 100%;">
          <div v-if="currentCarousel && currentDetail" class="detail-content">
            <div class="preview-section">
              <div class="section-header">
                <span>预览效果</span>
                <NButton type="primary" size="small" @click="openConfig">配置</NButton>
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
                <label>轮播图名称：</label>
                <span>{{ currentCarousel.title }}</span>
              </div>
              <div class="info-item">
                <label>创建时间：</label>
                <span>{{ currentDetail.createTime || '-' }}</span>
              </div>
              <div class="info-item">
                <label>样式类型：</label>
                <span>样式{{ config.styleId }}</span>
              </div>
              <div class="info-item">
                <label>图片数量：</label>
                <span>{{ config.images.length }}张</span>
              </div>
            </div>
          </div>
          <div v-else class="empty-detail"><NEmpty description="请选择或新建一个轮播图" /></div>
        </NCard>
      </div>

      <NModal
        v-model:show="showConfigDialog"
        preset="card"
        title="轮播图配置"
        class="config-dialog"
        :style="{ width: '1000px', transform: `translate(${configDragOffset.x}px, ${configDragOffset.y}px)` }"
        :mask-closable="false"
      >
        <NForm label-placement="left" label-width="120">
          <NFormItem label="轮播样式">
            <NRadioGroup v-model:value="config.styleId">
              <NSpace>
                <NRadio v-for="item in CAROUSEL_STYLE_OPTIONS" :key="item.value" :value="item.value">
                  {{ item.label }}
                </NRadio>
              </NSpace>
            </NRadioGroup>
          </NFormItem>
          <NFormItem label="播放设置">
            <NSpace align="center" :size="20">
              <NSpace v-if="config.styleId === '2' || config.styleId === '4'" align="center">
                <span>每行图片数</span>
                <NInputNumber v-model:value="config.gridColumns" :min="1" :max="10" size="small" />
              </NSpace>
              <NSpace align="center">
                <span>自动播放</span>
                <NSwitch v-model:value="config.playSettings.autoPlay" />
              </NSpace>
              <NSpace align="center">
                <span>显示时间（秒）</span>
                <NInputNumber v-model:value="config.playSettings.displayTime" :min="1" :max="10" size="small" />
              </NSpace>
              <NSpace align="center">
                <span>切换速度（秒）</span>
                <NInputNumber
                  v-model:value="config.playSettings.transitionSpeed"
                  :min="0.3"
                  :max="3"
                  :step="0.1"
                  size="small"
                />
              </NSpace>
            </NSpace>
          </NFormItem>
          <NFormItem label="图片列表">
            <div class="image-manager">
              <NUpload
                :show-file-list="false"
                accept="image/jpeg,image/jpg,image/png,image/gif"
                :custom-request="addImage"
              >
                <NButton type="primary" size="small">添加图片</NButton>
              </NUpload>
              <div class="image-list">
                <div v-for="(item, index) in config.images" :key="item.id" class="image-item">
                  <div
                    class="image-preview"
                    role="button"
                    tabindex="0"
                    @click="handlePreviewClick(item)"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    <img v-if="item.url" :src="getImageUrl(item.url)" :alt="item.description" />
                    <span v-else>暂无图片</span>
                  </div>
                  <div class="image-controls">
                    <NUpload
                      :show-file-list="false"
                      accept="image/jpeg,image/jpg,image/png,image/gif"
                      :custom-request="options => replaceImage(options, item)"
                    >
                      <NButton size="small" type="primary">上传图片</NButton>
                    </NUpload>
                    <NInput v-model:value="item.url" placeholder="或输入图片URL" size="small" />
                    <NInput v-model:value="item.description" placeholder="图片描述" size="small" />
                    <NSpace align="center">
                      <NCheckbox v-model:checked="item.showDescription">显示描述</NCheckbox>
                      <NInput v-model:value="item.link" placeholder="跳转链接（可选）" size="small" />
                      <NSelect
                        v-model:value="item.openMode"
                        :options="[
                          { label: '当前窗口', value: 'current' },
                          { label: '新窗口', value: 'new' }
                        ]"
                        size="small"
                        style="width: 120px"
                      />
                    </NSpace>
                    <NButton type="error" size="small" @click="removeImage(index)">删除</NButton>
                  </div>
                </div>
              </div>
            </div>
          </NFormItem>
        </NForm>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="showConfigDialog = false">取消</NButton>
            <NButton type="primary" :loading="saving" @click="saveConfig">保存</NButton>
          </NSpace>
        </template>
      </NModal>

      <NModal v-model:show="showNameDialog" preset="card" title="编辑轮播图名称" style="width: 400px">
        <NInput v-model:value="editingName" placeholder="请输入轮播图名称" maxlength="50" show-count />
        <template #footer>
          <NSpace justify="end">
            <NButton @click="showNameDialog = false">取消</NButton>
            <NButton type="primary" @click="saveCarouselName">确定</NButton>
          </NSpace>
        </template>
      </NModal>

      <NModal v-model:show="showImagePreview" preset="card" title="图片预览" style="width: 800px">
        <div class="preview-dialog"><NImage :src="previewImageUrl" /></div>
      </NModal>
    </div>
  </NDialogProvider>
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
  border-bottom: 1px solid #e4e7ed;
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
  color: #909399;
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
  border-top: 1px solid #e4e7ed;
  background: var(--hover-bg-color);
}
.info-item {
  display: flex;
  margin-bottom: 10px;
  font-size: 14px;
}
.info-item label {
  width: 100px;
  color: #909399;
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
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  background: var(--surface-bg-color);
}
.image-preview {
  width: 120px;
  height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed #dcdfe6;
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
</style>
