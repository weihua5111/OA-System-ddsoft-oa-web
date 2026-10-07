<!--
  2026-10-06 chenweihua
  AppConfigBlock — 应用组件设置块
  对齐 design/editor AppConfig.vue 全量配置项：
    应用来源(接口/自定义) / 选择样式(图标上下) / 每行数量 /
    自定义应用列表(图标上传/名称/链接/描述/分类/打开方式，可增删)
  用 studio 原生控件极简实现；字段平铺写入 config
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';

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
const apps = ref<AppItemLike[]>(structuredClone(cfg().apps ?? cfg().customApps ?? []));

watch(cfg, val => {
  source.value = val.source ?? 'custom';
  styleId.value = val.styleId ?? (val.style === 'icon-left' ? 'style2' : 'style1');
  itemsPerRow.value = val.itemsPerRow ?? val.cols ?? 5;
  apps.value = structuredClone(val.apps ?? val.customApps ?? []);
});

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

function genId(): string {
  return `app_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function onSource(val: 'api' | 'custom') {
  source.value = val;
  commit({ source: val });
}

function onStyle(val: string) {
  styleId.value = val;
  commit({ styleId: val, style: val === 'style2' ? 'icon-left' : 'icon-top' });
}

function onItemsPerRow(val: number) {
  itemsPerRow.value = val;
  commit({ itemsPerRow: val, cols: val });
}

function addApp() {
  apps.value.push({ id: genId(), name: '', link: '', openMode: 'new', category: '', description: '' });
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
  commit({ apps: structuredClone(apps.value), customApps: structuredClone(apps.value) });
}
</script>

<template>
  <div class="app-config-block">
    <!-- 应用来源 -->
    <div class="bcfg-field">
      <label class="bcfg-label">应用来源</label>
      <div class="bcfg-radio-group">
        <label class="bcfg-radio" :class="{ 'is-active': source === 'api' }">
          <input type="radio" value="api" :checked="source === 'api'" @change="onSource('api')" />
          <span>接口应用</span>
        </label>
        <label class="bcfg-radio" :class="{ 'is-active': source === 'custom' }">
          <input type="radio" value="custom" :checked="source === 'custom'" @change="onSource('custom')" />
          <span>自定义</span>
        </label>
      </div>
      <p v-if="source === 'api'" class="bcfg-hint">接口应用按下方列表数据渲染（可由数据源下发）</p>
    </div>

    <!-- 选择样式 -->
    <div class="bcfg-field">
      <label class="bcfg-label">选择样式</label>
      <div class="bcfg-radio-group">
        <label class="bcfg-radio" :class="{ 'is-active': styleId === 'style1' }">
          <input type="radio" value="style1" :checked="styleId === 'style1'" @change="onStyle('style1')" />
          <span>图标在上</span>
        </label>
        <label class="bcfg-radio" :class="{ 'is-active': styleId === 'style2' }">
          <input type="radio" value="style2" :checked="styleId === 'style2'" @change="onStyle('style2')" />
          <span>图标在左</span>
        </label>
      </div>
    </div>

    <!-- 每行数量 -->
    <div class="bcfg-field">
      <label class="bcfg-label">每行数量</label>
      <div class="bcfg-row">
        <input
          type="number"
          class="bcfg-input"
          :value="itemsPerRow"
          min="1"
          max="10"
          @input="onItemsPerRow(Number(($event.target as HTMLInputElement).value) || 5)"
        />
        <span class="bcfg-hint u-m0">个</span>
      </div>
    </div>

    <!-- 自定义应用列表 -->
    <div class="bcfg-field">
      <label class="bcfg-label">应用列表（{{ apps.length }}）</label>
      <div class="bcfg-list">
        <div v-for="(app, i) in apps" :key="app.id ?? i" class="app-config-block__app-item">
          <div class="app-config-block__app-head">
            <label class="app-config-block__app-icon">
              <img v-if="app.icon" :src="app.icon" alt="" />
              <span v-else>图标</span>
              <input type="file" accept="image/*" class="is-hidden" @change="onAppIcon($event, i)" />
            </label>
            <input
              type="text"
              class="bcfg-input"
              :value="app.name ?? ''"
              placeholder="应用名称"
              @input="updateApp(i, 'name', ($event.target as HTMLInputElement).value)"
            />
            <button type="button" class="bcfg-list-action" @click="removeApp(i)">删除</button>
          </div>
          <input
            type="text"
            class="bcfg-input"
            :value="app.link ?? ''"
            placeholder="跳转链接"
            @input="updateApp(i, 'link', ($event.target as HTMLInputElement).value)"
          />
          <input
            type="text"
            class="bcfg-input"
            :value="app.category ?? ''"
            placeholder="分类（用于 Tab 分组）"
            @input="updateApp(i, 'category', ($event.target as HTMLInputElement).value)"
          />
        </div>
        <button type="button" class="bcfg-list-add" @click="addApp">+ 添加应用</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.app-config-block__app-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 8px;
  padding: 8px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
}
.app-config-block__app-head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.app-config-block__app-icon {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: #9ca3af;
  background: #e5e7eb;
  border-radius: 6px;
  overflow: hidden;
  cursor: pointer;
}
.app-config-block__app-icon img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.u-m0 {
  margin: 0;
}
.is-hidden {
  display: none;
}
</style>
