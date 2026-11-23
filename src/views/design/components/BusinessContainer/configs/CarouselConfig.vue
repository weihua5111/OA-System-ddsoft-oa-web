<script lang="ts" setup>
import { computed } from 'vue';
import { ElMessage } from 'element-plus';
import { Bottom, Check, Delete, Top } from '@element-plus/icons-vue';
import { nanoid } from 'nanoid';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import type { CarouselConfig } from '@/views/design/types/businessContainer';
import { CarouselImage, createCarouselImage } from '@/views/design/types/businessContainer';
import FileInput from '@/views/design/components/FileInput.vue';
import { compressImage } from '@/views/design/utils/image';
import { uploadDesignAsset } from '@/views/design/api/file';

const props = defineProps<{
  modelValue: CarouselConfig;
}>();

// 直接使用 props.modelValue，不创建本地副本
// 这样所有修改都能直接反映到父组件的 reactive 对象中

// 全选显示描述
const isAllShowDescription = computed({
  get: () => {
    if (!props.modelValue.images || props.modelValue.images.length === 0) return false;
    return props.modelValue.images.every(img => img.showDescription);
  },
  set: val => {
    if (props.modelValue.images) {
      props.modelValue.images.forEach(img => (img.showDescription = val));
    }
  }
});

// 样式定义
const styleList = [
  {
    id: '1',
    name: '横向轮播',
    svg: `<svg viewBox="0 0 60 40" width="60" height="40">
      <rect x="0" y="0" width="60" height="40" fill="#f0f2f5" rx="2"/>
      <rect x="5" y="8" width="50" height="24" fill="#b3d8ff" rx="1"/>
      <circle cx="25" cy="35" r="1.5" fill="#409eff"/>
      <circle cx="30" cy="35" r="1.5" fill="#d9d9d9"/>
      <circle cx="35" cy="35" r="1.5" fill="#d9d9d9"/>
    </svg>`
  },
  {
    id: '2',
    name: '多图轮播',
    svg: `<svg viewBox="0 0 60 40" width="60" height="40">
      <rect x="0" y="0" width="60" height="40" fill="#f0f2f5" rx="2"/>
      <rect x="2" y="10" width="13" height="20" fill="#b3d8ff" rx="1"/>
      <rect x="16" y="10" width="13" height="20" fill="#b3d8ff" rx="1"/>
      <rect x="30" y="10" width="13" height="20" fill="#b3d8ff" rx="1"/>
      <rect x="44" y="10" width="13" height="20" fill="#b3d8ff" rx="1"/>
    </svg>`
  },
  {
    id: '3',
    name: '卡片轮播',
    svg: `<svg viewBox="0 0 60 40" width="60" height="40">
      <rect x="0" y="0" width="60" height="40" fill="#f0f2f5" rx="2"/>
      <rect x="10" y="5" width="40" height="30" fill="#b3d8ff" rx="2"/>
      <path d="M5 20 L8 17 L8 23 Z" fill="#909399"/>
      <path d="M55 20 L52 17 L52 23 Z" fill="#909399"/>
    </svg>`
  },
  {
    id: '4',
    name: '图文网格',
    svg: `<svg viewBox="0 0 60 40" width="60" height="40">
      <rect x="0" y="0" width="60" height="40" fill="#f0f2f5" rx="2"/>
      <rect x="2" y="5" width="18" height="20" fill="#b3d8ff" rx="1"/>
      <rect x="2" y="27" width="18" height="8" fill="#fff" rx="1"/>
      <rect x="21" y="5" width="18" height="20" fill="#b3d8ff" rx="1"/>
      <rect x="21" y="27" width="18" height="8" fill="#fff" rx="1"/>
      <rect x="40" y="5" width="18" height="20" fill="#b3d8ff" rx="1"/>
      <rect x="40" y="27" width="18" height="8" fill="#fff" rx="1"/>
    </svg>`
  }
];

// 直接绑定到 props.modelValue 的计算属性
const styleId = computed({
  get: () => props.modelValue.styleId || '1',
  set: val => {
    props.modelValue.styleId = val;
  }
});

const images = computed(() => props.modelValue.images || []);

const autoPlay = computed({
  get: () => props.modelValue.playSettings?.autoPlay ?? true,
  set: val => {
    if (props.modelValue.playSettings) {
      props.modelValue.playSettings.autoPlay = val;
    }
  }
});

const displayTime = computed({
  get: () => props.modelValue.playSettings?.displayTime ?? 4.0,
  set: val => {
    if (props.modelValue.playSettings) {
      props.modelValue.playSettings.displayTime = val;
    }
  }
});

const transitionSpeed = computed({
  get: () => props.modelValue.playSettings?.transitionSpeed ?? 0.8,
  set: val => {
    if (props.modelValue.playSettings) {
      props.modelValue.playSettings.transitionSpeed = val;
    }
  }
});

// 样式2每行图片数
const gridColumns = computed({
  get: () => props.modelValue.gridColumns ?? 5,
  set: val => {
    props.modelValue.gridColumns = val;
  }
});

// 20260914-chenweihua-压缩后走统一附件，禁止 dataURL 进轮播配置
const handleFileChange = async (files: FileList) => {
  if (files.length === 0) return;

  const file = files[0];
  try {
    const dataUrl = await compressImage(file, 800, 0.7);
    const blob = await (await fetch(dataUrl)).blob();
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'carousel';
    const jpg = new File([blob], `${baseName}.jpg`, { type: blob.type || 'image/jpeg' });
    const url = await uploadDesignAsset(jpg);
    const newImage = createCarouselImage(nanoid(8), url);
    props.modelValue.images.push(newImage);
    props.modelValue.selectedImageId = newImage.id;
  } catch (error) {
    console.error('轮播图上传失败', error);
    ElMessage.error('图片上传失败');
  }
};

// 移动图片
const moveImage = (index: number, direction: number) => {
  const newIndex = index + direction;
  if (newIndex < 0 || newIndex >= props.modelValue.images.length) return;

  const temp = props.modelValue.images[index];
  props.modelValue.images[index] = props.modelValue.images[newIndex];
  props.modelValue.images[newIndex] = temp;
};

// 删除图片
const removeImage = (index: number) => {
  props.modelValue.images.splice(index, 1);
};
</script>

<template>
  <div class="carousel-config">
    <!-- 模块样式 -->
    <div class="config-section">
      <div class="section-header">
        <span class="config-label">模块样式：</span>
        <div class="style-list">
          <div
            v-for="style in styleList"
            :key="style.id"
            class="style-item"
            :class="{ active: styleId === style.id }"
            role="button"
            tabindex="0"
            @click="styleId = style.id"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="style-preview" v-html="sanitizeRichTextHtml(style.svg)"></div>
            <div v-if="styleId === style.id" class="selected-icon">
              <ElIcon><Check /></ElIcon>
            </div>
          </div>
        </div>
      </div>
      <div v-if="styleId === '2' || styleId === '4'" class="config-tip">
        注意：样式{{ styleId }}支持多行显示，可设置每行图片数量
      </div>
    </div>

    <!-- 图片列表 -->
    <div class="config-section">
      <div class="list-header">
        <div class="config-label">图片列表</div>
        <FileInput @change="handleFileChange">
          <ElButton type="primary" size="small">增加</ElButton>
        </FileInput>
      </div>

      <div class="image-table">
        <ElTable :data="images" style="width: 100%" size="small" border>
          <!-- 图片列 -->
          <ElTableColumn label="图片" width="70" align="center">
            <template #default="{ row }">
              <div class="table-img-preview">
                <img :src="row.url" alt="" />
              </div>
            </template>
          </ElTableColumn>

          <!-- 链接列 -->
          <ElTableColumn label="链接" min-width="120">
            <template #default="{ row }">
              <ElInput v-model="row.link" placeholder="跳转链接" size="small" />
            </template>
          </ElTableColumn>

          <!-- 打开方式 -->
          <ElTableColumn label="打开方式" width="95" align="center">
            <template #default="{ row }">
              <ElSelect v-model="row.openMode" size="small">
                <ElOption label="新窗口" value="new" />
                <ElOption label="当前页" value="current" />
              </ElSelect>
            </template>
          </ElTableColumn>

          <!-- 显示描述 (新增) -->
          <ElTableColumn width="70" align="center">
            <template #header>
              <div class="header-col-switch">
                <span>显示</span>
                <ElSwitch
                  v-model="isAllShowDescription"
                  size="small"
                  style="--el-switch-on-color: #409eff; --el-switch-off-color: #dcdfe6"
                />
              </div>
            </template>
            <template #default="{ row }">
              <ElSwitch v-model="row.showDescription" size="small" />
            </template>
          </ElTableColumn>

          <!-- 描述 -->
          <ElTableColumn label="图片描述" min-width="120">
            <template #default="{ row }">
              <ElInput v-model="row.description" placeholder="图片描述" size="small" :disabled="!row.showDescription" />
            </template>
          </ElTableColumn>

          <!-- 排序列 -->
          <ElTableColumn label="排序" width="70" align="center">
            <template #default="{ row, $index }">
              <div class="sort-btns">
                <ElButton link size="small" :disabled="$index === 0" @click="moveImage($index, -1)">
                  <ElIcon><Top /></ElIcon>
                </ElButton>
                <ElButton link size="small" :disabled="$index === images.length - 1" @click="moveImage($index, 1)">
                  <ElIcon><Bottom /></ElIcon>
                </ElButton>
              </div>
            </template>
          </ElTableColumn>

          <!-- 操作列 -->
          <ElTableColumn label="操作" width="60" align="center">
            <template #default="{ row, $index }">
              <div class="op-btns">
                <ElButton link type="danger" size="small" @click="removeImage($index)">
                  <ElIcon><Delete /></ElIcon>
                </ElButton>
              </div>
            </template>
          </ElTableColumn>
        </ElTable>
      </div>
    </div>

    <!-- 轮播设置 -->
    <div class="config-section">
      <div class="config-row">
        <span class="config-label-inline">轮播设置：</span>
        <ElRadioGroup v-model="autoPlay">
          <ElRadio :value="true">自动轮播</ElRadio>
          <ElRadio :value="false">手动轮播</ElRadio>
        </ElRadioGroup>
      </div>

      <div v-if="autoPlay" class="config-row">
        <span class="config-label-inline">展示时间：</span>
        <ElInputNumber
          v-model="displayTime"
          :min="1"
          :max="30"
          :step="0.5"
          :precision="1"
          size="small"
          controls-position="right"
        />
        <span class="unit">秒</span>
      </div>

      <div class="config-row">
        <span class="config-label-inline">切换速度：</span>
        <ElInputNumber
          v-model="transitionSpeed"
          :min="0.1"
          :max="5"
          :step="0.1"
          :precision="1"
          size="small"
          controls-position="right"
        />
        <span class="unit">秒</span>
      </div>

      <!-- 样式2/4特有设置：每行图片数 -->
      <div v-if="styleId === '2' || styleId === '4'" class="config-row">
        <span class="config-label-inline">每行图片：</span>
        <ElInputNumber v-model="gridColumns" :min="1" :max="10" :step="1" size="small" controls-position="right" />
        <span class="unit">列</span>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.carousel-config {
  padding: 8px 0;
}

.config-section {
  margin-bottom: 20px;
}

.section-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.config-label {
  font-size: 14px;
  color: var(--text-2, rgb(102, 102, 102));
  white-space: nowrap;
  line-height: 44px; /* 对齐样式预览图 */
}

.config-label-inline {
  font-size: 14px;
  color: var(--text-2, rgb(102, 102, 102));
  width: 80px;
  flex-shrink: 0;
}

.style-list {
  display: flex;
  gap: 12px;
}

.style-item {
  position: relative;
  cursor: pointer;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  padding: 2px;
  transition: all 0.2s;

  &:hover {
    border-color: #409eff;
  }

  &.active {
    border-color: #409eff;
    box-shadow: 0 0 0 1px #409eff;
  }

  .selected-icon {
    position: absolute;
    right: -6px;
    bottom: -6px;
    background: #409eff;
    color: #fff;
    border-radius: 50%;
    width: 16px;
    height: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    z-index: 1;
  }
}

.config-tip {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-top: 8px;
  margin-left: 80px;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;

  .config-label {
    line-height: normal;
  }
}

.image-table {
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-bottom: none;
}

.table-img-preview {
  width: 60px;
  height: 34px;
  background: var(--fill-2, rgb(247, 248, 250));
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  overflow: hidden;
  margin: 0 auto;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.config-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;

  .el-input-number {
    width: 100px;
  }
}

.unit {
  font-size: 14px;
  color: var(--text-3, rgb(136, 136, 136));
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.header-col-switch {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  line-height: 1.2;

  span {
    font-size: 12px;
  }
}
</style>
