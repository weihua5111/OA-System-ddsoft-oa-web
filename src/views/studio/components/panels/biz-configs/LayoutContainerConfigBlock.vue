<!--
  2026-10-06 chenweihua
  LayoutContainerConfigBlock — 布局容器组件设置块
  对齐 design/editor LayoutContainerConfig.vue 核心配置项：
    菜单位置(顶/左) / 选择菜单 / 品牌区(Logo+标题+字号) / 指示条样式与颜色 /
    顶栏对齐 / 可见菜单数 / 默认选中 / 手风琴 / 触发方式
  用 studio 原生控件极简实现；字段平铺写入 config.navMenu / config.menuLayout
-->
<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import type { BusinessComponentConfig } from '../../../types/business';
import LayoutRegionBgEditorBlock, { type LayoutRegionBg } from './LayoutRegionBgEditorBlock.vue';

type NavLike = {
  menuLayout?: 'left' | 'top';
  menuId?: string;
  navMenu?: {
    showBrand?: boolean;
    brandLogoUrl?: string;
    brandTitle?: string;
    brandTitleFontSize?: number;
    showUserAvatar?: boolean;
    indicatorStyle?: 'none' | 'line' | 'dot' | 'bar';
    indicatorColor?: string;
    topMenuAlign?: 'left' | 'center';
    visibleCount?: number;
    defaultActive?: string;
    uniqueOpened?: boolean;
    menuTrigger?: 'hover' | 'click';
  };
  headerBackground?: LayoutRegionBg;
  asideBackground?: LayoutRegionBg;
  mainBackground?: LayoutRegionBg;
  footerBackground?: LayoutRegionBg;
};

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

const cfg = () => props.config as unknown as NavLike;
const nav = () => cfg().navMenu ?? {};

const menuLayout = ref(cfg().menuLayout ?? 'left');
const menuId = ref(cfg().menuId ?? '');
const showBrand = ref(nav().showBrand ?? true);
const brandLogoUrl = ref(nav().brandLogoUrl ?? '');
const brandTitle = ref(nav().brandTitle ?? '');
const brandTitleFontSize = ref(nav().brandTitleFontSize ?? 16);
const showUserAvatar = ref(nav().showUserAvatar ?? false);
const indicatorStyle = ref(nav().indicatorStyle ?? 'line');
const indicatorColor = ref(nav().indicatorColor ?? '#409eff');
const topMenuAlign = ref(nav().topMenuAlign ?? 'left');
const visibleCount = ref(nav().visibleCount ?? 0);
const defaultActive = ref(nav().defaultActive ?? '');
const uniqueOpened = ref(nav().uniqueOpened ?? true);
const menuTrigger = ref<'hover' | 'click'>(nav().menuTrigger ?? 'hover');

const defaultBg = (): LayoutRegionBg => ({ type: 'none' });
const headerBackground = ref<LayoutRegionBg>(cfg().headerBackground ?? defaultBg());
const asideBackground = ref<LayoutRegionBg>(cfg().asideBackground ?? defaultBg());
const mainBackground = ref<LayoutRegionBg>(cfg().mainBackground ?? defaultBg());
const footerBackground = ref<LayoutRegionBg>(cfg().footerBackground ?? defaultBg());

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
  const n = val.navMenu ?? {};
  menuLayout.value = val.menuLayout ?? 'left';
  menuId.value = val.menuId ?? '';
  showBrand.value = n.showBrand ?? true;
  brandLogoUrl.value = n.brandLogoUrl ?? '';
  brandTitle.value = n.brandTitle ?? '';
  brandTitleFontSize.value = n.brandTitleFontSize ?? 16;
  showUserAvatar.value = n.showUserAvatar ?? false;
  indicatorStyle.value = n.indicatorStyle ?? 'line';
  indicatorColor.value = n.indicatorColor ?? '#409eff';
  topMenuAlign.value = n.topMenuAlign ?? 'left';
  visibleCount.value = n.visibleCount ?? 0;
  defaultActive.value = n.defaultActive ?? '';
  uniqueOpened.value = n.uniqueOpened ?? true;
  menuTrigger.value = n.menuTrigger ?? 'hover';
  headerBackground.value = val.headerBackground ?? defaultBg();
  asideBackground.value = val.asideBackground ?? defaultBg();
  mainBackground.value = val.mainBackground ?? defaultBg();
  footerBackground.value = val.footerBackground ?? defaultBg();
});

/** 提交导航菜单 patch（合并 navMenu 子对象，避免全量覆盖丢失字段） */
function commitNav(patch: Record<string, unknown>) {
  const base = cfg().navMenu ?? {};
  emit('commit', {
    navMenu: {
      ...base,
      ...patch
    }
  } as Partial<BusinessComponentConfig>);
}

async function onLogoUpload(e: Event) {
  const files = (e.target as HTMLInputElement).files;
  if (!files || files.length === 0) return;
  try {
    const { uploadDesignAsset } = await import('@/views/design/api/file');
    const url = await uploadDesignAsset(files[0]);
    brandLogoUrl.value = url;
    commitNav({ brandLogoUrl: url });
  } catch {
    // 上传失败静默
  } finally {
    (e.target as HTMLInputElement).value = '';
  }
}

/** 指示条样式选项（按布局取值） */
const indicatorOptions = computed(() => {
  const list = [
    { value: 'none', label: '无' },
    { value: 'line', label: '线条' },
    { value: 'dot', label: '圆点' },
    { value: 'bar', label: '横条' }
  ];
  return menuLayout.value === 'left' ? list.filter(o => o.value !== 'line') : list;
});
</script>

<template>
  <div class="layout-container-config-block">
    <!-- 菜单位置 -->
    <div class="bcfg-field">
      <label class="bcfg-label">菜单位置</label>
      <div class="bcfg-radio-group">
        <label class="bcfg-radio" :class="{ 'is-active': menuLayout === 'left' }">
          <input
            type="radio"
            value="left"
            :checked="menuLayout === 'left'"
            @change="
              menuLayout = 'left';
              emit('commit', { menuLayout: 'left' } as Partial<BusinessComponentConfig>);
            "
          />
          <span>左侧</span>
        </label>
        <label class="bcfg-radio" :class="{ 'is-active': menuLayout === 'top' }">
          <input
            type="radio"
            value="top"
            :checked="menuLayout === 'top'"
            @change="
              menuLayout = 'top';
              emit('commit', { menuLayout: 'top' } as Partial<BusinessComponentConfig>);
            "
          />
          <span>顶部</span>
        </label>
      </div>
    </div>

    <!-- 选择菜单 -->
    <div class="bcfg-field">
      <label class="bcfg-label">选择菜单</label>
      <select
        class="bcfg-select"
        :value="menuId"
        @change="
          menuId = ($event.target as HTMLSelectElement).value;
          emit('commit', { menuId } as Partial<BusinessComponentConfig>);
        "
      >
        <option value="">-- 请选择菜单 --</option>
        <option v-for="m in menuTypeList" :key="m.id" :value="m.id">{{ m.name }}</option>
      </select>
    </div>

    <!-- 品牌区 -->
    <div class="bcfg-field">
      <label class="bcfg-check">
        <input
          type="checkbox"
          :checked="showBrand"
          @change="
            showBrand = ($event.target as HTMLInputElement).checked;
            commitNav({ showBrand });
          "
        />
        <span>显示品牌区</span>
      </label>
      <template v-if="showBrand">
        <label class="layout-config-block__logo-upload">
          <input type="file" accept="image/*" class="is-hidden" @change="onLogoUpload($event)" />
          <span>{{ brandLogoUrl ? '更换 Logo' : '上传 Logo' }}</span>
        </label>
        <input
          type="text"
          class="bcfg-input"
          :value="brandTitle"
          placeholder="品牌标题"
          @input="
            brandTitle = ($event.target as HTMLInputElement).value;
            commitNav({ brandTitle });
          "
        />
        <div class="bcfg-row u-mt8">
          <span class="bcfg-label u-m0 u-noshrink">标题字号</span>
          <input
            type="number"
            class="bcfg-input"
            :value="brandTitleFontSize"
            min="12"
            max="32"
            @input="
              brandTitleFontSize = Number(($event.target as HTMLInputElement).value) || 16;
              commitNav({ brandTitleFontSize });
            "
          />
        </div>
      </template>
    </div>

    <!-- 指示条 -->
    <div class="bcfg-field">
      <label class="bcfg-label">指示条样式</label>
      <select
        class="bcfg-select"
        :value="indicatorStyle"
        @change="
          indicatorStyle = ($event.target as HTMLSelectElement).value as any;
          commitNav({ indicatorStyle });
        "
      >
        <option v-for="o in indicatorOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
      </select>
      <template v-if="indicatorStyle !== 'none'">
        <div class="bcfg-row u-mt8">
          <span class="bcfg-label u-m0 u-noshrink">指示条颜色</span>
          <div class="bcfg-color">
            <input
              type="color"
              :value="indicatorColor"
              @input="
                indicatorColor = ($event.target as HTMLInputElement).value;
                commitNav({ indicatorColor });
              "
            />
            <span class="bcfg-color-value">{{ indicatorColor }}</span>
          </div>
        </div>
      </template>
    </div>

    <!-- 顶栏对齐（仅顶部布局） -->
    <div v-if="menuLayout === 'top'" class="bcfg-field">
      <label class="bcfg-label">顶栏菜单对齐</label>
      <div class="bcfg-radio-group">
        <label class="bcfg-radio" :class="{ 'is-active': topMenuAlign === 'left' }">
          <input
            type="radio"
            value="left"
            :checked="topMenuAlign === 'left'"
            @change="
              topMenuAlign = 'left';
              commitNav({ topMenuAlign: 'left' });
            "
          />
          <span>居左</span>
        </label>
        <label class="bcfg-radio" :class="{ 'is-active': topMenuAlign === 'center' }">
          <input
            type="radio"
            value="center"
            :checked="topMenuAlign === 'center'"
            @change="
              topMenuAlign = 'center';
              commitNav({ topMenuAlign: 'center' });
            "
          />
          <span>居中</span>
        </label>
      </div>
    </div>

    <!-- 可见菜单数（0=全部） -->
    <div class="bcfg-field">
      <label class="bcfg-label">可见菜单数（0 表示全部）</label>
      <input
        type="number"
        class="bcfg-input"
        :value="visibleCount"
        min="0"
        max="20"
        @input="
          visibleCount = Number(($event.target as HTMLInputElement).value) || 0;
          commitNav({ visibleCount });
        "
      />
    </div>

    <!-- 默认选中菜单 -->
    <div class="bcfg-field">
      <label class="bcfg-label">默认选中菜单路径</label>
      <input
        type="text"
        class="bcfg-input"
        :value="defaultActive"
        placeholder="如 /home"
        @input="
          defaultActive = ($event.target as HTMLInputElement).value;
          commitNav({ defaultActive });
        "
      />
    </div>

    <!-- 手风琴 / 触发方式 -->
    <div class="bcfg-field">
      <div class="bcfg-row u-gap16">
        <label class="bcfg-check">
          <input
            type="checkbox"
            :checked="uniqueOpened"
            @change="
              uniqueOpened = ($event.target as HTMLInputElement).checked;
              commitNav({ uniqueOpened });
            "
          />
          <span>手风琴模式</span>
        </label>
        <label class="bcfg-check">
          <input
            type="checkbox"
            :checked="showUserAvatar"
            @change="
              showUserAvatar = ($event.target as HTMLInputElement).checked;
              commitNav({ showUserAvatar });
            "
          />
          <span>显示用户头像</span>
        </label>
      </div>
    </div>

    <!-- 触发方式 -->
    <div class="bcfg-field">
      <label class="bcfg-label">子菜单触发方式</label>
      <div class="bcfg-radio-group">
        <label class="bcfg-radio" :class="{ 'is-active': menuTrigger === 'hover' }">
          <input
            type="radio"
            value="hover"
            :checked="menuTrigger === 'hover'"
            @change="
              menuTrigger = 'hover';
              commitNav({ menuTrigger: 'hover' });
            "
          />
          <span>悬停</span>
        </label>
        <label class="bcfg-radio" :class="{ 'is-active': menuTrigger === 'click' }">
          <input
            type="radio"
            value="click"
            :checked="menuTrigger === 'click'"
            @change="
              menuTrigger = 'click';
              commitNav({ menuTrigger: 'click' });
            "
          />
          <span>点击</span>
        </label>
      </div>
    </div>

    <!-- 区域背景（对齐 design/LayoutRegionBgConfig） -->
    <div class="bcfg-field">
      <div class="bcfg-section-title">区域背景</div>
      <div class="lc-bg-pair">
        <div v-if="menuLayout === 'top'" class="lc-bg-block">
          <div class="lc-bg-label">顶栏</div>
          <LayoutRegionBgEditorBlock
            :model-value="headerBackground"
            @update:model-value="
              v => {
                headerBackground = v;
                emit('commit', { headerBackground: v });
              }
            "
          />
        </div>
        <div v-if="menuLayout === 'left'" class="lc-bg-block">
          <div class="lc-bg-label">侧栏</div>
          <LayoutRegionBgEditorBlock
            :model-value="asideBackground"
            @update:model-value="
              v => {
                asideBackground = v;
                emit('commit', { asideBackground: v });
              }
            "
          />
        </div>
        <div class="lc-bg-block">
          <div class="lc-bg-label">主区</div>
          <LayoutRegionBgEditorBlock
            :model-value="mainBackground"
            @update:model-value="
              v => {
                mainBackground = v;
                emit('commit', { mainBackground: v });
              }
            "
          />
        </div>
        <div class="lc-bg-block">
          <div class="lc-bg-label">底栏</div>
          <LayoutRegionBgEditorBlock
            :model-value="footerBackground"
            @update:model-value="
              v => {
                footerBackground = v;
                emit('commit', { footerBackground: v });
              }
            "
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.layout-config-block__logo-upload {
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
.lc-bg-pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.lc-bg-block {
  padding: 10px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
}
.lc-bg-label {
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 500;
  color: #4b5563;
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
.u-gap16 {
  gap: 16px;
}
.is-hidden {
  display: none;
}
</style>
