<script lang="ts">
import type { SysIcon } from '@/service/api/system/icon';

// ==================== 对外导出的类型和工具函数 ====================

export interface IconGeneratorFormConfig {
  size: number;
  radius: number;
  bgColor1: string;
  bgColor2: string;
  useGradient: boolean;
  gradientDirection: string;
  centerIconType: 'iconify' | 'upload';
  iconifyName: string;
  uploadedIconData: string;
  centerIconColor: string;
  centerIconSizePercent: number;
}

/**
 * 获取图标预览 URL（按统一附件上传规范，直接用 fileHref）
 */
export function getIconUrl(fileHref?: string): string {
  if (!fileHref) return '';
  if (/^(https?:|data:|blob:)/i.test(fileHref)) return fileHref;
  const normalized = fileHref.replace(/\s/g, '%20');
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

/**
 * 从 icon.remark 中解析生成器配置
 */
export function parseGeneratorConfig(icon: SysIcon): IconGeneratorFormConfig | null {
  if (!icon.remark) return null;
  try {
    const parsed = JSON.parse(icon.remark) as Partial<IconGeneratorFormConfig>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      size: typeof parsed.size === 'number' ? parsed.size : 128,
      radius: typeof parsed.radius === 'number' ? parsed.radius : 16,
      bgColor1: parsed.bgColor1 || '#1890FF',
      bgColor2: parsed.bgColor2 || '#69C0FF',
      useGradient: !!parsed.useGradient,
      gradientDirection: parsed.gradientDirection || 'to bottom right',
      centerIconType: parsed.centerIconType === 'upload' ? 'upload' : 'iconify',
      iconifyName: parsed.iconifyName || 'mdi:home',
      uploadedIconData: parsed.uploadedIconData || '',
      centerIconColor: parsed.centerIconColor || '#FFFFFF',
      centerIconSizePercent:
        typeof parsed.centerIconSizePercent === 'number' ? parsed.centerIconSizePercent : 50
    };
  } catch (e) {
    return null;
  }
}
</script>

<script setup lang="ts">
/**
 * 图标库选择器组件 - Icon Library Selector
 *
 * 功能：
 * 1. 按分类展示用户/系统图标库（来自后端 /fe/business/icon 接口）
 * 2. 搜索、分类筛选
 * 3. 支持「选择」图标：emit select 事件，返回 SysIcon + 访问 URL
 * 4. 支持「编辑」图标：emit edit 事件，返回 SysIcon + 解析后的生成器配置（从 remark）
 * 5. 支持「删除」图标
 *
 * Props:
 *  - v-model:show  显隐
 *  - title         弹窗标题
 *  - enableEdit    是否启用编辑/删除操作
 *
 * Emits:
 *  - update:show
 *  - select(icon, imageUrl)   用户选择了某个图标
 *  - edit(icon, config)       用户点击了「编辑」，config 可能为 null（remark 无配置）
 *  - create()                 用户点击了「新建图标」
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NEmpty,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NSpace,
  NSpin,
  NTab,
  NTabs,
  NTooltip,
  useDialog,
  useMessage
} from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import {
  AddOutline,
  CreateOutline,
  DownloadOutline,
  CheckmarkCircle,
  SearchOutline,
  TrashOutline
} from '@vicons/ionicons5';
import {
  fetchIconList,
  fetchIconCategories,
  deleteIcon,
  type SysIcon
} from '@/service/api/system/icon';

const props = withDefaults(
  defineProps<{
    show: boolean;
    title?: string;
    enableEdit?: boolean;
  }>(),
  {
    title: '图标库',
    enableEdit: true
  }
);

const emit = defineEmits<{
  'update:show': [value: boolean];
  select: [icon: SysIcon, imageUrl: string];
  edit: [icon: SysIcon, config: IconGeneratorFormConfig | null];
  create: [];
}>();

const message = useMessage();
const dialog = useDialog();

// ==================== 默认分类兜底 ====================

const DEFAULT_CATEGORIES: SelectOption[] = [
  { label: '应用图标', value: 'app' },
  { label: '菜单图标', value: 'menu' },
  { label: '工具图标', value: 'tool' },
  { label: '业务图标', value: 'business' },
  { label: '头像标识', value: 'avatar' },
  { label: '其他', value: 'other' }
];

// ==================== 状态 ====================

const loading = ref(false);
const categories = ref<SelectOption[]>([]);
const currentCategory = ref<string>('__all__'); // __all__ 是前端「全部」tab
const searchKeyword = ref('');
const iconList = ref<SysIcon[]>([]);

/**
 * 记录图片加载失败的图标（image 字段存在但加载不出来时降级为文字占位）
 */
const brokenImages = ref<Set<string>>(new Set());

/** 该图标是否有可显示的图片（无 image 或加载失败则用文字占位） */
function showImage(icon: SysIcon): boolean {
  return !!icon.image && !brokenImages.value.has(icon.image);
}

/** 图片加载失败回调：记录并自动降级为文字占位 */
function handleImageError(icon: SysIcon) {
  if (icon.image) {
    brokenImages.value = new Set([...brokenImages.value, icon.image]);
  }
}

/** 系统内置图标（operation=system）只有名称/颜色，无图片，不允许选择/编辑/删除 */
function isSystemIcon(icon: SysIcon): boolean {
  return icon.operation === 'system';
}

// ==================== 计算属性 ====================

const allTabs = computed<SelectOption[]>(() => {
  const tabs: SelectOption[] = [{ label: '全部', value: '__all__' }];
  return tabs.concat(categories.value);
});

const filteredIcons = computed<SysIcon[]>(() => {
  let list = iconList.value;
  if (currentCategory.value !== '__all__') {
    list = list.filter(it => it.category === currentCategory.value);
  }
  const kw = searchKeyword.value.trim().toLowerCase();
  if (kw) {
    list = list.filter(it => {
      const n = (it.name || '').toLowerCase();
      const c = (it.category || '').toLowerCase();
      const r = (it.remark || '').toLowerCase();
      return n.includes(kw) || c.includes(kw) || r.includes(kw);
    });
  }
  return list;
});

// ==================== 方法 ====================

async function loadCategories() {
  try {
    const res = await fetchIconCategories();
    if (res && Array.isArray(res) && res.length > 0) {
      // { label, value } 格式
      const valid = res.filter(
        (r: any) => !!r && typeof r.value === 'string' && r.value.length > 0
      );
      if (valid.length > 0) {
        categories.value = valid as SelectOption[];
        return;
      }
    }
  } catch (e) {
    // 接口失败时兜底使用默认分类
    console.warn('[IconLibrarySelector] 加载分类失败，使用默认分类', e);
  }
  categories.value = [...DEFAULT_CATEGORIES];
}

async function loadIcons() {
  loading.value = true;
  try {
    const res = await fetchIconList({
      name: searchKeyword.value.trim() || undefined
    });
    iconList.value = Array.isArray(res) ? res : [];
  } catch (e: any) {
    console.error('[IconLibrarySelector] 加载图标列表失败', e);
    message.error(e?.message || '加载图标列表失败');
    iconList.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadAll() {
  await Promise.all([loadCategories(), loadIcons()]);
}

function handleSelect(icon: SysIcon) {
  if (!icon.image) {
    message.warning('该图标没有可访问的图片');
    return;
  }
  emit('select', icon, getIconUrl(icon.image));
  emit('update:show', false);
  message.success(`已选择：${icon.name || '未命名图标'}`);
}

function handleEdit(icon: SysIcon) {
  const cfg = parseGeneratorConfig(icon);
  emit('edit', icon, cfg);
  emit('update:show', false);
}

async function handleDelete(icon: SysIcon) {
  if (!icon.id) return;
  if (isSystemIcon(icon)) {
    message.warning('系统内置图标不可删除');
    return;
  }
  try {
    await deleteIcon(icon.id);
    message.success('删除成功');
    // 本地立即移除，避免依赖重新请求的返回缓存
    iconList.value = iconList.value.filter(it => it.id !== icon.id);
  } catch (e: any) {
    console.error(e);
    message.error(e?.message || '删除失败');
  }
}

function handleCreate() {
  emit('create');
  emit('update:show', false);
}

/**
 * 下载图标到本地。
 * 仅对有图片的图标（showImage 为 true）提供，通过 fetch 拉取文件流后触发下载。
 */
async function handleDownload(icon: SysIcon) {
  if (!icon.image) return;
  const url = getIconUrl(icon.image);
  if (!url) return;
  try {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const blob = await resp.blob();
    // 从原始文件名中取后缀，作为下载文件名的一部分
    const name = icon.name || 'icon';
    const ext = url.split('.').pop()?.split(/[?#]/)[0] || 'png';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
    message.success('已开始下载');
  } catch (e: any) {
    console.error(e);
    message.error(e?.message || '下载失败');
  }
}

function handleClose() {
  emit('update:show', false);
}

// ==================== 生命周期 ====================

watch(
  () => props.show,
  nv => {
    if (nv) {
      loadAll();
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    :show="show"
    :title="title"
    preset="card"
    style="width: 880px; max-width: 94vw"
    class="icon-library-selector"
    @update:show="v => emit('update:show', v)"
    @after-leave="() => { searchKeyword = ''; currentCategory = '__all__'; }"
  >


    <NSpace vertical style="width: 100%">
      <!-- 分类 Tab + 搜索 -->
      <div class="selector-header">
        <NTabs
          v-model:value="currentCategory"
          type="line"
          size="small"
          class="category-tabs flex-1"
        >
          <NTab
            v-for="tab in allTabs"
            :key="String(tab.value)"
            :name="String(tab.value)"
          >
            {{ tab.label }}
          </NTab>
        </NTabs>

        <NInput
          v-model:value="searchKeyword"
          clearable
          placeholder="搜索图标名称、分类..."
          style="width: 240px"
          @keyup.enter="loadIcons"
          @clear="loadIcons"
        >
          <template #prefix>
            <NIcon aria-hidden="true"><SearchOutline /></NIcon>
          </template>
        </NInput>
      </div>

      <!-- 图标网格 -->
      <div class="icon-list-wrap">
        <NSpin :show="loading">
          <NEmpty
            v-if="!loading && filteredIcons.length === 0"
            description="暂无图标，点击右上角「新建图标」开始创建"
            style="padding: 60px 0"
          />
          <div v-else class="icon-grid">
            <template v-for="icon in filteredIcons" :key="icon.id ?? icon.image">
              <div
                v-if="icon"
                class="icon-card"
              >
              <!-- 预览 -->
              <!-- 20260830-陈伟华-改进：单击即可选中图标（原来只有双击和 tiny 按钮可选中，用户不易发现） -->
              <div
                class="icon-preview-wrap icon-selectable"
                @click="handleSelect(icon)"
               role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <img
                  v-if="showImage(icon)"
                  :src="getIconUrl(icon.image)"
                  :alt="icon.name || 'icon'"
                  class="icon-preview"
                  @error="handleImageError(icon)"
                />
                <!-- 无图片（如系统内置图标）或图片加载失败时，使用「背景色 + 首字」占位：紧凑圆形色块，还原保存时的背景色 -->
                <div
                  v-else
                  class="icon-fallback"
                  :style="{ background: icon.color || '#b0b3b8' }"
                >
                  {{ (icon.name || '?').slice(0, 1) }}
                </div>
              </div>

              <!-- 信息区 -->
              <div class="icon-info">
                <div class="icon-name" :title="icon.name">
                  {{ icon.name || '未命名' }}
                </div>
                <div class="icon-meta">
                  <span class="tag-category" v-if="icon.category">
                    {{ icon.category }}
                  </span>
                  <span class="tag-size" v-if="icon.size">
                    {{ icon.size }}px
                  </span>
                </div>
              </div>

              <!-- 操作按钮：选择/下载仅对有图片的图标提供；编辑/删除所有图标都有 -->
              <div class="icon-actions">
                <!-- 下载到本地：仅对有图片的图标提供 -->
                <NTooltip v-if="showImage(icon)" trigger="hover" :show-arrow="true">
                  <template #trigger>
                    <NButton
                      size="tiny"
                      text
                      type="info"
                      @click="handleDownload(icon)"
                    >
                      <template #icon>
                        <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
                      </template>
                    </NButton>
                  </template>
                  下载到本地
                </NTooltip>

                <!-- 20260830-陈伟华-改进：选择按钮从 tiny 无文字改为带文字的 size="small" 按钮 -->
                <NTooltip v-if="showImage(icon)" trigger="hover" :show-arrow="true">
                  <template #trigger>
                    <NButton
                      size="small"
                      type="primary"
                      @click.stop="handleSelect(icon)"
                    >
                      <template #icon>
                        <NIcon aria-hidden="true"><CheckmarkCircle /></NIcon>
                      </template>
                      选择
                    </NButton>
                  </template>
                  点击选择此图标
                </NTooltip>

                <template v-if="enableEdit">
                  <NTooltip trigger="hover" :show-arrow="true">
                    <template #trigger>
                      <NButton
                        size="tiny"
                        text
                        type="default"
                        @click="handleEdit(icon)"
                      >
                        <template #icon>
                          <NIcon aria-hidden="true"><CreateOutline /></NIcon>
                        </template>
                      </NButton>
                    </template>
                    编辑参数
                  </NTooltip>

                  <!-- 仅用户自建图标可删除；系统内置图标由系统维护，删除后重启会重新出现 -->
                  <NPopconfirm
                    v-if="!isSystemIcon(icon)"
                    placement="bottom"
                    :disabled="!icon.id"
                    title="确认删除？"
                    content="删除后不可恢复"
                    positive-text="删除"
                    negative-text="取消"
                    @positive-click="handleDelete(icon)"
                  >
                    <template #trigger>
                      <NTooltip trigger="hover" :show-arrow="true">
                        <template #trigger>
                          <NButton size="tiny" text type="error">
                            <template #icon>
                              <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                            </template>
                          </NButton>
                        </template>
                        删除图标
                      </NTooltip>
                    </template>
                  </NPopconfirm>
                </template>

                <!-- 系统内置图标标识 -->
                <span v-if="isSystemIcon(icon)" class="system-badge">系统内置</span>
              </div>
            </div>
            </template>
          </div>
        </NSpin>
      </div>

      <!-- 底部提示 -->
      <div class="selector-footer">
        <div class="text-xs text-gray-400">
          提示：双击卡片可直接选择；点击「编辑参数」会打开图标生成器还原配置
        </div>
        <NSpace>
          <NButton size="small" @click="handleClose">关闭</NButton>
        </NSpace>
      </div>
    </NSpace>
  </NModal>
</template>

<style scoped>
.icon-library-selector {
  /* 占位 */
}

.selector-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--n-border-color);
}

.category-tabs {
  min-width: 0;
}

.category-tabs :deep(.n-tabs-nav-scroll-content) {
  flex-wrap: wrap;
}

.icon-list-wrap {
  min-height: 300px;
  max-height: 560px;
  overflow-y: auto;
  padding: 4px;
}

.icon-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}

.icon-card {
  border: 1px solid var(--n-border-color);
  border-radius: 10px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;

  transition: transform 0.15s ease, opacity 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}

.icon-card:hover {
  border-color: var(--n-primary-color);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
  transform: translateY(-1px);
}

.icon-preview-wrap {
  width: 72px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  background:
    linear-gradient(45deg, #f3f3f3 25%, transparent 25%),
    linear-gradient(-45deg, #f3f3f3 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #f3f3f3 75%),
    linear-gradient(-45deg, transparent 75%, #f3f3f3 75%);
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
  border-radius: 8px;
  cursor: pointer;
}

/* 20260830-陈伟华-改进：可选中图标的悬停效果，让用户知道点击即可选中 */
.icon-selectable {
  transition: transform 0.15s ease, box-shadow 0.15s ease;
  position: relative;
}

.icon-selectable:hover {
  transform: scale(1.08);
  box-shadow: 0 0 0 3px var(--n-primary-color, #1890ff);
}

.icon-selectable:active {
  transform: scale(0.95);
}

.icon-preview {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  image-rendering: -webkit-optimize-contrast;
}

/* 无图片图标（系统内置等）的「背景色 + 首字」占位：紧凑圆形色块，还原保存时的背景色 */
.icon-fallback {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 18px;
  font-weight: 600;
  line-height: 1;
  user-select: none;
  flex-shrink: 0;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.35);
}

/* 系统内置图标标识 */
.system-badge {
  font-size: 11px;
  color: var(--n-text-color-3);
  padding: 1px 6px;
  border: 1px solid var(--n-border-color);
  border-radius: 10px;
  line-height: 16px;
  white-space: nowrap;
}

.icon-info {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.icon-name {
  width: 100%;
  font-size: 13px;
  font-weight: 500;
  color: var(--n-text-color);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.icon-meta {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: center;
}

.tag-category,
.tag-size {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 10px;
  font-size: 11px;
  line-height: 16px;
}

.tag-category {
  background: var(--n-info-color-suppl);
  color: var(--n-info-color);
}

.tag-size {
  background: var(--n-success-color-suppl);
  color: var(--n-success-color);
}

.icon-actions {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding-top: 4px;
  border-top: 1px dashed var(--n-border-color);
}

.selector-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid var(--n-border-color);
}

.text-xs {
  font-size: 12px;
}

.text-gray-400 {
  color: #999;
}

.flex-1 {
  flex: 1;
}
</style>
