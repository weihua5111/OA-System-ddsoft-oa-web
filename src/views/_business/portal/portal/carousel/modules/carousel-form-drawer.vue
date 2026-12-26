<script setup lang="ts">
/**
 * 轮播图编辑抽屉
 * 支持轮播样式配置、播放设置、图片管理
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NCollapse,
  NCollapseItem,
  NDivider,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NImage,
  NInput,
  NInputNumber,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { fetchCarouselById } from '@/service/api/carousel';
import { $t } from '@/locales';
import type { CarouselSaveParams, HomeCarousel } from '@/types/api/carousel';
import {
  CAROUSEL_STYLE_OPTIONS,
  type CarouselImageItem,
  DEFAULT_PLAY_SETTINGS,
  type PlaySettings
} from '../components/carouselTypes';

const props = defineProps<{
  visible: boolean;
  id: number | null;
  initialData: HomeCarousel | null;
}>();

const emit = defineEmits<{
  (e: 'save', data: CarouselSaveParams): void;
  (e: 'close'): void;
}>();

const message = useMessage();

// 基础表单数据
const formData = ref<CarouselSaveParams>({
  title: '',
  imageUrl: '',
  linkUrl: '',
  target: '_self',
  sortOrder: 0,
  status: 1,
  remark: ''
});

// 轮播展示配置（扩展字段）
const displayConfig = ref({
  styleId: '1',
  gridColumns: 5,
  playSettings: { ...DEFAULT_PLAY_SETTINGS } as PlaySettings,
  images: [] as CarouselImageItem[]
});

const loading = ref(false);

const TARGET_OPTIONS = computed(() => [
  { value: '_self', label: $t('portal.carousel.openModeCurrent') },
  { value: '_blank', label: $t('portal.carousel.openModeNew') }
]);

const STATUS_OPTIONS = computed(() => [
  { value: 1, label: $t('dict.sys_show_hide.show') },
  { value: 0, label: $t('dict.sys_show_hide.hide') }
]);

// 是否显示网格设置（样式2和4）
const showGridSettings = computed(() => {
  return displayConfig.value.styleId === '2' || displayConfig.value.styleId === '4';
});

watch(
  () => props.visible,
  async val => {
    if (val) {
      if (props.id) {
        await loadDetail();
      } else if (props.initialData) {
        formData.value = {
          // HomeCarousel.id 运行时可能是字符串，保存契约声明 number；保留原值做精确断言
          id: props.initialData.id as number | undefined,
          title: props.initialData.title || '',
          imageUrl: props.initialData.imageUrl || '',
          linkUrl: props.initialData.linkUrl || '',
          target: props.initialData.target || '_self',
          sortOrder: props.initialData.sortOrder ?? 0,
          status: props.initialData.status ?? 1,
          remark: props.initialData.remark || ''
        };
        // 从 initialData 加载展示配置
        if ((props.initialData as any).displayConfig) {
          displayConfig.value = { ...(props.initialData as any).displayConfig };
        }
      } else {
        resetForm();
      }
    }
  }
);

async function loadDetail() {
  loading.value = true;
  try {
    const res = await fetchCarouselById(props.id!);
    formData.value = {
      id: res.id as number | undefined,
      title: res.title || '',
      imageUrl: res.imageUrl || '',
      linkUrl: res.linkUrl || '',
      target: res.target || '_self',
      sortOrder: res.sortOrder ?? 0,
      status: res.status ?? 1,
      remark: res.remark || ''
    };
    // 尝试从响应中加载展示配置
    if ((res as any).displayConfig) {
      displayConfig.value = { ...(res as any).displayConfig };
    }
    // 尝试加载图片列表
    if ((res as any).images && Array.isArray((res as any).images)) {
      displayConfig.value.images = (res as any).images.map((img: any) => ({
        id: img.id || img._uniqueKey || String(Date.now() + Math.random()),
        url: img.imageUrl || img.url || '',
        description: img.description || '',
        showDescription: img.showDescription !== false,
        link: img.linkUrl || img.link || '',
        openMode: img.openMode || 'current'
      }));
    }
  } catch {
    message.error($t('portal.carousel.loadDetailFailed'));
  } finally {
    loading.value = false;
  }
}

function resetForm() {
  formData.value = {
    title: '',
    imageUrl: '',
    linkUrl: '',
    target: '_self',
    sortOrder: 0,
    status: 1,
    remark: ''
  };
  displayConfig.value = {
    styleId: '1',
    gridColumns: 5,
    playSettings: { ...DEFAULT_PLAY_SETTINGS },
    images: []
  };
}

function handleUploadChange(options: { file: UploadFileInfo }) {
  const { file } = options;
  if (file.url) {
    formData.value.imageUrl = file.url;
  }
}

// 添加新图片项
function addImageItem() {
  const newItem: CarouselImageItem = {
    id: String(Date.now() + Math.random()),
    url: '',
    description: '',
    showDescription: true,
    link: '',
    openMode: 'current'
  };
  displayConfig.value.images.push(newItem);
}

// 删除图片项
function removeImageItem(index: number) {
  displayConfig.value.images.splice(index, 1);
}

// 获取图片URL
function getImageUrl(url: string) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/api/')) return url;
  return `/api${url.startsWith('/') ? url : `/${url}`}`;
}

// 合并保存数据
function getSaveData(): CarouselSaveParams {
  // displayConfig/styleId 等为抽屉扩展字段，共享 CarouselSaveParams 尚未声明；
  // 运行时仍原样提交，这里仅做精确断言，不改请求体
  return {
    ...formData.value,
    // 添加展示配置到保存数据中
    displayConfig: displayConfig.value,
    // 样式相关配置
    styleId: Number(displayConfig.value.styleId),
    gridColumns: displayConfig.value.gridColumns,
    autoPlay: displayConfig.value.playSettings.autoPlay,
    displayTime: displayConfig.value.playSettings.displayTime * 1000,
    transitionSpeed: displayConfig.value.playSettings.transitionSpeed
  } as CarouselSaveParams;
}

function handleSave() {
  if (!formData.value.title?.trim()) {
    message.warning($t('portal.carousel.titleRequired'));
    return;
  }
  if (displayConfig.value.images.length === 0) {
    message.warning($t('portal.carousel.imageRequired'));
    return;
  }
  emit('save', getSaveData());
}

function handleClose() {
  emit('close');
}
</script>

<template>
  <NDrawer :show="visible" :width="640" @update:show="val => !val && handleClose()">
    <NDrawerContent :title="id ? $t('portal.carousel.editTitle') : $t('portal.carousel.addTitle')" closable>
      <NSpin :show="loading">
        <NForm label-placement="left" label-width="100">
          <NFormItem :label="$t('portal.carousel.titleLabel')" required>
            <NInput v-model:value="formData.title" :placeholder="$t('portal.carousel.titlePlaceholder')" />
          </NFormItem>

          <NDivider>{{ $t('portal.carousel.styleConfigTitle') }}</NDivider>

          <!-- 轮播样式选择 -->
          <NFormItem :label="$t('portal.carousel.styleLabel')">
            <NRadioGroup v-model:value="displayConfig.styleId" name="carouselStyle">
              <NSpace vertical>
                <NRadio v-for="option in CAROUSEL_STYLE_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </NRadio>
              </NSpace>
            </NRadioGroup>
          </NFormItem>

          <!-- 网格列数设置（样式2和4） -->
          <NFormItem v-if="showGridSettings" :label="$t('portal.carousel.gridColumns')">
            <NInputNumber v-model:value="displayConfig.gridColumns" :min="1" :max="10" style="width: 200px" />
          </NFormItem>

          <!-- 播放设置 -->
          <NFormItem :label="$t('portal.carousel.autoPlay')">
            <NSwitch v-model:value="displayConfig.playSettings.autoPlay" />
            <span style="margin-left: 8px; color: #909399">
              {{ displayConfig.playSettings.autoPlay ? $t('portal.carousel.enabled') : $t('portal.carousel.disabled') }}
            </span>
          </NFormItem>

          <NFormItem :label="$t('portal.carousel.displayTime')">
            <NSpace align="center">
              <NInputNumber
                v-model:value="displayConfig.playSettings.displayTime"
                :min="1"
                :max="10"
                :step="0.5"
                :precision="1"
                size="small"
                style="width: 100px"
              />
              <span style="color: #909399">{{ $t('common.second') }}</span>
            </NSpace>
          </NFormItem>

          <NFormItem :label="$t('portal.carousel.transitionSpeed')">
            <NSpace align="center">
              <NInputNumber
                v-model:value="displayConfig.playSettings.transitionSpeed"
                :min="0.3"
                :max="3"
                :step="0.1"
                :precision="1"
                size="small"
                style="width: 100px"
              />
              <span style="color: #909399">{{ $t('common.second') }}</span>
            </NSpace>
          </NFormItem>

          <NDivider>{{ $t('portal.carousel.imageManageTitle') }}</NDivider>

          <!-- 图片列表 -->
          <NFormItem :label="$t('portal.carousel.imageLabel')" required>
            <NSpace vertical :size="12" style="width: 100%">
              <NButton size="small" @click="addImageItem">{{ $t('portal.carousel.addImage') }}</NButton>

              <div v-if="displayConfig.images.length > 0" class="image-list">
                <div v-for="(item, index) in displayConfig.images" :key="item.id" class="image-item">
                  <div class="image-preview">
                    <NImage
                      v-if="item.url"
                      :src="getImageUrl(item.url)"
                      width="100"
                      height="60"
                      object-fit="cover"
                      style="border-radius: 4px"
                    />
                    <div v-else class="empty-image">
                      <span>{{ $t('portal.carousel.noImage') }}</span>
                    </div>
                  </div>

                  <div class="image-form">
                    <NInput
                      v-model:value="item.url"
                      :placeholder="$t('portal.carousel.imageUrlOrUpload')"
                      size="small"
                      @change="() => {}"
                    />
                    <NInput
                      v-model:value="item.description"
                      :placeholder="$t('portal.carousel.imageDescPlaceholder')"
                      size="small"
                    />
                    <NSpace align="center">
                      <NSwitch v-model:value="item.showDescription" size="small" />
                      <span style="font-size: 12px; color: #909399">{{ $t('portal.carousel.showDescription') }}</span>
                    </NSpace>
                    <NSpace align="center">
                      <NInput
                        v-model:value="item.link"
                        :placeholder="$t('portal.carousel.linkPlaceholderSimple')"
                        size="small"
                        style="width: 180px"
                      />
                      <NSelect
                        v-model:value="item.openMode"
                        :options="[
                          { value: 'current', label: $t('portal.carousel.openModeCurrent') },
                          { value: 'new', label: $t('portal.carousel.openModeNew') }
                        ]"
                        size="small"
                        style="width: 100px"
                      />
                    </NSpace>
                  </div>

                  <NButton size="small" type="error" @click="removeImageItem(index)">{{ $t('common.delete') }}</NButton>
                </div>
              </div>

              <div v-else class="empty-tip">{{ $t('portal.carousel.emptyImageTip') }}</div>
            </NSpace>
          </NFormItem>

          <NDivider>{{ $t('portal.carousel.basicInfoTitle') }}</NDivider>

          <NFormItem :label="$t('portal.carousel.linkLabel')">
            <NInput v-model:value="formData.linkUrl" :placeholder="$t('portal.carousel.linkPlaceholderOptional')" />
          </NFormItem>

          <NFormItem :label="$t('portal.carousel.linkModeLabel')">
            <NSelect v-model:value="formData.target" :options="TARGET_OPTIONS" style="width: 200px" />
          </NFormItem>

          <NFormItem :label="$t('portal.carousel.sortLabel')">
            <NInputNumber v-model:value="formData.sortOrder" :min="0" :max="9999" style="width: 200px" />
          </NFormItem>

          <NFormItem :label="$t('portal.carousel.statusLabel')">
            <NSwitch v-model:value="formData.status" :checked-value="1" :unchecked-value="0" />
            <span style="margin-left: 8px">
              {{ formData.status === 1 ? $t('dict.sys_show_hide.show') : $t('dict.sys_show_hide.hide') }}
            </span>
          </NFormItem>

          <NFormItem :label="$t('portal.carousel.remarkLabel')">
            <NInput
              v-model:value="formData.remark"
              type="textarea"
              :rows="3"
              :placeholder="$t('portal.carousel.remarkPlaceholder')"
            />
          </NFormItem>
        </NForm>
      </NSpin>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" @click="handleSave">{{ $t('common.save') }}</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.image-list {
  width: 100%;
  max-height: 400px;
  overflow-y: auto;
}

.image-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 6px;
  margin-bottom: 8px;
}

.image-preview {
  flex-shrink: 0;
}

.empty-image {
  width: 100px;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--container-bg-color));
  border: 1px dashed var(--line-color);
  border-radius: 4px;
  color: var(--text-4);
  font-size: 12px;
}

.image-form {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.empty-tip {
  padding: 20px;
  text-align: center;
  color: var(--text-3);
  font-size: 14px;
  background: var(--surface-bg-color);
  border-radius: 6px;
}
</style>
