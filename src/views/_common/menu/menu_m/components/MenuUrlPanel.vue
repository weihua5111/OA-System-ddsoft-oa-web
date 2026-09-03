<script setup lang="ts">
/**
 * 菜单URL配置面板 - Menu URL Configuration Panel
 *
 * 功能：
 * 1. 配置菜单项的链接类型（内部页面、外部链接、弹窗）
 * 2. 设置URL地址和打开方式
 * 3. 配置目标窗口
 * 4. 设置弹窗尺寸
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions, ref, computed, watch, onMounted } from 'vue';
import {
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSpace,
  NGrid,
  NGi,
  NInputNumber,
  NSelect,
  NCard,
  NIcon,
  NText,
  NDivider,
  useMessage
} from 'naive-ui';
import {
  LinkOutline
} from '@vicons/ionicons5';;;

export interface MenuUrlConfig {
  linkType: 'internal' | 'external' | 'popup';
  urlType: 'page' | 'iframe' | 'component';
  href: string;
  openMode: 'current' | 'new' | 'popup' | 'drawer';
  target: '_self' | '_blank' | '_parent' | '_top';
  popupWidth: number;
  popupHeight: number;
  popupTitle: string;
  enableParameters: boolean;
  parameters: Array<{ key: string; value: string }>;
}

defineOptions({ name: 'MenuUrlPanel' });

const props = defineProps<{
  modelValue?: MenuUrlConfig;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: MenuUrlConfig): void;
  (e: 'change', value: MenuUrlConfig): void;
}>();

const message = useMessage();

// ==================== 默认配置 ====================
const defaultConfig: MenuUrlConfig = {
  linkType: 'internal',
  urlType: 'page',
  href: '',
  openMode: 'current',
  target: '_self',
  popupWidth: 800,
  popupHeight: 600,
  popupTitle: '',
  enableParameters: false,
  parameters: []
};

// 本地配置
const localConfig = ref<MenuUrlConfig>({ ...defaultConfig });

// ==================== 选项 ====================
const linkTypeOptions = [
  { label: '内部页面', value: 'internal', icon: AppstoreOutline },
  { label: '外部链接', value: 'external', icon: GlobeOutline },
  { label: '弹窗', value: 'popup', icon: AppstoreOutline }
];

const urlTypeOptions = [
  { label: '页面路由', value: 'page' },
  { label: 'Iframe嵌入', value: 'iframe' },
  { label: '组件', value: 'component' }
];

const openModeOptions = [
  { label: '当前窗口', value: 'current' },
  { label: '新窗口', value: 'new' },
  { label: '弹窗', value: 'popup' },
  { label: '抽屉', value: 'drawer' }
];

const targetOptions = [
  { label: '当前窗口', value: '_self' },
  { label: '新窗口', value: '_blank' },
  { label: '父窗口', value: '_parent' },
  { label: '顶级窗口', value: '_top' }
];

// ==================== 计算属性 ====================
const showPopupConfig = computed(() => {
  return localConfig.value.linkType === 'popup' ||
         localConfig.value.openMode === 'popup' ||
         localConfig.value.openMode === 'drawer';
});

const showParameters = computed(() => {
  return localConfig.value.enableParameters;
});

// ==================== 方法 ====================

/** 初始化配置 */
function initConfig() {
  if (props.modelValue) {
    localConfig.value = { ...props.modelValue };
  } else {
    localConfig.value = { ...defaultConfig };
  }
}

/** 添加参数 */
function addParameter() {
  localConfig.value.parameters.push({ key: '', value: '' });
}

/** 删除参数 */
function removeParameter(index: number) {
  localConfig.value.parameters.splice(index, 1);
}

/** 生成完整URL */
function generateFullUrl(): string {
  let url = localConfig.value.href;

  if (localConfig.value.enableParameters && localConfig.value.parameters.length > 0) {
    const params = localConfig.value.parameters
      .filter(p => p.key && p.value)
      .map(p => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`)
      .join('&');

    if (params) {
      url += (url.includes('?') ? '&' : '?') + params;
    }
  }

  return url;
}

/** 复制URL */
function copyUrl() {
  const url = generateFullUrl();
  navigator.clipboard.writeText(url).then(() => {
    message.success('URL已复制到剪贴板');
  }).catch(() => {
    message.error('复制失败，请手动复制');
  });
}

/** 预览URL */
function previewUrl() {
  const url = generateFullUrl();
  message.info(`URL预览: ${url || '请输入URL地址'}`);
}

// 监听配置变化
watch(localConfig, (newConfig) => {
  emit('update:modelValue', newConfig);
  emit('change', newConfig);
}, { deep: true });

// 监听外部配置变化
watch(() => props.modelValue, (newVal) => {
  if (newVal) {
    localConfig.value = { ...newVal };
  }
}, { deep: true });

// ==================== 生命周期 ====================
onMounted(() => {
  initConfig();
});
</script>

<template>
  <div class="menu-url-panel">
    <NCard title="链接配置" size="small">
      <NGrid :cols="2" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="链接类型" label-placement="left">
            <NSelect
              v-model:value="localConfig.linkType"
              :options="linkTypeOptions"
              placeholder="请选择链接类型"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="URL类型" label-placement="left">
            <NSelect
              v-model:value="localConfig.urlType"
              :options="urlTypeOptions"
              placeholder="请选择URL类型"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <NFormItem label="URL地址" label-placement="left">
        <NInput
          v-model:value="localConfig.href"
          placeholder="请输入URL地址"
        >
          <template #prefix>
            <NIcon aria-hidden="true"><LinkOutline /></NIcon>
          </template>
        </NInput>
      </NFormItem>

      <NGrid :cols="2" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="打开方式" label-placement="left">
            <NSelect
              v-model:value="localConfig.openMode"
              :options="openModeOptions"
              placeholder="请选择打开方式"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="目标窗口" label-placement="left">
            <NSelect
              v-model:value="localConfig.target"
              :options="targetOptions"
              placeholder="请选择目标窗口"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 弹窗配置 -->
      <template v-if="showPopupConfig">
        <NDivider>弹窗配置</NDivider>

        <NFormItem label="弹窗标题" label-placement="left">
          <NInput
            v-model:value="localConfig.popupTitle"
            placeholder="请输入弹窗标题"
          />
        </NFormItem>

        <NGrid :cols="2" :x-gap="16" :y-gap="12">
          <NGi>
            <NFormItem label="弹窗宽度" label-placement="left">
              <NInputNumber
                v-model:value="localConfig.popupWidth"
                :min="400"
                :max="1920"
                placeholder="弹窗宽度(px)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="弹窗高度" label-placement="left">
              <NInputNumber
                v-model:value="localConfig.popupHeight"
                :min="300"
                :max="1080"
                placeholder="弹窗高度(px)"
              />
            </NFormItem>
          </NGi>
        </NGrid>
      </template>

      <!-- 参数配置 -->
      <NDivider>
        <NText depth="3">参数配置</NText>
      </NDivider>

      <NFormItem label="启用参数" label-placement="left">
        <NSpace>
          <NSwitch
            v-model:value="localConfig.enableParameters"
          />
          <NText depth="3">启用后将自动追加到URL</NText>
        </NSpace>
      </NFormItem>

      <template v-if="showParameters">
        <div class="parameters-list">
          <div
            v-for="(param, index) in localConfig.parameters"
            :key="index"
            class="parameter-item"
          >
            <NInput
              v-model:value="param.key"
              placeholder="参数名"
              size="small"
              style="width: 150px;"
            />
            <span class="equal">=</span>
            <NInput
              v-model:value="param.value"
              placeholder="参数值"
              size="small"
              style="width: 150px;"
            />
            <NButton
              size="small"
              type="error"
              @click="removeParameter(index)"
            >
              删除
            </NButton>
          </div>

          <NButton
            size="small"
            type="info"
            @click="addParameter"
          >
            添加参数
          </NButton>
        </div>
      </template>

      <!-- 操作按钮 -->
      <NDivider />

      <NSpace>
        <NButton size="small" type="primary" @click="previewUrl">
          预览URL
        </NButton>
        <NButton size="small" @click="copyUrl">
          复制URL
        </NButton>
      </NSpace>
    </NCard>

    <!-- 生成的URL预览 -->
    <NCard title="URL预览" size="small" class="mt-4">
      <div class="url-preview">
        <NText depth="3">完整URL:</NText>
        <div class="url-value">{{ generateFullUrl() || '请输入URL地址' }}</div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.menu-url-panel {
  padding: 16px;
}

.mt-4 {
  margin-top: 16px;
}

.parameters-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 16px;
}

.parameter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.equal {
  color: #666;
}

.url-preview {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.url-value {
  margin-top: 8px;
  padding: 8px;
  background: rgb(var(--container-bg-color));
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  word-break: break-all;
  font-size: 12px;
  color: #1890ff;
}
</style>
