<!--
  2026-10-08 chenweihua
  AppConfigBlock — 应用组件设置块
  对齐 design/editor AppConfig.vue 布局（config-row 行式 + label 70px 右对齐），
  控件全部替换为 naive-ui（NRadioGroup/NRadio/NSelect/NInput/NInputNumber/NButton）。
  保留 script 逻辑、emit commit 契约与自定义应用列表增删/上传功能。
  自定义应用列表改用原生 div 列表（不用 ElTable）。
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NInput, NInputNumber, NRadio, NRadioGroup, NSelect } from 'naive-ui';
import { getAppsByCategory, mockAppCategories } from '@/views/design/mocks/businessContainer';
import type { BusinessComponentConfig } from '../../../types/business';
import { deepToRaw, toRawRows } from '../../../utils/biz/safeClone';

type AppItemLike = {
  id?: string;
  icon?: string;
  name?: string;
  link?: string;
  openMode?: 'current' | 'new';
  category?: string;
  description?: string;
};

type AppLike = {
  source?: 'api' | 'custom';
  styleId?: string;
  style?: string;
  itemsPerRow?: number;
  cols?: number;
  apps?: AppItemLike[];
  customApps?: AppItemLike[];
  categoryIds?: string[];
  appIds?: string[];
};

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

const cfg = () => props.config as unknown as AppLike;

const source = ref<'api' | 'custom'>(cfg().source ?? 'custom');
const styleId = ref(cfg().styleId ?? (cfg().style === 'icon-left' ? 'style2' : 'style1'));
const itemsPerRow = ref(cfg().itemsPerRow ?? cfg().cols ?? 5);
const apps = ref<AppItemLike[]>(deepToRaw(cfg().apps ?? cfg().customApps ?? []));
const categoryIds = ref<string[]>(cfg().categoryIds ?? []);
const appIds = ref<string[]>(cfg().appIds ?? []);
const categoryOptions = mockAppCategories.map(c => ({ label: c.name, value: c.id }));
const appOptions = computed(() => getAppsByCategory(categoryIds.value).map(a => ({ label: a.name, value: a.id })));

watch(cfg, val => {
  source.value = val.source ?? 'custom';
  styleId.value = val.styleId ?? (val.style === 'icon-left' ? 'style2' : 'style1');
  itemsPerRow.value = val.itemsPerRow ?? val.cols ?? 5;
  apps.value = deepToRaw(val.apps ?? val.customApps ?? []);
  categoryIds.value = val.categoryIds ?? [];
  appIds.value = val.appIds ?? [];
});

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

function genId(): string {
  return `app_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function onSource(val: 'api' | 'custom') {
  source.value = val;
  commit({ source: val, categoryIds: [...categoryIds.value], appIds: [...appIds.value] });
}

function onCategoryIds(val: string[]) {
  categoryIds.value = val;
  commit({ categoryIds: [...val] });
}

function onAppIds(val: string[]) {
  appIds.value = val;
  commit({ appIds: [...val] });
}

function onStyle(val: string) {
  styleId.value = val;
  commit({ styleId: val, style: val === 'style2' ? 'icon-left' : 'icon-top' });
}

function onItemsPerRow(val: number | null) {
  const v = val ?? 5;
  itemsPerRow.value = v;
  commit({ itemsPerRow: v, cols: v });
}

function addApp() {
  apps.value.push({ id: genId(), icon: '', name: '', link: '', openMode: 'current', category: '', description: '' });
  emitApps();
}

function removeApp(i: number) {
  apps.value.splice(i, 1);
  emitApps();
}

function updateApp(i: number, key: keyof AppItemLike, val: string) {
  const app = apps.value[i];
  if (!app) return;
  app[key] = val as never;
  emitApps();
}

async function onAppIcon(e: Event, i: number) {
  const files = (e.target as HTMLInputElement).files;
  if (!files || files.length === 0) return;
  try {
    const { uploadDesignAsset } = await import('@/views/design/api/file');
    const url = await uploadDesignAsset(files[0]);
    updateApp(i, 'icon', url);
  } catch {
    // 上传失败静默
  } finally {
    (e.target as HTMLInputElement).value = '';
  }
}

function emitApps() {
  const snapshot = toRawRows(apps.value);
  commit({ apps: snapshot, customApps: snapshot });
}

const openModeOptions = [
  { label: '当前窗口', value: 'current' },
  { label: '新浏览器窗口', value: 'new' }
];

// 模板静态属性里直接写含 “//” 的 URL 占位文案会触发 Volar 模板虚拟代码生成缺陷，
// 导致同一 v-for 内后续节点丢失作用域（TS2304）；改为脚本常量绑定，渲染值不变。
const LINK_PLACEHOLDER = 'https://...';
</script>

<template>
  <div class="app-config-block config-stack">
    <!-- 应用来源 -->
    <div class="config-row">
      <span class="config-label">应用来源：</span>
      <NRadioGroup :value="source" @update:value="onSource">
        <NRadio value="api">接口应用</NRadio>
        <NRadio value="custom">自定义</NRadio>
      </NRadioGroup>
    </div>

    <!-- 选择样式 -->
    <div class="config-row">
      <span class="config-label">选择样式：</span>
      <div class="style-selector">
        <div
          class="style-option"
          :class="{ active: styleId === 'style1' }"
          role="button"
          tabindex="0"
          @click="onStyle('style1')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="style-icon style1-icon">
            <div class="icon-grid">
              <div v-for="idx in 6" :key="idx" class="grid-item"></div>
            </div>
          </div>
        </div>
        <div
          class="style-option"
          :class="{ active: styleId === 'style2' }"
          role="button"
          tabindex="0"
          @click="onStyle('style2')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="style-icon style2-icon">
            <div v-for="idx in 3" :key="idx" class="list-item">
              <div class="item-icon"></div>
              <div class="item-lines">
                <div class="line"></div>
                <div class="line short"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 每行数量 -->
    <div class="config-row">
      <span class="config-label">每行：</span>
      <NInputNumber
        :value="itemsPerRow"
        :min="1"
        :max="20"
        size="small"
        class="num-input"
        @update:value="onItemsPerRow"
      />
      <span class="unit">个应用</span>
    </div>

    <!-- 接口应用时显示 -->
    <template v-if="source === 'api'">
      <div class="config-row">
        <NSelect
          :value="categoryIds"
          :options="categoryOptions"
          placeholder="选择应用分类(可多选)"
          size="small"
          class="flex-1"
          multiple
          @update:value="onCategoryIds"
        />
      </div>

      <div class="config-row">
        <span class="config-label">选择应用：</span>
        <NSelect
          :value="appIds"
          :options="appOptions"
          placeholder="请选择"
          size="small"
          class="flex-1"
          multiple
          filterable
          @update:value="onAppIds"
        />
      </div>
    </template>

    <!-- 自定义应用列表 -->
    <template v-if="source === 'custom'">
      <div class="config-row">
        <span class="config-label"></span>
        <NButton type="primary" size="small" @click="addApp">新建应用</NButton>
      </div>

      <div class="app-table">
        <div v-for="(app, i) in apps" :key="app.id ?? i" class="app-row">
          <div class="app-cell icon-cell">
            <label class="icon-uploader">
              <img v-if="app.icon" :src="app.icon" class="app-icon" />
              <span v-else class="upload-placeholder">编辑</span>
              <input type="file" accept="image/*" class="is-hidden" @change="onAppIcon($event, i)" />
            </label>
          </div>
          <div class="app-cell">
            <NInput
              :value="app.name ?? ''"
              size="small"
              placeholder="名称"
              @update:value="val => updateApp(i, 'name', val)"
            />
          </div>
          <div class="app-cell flex-1">
            <NInput
              :value="app.link ?? ''"
              size="small"
              :placeholder="LINK_PLACEHOLDER"
              @update:value="val => updateApp(i, 'link', val)"
            />
          </div>
          <div class="app-cell">
            <NSelect
              :value="app.openMode ?? 'new'"
              :options="openModeOptions"
              size="small"
              style="width: 110px"
              @update:value="val => updateApp(i, 'openMode', val)"
            />
          </div>
          <div class="app-cell">
            <NInput
              :value="app.category ?? ''"
              size="small"
              placeholder="分类"
              @update:value="val => updateApp(i, 'category', val)"
            />
          </div>
          <div class="app-cell flex-1">
            <NInput
              :value="app.description ?? ''"
              size="small"
              placeholder="介绍"
              @update:value="val => updateApp(i, 'description', val)"
            />
          </div>
          <div class="app-cell action-cell">
            <NButton type="error" size="small" circle @click="removeApp(i)">×</NButton>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.style-selector {
  display: flex;
  gap: 10px;
}
.style-option {
  width: 50px;
  height: 50px;
  border: 2px solid #ddd;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.style-option.active {
  border-color: #409eff;
}
.style-option:hover {
  border-color: #79bbff;
}
.style1-icon .icon-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3px;
}
.style1-icon .grid-item {
  width: 10px;
  height: 12px;
  background: #ddd;
  border-radius: 2px;
}
.style2-icon {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.style2-icon .list-item {
  display: flex;
  align-items: center;
  gap: 3px;
}
.style2-icon .item-icon {
  width: 10px;
  height: 10px;
  background: #ddd;
  border-radius: 50%;
}
.style2-icon .item-lines {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.style2-icon .line {
  width: 24px;
  height: 3px;
  background: #ddd;
  border-radius: 1px;
}
.style2-icon .line.short {
  width: 16px;
}
.app-table {
  margin-bottom: 16px;
}
.app-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  padding: 6px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
}
.app-cell {
  min-width: 0;
}
.icon-cell {
  flex-shrink: 0;
}
.action-cell {
  flex-shrink: 0;
}
.icon-uploader {
  width: 50px;
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border: 1px dashed #d9d9d9;
  border-radius: 4px;
}
.app-icon {
  width: 40px;
  height: 40px;
  object-fit: contain;
  border-radius: 4px;
}
.upload-placeholder {
  font-size: 12px;
  color: #999;
}
.is-hidden {
  display: none;
}
</style>
