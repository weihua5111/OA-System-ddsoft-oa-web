<script setup lang="ts">
/**
 * StepIconConfigPanel - 步骤图标配置面板组件
 *
 * 功能：
 * 1. 图标类型选择（默认图标/自定义图标）
 * 2. 自定义图标上传（待办时/已办时/进行时）
 *
 * 与j前端 ProcessDefSet.vue 中的图标设置 100%对齐
 */
import { defineOptions } from 'vue';
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NRadio,
  NRadioGroup,
  NSpace,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadCustomRequestOptions, UploadFileInfo, useUpload } from 'naive-ui';
import { uploadToHref } from '@/service/api/unified-upload';
import type { StepIconConfig } from '../types';

// 20260729-对齐 doc/FILE_UPLOAD_GUIDE.md：统一接口收口

const props = withDefaults(defineProps<Props>(), {
  stepIconConfig: () => ({
    iconType: 1,
    imgurl: '',
    imgurl2: '',
    imgurl3: ''
  }),
  // 20261123-chenweihua：上传改走统一入口，uploadUrl 已无人传值，连同默认值一并移除
  headers: () => ({})
});

const emit = defineEmits<{
  (e: 'update:stepIconConfig', value: StepIconConfig): void;
}>();

defineOptions({ name: 'StepIconConfigPanel' });

interface Props {
  /** 图标配置 */
  stepIconConfig: StepIconConfig;
  /** 文件上传请求头（保留兼容，统一入口不再需要） */
  headers?: Record<string, string>;
}

const message = useMessage();

// ==================== 计算属性 ====================

/** 是否显示自定义图标上传 */
const showCustomUpload = computed(() => props.stepIconConfig.iconType === 2);

// ==================== 方法 ====================

/** 更新配置 */
function updateConfig(key: keyof StepIconConfig, value: any) {
  emit('update:stepIconConfig', {
    ...props.stepIconConfig,
    [key]: value
  });
}

/** 切换图标类型 */
function handleIconTypeChange(type: 1 | 2) {
  updateConfig('iconType', type);
}

/**
 * 处理图标上传 —— 20261123-chenweihua：改走统一上传入口 /admin/file_upload/direct（module=workflow）
 * 渲染侧是 `formhost + imgurl`（formhost 形如 /api、无尾斜杠），所以存带前导斜杠的 fileHref。
 */
async function handleUpload(index: number, options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'workflow');
    const key = ['imgurl', 'imgurl2', 'imgurl3'][index];
    updateConfig(key as keyof StepIconConfig, uploaded.fileHref);
    message.success('上传成功');
    options.onFinish();
  } catch (e) {
    console.error('[StepIconConfigPanel] 图标上传失败', e);
    message.error('上传失败');
    options.onError();
  }
}

/** 获取上传按钮文字 */
function getUploadText(index: number): string {
  const texts = ['待办时', '已办时', '进行时'];
  return texts[index] || '';
}

/** 获取当前图标URL */
function getIconUrl(index: number): string {
  const urls = [props.stepIconConfig.imgurl, props.stepIconConfig.imgurl2, props.stepIconConfig.imgurl3];
  return urls[index] || '';
}

/** 删除图标 */
function deleteIcon(index: number) {
  const keys = ['imgurl', 'imgurl2', 'imgurl3'] as const;
  updateConfig(keys[index], '');
}
</script>

<template>
  <div class="step-icon-config-panel">
    <NCard title="图标设置" size="small">
      <!-- 图标类型 -->
      <NFormItem label="图标类型">
        <NRadioGroup :value="stepIconConfig.iconType" @update:value="handleIconTypeChange">
          <NRadio :value="1">使用默认图标</NRadio>
          <NRadio :value="2">自定义图标</NRadio>
        </NRadioGroup>
      </NFormItem>

      <!-- 自定义图标上传 -->
      <div v-show="showCustomUpload" class="custom-icon-section">
        <div class="icon-upload-row">
          <!-- 待办时图标 -->
          <div class="icon-upload-item">
            <div class="icon-label">{{ getUploadText(0) }}</div>
            <div class="icon-preview">
              <NImage v-if="getIconUrl(0)" :src="getIconUrl(0)" width="48" height="48" object-fit="contain" />
              <div v-else class="icon-placeholder">
                <span>暂无图标</span>
              </div>
            </div>
            <NSpace vertical>
              <NUpload
                :show-file-list="false"
                :custom-request="(opt: any) => handleUpload(0, opt)"
                :show-upload-button="true"
              >
                <NButton size="small">上传图标</NButton>
              </NUpload>
              <NButton v-if="getIconUrl(0)" size="small" type="error" @click="deleteIcon(0)">删除</NButton>
            </NSpace>
          </div>

          <!-- 已办时图标 -->
          <div class="icon-upload-item">
            <div class="icon-label">{{ getUploadText(1) }}</div>
            <div class="icon-preview">
              <NImage v-if="getIconUrl(1)" :src="getIconUrl(1)" width="48" height="48" object-fit="contain" />
              <div v-else class="icon-placeholder">
                <span>暂无图标</span>
              </div>
            </div>
            <NSpace vertical>
              <NUpload
                :show-file-list="false"
                :custom-request="(opt: any) => handleUpload(1, opt)"
                :show-upload-button="true"
              >
                <NButton size="small">上传图标</NButton>
              </NUpload>
              <NButton v-if="getIconUrl(1)" size="small" type="error" @click="deleteIcon(1)">删除</NButton>
            </NSpace>
          </div>

          <!-- 进行时图标 -->
          <div class="icon-upload-item">
            <div class="icon-label">{{ getUploadText(2) }}</div>
            <div class="icon-preview">
              <NImage v-if="getIconUrl(2)" :src="getIconUrl(2)" width="48" height="48" object-fit="contain" />
              <div v-else class="icon-placeholder">
                <span>暂无图标</span>
              </div>
            </div>
            <NSpace vertical>
              <NUpload
                :show-file-list="false"
                :custom-request="(opt: any) => handleUpload(2, opt)"
                :show-upload-button="true"
              >
                <NButton size="small">上传图标</NButton>
              </NUpload>
              <NButton v-if="getIconUrl(2)" size="small" type="error" @click="deleteIcon(2)">删除</NButton>
            </NSpace>
          </div>
        </div>

        <div class="upload-tip">
          <span>建议图标尺寸：64x64像素，支持JPG、PNG格式</span>
        </div>
      </div>

      <!-- 默认图标说明 -->
      <div v-show="!showCustomUpload" class="default-icon-tip">将使用系统默认图标，图标会根据步骤状态自动切换</div>
    </NCard>
  </div>
</template>

<style scoped>
.step-icon-config-panel {
  padding: 8px 0;
}

.custom-icon-section {
  margin-top: 20px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.icon-upload-row {
  display: flex;
  gap: 32px;
  flex-wrap: wrap;
}

.icon-upload-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.icon-label {
  font-weight: 500;
  color: var(--n-text-color-1);
}

.icon-preview {
  width: 64px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed var(--n-border-color);
  border-radius: 4px;
  background: var(--n-color);
}

.icon-placeholder {
  color: var(--n-text-color-3);
  font-size: 12px;
}

.upload-tip {
  margin-top: 16px;
  color: var(--n-text-color-3);
  font-size: 12px;
}

.default-icon-tip {
  margin-top: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  color: var(--n-text-color-2);
}
</style>
