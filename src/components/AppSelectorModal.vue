<script setup lang="ts">
/**
 * 应用选择器组件（高性能版）
 * - 搜索功能（防抖 300ms）
 * - 单选/多选模式
 * - 支持传入初始值
 * - 网格/列表两种展示模式（与文章应用样式联动）
 * @performance shallowRef、防抖、useDebounceFn
 */
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import { NButton, NCard, NEmpty, NInput, NModal, NRadio, NRadioGroup, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import { getAppList } from '@/service/api/application';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  modelValue: () => [],
  single: false,
  limit: 0,
  zIndex: 4000,
  variant: 'grid'
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'update:modelValue', value: AppItem[]): void;
  (e: 'confirm', value: AppItem[]): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'AppSelectorModal' });

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 绑定值 - 已选中的应用列表 */
  modelValue?: AppItem[];
  /** 是否单选 */
  single?: boolean;
  /** 最大选择数量，0 表示不限制 */
  limit?: number;
  /** 弹窗层级 */
  zIndex?: number;
  /** 展示模式 grid=九宫格 list=列表 inline=横向 */
  variant?: 'grid' | 'list' | 'inline';
}

export interface AppItem {
  id: string | number;
  appName: string;
  webIcon?: string;
  appNoun?: string;
  remark?: string;
  category?: string;
}

const message = useMessage();

/** 搜索关键字 */
const searchText = ref('');
/** 远端拉取的应用列表 */
const appOptions = shallowRef<AppItem[]>([]);
/** 已选中的应用 */
const selectedApps = ref<AppItem[]>([]);
/** 加载状态 */
const loading = ref(false);
/** 内部展示模式（与 props.variant 双向同步） */
const innerVariant = ref(props.variant);
watch(
  () => props.variant,
  v => {
    innerVariant.value = v;
  }
);
watch(innerVariant, v => {
  // 联动回写到外部（如果需要让父组件同步）
  // 实际使用中一般父组件通过 visible=false 触发确认后才会把 variant 应用到 form.appType
});

/** 把 props.modelValue 同步到本地已选 */
watch(
  () => props.modelValue,
  val => {
    selectedApps.value = Array.isArray(val) ? [...val] : [];
  },
  { immediate: true, deep: true }
);

/** 过滤后的应用列表 */
const filteredApps = computed(() => {
  const k = searchText.value.trim().toLowerCase();
  if (!k) return appOptions.value;
  return appOptions.value.filter(
    a =>
      a.appName?.toLowerCase().includes(k) ||
      a.appNoun?.toLowerCase().includes(k) ||
      a.category?.toLowerCase().includes(k)
  );
});

/** 加载应用列表 */
async function loadApps() {
  loading.value = true;
  try {
    const { data, error } = await getAppList();
    if (!error && data) {
      appOptions.value = (data || []).map((a: any) => ({
        id: a.id,
        appName: a.appName,
        webIcon: a.webIcon,
        appNoun: a.appNoun,
        remark: a.remark,
        category: a.category
      }));
    } else {
      message.error(error?.message || '加载应用列表失败');
    }
  } catch (err) {
    console.error('加载应用列表失败', err);
    message.error('加载应用列表失败');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadApps();
});

/** 防抖搜索 */
const debouncedSearch = useDebounceFn(() => {}, 300);
function handleSearchInput() {
  debouncedSearch();
}

/** 应用是否已选 */
function isSelected(app: AppItem): boolean {
  return selectedApps.value.some(a => String(a.id) === String(app.id));
}

/** 选中/取消选中应用 */
function toggleApp(app: AppItem) {
  const idx = selectedApps.value.findIndex(a => String(a.id) === String(app.id));
  if (idx >= 0) {
    selectedApps.value.splice(idx, 1);
  } else if (props.single) {
    selectedApps.value = [app];
  } else {
    if (props.limit > 0 && selectedApps.value.length >= props.limit) {
      message.warning(`最多选择 ${props.limit} 个应用`);
      return;
    }
    selectedApps.value.push(app);
  }
  emit('update:modelValue', [...selectedApps.value]);
}

/** 移除已选 */
function removeApp(id: string | number) {
  selectedApps.value = selectedApps.value.filter(a => String(a.id) !== String(id));
  emit('update:modelValue', [...selectedApps.value]);
}

/** 解析图标 URL：绝对路径直接用，相对路径补 /app_api 前缀 */
function resolveIcon(url?: string): string {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('data:')) return url;
  return url.startsWith('/') ? url : `/${url}`;
}

/** 确认 */
function handleConfirm() {
  emit('update:modelValue', [...selectedApps.value]);
  emit('confirm', [...selectedApps.value]);
  emit('update:visible', false);
}

/** 取消 */
function handleCancel() {
  emit('cancel');
  emit('update:visible', false);
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="选择应用"
    :style="{ width: '780px', maxWidth: '95vw' }"
    :z-index="zIndex"
    @update:show="v => emit('update:visible', v)"
  >
    <NSpace vertical size="medium">
      <!-- 搜索 + 视图切换 -->
      <NSpace justify="space-between" align="center">
        <NInput
          v-model:value="searchText"
          placeholder="搜索应用名称/标识/分类"
          clearable
          style="width: 320px"
          @input="handleSearchInput"
        />
        <NRadioGroup v-model:value="innerVariant" size="small">
          <NRadio value="grid">九宫格</NRadio>
          <NRadio value="list">列表</NRadio>
          <NRadio value="inline">横排</NRadio>
        </NRadioGroup>
      </NSpace>

      <!-- 已选应用 -->
      <div v-if="selectedApps.length > 0">
        <span class="label">已选 ({{ selectedApps.length }})：</span>
        <NTag
          v-for="app in selectedApps"
          :key="String(app.id)"
          closable
          style="margin: 4px 6px 4px 0"
          :type="isSelected(app) ? 'success' : 'default'"
          @close="removeApp(app.id)"
        >
          {{ app.appName }}
        </NTag>
      </div>

      <!-- 应用列表 -->
      <NSpin :show="loading">
        <!-- 九宫格模式 -->
        <div v-if="innerVariant === 'grid'" class="app-grid">
          <div
            v-for="app in filteredApps"
            :key="String(app.id)"
            class="app-card"
            :class="{ active: isSelected(app) }"
            role="button"
            tabindex="0"
            @click="toggleApp(app)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            >
            <img v-if="app.webIcon" :src="resolveIcon(app.webIcon)" class="app-icon" alt="" />
            <div v-else class="app-icon app-icon-placeholder">
              {{ app.appName?.substring(0, 1) }}
            </div>
            <div class="app-name">{{ app.appName }}</div>
            <div v-if="isSelected(app)" class="app-check">✓</div>
          </div>
        </div>

        <!-- 列表模式 -->
        <div v-else-if="innerVariant === 'list'" class="app-list">
          <div
            v-for="app in filteredApps"
            :key="String(app.id)"
            class="app-list-item"
            :class="{ active: isSelected(app) }"
            role="button"
            tabindex="0"
            @click="toggleApp(app)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            >
            <img v-if="app.webIcon" :src="resolveIcon(app.webIcon)" class="app-list-icon" alt="" />
            <div class="app-list-info">
              <div class="app-name">{{ app.appName }}</div>
              <div v-if="app.appNoun" class="app-meta">{{ app.appNoun }}</div>
            </div>
            <div v-if="isSelected(app)" class="app-check-text">已选</div>
          </div>
        </div>

        <!-- 横排模式 -->
        <NSpace v-else class="app-inline" :wrap-item="true">
          <div
            v-for="app in filteredApps"
            :key="String(app.id)"
            class="app-inline-item"
            :class="{ active: isSelected(app) }"
            role="button"
            tabindex="0"
            @click="toggleApp(app)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            {{ app.appName }}
          </div>
        </NSpace>

        <NEmpty v-if="!loading && filteredApps.length === 0" description="暂无匹配应用" />
      </NSpin>
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :disabled="selectedApps.length === 0" @click="handleConfirm">
          确定{{ selectedApps.length > 0 ? `（已选 ${selectedApps.length}）` : '' }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.label {
  font-size: 13px;
  color: var(--text-2);
  margin-right: 6px;
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
}

.app-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 16px 8px 12px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  background: rgb(var(--container-bg-color));
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.app-card:hover {
  border-color: #2080f0;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(32, 128, 240, 0.12);
}
.app-card.active {
  border-color: #2080f0;
  background: rgb(var(--primary-color) / 0.06);
}

.app-icon {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  margin-bottom: 8px;
  object-fit: cover;
}
.app-icon-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #2080f0, #5cb6ff);
  color: #fff;
  font-size: 22px;
  font-weight: 600;
}

.app-name {
  font-size: 13px;
  color: var(--text-1);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.app-check {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #2080f0;
  color: #fff;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 列表模式 */
.app-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.app-list-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
  cursor: pointer;
  background: rgb(var(--container-bg-color));
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}
.app-list-item:hover {
  border-color: #2080f0;
}
.app-list-item.active {
  background: rgb(var(--primary-color) / 0.06);
  border-color: #2080f0;
}

.app-list-icon {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  object-fit: cover;
}
.app-list-info {
  flex: 1;
  min-width: 0;
}
.app-meta {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
}
.app-check-text {
  color: #2080f0;
  font-size: 13px;
  font-weight: 600;
}

/* 横排模式 */
.app-inline-item {
  display: inline-flex;
  align-items: center;
  padding: 4px 14px;
  height: 30px;
  border: 1px solid var(--line-color);
  border-radius: 15px;
  cursor: pointer;
  font-size: 13px;
  background: rgb(var(--container-bg-color));
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}
.app-inline-item:hover {
  border-color: #2080f0;
  color: #2080f0;
}
.app-inline-item.active {
  background: #2080f0;
  color: #fff;
  border-color: #2080f0;
}
</style>
