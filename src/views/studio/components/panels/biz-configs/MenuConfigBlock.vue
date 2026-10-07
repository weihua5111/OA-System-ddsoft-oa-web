<!--
  2026-10-06 chenweihua
  MenuConfigBlock — 菜单组件设置块
  对齐 design/editor MenuConfig.vue 核心配置项：
    选择菜单(后端菜单树) / 显示搜索 / 启用用户头像 / 菜单布局(顶部横/左侧纵) / 显示Logo(上传+文字+颜色)
  用 studio 原生控件极简实现；菜单来源复用 fetchGetMenuTypeList，与 BizSpecificPanel 一致
-->
<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import type { BusinessComponentConfig } from '../../../types/business';
import MenuLevelStyleEditorBlock, { type MenuLevelStyle } from './MenuLevelStyleEditorBlock.vue';

type MenuLike = {
  menuId?: string;
  showSearch?: boolean;
  showAvatar?: boolean;
  mode?: 'top' | 'left';
  showLogo?: boolean;
  logoText?: string;
  logoTextColor?: string;
  level1Style?: MenuLevelStyle;
  level2Style?: MenuLevelStyle;
  level3Style?: MenuLevelStyle;
};

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

const cfg = () => props.config as unknown as MenuLike;

const menuId = ref(cfg().menuId ?? '');
const showSearch = ref(cfg().showSearch ?? false);
const showAvatar = ref(cfg().showAvatar ?? false);
const mode = ref(cfg().mode ?? 'left');
const showLogo = ref(cfg().showLogo ?? false);
const logoText = ref(cfg().logoText ?? '');
const logoTextColor = ref(cfg().logoTextColor ?? '#ffffff');

const defaultLevelStyle = (): MenuLevelStyle => ({
  defaultBackground: { mode: 'default' },
  defaultTextStyle: { mode: 'default' },
  selectedBackground: { mode: 'default' },
  selectedTextStyle: { mode: 'default' },
  indicatorColor: ''
});

const level1Style = ref<MenuLevelStyle>(cfg().level1Style ?? defaultLevelStyle());
const level2Style = ref<MenuLevelStyle>(cfg().level2Style ?? defaultLevelStyle());
const level3Style = ref<MenuLevelStyle>(cfg().level3Style ?? defaultLevelStyle());

const menuTypeList = ref<{ id: string; name: string }[]>([]);

onMounted(async () => {
  try {
    const res = await fetchGetMenuTypeList();
    const list = Array.isArray(res) ? res : ((res as any)?.data ?? []);
    menuTypeList.value = list
      .map((item: any) => ({
        id: String(item.id ?? item.idStr ?? ''),
        name: String(item.name ?? item.menuName ?? '')
      }))
      .filter((m: any) => m.id && m.name);
  } catch {
    menuTypeList.value = [];
  }
});

watch(cfg, val => {
  menuId.value = val.menuId ?? '';
  showSearch.value = val.showSearch ?? false;
  showAvatar.value = val.showAvatar ?? false;
  mode.value = val.mode ?? 'left';
  showLogo.value = val.showLogo ?? false;
  logoText.value = val.logoText ?? '';
  logoTextColor.value = val.logoTextColor ?? '#ffffff';
  level1Style.value = val.level1Style ?? defaultLevelStyle();
  level2Style.value = val.level2Style ?? defaultLevelStyle();
  level3Style.value = val.level3Style ?? defaultLevelStyle();
});

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

function onMenuId(val: string) {
  menuId.value = val;
  commit({ menuId: val });
}

async function onLogoUpload(e: Event) {
  const files = (e.target as HTMLInputElement).files;
  if (!files || files.length === 0) return;
  try {
    const { uploadDesignAsset } = await import('@/views/design/api/file');
    const url = await uploadDesignAsset(files[0]);
    commit({ logoUrl: url });
  } catch {
    // 上传失败静默
  } finally {
    (e.target as HTMLInputElement).value = '';
  }
}
</script>

<template>
  <div class="menu-config-block">
    <!-- 选择菜单 -->
    <div class="bcfg-field">
      <label class="bcfg-label">选择菜单</label>
      <select class="bcfg-select" :value="menuId" @change="onMenuId(($event.target as HTMLSelectElement).value)">
        <option value="">-- 请选择菜单 --</option>
        <option v-for="m in menuTypeList" :key="m.id" :value="m.id">{{ m.name }}</option>
      </select>
    </div>

    <!-- 菜单布局 -->
    <div class="bcfg-field">
      <label class="bcfg-label">菜单布局</label>
      <div class="bcfg-radio-group">
        <label class="bcfg-radio" :class="{ 'is-active': mode === 'top' }">
          <input type="radio" value="top" :checked="mode === 'top'" @change="commit({ mode: 'top' })" />
          <span>顶部横向</span>
        </label>
        <label class="bcfg-radio" :class="{ 'is-active': mode === 'left' }">
          <input type="radio" value="left" :checked="mode === 'left'" @change="commit({ mode: 'left' })" />
          <span>左侧纵向</span>
        </label>
      </div>
    </div>

    <!-- 显示搜索 / 用户头像 -->
    <div class="bcfg-field">
      <div class="bcfg-row u-gap16">
        <label class="bcfg-check">
          <input
            type="checkbox"
            :checked="showSearch"
            @change="
              showSearch = ($event.target as HTMLInputElement).checked;
              commit({ showSearch });
            "
          />
          <span>显示搜索</span>
        </label>
        <label class="bcfg-check">
          <input
            type="checkbox"
            :checked="showAvatar"
            @change="
              showAvatar = ($event.target as HTMLInputElement).checked;
              commit({ showAvatar });
            "
          />
          <span>启用用户头像</span>
        </label>
      </div>
    </div>

    <!-- 显示 Logo -->
    <div class="bcfg-field">
      <label class="bcfg-check">
        <input
          type="checkbox"
          :checked="showLogo"
          @change="
            showLogo = ($event.target as HTMLInputElement).checked;
            commit({ showLogo });
          "
        />
        <span>显示 Logo</span>
      </label>
      <template v-if="showLogo">
        <label class="menu-config-block__logo-upload">
          <input type="file" accept="image/*" class="is-hidden" @change="onLogoUpload($event)" />
          <span>上传 Logo</span>
        </label>
        <input
          type="text"
          class="bcfg-input"
          :value="logoText"
          placeholder="Logo 文字"
          @input="
            logoText = ($event.target as HTMLInputElement).value;
            commit({ logoText });
          "
        />
        <div class="bcfg-row u-mt8">
          <span class="bcfg-label u-m0 u-noshrink">文字颜色</span>
          <div class="bcfg-color">
            <input
              type="color"
              :value="logoTextColor"
              @input="
                logoTextColor = ($event.target as HTMLInputElement).value;
                commit({ logoTextColor });
              "
            />
            <span class="bcfg-color-value">{{ logoTextColor }}</span>
          </div>
        </div>
      </template>
    </div>

    <!-- 分级菜单样式（对齐 design/MenuLevelStyleConfig） -->
    <div class="bcfg-field">
      <div class="bcfg-section-title">分级菜单样式</div>
      <details class="mc-level-details">
        <summary class="mc-level-summary">一级菜单样式</summary>
        <MenuLevelStyleEditorBlock
          :model-value="level1Style"
          @update:model-value="
            v => {
              level1Style = v;
              commit({ level1Style: v });
            }
          "
        />
      </details>
      <details class="mc-level-details">
        <summary class="mc-level-summary">二级菜单样式</summary>
        <MenuLevelStyleEditorBlock
          :model-value="level2Style"
          @update:model-value="
            v => {
              level2Style = v;
              commit({ level2Style: v });
            }
          "
        />
      </details>
      <details class="mc-level-details">
        <summary class="mc-level-summary">三级菜单样式</summary>
        <MenuLevelStyleEditorBlock
          :model-value="level3Style"
          @update:model-value="
            v => {
              level3Style = v;
              commit({ level3Style: v });
            }
          "
        />
      </details>
    </div>
  </div>
</template>

<style scoped>
.menu-config-block__logo-upload {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  margin: 8px 0 0;
  font-size: 12px;
  color: #2563eb;
  background: #eff6ff;
  border: 1px dashed #93c5fd;
  border-radius: 4px;
  cursor: pointer;
}

.bcfg-section-title {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
}

.mc-level-details {
  margin-bottom: 8px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
}
.mc-level-summary {
  padding: 8px 10px;
  font-size: 12px;
  font-weight: 500;
  color: #4b5563;
  background: #f9fafb;
  cursor: pointer;
  user-select: none;
}
.mc-level-details > :not(summary) {
  padding: 10px;
}
.u-gap16 {
  gap: 16px;
}
.u-mt8 {
  margin-top: 8px;
}
.u-m0 {
  margin: 0;
}
.u-noshrink {
  flex-shrink: 0;
}
.is-hidden {
  display: none;
}
</style>
