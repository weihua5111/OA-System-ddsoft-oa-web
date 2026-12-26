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
import { computed, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NColorPicker,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NSpace,
  NTab,
  NTabs,
  NTooltip,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { GlobeOutline, ImageOutline, LibraryOutline, SearchOutline, TrashOutline } from '@vicons/ionicons5';
import { Icon } from '@iconify/vue';
import { ensureIconifyCandidates } from '@/plugins/iconify';
import { uploadFile } from '@/service/api/system/personal-setting';
import type { SysIcon } from '@/service/api/system/icon';
import IconLibrarySelector, { getIconUrl } from '@/components/business/icon-library/IconLibrarySelector.vue';
import { COMMON_ICONIFY_ICONS, ICON_SET_CATEGORIES } from './iconify-icons-data';
import { matchIconifySearchRoots, resolveIconifySearchToken } from './iconify-zh-keywords';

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

// 状态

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

// 预置常用 iconify 图标（7769 个，从 iconify-icons-data.ts 导入）
// 图标名格式为 "set:name"，@iconify/vue 的 Icon 组件会自动从 Iconify API 按需加载。
// 图标集分类也从该文件导入（ICON_SET_CATEGORIES）
//
// 20261214-性能优化：这些候选名对应的图标数据已从启动包拆到 local-icon-candidates.json，
// 必须先 ensureIconifyCandidates() 注册完再渲染网格 —— addCollection 不会唤醒已渲染的空白组件，
// 先渲染后注册的结果是整片候选图标永久空白。
const candidatesReady = ref(false);
onMounted(() => {
  ensureIconifyCandidates().then(() => {
    candidatesReady.value = true;
  });
});

const iconifyCategories = ICON_SET_CATEGORIES.map((cat, idx) => ({
  label: cat.label,
  value: idx === 0 ? 'all' : cat.prefix
}));

/**
 * 分类过滤：iconifyCategory 存的是前缀（如 'mdi:'），'all' 表示全部
 */
const iconSetPrefixes: Record<string, string> = ICON_SET_CATEGORIES.reduce(
  (acc, cat) => {
    if (cat.prefix) acc[cat.prefix] = cat.prefix;
    return acc;
  },
  {} as Record<string, string>
);

/** 过滤后的图标列表 */
const filteredIconifyIcons = computed(() => {
  let list = COMMON_ICONIFY_ICONS;
  const kw = iconifySearch.value.trim().toLowerCase();
  if (kw) {
    // 20261221-陈伟华-支持空格分词（多词取交集）与中文搜索：
    // 中文词先经词表换成英文词根，再匹配图标名；英文词与原行为一致（包含匹配）
    const tokenRoots = kw.split(/\s+/).map(resolveIconifySearchToken);
    list = list.filter(name => {
      const lowerName = name.toLowerCase();
      return tokenRoots.every(roots => matchIconifySearchRoots(lowerName, roots));
    });
  }
  if (iconifyCategory.value !== 'all') {
    // 按图标集前缀过滤
    list = list.filter(name => name.toLowerCase().startsWith(iconifyCategory.value));
  }
  return list;
});

/**
 * 20261221-陈伟华-弹窗图标分批渲染：
 * 一次性挂载 7769 个 @iconify/vue 的 Icon 组件会阻塞弹窗打开（点击后明显卡顿、动画掉帧），
 * 改为首屏只渲染 160 个，网格滚动到接近底部再追加下一批；
 * 搜索/切换分类/重新打开弹窗时重置回首屏。
 */
const PICKER_RENDER_STEP = 160;
const pickerRenderLimit = ref(PICKER_RENDER_STEP);
/** 当前实际渲染的图标列表（按批次截断） */
const pickerIcons = computed(() => filteredIconifyIcons.value.slice(0, pickerRenderLimit.value));
/** 是否还有未渲染的图标 */
const pickerHasMore = computed(() => filteredIconifyIcons.value.length > pickerRenderLimit.value);

/** 搜索词或分类变化后回到首屏，避免残留旧批次数 */
watch([iconifySearch, iconifyCategory], () => {
  pickerRenderLimit.value = PICKER_RENDER_STEP;
});

/** 网格滚动到接近底部时追加一批图标 */
function handlePickerScroll(e: Event) {
  if (!pickerHasMore.value) return;
  const el = e.currentTarget as HTMLElement;
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 120) {
    pickerRenderLimit.value += PICKER_RENDER_STEP;
  }
}

// 计算属性

/** 当前是否有有效图标可预览 */
// 20261028-陈伟华-按「当前激活的来源 tab」判定，不再按 config.type（props 传入值）判定：
// switchType 只切本地 tab、不再 emit，二者会出现短暂不一致。
// 若仍按 config.type 判定，原值是 upload/library 时切到「在线图标」，
// hasPreview 会因 c.type==='upload' 分支返回旧 url 的 truthy 值，
// 于是预览区被点亮、里面渲染的却是 <Icon :icon="validIconifyName">（空串）→ 一块空白图标，
// 用户看到"选了图标却没图"，正是本次投诉的现象之一。
const hasPreview = computed(() => {
  if (activeType.value === 'iconify') return Boolean(validIconifyName.value);
  return Boolean(config.value.url);
});

/** 预览 URL（上传/库） */
const previewUrl = computed(() => {
  const c = config.value;
  if ((c.type === 'upload' || c.type === 'library') && c.url) {
    return normalizeUrl(c.url);
  }
  return '';
});

// 方法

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
// 20261028-陈伟华-切 tab 不再 emit：原实现立刻 emitUpdate()，
// 而 buildConfig() 在新 tab 下取不到任何已配置值（如从 iconify 切到 upload 时
// validIconifyName 为空），等于把用户已配好的 structureValue 覆盖成空串。
// 父级 formMenu.structureValue 被清空后 prop 变 falsy → 本组件 watcher 又把
// activeType 弹回 'upload'，随后 onIconifyInputChange 因 activeType!=='iconify' 直接 return，
// 再也 emit 不出去 —— 这就是"配了图标保存后图标不见了"的第二条路径。
// 只有真正产生新值（上传、选库、输入图标名、改颜色、清除）才向父级同步。
function switchType(type: MenuIconConfig['type']) {
  activeType.value = type;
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
  // 每次打开从首屏开始渲染，关闭前滚到很深的批次不会把打开耗时带回来
  pickerRenderLimit.value = PICKER_RENDER_STEP;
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

// 生命周期

watch(
  () => props.modelValue,
  v => {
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
        role="button"
        tabindex="0"
        @click="switchType('upload')"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <NIcon size="14" aria-hidden="true"><ImageOutline /></NIcon>
        <span>本地上传</span>
      </div>
      <div
        class="source-tab"
        :class="{ active: activeType === 'library' }"
        role="button"
        tabindex="0"
        @click="switchType('library')"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <NIcon size="14" aria-hidden="true"><LibraryOutline /></NIcon>
        <span>图标库</span>
      </div>
      <div
        class="source-tab"
        :class="{ active: activeType === 'iconify' }"
        role="button"
        tabindex="0"
        @click="switchType('iconify')"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <NIcon size="14" aria-hidden="true"><GlobeOutline /></NIcon>
        <span>在线图标</span>
      </div>
    </div>

    <!-- 内容区 -->
    <div class="content-area">
      <!-- 本地上传 -->
      <div v-if="activeType === 'upload'" class="upload-area">
        <NUpload
          v-model:file-list="uploadFileList"
          list-type="image-card"
          :max="1"
          accept="image/*"
          :custom-request="handleUpload"
        />
      </div>

      <!-- 图标库选择 -->
      <div v-else-if="activeType === 'library'" class="library-area">
        <div v-if="hasPreview" class="preview-wrap">
          <img :src="previewUrl" class="preview-img" alt="图标" />
          <div class="preview-actions">
            <NButton size="tiny" text type="primary" @click="libraryVisible = true">更换图标</NButton>
            <NButton size="tiny" text type="error" @click="handleClear">
              <template #icon>
                <NIcon aria-hidden="true"><TrashOutline /></NIcon>
              </template>
              清除
            </NButton>
          </div>
        </div>
        <div
          v-else
          class="empty-library"
          role="button"
          tabindex="0"
          @click="libraryVisible = true"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NIcon size="32" :depth="3" aria-hidden="true"><LibraryOutline /></NIcon>
          <span class="empty-text">点击从图标库选择</span>
        </div>
      </div>

      <!-- 在线图标 -->
      <div v-else-if="activeType === 'iconify'" class="iconify-area">
        <NSpace vertical :size="12" style="width: 100%">
          <div class="iconify-input-wrap">
            <NInput
              v-model:value="iconifyInput"
              placeholder="输入 iconify 图标名，如 mdi:home、carbon:user"
              clearable
              @update:value="onIconifyInputChange"
            >
              <template #prefix>
                <NIcon aria-hidden="true"><GlobeOutline /></NIcon>
              </template>
              <template #suffix>
                <NButton size="tiny" text type="primary" @click="openIconifyPicker">
                  <template #icon>
                    <NIcon aria-hidden="true"><SearchOutline /></NIcon>
                  </template>
                  图标库
                </NButton>
              </template>
            </NInput>
          </div>
          <div v-if="hasPreview" class="iconify-preview-wrap">
            <div class="iconify-preview" :style="{ color: iconifyColor }">
              <Icon :icon="validIconifyName" :width="48" :height="48" aria-hidden="true" />
            </div>
            <NColorPicker
              v-model:value="iconifyColor"
              :swatches="['#333333', '#1890FF', '#52C41A', '#FAAD14', '#F5222D', '#722ED1']"
              size="small"
              style="width: 120px"
              @update:value="onIconifyColorChange"
            />
            <NButton size="tiny" text type="error" @click="handleClear">
              <template #icon>
                <NIcon aria-hidden="true"><TrashOutline /></NIcon>
              </template>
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
      style="width: 960px; max-width: 96vw"
    >
      <NSpace vertical :size="16" style="width: 100%">
        <!-- 搜索 + 分类 -->
        <div class="iconify-picker-header">
          <NInput
            v-model:value="iconifySearch"
            placeholder="搜索图标（支持中文，如：用户、设置）..."
            clearable
            style="width: 260px"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><SearchOutline /></NIcon>
            </template>
          </NInput>
          <NTabs v-model:value="iconifyCategory" type="line" size="small" style="flex: 1">
            <NTab v-for="cat in iconifyCategories" :key="cat.value" :name="cat.value">
              {{ cat.label }}
            </NTab>
          </NTabs>
        </div>

        <!-- 图标网格 -->
        <div v-if="!candidatesReady" class="iconify-picker-empty">图标加载中…</div>
        <div v-else class="iconify-picker-grid" @scroll="handlePickerScroll">
          <div
            v-for="name in pickerIcons"
            :key="name"
            class="iconify-picker-item"
            :class="{ active: validIconifyName === name }"
            role="button"
            tabindex="0"
            @click="selectIconifyIcon(name)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <Icon :icon="name" width="28" height="28" aria-hidden="true" />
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
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
  user-select: none;
}

.source-tab:hover {
  color: var(--n-text-color);
  background: rgba(255, 255, 255, 0.5);
}

.source-tab.active {
  color: var(--n-primary-color);
  background: var(--surface-bg-color);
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
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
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
  transition:
    transform 0.15s ease,
    opacity 0.15s ease,
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease;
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

<style>
/* @iconify/vue 动态生成的 SVG 元素不携带 scoped 属性，必须用全局样式 */
.iconify-preview svg,
.iconify-picker-item svg {
  color: inherit;
  fill: currentColor;
}
.iconify-preview svg path,
.iconify-preview svg circle,
.iconify-preview svg rect,
.iconify-preview svg polygon,
.iconify-preview svg *,
.iconify-picker-item svg path,
.iconify-picker-item svg circle,
.iconify-picker-item svg rect,
.iconify-picker-item svg polygon,
.iconify-picker-item svg * {
  fill: currentColor !important;
}
</style>
