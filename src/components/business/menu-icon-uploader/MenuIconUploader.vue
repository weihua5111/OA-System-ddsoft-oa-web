<script setup lang="ts">
/**
 * 20260830-陈伟华-菜单图标上传/选择器组件（v2 增强版）
 *
 * 功能：封装菜单编辑页的图标区域，支持三种图标来源：
 *  1. 本地上传（复用统一附件上传）
 *  2. 图标库选择（集成 IconLibrarySelector，支持选中后回显）
 *  3. 在线图标（内置图标选择器 + 颜色 + 手动输入）
 *
 * 向后兼容：接收纯字符串路径时自动识别为 type='upload'。
 *
 * Props:
 *  - modelValue: MenuIconConfig | string | undefined
 *  - label: string  标签名（如"主图"、"选中图标"）
 *
 * Emits:
 *  - update:modelValue  返回 MenuIconConfig
 */
import { ref, computed, watch } from 'vue';
import {
  NUpload,
  NSpace,
  NButton,
  NInput,
  NIcon,
  NTooltip,
  NModal,
  NTabs,
  NTab,
  NColorPicker,
  NGrid,
  NGi,
  useMessage,
  type UploadFileInfo
} from 'naive-ui';
import { ImageOutline, LibraryOutline, GlobeOutline, TrashOutline, SearchOutline } from '@vicons/ionicons5';
import { Icon } from '@iconify/vue';
import { uploadFile } from '@/service/api/system/personal-setting';
import IconLibrarySelector, {
  getIconUrl
} from '@/components/business/icon-library/IconLibrarySelector.vue';
import type { SysIcon } from '@/service/api/system/icon';

export interface MenuIconConfig {
  /** 图标类型 */
  type: 'upload' | 'library' | 'iconify';
  /** 上传/库图标 URL */
  url?: string;
  /** 图标库 ID */
  iconId?: string | number;
  /** iconify 图标名 */
  iconifyName?: string;
  /** iconify 颜色 */
  color?: string;
}

const props = defineProps<{
  modelValue?: MenuIconConfig | string;
  label?: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: MenuIconConfig];
}>();

const message = useMessage();

// ==================== 状态 ====================

const config = computed<MenuIconConfig>(() => {
  const v = props.modelValue;
  if (!v) return { type: 'upload' };
  if (typeof v === 'string') {
    // 纯字符串向后兼容：识别为上传路径
    return { type: 'upload', url: v };
  }
  return v;
});

/** 当前选中的来源类型 */
const activeType = ref<MenuIconConfig['type']>(config.value.type || 'upload');

/** iconify 输入值 */
const iconifyInput = ref(config.value.iconifyName || '');

/** iconify 颜色 */
const iconifyColor = ref(config.value.color || '#333333');

/** 上传文件列表（NUpload 受控） */
const uploadFileList = ref<UploadFileInfo[]>([]);

/** 图标库选择器显隐 */
const libraryVisible = ref(false);

/** iconify 图标选择器显隐 */
const iconifyPickerVisible = ref(false);

/** iconify 搜索关键词 */
const iconifySearch = ref('');

/** iconify 当前分类 */
const iconifyCategory = ref('all');

/** 当前预览用的有效 iconify 名称 */
const validIconifyName = ref(config.value.iconifyName || '');

// ==================== 预置常用 iconify 图标（200+，覆盖多图标集） ====================
// 图标名格式为 "set:name"，@iconify/vue 的 Icon 组件会自动从 Iconify API 按需加载。

const COMMON_ICONIFY_ICONS = [
  // === Material Design Icons (mdi:) ===
  'mdi:home', 'mdi:home-outline', 'mdi:menu', 'mdi:menu-open',
  'mdi:arrow-left', 'mdi:arrow-right', 'mdi:arrow-up', 'mdi:arrow-down',
  'mdi:chevron-left', 'mdi:chevron-right', 'mdi:chevron-up', 'mdi:chevron-down',
  'mdi:close', 'mdi:check', 'mdi:check-circle', 'mdi:check-circle-outline',
  'mdi:plus', 'mdi:plus-circle', 'mdi:minus', 'mdi:minus-circle',
  'mdi:refresh', 'mdi:reload', 'mdi:sync',
  'mdi:account', 'mdi:account-outline', 'mdi:account-group',
  'mdi:account-plus', 'mdi:account-circle', 'mdi:account-circle-outline',
  'mdi:account-settings', 'mdi:account-key',
  'mdi:lock', 'mdi:lock-open', 'mdi:lock-open-outline', 'mdi:key',
  'mdi:shield-check', 'mdi:shield', 'mdi:shield-outline',
  'mdi:file', 'mdi:file-outline', 'mdi:file-document',
  'mdi:folder', 'mdi:folder-open', 'mdi:folder-outline',
  'mdi:image', 'mdi:image-outline', 'mdi:picture',
  'mdi:video', 'mdi:music', 'mdi:music-note',
  'mdi:pencil', 'mdi:pencil-outline', 'mdi:delete',
  'mdi:delete-outline', 'mdi:magnify', 'mdi:filter',
  'mdi:filter-outline', 'mdi:sort',
  'mdi:mail', 'mdi:mail-outline', 'mdi:send',
  'mdi:phone', 'mdi:phone-outline', 'mdi:message', 'mdi:message-outline',
  'mdi:chat', 'mdi:bell', 'mdi:bell-outline', 'mdi:bell-ring',
  'mdi:cog', 'mdi:cog-outline', 'mdi:cogs', 'mdi:wrench',
  'mdi:wrench-outline',
  'mdi:chart-bar', 'mdi:chart-line', 'mdi:chart-pie',
  'mdi:table', 'mdi:database', 'mdi:server', 'mdi:cloud',
  'mdi:cloud-outline', 'mdi:cloud-upload', 'mdi:cloud-download',
  'mdi:cart', 'mdi:cart-outline', 'mdi:shopping',
  'mdi:wallet', 'mdi:cash', 'mdi:credit-card',
  'mdi:map-marker', 'mdi:location', 'mdi:navigation',
  'mdi:compass', 'mdi:calendar', 'mdi:calendar-check',
  'mdi:calendar-outline', 'mdi:clock', 'mdi:clock-outline',
  'mdi:timer', 'mdi:alarm',
  'mdi:star', 'mdi:star-outline', 'mdi:heart',
  'mdi:heart-outline', 'mdi:thumb-up', 'mdi:thumb-up-outline',
  'mdi:flag', 'mdi:flag-outline',
  'mdi:printer', 'mdi:printer-outline', 'mdi:download',
  'mdi:upload', 'mdi:share', 'mdi:share-variant',
  'mdi:eye', 'mdi:eye-outline', 'mdi:help-circle',
  'mdi:help-circle-outline', 'mdi:information',
  'mdi:information-outline',
  'mdi:lightbulb', 'mdi:monitor', 'mdi:monitor-dashboard',
  'mdi:laptop', 'mdi:cellphone', 'mdi:cellphone-link',

  // === Phosphor Icons (ph:) ===
  'ph:house', 'ph:house-line', 'ph:house-simple',
  'ph:house-bold', 'ph:house-duotone',
  'ph:gear', 'ph:gear-fine', 'ph:gear-six',
  'ph:user', 'ph:user-circle', 'ph:users',
  'ph:users-three', 'ph:lock-key', 'ph:lock-key-open',
  'ph:file-text', 'ph:folder', 'ph:folder-open',
  'ph:image', 'ph:images', 'ph:video-camera',
  'ph:music-notes', 'ph:pencil-simple',
  'ph:pencil-simple-line', 'ph:trash',
  'ph:magnifying-glass', 'ph:funnel',
  'ph:envelope', 'ph:envelope-simple',
  'ph:paper-plane-right', 'ph:phone',
  'ph:chat-circle', 'ph:bell', 'ph:bell-ringing',
  'ph:chart-bar', 'ph:chart-line-up',
  'ph:table', 'ph:database', 'ph:hard-drives',
  'ph:cloud', 'ph:shopping-cart',
  'ph:credit-card', 'ph:map-pin', 'ph:map-pin-line',
  'ph:calendar', 'ph:calendar-check',
  'ph:clock', 'ph:alarm', 'ph:star',
  'ph:heart', 'ph:thumbs-up',
  'ph:printer', 'ph:download-simple',
  'ph:upload-simple', 'ph:share-network',
  'ph:eye', 'ph:question',
  'ph:info', 'ph:lightbulb',
  'ph:desktop', 'ph:device-mobile',

  // === Carbon Icons (carbon:) ===
  'carbon:home', 'carbon:settings', 'carbon:settings-adjust',
  'carbon:user', 'carbon:user-profile',
  'carbon:document', 'carbon:folder',
  'carbon:image', 'carbon:video',
  'carbon:edit', 'carbon:trash-can',
  'carbon:search', 'carbon:filter',
  'carbon:email', 'carbon:send',
  'carbon:phone', 'carbon:chat',
  'carbon:notification', 'carbon:notification-new',
  'carbon:chart-bar', 'carbon:chart-line',
  'carbon:chart-pie', 'carbon:table',
  'carbon:cloud', 'carbon:shopping-cart',
  'carbon:location', 'carbon:map',
  'carbon:calendar', 'carbon:time',
  'carbon:star', 'carbon:star-filled',
  'carbon:download', 'carbon:upload',
  'carbon:view', 'carbon:help',
  'carbon:information', 'carbon:light',
  'carbon:screen', 'carbon:laptop',

  // === Fluent Icons (fluent:) ===
  'fluent:home-24-regular', 'fluent:settings-24-regular',
  'fluent:person-24-regular', 'fluent:people-24-regular',
  'fluent:document-24-regular', 'fluent:folder-24-regular',
  'fluent:image-24-regular', 'fluent:video-24-regular',
  'fluent:edit-24-regular', 'fluent:delete-24-regular',
  'fluent:search-24-regular', 'fluent:filter-24-regular',
  'fluent:mail-24-regular', 'fluent:send-24-regular',
  'fluent:phone-24-regular', 'fluent:chat-24-regular',
  'fluent:alert-24-regular', 'fluent:chart-24-regular',
  'fluent:table-24-regular', 'fluent:cloud-24-regular',
  'fluent:cart-24-regular', 'fluent:location-24-regular',
  'fluent:calendar-24-regular', 'fluent:clock-24-regular',
  'fluent:star-24-regular', 'fluent:arrow-download-24-regular',
  'fluent:arrow-upload-24-regular', 'fluent:eye-24-regular',
  'fluent:info-24-regular', 'fluent:lightbulb-24-regular',

  // === IconPark (ic:) ===
  'ic:baseline-home', 'ic:baseline-settings',
  'ic:baseline-person', 'ic:baseline-people',
  'ic:baseline-description', 'ic:baseline-folder',
  'ic:baseline-image', 'ic:baseline-videocam',
  'ic:baseline-edit', 'ic:baseline-delete',
  'ic:baseline-search', 'ic:baseline-filter-alt',
  'ic:baseline-email', 'ic:baseline-send',
  'ic:baseline-phone', 'ic:baseline-chat',
  'ic:baseline-notifications', 'ic:baseline-bar-chart',
  'ic:baseline-table-chart', 'ic:baseline-cloud',
  'ic:baseline-shopping-cart', 'ic:baseline-location-on',
  'ic:baseline-calendar-today', 'ic:baseline-access-time',
  'ic:baseline-star', 'ic:baseline-download',
  'ic:baseline-upload', 'ic:baseline-visibility',
  'ic:baseline-help', 'ic:baseline-info',
  'ic:baseline-lightbulb', 'ic:baseline-computer',

  // === Boxicons (bx:) ===
  'bx:bx-home', 'bx:bx-cog', 'bx:bx-user',
  'bx:bx-group', 'bx:bx-file', 'bx:bx-folder',
  'bx:bx-image', 'bx:bx-video', 'bx:bx-music',
  'bx:bx-edit', 'bx:bx-trash', 'bx:bx-search',
  'bx:bx-filter', 'bx:bx-envelope',
  'bx:bx-send', 'bx:bx-phone', 'bx:bx-chat',
  'bx:bx-bell', 'bx:bx-bar-chart',
  'bx:bx-pie-chart', 'bx:bx-table',
  'bx:bx-cloud', 'bx:bx-cart',
  'bx:bx-map', 'bx:bx-calendar',
  'bx:bx-time', 'bx:bx-star',
  'bx:bx-download', 'bx:bx-upload',
  'bx:bx-show', 'bx:bx-help-circle',
  'bx:bx-info-circle', 'bx:bx-bulb',
  'bx:bx-laptop', 'bx:bx-mobile',

  // === Remix Icons (ri:) ===
  'ri:home-line', 'ri:home-fill', 'ri:settings-line',
  'ri:settings-fill', 'ri:user-line', 'ri:user-fill',
  'ri:group-line', 'ri:file-line', 'ri:folder-line',
  'ri:image-line', 'ri:video-line', 'ri:music-line',
  'ri:edit-line', 'ri:delete-bin-line',
  'ri:search-line', 'ri:filter-line',
  'ri:mail-line', 'ri:send-plane-line',
  'ri:phone-line', 'ri:chat-1-line',
  'ri:notification-line', 'ri:bar-chart-line',
  'ri:pie-chart-line', 'ri:table-line',
  'ri:cloud-line', 'ri:shopping-cart-line',
  'ri:map-pin-line', 'ri:calendar-line',
  'ri:time-line', 'ri:star-line',
  'ri:download-line', 'ri:upload-line',
  'ri:eye-line', 'ri:question-line',
  'ri:information-line', 'ri:lightbulb-line',
  'ri:computer-line', 'ri:smartphone-line',
];

const iconifyCategories = [
  { label: '全部', value: 'all' },
  { label: '系统/导航', value: 'nav' },
  { label: '用户/权限', value: 'user' },
  { label: '文件/内容', value: 'file' },
  { label: '编辑/搜索', value: 'edit' },
  { label: '通信', value: 'comm' },
  { label: '设置/工具', value: 'tool' },
  { label: '数据/图表', value: 'data' },
  { label: '商务/金融', value: 'biz' },
  { label: '位置/交通', value: 'loc' },
  { label: '时间/日历', value: 'time' },
  { label: '反馈/提示', value: 'feedback' },
  { label: '其他', value: 'other' },
];

/**
 * 分类关键词映射。
 * 匹配规则：图标名中包含任一关键词即归入该分类（不区分大小写）。
 * 也支持按集合前缀过滤（如 "ph:" 只匹配 phosphor 图标）。
 */
const iconifyCategoryMap: Record<string, string[]> = {
  nav: ['home', 'menu', 'arrow', 'chevron', 'close', 'check', 'plus', 'minus', 'refresh', 'reload', 'sync'],
  user: ['account', 'user', 'person', 'people', 'users', 'group', 'lock', 'key', 'shield', 'profile'],
  file: ['file', 'document', 'folder', 'image', 'picture', 'images', 'video', 'music', 'note'],
  edit: ['pencil', 'edit', 'delete', 'trash', 'magnif', 'filter', 'sort', 'search'],
  comm: ['mail', 'email', 'envelope', 'send', 'phone', 'message', 'chat', 'bell', 'notification', 'alert'],
  tool: ['cog', 'gear', 'settings', 'wrench', 'config'],
  data: ['chart', 'graph', 'table', 'database', 'server', 'cloud', 'hard-drives', 'dashboard'],
  biz: ['cart', 'shopping', 'wallet', 'cash', 'credit', 'bank', 'money', 'payment'],
  loc: ['map', 'location', 'navigation', 'compass', 'pin'],
  time: ['calendar', 'clock', 'time', 'timer', 'alarm', 'schedule'],
  feedback: ['star', 'heart', 'thumb', 'flag', 'eye', 'view', 'help', 'info', 'question', 'lightbulb', 'notification'],
  other: ['printer', 'download', 'upload', 'share', 'monitor', 'desktop', 'laptop', 'computer', 'cellphone', 'mobile', 'device', 'screen', 'light', 'bulb'],
};

/**
 * 图标集合前缀映射（用于按图标集快速筛选）
 */
const iconSetPrefixes: Record<string, string> = {
  mdi: 'mdi:',
  ph: 'ph:',
  carbon: 'carbon:',
  fluent: 'fluent:',
  ic: 'ic:',
  bx: 'bx:',
  ri: 'ri:',
};

/** 过滤后的图标列表 */
const filteredIconifyIcons = computed(() => {
  let list = COMMON_ICONIFY_ICONS;
  const kw = iconifySearch.value.trim().toLowerCase();
  if (kw) {
    // 搜索支持：图标名包含关键词 或 匹配集合前缀（如 "ph:" 只显示 phosphor 图标）
    list = list.filter(name => {
      const lowerName = name.toLowerCase();
      if (lowerName.includes(kw)) return true;
      // 支持 "set:name" 格式的前缀搜索（如 "mdi" 匹配所有 mdi: 图标）
      const setPrefix = kw.endsWith(':') ? kw : kw + ':';
      if (lowerName.startsWith(setPrefix)) return true;
      return false;
    });
  }
  if (iconifyCategory.value !== 'all') {
    const keywords = iconifyCategoryMap[iconifyCategory.value] || [];
    list = list.filter(name => keywords.some(k => name.toLowerCase().includes(k)));
  }
  return list;
});

// ==================== 计算属性 ====================

/** 当前是否有有效图标可预览 */
const hasPreview = computed(() => {
  const c = config.value;
  if (c.type === 'upload' || c.type === 'library') return !!c.url;
  if (c.type === 'iconify') return !!validIconifyName.value;
  return false;
});

/** 预览 URL（上传/库） */
const previewUrl = computed(() => {
  const c = config.value;
  if ((c.type === 'upload' || c.type === 'library') && c.url) {
    return normalizeUrl(c.url);
  }
  return '';
});

// ==================== 方法 ====================

function normalizeUrl(path?: string): string {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const normalized = path.replace(/\s/g, '%20');
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

function buildConfig(): MenuIconConfig {
  const base: MenuIconConfig = { type: activeType.value };
  switch (activeType.value) {
    case 'upload':
      base.url = config.value.url || '';
      break;
    case 'library':
      base.url = config.value.url || '';
      base.iconId = config.value.iconId;
      break;
    case 'iconify':
      base.iconifyName = validIconifyName.value;
      base.color = iconifyColor.value;
      break;
  }
  return base;
}

function emitUpdate() {
  emit('update:modelValue', buildConfig());
}

/** 来源类型切换 */
function switchType(type: MenuIconConfig['type']) {
  activeType.value = type;
  emitUpdate();
}

/** 本地上传 */
async function handleUpload({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const uploaded = await uploadFile(rawFile, 'filemanager');
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const fileHref = fileInfo?.fileHref || '';
    const relative = extractRelativePath(fileHref) || fileHref;
    activeType.value = 'upload';
    const newConfig: MenuIconConfig = { type: 'upload', url: relative };
    uploadFileList.value = [
      { id: 'uploaded', name: rawFile.name, status: 'finished', url: normalizeUrl(relative) } as UploadFileInfo
    ];
    emit('update:modelValue', newConfig);
    message.success(`${props.label || '图标'}上传成功`);
  } catch {
    uploadFileList.value = [];
    message.error(`${props.label || '图标'}上传失败`);
  }
}

function extractRelativePath(rawUrl?: string): string {
  if (!rawUrl) return '';
  const clean = rawUrl.split('?')[0];
  const uploadIdx = clean.indexOf('/upload/');
  const userFileIdx = clean.indexOf('/userfiles/');
  if (uploadIdx >= 0) return clean.slice(uploadIdx);
  if (userFileIdx >= 0) return clean.slice(userFileIdx);
  return clean;
}

/** 图标库选择回调 */
function handleLibrarySelect(icon: SysIcon, imageUrl: string) {
  activeType.value = 'library';
  const newConfig: MenuIconConfig = {
    type: 'library',
    url: imageUrl,
    iconId: icon.id
  };
  emit('update:modelValue', newConfig);
  libraryVisible.value = false;
  message.success(`已选择图标库图标：${icon.name || ''}`);
}

/** 打开 iconify 图标选择器 */
function openIconifyPicker() {
  iconifyPickerVisible.value = true;
  iconifySearch.value = '';
  iconifyCategory.value = 'all';
}

/** 选中 iconify 图标 */
function selectIconifyIcon(name: string) {
  activeType.value = 'iconify';
  iconifyInput.value = name;
  validIconifyName.value = name;
  iconifyPickerVisible.value = false;
  emitUpdate();
  message.success(`已选择图标：${name}`);
}

/** Iconify 输入变化（防抖） */
function onIconifyInputChange(val: string) {
  iconifyInput.value = val;
  if (activeType.value === 'iconify') {
    validIconifyName.value = val.trim();
    emitUpdate();
  }
}

/** Iconify 颜色变化 */
function onIconifyColorChange(val: string) {
  iconifyColor.value = val;
  if (activeType.value === 'iconify') {
    emitUpdate();
  }
}

/** 清空图标 */
function handleClear() {
  activeType.value = 'upload';
  uploadFileList.value = [];
  iconifyInput.value = '';
  validIconifyName.value = '';
  emit('update:modelValue', { type: 'upload' });
}

// ==================== 生命周期 ====================

watch(
  () => props.modelValue,
  (v) => {
    if (!v) {
      activeType.value = 'upload';
      uploadFileList.value = [];
      iconifyInput.value = '';
      validIconifyName.value = '';
      return;
    }
    const c = typeof v === 'string' ? { type: 'upload' as const, url: v } : v;
    activeType.value = c.type || 'upload';
    if (c.type === 'upload' && c.url) {
      uploadFileList.value = [
        { id: 'existing', name: '已上传', status: 'finished', url: normalizeUrl(c.url) } as UploadFileInfo
      ];
    } else {
      uploadFileList.value = [];
    }
    if (c.type === 'iconify') {
      iconifyInput.value = c.iconifyName || '';
      validIconifyName.value = c.iconifyName || '';
      iconifyColor.value = c.color || '#333333';
    }
  },
  { immediate: true }
);
</script>

<template>
  <div class="menu-icon-uploader">
    <!-- 来源类型切换 -->
    <div class="source-tabs">
      <div
        class="source-tab"
        :class="{ active: activeType === 'upload' }"
        @click="switchType('upload')"
      >
        <NIcon size="14"><ImageOutline /></NIcon>
        <span>本地上传</span>
      </div>
      <div
        class="source-tab"
        :class="{ active: activeType === 'library' }"
        @click="switchType('library')"
      >
        <NIcon size="14"><LibraryOutline /></NIcon>
        <span>图标库</span>
      </div>
      <div
        class="source-tab"
        :class="{ active: activeType === 'iconify' }"
        @click="switchType('iconify')"
      >
        <NIcon size="14"><GlobeOutline /></NIcon>
        <span>在线图标</span>
      </div>
    </div>

    <!-- 内容区 -->
    <div class="content-area">
      <!-- 本地上传 -->
      <div v-if="activeType === 'upload'" class="upload-area">
        <NUpload
          list-type="image-card"
          :max="1"
          accept="image/*"
          v-model:file-list="uploadFileList"
          :custom-request="handleUpload"
        />
      </div>

      <!-- 图标库选择 -->
      <div v-else-if="activeType === 'library'" class="library-area">
        <div v-if="hasPreview" class="preview-wrap">
          <img :src="previewUrl" class="preview-img" alt="图标" />
          <div class="preview-actions">
            <NButton size="tiny" text type="primary" @click="libraryVisible = true">
              更换图标
            </NButton>
            <NButton size="tiny" text type="error" @click="handleClear">
              <template #icon><NIcon><TrashOutline /></NIcon></template>
              清除
            </NButton>
          </div>
        </div>
        <div v-else class="empty-library" @click="libraryVisible = true">
          <NIcon size="32" :depth="3"><LibraryOutline /></NIcon>
          <span class="empty-text">点击从图标库选择</span>
        </div>
      </div>

      <!-- 在线图标 -->
      <div v-else-if="activeType === 'iconify'" class="iconify-area">
        <NSpace vertical :size="12" style="width: 100%;">
          <div class="iconify-input-wrap">
            <NInput
              v-model:value="iconifyInput"
              placeholder="输入 iconify 图标名，如 mdi:home、carbon:user"
              clearable
              @update:value="onIconifyInputChange"
            >
              <template #prefix>
                <NIcon><GlobeOutline /></NIcon>
              </template>
              <template #suffix>
                <NButton size="tiny" text type="primary" @click="openIconifyPicker">
                  <template #icon><NIcon><SearchOutline /></NIcon></template>
                  图标库
                </NButton>
              </template>
            </NInput>
          </div>
          <div v-if="hasPreview" class="iconify-preview-wrap">
            <div class="iconify-preview" :style="{ color: iconifyColor }">
              <Icon :icon="validIconifyName" :width="48" :height="48" />
            </div>
            <NColorPicker
              v-model:value="iconifyColor"
              :swatches="['#333333', '#1890FF', '#52C41A', '#FAAD14', '#F5222D', '#722ED1']"
              size="small"
              style="width: 120px"
              @update:value="onIconifyColorChange"
            />
            <NButton size="tiny" text type="error" @click="handleClear">
              <template #icon><NIcon><TrashOutline /></NIcon></template>
              清除
            </NButton>
          </div>
          <div v-else class="iconify-empty">
            <span class="hint-text">输入图标名称预览，或点击「图标库」选择图标</span>
          </div>
        </NSpace>
      </div>
    </div>

    <!-- 图标库选择器弹窗 -->
    <IconLibrarySelector
      v-model:show="libraryVisible"
      title="选择图标"
      :enable-edit="false"
      @select="handleLibrarySelect"
    />

    <!-- iconify 图标选择器弹窗 -->
    <NModal
      v-model:show="iconifyPickerVisible"
      title="选择在线图标"
      preset="card"
      style="width: 720px; max-width: 96vw"
    >
      <NSpace vertical :size="16" style="width: 100%;">
        <!-- 搜索 + 分类 -->
        <div class="iconify-picker-header">
          <NInput
            v-model:value="iconifySearch"
            placeholder="搜索图标..."
            clearable
            style="width: 220px"
          >
            <template #prefix>
              <NIcon><SearchOutline /></NIcon>
            </template>
          </NInput>
          <NTabs
            v-model:value="iconifyCategory"
            type="line"
            size="small"
            style="flex: 1"
          >
            <NTab
              v-for="cat in iconifyCategories"
              :key="cat.value"
              :name="cat.value"
            >
              {{ cat.label }}
            </NTab>
          </NTabs>
        </div>

        <!-- 图标网格 -->
        <div class="iconify-picker-grid">
          <div
            v-for="name in filteredIconifyIcons"
            :key="name"
            class="iconify-picker-item"
            :class="{ active: validIconifyName === name }"
            @click="selectIconifyIcon(name)"
          >
            <Icon :icon="name" width="28" height="28" />
            <span class="iconify-picker-label">{{ name.split(':')[1] || name }}</span>
          </div>
          <div v-if="filteredIconifyIcons.length === 0" class="iconify-picker-empty">
            未找到匹配的图标，可尝试直接输入名称
          </div>
        </div>
      </NSpace>
    </NModal>
  </div>
</template>

<style scoped>
.menu-icon-uploader {
  width: 100%;
}

.source-tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 12px;
  background: var(--n-border-color);
  padding: 4px;
  border-radius: 6px;
  width: fit-content;
}

.source-tab {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  color: var(--n-text-color-2);
  transition: all 0.2s ease;
  user-select: none;
}

.source-tab:hover {
  color: var(--n-text-color);
  background: rgba(255, 255, 255, 0.5);
}

.source-tab.active {
  color: var(--n-primary-color);
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  font-weight: 500;
}

.content-area {
  min-height: 80px;
}

.upload-area {
  display: flex;
  align-items: flex-start;
}

.library-area {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.preview-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border: 1px dashed var(--n-border-color);
  border-radius: 8px;
  background: var(--n-color-hover);
  width: fit-content;
}

.preview-img {
  width: 64px;
  height: 64px;
  object-fit: contain;
  border-radius: 8px;
  image-rendering: -webkit-optimize-contrast;
}

.preview-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.empty-library {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px 32px;
  border: 1px dashed var(--n-border-color);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  color: var(--n-text-color-3);
  width: fit-content;
}

.empty-library:hover {
  border-color: var(--n-primary-color);
  color: var(--n-primary-color);
  background: var(--n-primary-color-suppl);
}

.empty-text {
  font-size: 13px;
}

.iconify-area {
  width: 100%;
}

.iconify-input-wrap {
  width: 100%;
  max-width: 320px;
}

.iconify-preview-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px dashed var(--n-border-color);
  border-radius: 8px;
  background: var(--n-color-hover);
  width: fit-content;
}

.iconify-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  transition: color 0.2s ease;
}

.iconify-empty {
  padding: 16px;
  color: var(--n-text-color-3);
  font-size: 13px;
}

.hint-text {
  color: var(--n-text-color-3);
}

/* iconify 图标选择器 */
.iconify-picker-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--n-border-color);
}

.iconify-picker-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 8px;
  max-height: 420px;
  overflow-y: auto;
  padding: 4px;
}

.iconify-picker-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 6px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
  border: 1px solid transparent;
}

.iconify-picker-item:hover {
  background: var(--n-color-hover);
  border-color: var(--n-primary-color);
}

.iconify-picker-item.active {
  background: var(--n-primary-color-suppl);
  border-color: var(--n-primary-color);
}

.iconify-picker-label {
  font-size: 11px;
  color: var(--n-text-color-3);
  text-align: center;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.iconify-picker-empty {
  grid-column: 1 / -1;
  text-align: center;
  padding: 40px 0;
  color: var(--n-text-color-3);
  font-size: 13px;
}

@media (max-width: 640px) {
  .iconify-picker-grid {
    grid-template-columns: repeat(5, 1fr);
  }
}
</style>
