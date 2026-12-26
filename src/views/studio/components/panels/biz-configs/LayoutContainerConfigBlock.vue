<!--
  20261008-chenweihua
  LayoutContainerConfigBlock — 布局容器组件设置块（对齐 design/editor LayoutContainerConfig.vue 全功能）
  面板结构：菜单与主区 / 区域背景 / 主区边距 / 区域高度 / 底栏内容 + 「菜单设置」二级弹窗
  数据模型对齐 design：菜单设置全部平铺保存在 config.navMenu（渲染契约字段不变）
  布局：20261009 对齐旧版两列 form-grid 网格（label 左 96px），开关换 NSwitch 对齐 ElSwitch 观感
  控件：naive-ui（NRadioGroup/NRadio/NSwitch/NColorPicker/NInput/NInputNumber/NSelect/NButton/NModal）。
-->
<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { NButton, NColorPicker, NInput, NInputNumber, NModal, NRadio, NRadioGroup, NSelect, NSwitch } from 'naive-ui';
import { fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import type { BusinessComponentConfig } from '../../../types/business';
import LayoutRegionBgEditorBlock, { type LayoutRegionBg } from './LayoutRegionBgEditorBlock.vue';
import './config-block.css';

type NavKeys =
  | 'mode'
  | 'collapse'
  | 'backgroundColor'
  | 'textColor'
  | 'activeTextColor'
  | 'activeBackgroundColor'
  | 'hoverTextColor'
  | 'hoverBackgroundColor'
  | 'fontSize'
  | 'fontWeight'
  | 'iconSize'
  | 'borderRadius'
  | 'showIndicator'
  | 'indicatorStyle'
  | 'indicatorColor'
  | 'popupBackgroundColor'
  | 'itemHeight'
  | 'itemGap'
  | 'uniqueOpened'
  | 'menuTrigger'
  | 'collapseTransition'
  | 'router'
  | 'defaultActive'
  | 'visibleCount'
  | 'moreIconUrl'
  | 'moreStyle'
  | 'showBrand'
  | 'brandLogoUrl'
  | 'brandTitle'
  | 'brandTitleColor'
  | 'brandTitleFontSize'
  | 'showUserAvatar'
  | 'topMenuAlign';

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

/** 20261007-chenweihua-design/editor NavMenu 默认值（businessContainer.defaults.ts L141-179） */
const DEFAULT_NAV: Record<NavKeys, string | number | boolean> = {
  mode: 'horizontal',
  collapse: false,
  backgroundColor: 'transparent',
  textColor: '#303133',
  activeTextColor: '#409EFF',
  activeBackgroundColor: '#ecf5ff',
  hoverTextColor: '#409EFF',
  hoverBackgroundColor: '#f5f7fa',
  fontSize: 14,
  fontWeight: 400,
  iconSize: 16,
  borderRadius: 0,
  showIndicator: true,
  indicatorStyle: 'underline',
  indicatorColor: '#409EFF',
  popupBackgroundColor: '#ffffff',
  // 20261216-chenweihua：56 → 32，与【菜单】组件的默认行高统一（控件范围仍是 28~80）
  itemHeight: 32,
  itemGap: 0,
  uniqueOpened: false,
  menuTrigger: 'hover',
  collapseTransition: true,
  router: false,
  defaultActive: '',
  visibleCount: 0,
  moreIconUrl: '',
  moreStyle: 'normal',
  showBrand: false,
  brandLogoUrl: '',
  brandTitle: '',
  brandTitleColor: '#303133',
  brandTitleFontSize: 16,
  showUserAvatar: false,
  topMenuAlign: 'left'
};

/* 取数与默认值 */
const cfg = () => props.config as Record<string, any>;
const nav = () => (cfg().navMenu ?? {}) as Record<string, any>;

const pick = (v: unknown, d: string | number | boolean): string | number | boolean =>
  v === undefined || v === null || v === '' ? d : (v as string | number | boolean);

/** 20261007-chenweihua-菜单布局选择集（design businessContainer.config.ts L237-240） */
const indicatorOptions = computed(() => {
  const styles = menuLayout.value === 'top' ? ['underline'] : ['bar', 'line', 'dot', 'pill'];
  const labels: Record<string, string> = {
    bar: '粗条',
    line: '细线',
    dot: '圆点',
    pill: '圆角条',
    underline: '底边线'
  };
  return styles.map(value => ({ value, label: labels[value] }));
});

/** 20261007-chenweihua-指示条校正：不在当前布局可选集内回落到该布局默认 */
function resolveIndicator(layout: 'left' | 'top', cur?: string | null): string {
  const allowed = layout === 'top' ? ['underline'] : ['bar', 'line', 'dot', 'pill'];
  const fallback = layout === 'top' ? 'underline' : 'bar';
  const c = cur || '';
  if (c === 'none') return fallback;
  return allowed.includes(c) ? c : fallback;
}

/* 顶层字段 */
const menuLayout = ref<'left' | 'top'>(cfg().menuLayout === 'left' ? 'left' : 'top');
const menuId = ref(String(cfg().menuId ?? ''));
const menuName = ref(String(cfg().menuName ?? ''));
const mainOpenMode = ref<'auto' | 'iframe' | 'designPage'>(cfg().mainOpenMode || 'auto');
const showHeader = ref(cfg().showHeader !== false);
const headerHeight = ref(parseH(cfg().headerHeight, 60));
const showAside = ref(cfg().showAside !== false);
const asideWidth = ref(parseH(cfg().asideWidth, 200));
const showFooter = ref(cfg().showFooter !== false);
const footerHeight = ref(parseH(cfg().footerHeight, 60));
const direction = ref<'vertical' | 'horizontal'>(cfg().direction || 'vertical');
const footerText = ref(String(cfg().footerText ?? '版权所有'));
const footerUrl = ref(String(cfg().footerUrl ?? ''));
const mainBorderRadius = ref(toNum(cfg().mainBorderRadius, 0));
const mainPadding = ref({
  top: toNum(cfg().mainPadding?.top, 0),
  right: toNum(cfg().mainPadding?.right, 0),
  bottom: toNum(cfg().mainPadding?.bottom, 0),
  left: toNum(cfg().mainPadding?.left, 0),
  linked: cfg().mainPadding?.linked !== false
});

const defaultBg = (): LayoutRegionBg => ({ type: 'color', color: '#ffffff' });
const headerBackground = ref<LayoutRegionBg>(cfg().headerBackground ?? defaultBg());
const asideBackground = ref<LayoutRegionBg>(cfg().asideBackground ?? defaultBg());
const mainBackground = ref<LayoutRegionBg>(cfg().mainBackground ?? defaultBg());
const footerBackground = ref<LayoutRegionBg>(cfg().footerBackground ?? defaultBg());

/** 20261007-chenweihua-菜单设置：全部平铺 ref（对齐 design defaultLayoutNavMenuConfig） */
const navMenu = ref<Record<NavKeys, string | number | boolean>>({
  ...Object.fromEntries(Object.entries(DEFAULT_NAV).map(([k, d]) => [k, pick(nav()[k], d)]))
} as Record<NavKeys, string | number | boolean>);

/** 20261007-chenweihua-高度字符串 '60px' ↔ 数字 60 */
function parseH(raw: unknown, fallback: number): number {
  const n = Number.parseInt(String(raw ?? '').replace(/px/gi, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
function toNum(v: unknown, d: number): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : d;
}
/** NInputNumber 的 value 仅接受 number|null；navMenu 是宽松字典（string|number|boolean），绑定前精确收窄 */
function toNumberOrNull(v: string | number | boolean | null | undefined): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function pxH(n: number, fallback: number): string {
  const v = Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
  return `${v}px`;
}

const menuTypeList = ref<{ id: string; name: string }[]>([]);
const navDialogVisible = ref(false);

/* 提交 */
function commitNav(patch: Record<string, unknown>) {
  const base = cfg().navMenu ?? {};
  emit('commit', { navMenu: { ...base, ...patch } } as Partial<BusinessComponentConfig>);
}
function commitBg(
  field: 'headerBackground' | 'asideBackground' | 'mainBackground' | 'footerBackground',
  v: LayoutRegionBg
) {
  emit('commit', { [field]: v } as Partial<BusinessComponentConfig>);
}
/** 20261007-chenweihua-主区边距：联动时改一边同步四边 */
function setMainPad(side: 'top' | 'right' | 'bottom' | 'left' | 'all', value: number) {
  const n = Math.max(0, Math.min(120, Math.floor(value || 0)));
  const p = mainPadding.value;
  if (side === 'all' || p.linked) {
    p.top = n;
    p.right = n;
    p.bottom = n;
    p.left = n;
    emit('commit', { mainPadding: { ...p } } as Partial<BusinessComponentConfig>);
    return;
  }
  p[side] = n;
  emit('commit', { mainPadding: { ...p } } as Partial<BusinessComponentConfig>);
}

/* 联动逻辑（对齐 design onMenuLayoutChange / onShowIndicatorChange） */
function onMenuLayoutChange(layout: 'left' | 'top') {
  menuLayout.value = layout;
  const patch: Record<string, unknown> = { menuLayout: layout };
  if (layout === 'top') {
    navMenu.value.mode = 'horizontal';
    patch.navMenu = { ...nav(), mode: 'horizontal', collapse: false };
    showHeader.value = true;
    patch.showHeader = true;
    direction.value = 'vertical';
    patch.direction = 'vertical';
  } else {
    navMenu.value.mode = 'vertical';
    patch.navMenu = { ...nav(), mode: 'vertical' };
    showAside.value = true;
    patch.showAside = true;
    direction.value = 'horizontal';
    patch.direction = 'horizontal';
  }
  const style = resolveIndicator(layout, String(navMenu.value.indicatorStyle));
  navMenu.value.indicatorStyle = style;
  patch.navMenu = { ...(patch.navMenu as Record<string, unknown>), indicatorStyle: style };
  emit('commit', patch as Partial<BusinessComponentConfig>);
}

function onShowIndicatorChange() {
  if (navMenu.value.showIndicator) {
    navMenu.value.indicatorStyle = resolveIndicator(menuLayout.value, String(navMenu.value.indicatorStyle));
  }
  commitNav({ showIndicator: navMenu.value.showIndicator, indicatorStyle: navMenu.value.indicatorStyle });
}

function onMenuChange(id: string) {
  menuId.value = id;
  const hit = menuTypeList.value.find(m => m.id === id);
  menuName.value = hit?.name || '';
  emit('commit', { menuId: id, menuName: menuName.value } as Partial<BusinessComponentConfig>);
}

function resetNavMenu() {
  navMenu.value = { ...DEFAULT_NAV };
  navMenu.value.mode = menuLayout.value === 'left' ? 'vertical' : 'horizontal';
  navMenu.value.indicatorStyle = resolveIndicator(menuLayout.value, null);
  commitNav({ ...navMenu.value });
}

async function onUpload(e: Event, field: 'moreIconUrl' | 'brandLogoUrl') {
  const files = (e.target as HTMLInputElement).files;
  if (!files || files.length === 0) return;
  try {
    const { uploadDesignAsset } = await import('@/views/design/api/file');
    const url = await uploadDesignAsset(files[0]);
    if (url) {
      navMenu.value[field] = url;
      commitNav({ [field]: url });
    }
  } catch {
    // 上传失败静默，字段保持原值
  } finally {
    (e.target as HTMLInputElement).value = '';
  }
}

onMounted(async () => {
  try {
    const res = await fetchGetMenuTypeList();
    const data = Array.isArray(res)
      ? res
      : res && typeof res === 'object' && 'data' in res
        ? (res as Record<string, unknown>).data
        : [];
    const list = Array.isArray(data) ? data : [];
    menuTypeList.value = (list as Record<string, unknown>[])
      .map(item => ({
        // 20261216-chenweihua：雪花 Long 的 item.id 在 JSON.parse 时已丢精度，必须以 idStr 优先，
        // 否则存下的 menuId 查不到节点（与 optionSource.ts / MenuConfigBlock 口径统一）。
        id: String(item.idStr ?? item.id ?? ''),
        name: String(item.name ?? item.menuName ?? '')
      }))
      .filter(m => m.id && m.name);
  } catch {
    menuTypeList.value = [];
  }
});

let isSyncing = false;
watch(
  () => props.config,
  () => {
    if (isSyncing) return;
    isSyncing = true;
    syncAll();
    nextTick(() => {
      isSyncing = false;
    });
  },
  { deep: true }
);
function syncAll() {
  const c = cfg();
  const n = c.navMenu ?? {};
  menuLayout.value = c.menuLayout === 'left' ? 'left' : 'top';
  menuName.value = String(c.menuName ?? '');
  mainOpenMode.value = c.mainOpenMode || 'auto';
  showHeader.value = c.showHeader !== false;
  headerHeight.value = parseH(c.headerHeight, 60);
  showAside.value = c.showAside !== false;
  asideWidth.value = parseH(c.asideWidth, 200);
  showFooter.value = c.showFooter !== false;
  footerHeight.value = parseH(c.footerHeight, 60);
  direction.value = c.direction || 'vertical';
  footerText.value = String(c.footerText ?? '版权所有');
  footerUrl.value = String(c.footerUrl ?? '');
  mainBorderRadius.value = toNum(c.mainBorderRadius, 0);
  const p = c.mainPadding ?? {};
  mainPadding.value = {
    top: toNum(p.top, 0),
    right: toNum(p.right, 0),
    bottom: toNum(p.bottom, 0),
    left: toNum(p.left, 0),
    linked: p.linked !== false
  };
  headerBackground.value = c.headerBackground ?? defaultBg();
  asideBackground.value = c.asideBackground ?? defaultBg();
  mainBackground.value = c.mainBackground ?? defaultBg();
  footerBackground.value = c.footerBackground ?? defaultBg();
  (Object.keys(DEFAULT_NAV) as NavKeys[]).forEach(k => {
    navMenu.value[k] = pick(n[k], DEFAULT_NAV[k]);
  });
}
</script>

<template>
  <div class="title-config layout-container-config">
    <!-- 菜单与主区 -->
    <div class="section-title">菜单与主区</div>
    <div class="form-grid">
      <div class="field">
        <span class="label">绑定菜单</span>
        <NSelect
          :value="menuId"
          :options="menuTypeList.map(m => ({ label: m.name, value: m.id }))"
          clearable
          filterable
          placeholder="同菜单管理"
          class="ctrl"
          size="small"
          @update:value="v => onMenuChange(v ?? '')"
        />
      </div>
      <div class="field">
        <span class="label">菜单位置</span>
        <div class="ctrl-inline">
          <NRadioGroup
            :value="menuLayout"
            size="small"
            @update:value="v => onMenuLayoutChange(v === 'left' ? 'left' : 'top')"
          >
            <NRadio value="top">顶部</NRadio>
            <NRadio value="left">侧边</NRadio>
          </NRadioGroup>
          <NButton size="small" type="primary" @click="navDialogVisible = true">菜单设置</NButton>
        </div>
      </div>
      <div class="field span-2">
        <span class="label">打开方式</span>
        <NRadioGroup
          :value="mainOpenMode"
          class="radio-h"
          size="small"
          @update:value="
            v => {
              mainOpenMode = v as 'auto' | 'iframe' | 'designPage';
              emit('commit', { mainOpenMode: v });
            }
          "
        >
          <NRadio value="auto">自动(站内嵌入)</NRadio>
          <NRadio value="iframe">一律 iframe</NRadio>
          <NRadio value="designPage">一律设计页</NRadio>
        </NRadioGroup>
      </div>
    </div>

    <!-- 区域背景 -->
    <div class="section-title">区域背景</div>
    <div class="bg-pair">
      <div v-if="menuLayout === 'top'" class="bg-block">
        <div class="bg-block-title">顶栏</div>
        <LayoutRegionBgEditorBlock
          :model-value="headerBackground"
          @update:model-value="v => commitBg('headerBackground', v)"
        />
      </div>
      <div v-if="menuLayout === 'left'" class="bg-block">
        <div class="bg-block-title">侧栏</div>
        <LayoutRegionBgEditorBlock
          :model-value="asideBackground"
          @update:model-value="v => commitBg('asideBackground', v)"
        />
      </div>
      <div class="bg-block">
        <div class="bg-block-title">主区</div>
        <LayoutRegionBgEditorBlock
          :model-value="mainBackground"
          @update:model-value="v => commitBg('mainBackground', v)"
        />
      </div>
      <div v-if="showFooter" class="bg-block">
        <div class="bg-block-title">底栏</div>
        <LayoutRegionBgEditorBlock
          :model-value="footerBackground"
          @update:model-value="v => commitBg('footerBackground', v)"
        />
      </div>
    </div>

    <!-- 主区边距 -->
    <div class="section-title">主区边距</div>
    <div class="form-grid">
      <div class="field">
        <span class="label">统一边距</span>
        <NSwitch
          :value="mainPadding.linked"
          size="small"
          @update:value="
            v => {
              mainPadding.linked = v;
              if (mainPadding.linked) setMainPad('all', mainPadding.top);
              else emit('commit', { mainPadding: { ...mainPadding } } as Partial<BusinessComponentConfig>);
            }
          "
        />
      </div>
      <template v-if="mainPadding.linked">
        <div class="field">
          <span class="label">边距(px)</span>
          <NInputNumber
            :value="mainPadding.top"
            :min="0"
            :max="120"
            :step="1"
            size="small"
            class="ctrl"
            @update:value="v => setMainPad('all', v ?? 0)"
          />
        </div>
      </template>
      <template v-else>
        <div class="field">
          <span class="label">上</span>
          <NInputNumber
            :value="mainPadding.top"
            :min="0"
            :max="120"
            :step="1"
            size="small"
            class="ctrl"
            @update:value="v => setMainPad('top', v ?? 0)"
          />
        </div>
        <div class="field">
          <span class="label">下</span>
          <NInputNumber
            :value="mainPadding.bottom"
            :min="0"
            :max="120"
            :step="1"
            size="small"
            class="ctrl"
            @update:value="v => setMainPad('bottom', v ?? 0)"
          />
        </div>
        <div class="field">
          <span class="label">左</span>
          <NInputNumber
            :value="mainPadding.left"
            :min="0"
            :max="120"
            :step="1"
            size="small"
            class="ctrl"
            @update:value="v => setMainPad('left', v ?? 0)"
          />
        </div>
        <div class="field">
          <span class="label">右</span>
          <NInputNumber
            :value="mainPadding.right"
            :min="0"
            :max="120"
            :step="1"
            size="small"
            class="ctrl"
            @update:value="v => setMainPad('right', v ?? 0)"
          />
        </div>
      </template>
      <div class="field">
        <span class="label">圆角(px)</span>
        <NInputNumber
          :value="mainBorderRadius"
          :min="0"
          :max="48"
          :step="1"
          size="small"
          class="ctrl"
          @update:value="
            v => {
              mainBorderRadius = Math.max(0, Math.min(48, Math.floor(v || 0)));
              emit('commit', { mainBorderRadius } as Partial<BusinessComponentConfig>);
            }
          "
        />
      </div>
    </div>

    <!-- 区域高度 -->
    <div class="section-title">区域高度</div>
    <div class="form-grid">
      <template v-if="menuLayout === 'top'">
        <div class="field">
          <span class="label">显示顶栏</span>
          <NSwitch
            :value="showHeader"
            size="small"
            @update:value="
              v => {
                showHeader = v;
                emit('commit', { showHeader } as Partial<BusinessComponentConfig>);
              }
            "
          />
        </div>
        <div class="field">
          <span class="label">顶栏高度</span>
          <NInputNumber
            :value="headerHeight"
            :min="32"
            :max="200"
            :step="1"
            :disabled="!showHeader"
            size="small"
            class="ctrl"
            @update:value="
              v => {
                headerHeight = Math.max(32, Math.min(200, Math.floor(v || 60)));
                emit('commit', { headerHeight: pxH(headerHeight, 60) } as Partial<BusinessComponentConfig>);
              }
            "
          />
        </div>
      </template>
      <template v-else>
        <div class="field">
          <span class="label">显示侧栏</span>
          <NSwitch
            :value="showAside"
            size="small"
            @update:value="
              v => {
                showAside = v;
                emit('commit', { showAside } as Partial<BusinessComponentConfig>);
              }
            "
          />
        </div>
        <div class="field">
          <span class="label">侧栏宽度</span>
          <NInputNumber
            :value="asideWidth"
            :min="80"
            :max="480"
            :step="1"
            :disabled="!showAside"
            size="small"
            class="ctrl"
            @update:value="
              v => {
                asideWidth = Math.max(80, Math.min(480, Math.floor(v || 200)));
                emit('commit', { asideWidth: pxH(asideWidth, 200) } as Partial<BusinessComponentConfig>);
              }
            "
          />
        </div>
      </template>
      <div class="field">
        <span class="label">显示底栏</span>
        <NSwitch
          :value="showFooter"
          size="small"
          @update:value="
            v => {
              showFooter = v;
              emit('commit', { showFooter } as Partial<BusinessComponentConfig>);
            }
          "
        />
      </div>
      <div class="field">
        <span class="label">底栏高度</span>
        <NInputNumber
          :value="footerHeight"
          :min="24"
          :max="160"
          :step="1"
          :disabled="!showFooter"
          size="small"
          class="ctrl"
          @update:value="
            v => {
              footerHeight = Math.max(24, Math.min(160, Math.floor(v || 60)));
              emit('commit', { footerHeight: pxH(footerHeight, 60) } as Partial<BusinessComponentConfig>);
            }
          "
        />
      </div>
      <p class="help-tip span-2">主区高度不单独设置：容器高度 − 顶栏 − 底栏（侧栏布局再扣侧栏宽度后的剩余区域）。</p>
      <template v-if="menuLayout === 'top'">
        <div class="field span-2">
          <span class="label">排列方向</span>
          <NRadioGroup
            :value="direction"
            class="radio-h"
            size="small"
            @update:value="
              v => {
                direction = v as 'vertical' | 'horizontal';
                emit('commit', { direction: v });
              }
            "
          >
            <NRadio value="vertical">垂直</NRadio>
            <NRadio value="horizontal">水平</NRadio>
          </NRadioGroup>
        </div>
      </template>
      <p v-else class="help-tip span-2">侧栏模式下外层固定为水平排列，保证侧栏在左侧。</p>
    </div>

    <!-- 底栏内容 -->
    <div class="section-title">底栏内容</div>
    <div class="form-grid">
      <template v-if="showFooter">
        <div class="field">
          <span class="label">版本文字</span>
          <NInput
            :value="footerText"
            size="small"
            placeholder="版权 / 版本"
            class="ctrl"
            @update:value="
              v => {
                footerText = v;
                emit('commit', { footerText } as Partial<BusinessComponentConfig>);
              }
            "
          />
        </div>
        <div class="field">
          <span class="label">链接地址</span>
          <NInput
            :value="footerUrl"
            size="small"
            placeholder="点击新窗口打开"
            class="ctrl"
            @update:value="
              v => {
                footerUrl = v;
                emit('commit', { footerUrl } as Partial<BusinessComponentConfig>);
              }
            "
          />
        </div>
      </template>
      <p v-else class="help-tip span-2">开启「显示底栏」后可配置版本文字与链接。</p>
    </div>

    <!-- 菜单设置弹窗（NModal） -->
    <NModal v-model:show="navDialogVisible" preset="card" title="菜单设置" style="width: 760px; max-width: 92vw">
      <div class="lc-dialog__bd">
        <p class="dialog-tip">
          官方说明：
          <a href="https://element.eleme.cn/#/zh-CN/component/menu" target="_blank" rel="noopener noreferrer">
            Element 导航菜单
          </a>
        </p>

        <div class="section-title span-2">基础配置</div>
        <div class="form-grid">
          <div class="field">
            <span class="label">菜单模式</span>
            <NRadioGroup
              :value="navMenu.mode"
              class="radio-h"
              size="small"
              @update:value="
                v => {
                  navMenu.mode = v;
                  commitNav({ mode: v });
                }
              "
            >
              <NRadio value="horizontal">水平</NRadio>
              <NRadio value="vertical">垂直</NRadio>
            </NRadioGroup>
          </div>
          <div class="field">
            <span class="label">折叠收起</span>
            <NSwitch
              :value="navMenu.collapse === true"
              :disabled="navMenu.mode !== 'vertical'"
              size="small"
              @update:value="
                v => {
                  navMenu.collapse = v;
                  commitNav({ collapse: v });
                }
              "
            />
          </div>
          <div class="field">
            <span class="label">菜单背景</span>
            <div class="ctrl-inline">
              <NColorPicker
                :value="String(navMenu.backgroundColor)"
                size="small"
                @update:value="
                  v => {
                    if (v) {
                      navMenu.backgroundColor = v;
                      commitNav({ backgroundColor: v });
                    }
                  }
                "
              />
              <NInput
                :value="String(navMenu.backgroundColor)"
                size="small"
                placeholder="transparent"
                class="color-text"
                @update:value="
                  v => {
                    navMenu.backgroundColor = v;
                    commitNav({ backgroundColor: v });
                  }
                "
              />
            </div>
          </div>
          <div class="field">
            <span class="label">弹出层背景</span>
            <div class="ctrl-inline">
              <NColorPicker
                :value="String(navMenu.popupBackgroundColor)"
                size="small"
                @update:value="
                  v => {
                    if (v) {
                      navMenu.popupBackgroundColor = v;
                      commitNav({ popupBackgroundColor: v });
                    }
                  }
                "
              />
              <NInput
                :value="String(navMenu.popupBackgroundColor)"
                size="small"
                class="color-text"
                @update:value="
                  v => {
                    navMenu.popupBackgroundColor = v;
                    commitNav({ popupBackgroundColor: v });
                  }
                "
              />
            </div>
          </div>
          <div class="field span-2">
            <span class="hint">默认透明以露出顶栏/侧栏区域背景；设实色则只盖在菜单条上</span>
          </div>
          <div class="field">
            <span class="label">默认文字颜色</span>
            <div class="ctrl-inline">
              <NColorPicker
                :value="String(navMenu.textColor)"
                size="small"
                @update:value="
                  v => {
                    if (v) {
                      navMenu.textColor = v;
                      commitNav({ textColor: v });
                    }
                  }
                "
              />
              <NInput
                :value="String(navMenu.textColor)"
                size="small"
                class="color-text"
                @update:value="
                  v => {
                    navMenu.textColor = v;
                    commitNav({ textColor: v });
                  }
                "
              />
            </div>
          </div>
          <div class="field">
            <span class="label">选中文字颜色</span>
            <div class="ctrl-inline">
              <NColorPicker
                :value="String(navMenu.activeTextColor)"
                size="small"
                @update:value="
                  v => {
                    if (v) {
                      navMenu.activeTextColor = v;
                      commitNav({ activeTextColor: v });
                    }
                  }
                "
              />
              <NInput
                :value="String(navMenu.activeTextColor)"
                size="small"
                class="color-text"
                @update:value="
                  v => {
                    navMenu.activeTextColor = v;
                    commitNav({ activeTextColor: v });
                  }
                "
              />
            </div>
          </div>
          <div class="field">
            <span class="label">选中项背景</span>
            <div class="ctrl-inline">
              <NColorPicker
                :value="String(navMenu.activeBackgroundColor)"
                size="small"
                @update:value="
                  v => {
                    if (v) {
                      navMenu.activeBackgroundColor = v;
                      commitNav({ activeBackgroundColor: v });
                    }
                  }
                "
              />
              <NInput
                :value="String(navMenu.activeBackgroundColor)"
                size="small"
                class="color-text"
                @update:value="
                  v => {
                    navMenu.activeBackgroundColor = v;
                    commitNav({ activeBackgroundColor: v });
                  }
                "
              />
            </div>
          </div>
          <div class="field">
            <span class="label">悬停文字颜色</span>
            <div class="ctrl-inline">
              <NColorPicker
                :value="String(navMenu.hoverTextColor)"
                size="small"
                @update:value="
                  v => {
                    if (v) {
                      navMenu.hoverTextColor = v;
                      commitNav({ hoverTextColor: v });
                    }
                  }
                "
              />
              <NInput
                :value="String(navMenu.hoverTextColor)"
                size="small"
                class="color-text"
                @update:value="
                  v => {
                    navMenu.hoverTextColor = v;
                    commitNav({ hoverTextColor: v });
                  }
                "
              />
            </div>
          </div>
          <div class="field">
            <span class="label">悬停背景</span>
            <div class="ctrl-inline">
              <NColorPicker
                :value="String(navMenu.hoverBackgroundColor)"
                size="small"
                @update:value="
                  v => {
                    if (v) {
                      navMenu.hoverBackgroundColor = v;
                      commitNav({ hoverBackgroundColor: v });
                    }
                  }
                "
              />
              <NInput
                :value="String(navMenu.hoverBackgroundColor)"
                size="small"
                class="color-text"
                @update:value="
                  v => {
                    navMenu.hoverBackgroundColor = v;
                    commitNav({ hoverBackgroundColor: v });
                  }
                "
              />
            </div>
          </div>
          <div class="field">
            <span class="label">字号</span>
            <NInputNumber
              :value="toNumberOrNull(navMenu.fontSize)"
              :min="12"
              :max="24"
              :step="1"
              size="small"
              class="ctrl"
              @update:value="
                v => {
                  navMenu.fontSize = Math.max(12, Math.min(24, Math.floor(v || 14)));
                  commitNav({ fontSize: navMenu.fontSize });
                }
              "
            />
          </div>
          <div class="field">
            <span class="label">字重</span>
            <NSelect
              :value="String(navMenu.fontWeight)"
              :options="[
                { label: '常规(400)', value: '400' },
                { label: '中等(500)', value: '500' },
                { label: '半粗(600)', value: '600' },
                { label: '加粗(700)', value: '700' }
              ]"
              size="small"
              class="ctrl"
              @update:value="
                v => {
                  navMenu.fontWeight = Number(v);
                  commitNav({ fontWeight: Number(v) });
                }
              "
            />
          </div>
          <div class="field">
            <span class="label">图标大小</span>
            <NInputNumber
              :value="toNumberOrNull(navMenu.iconSize)"
              :min="12"
              :max="32"
              :step="1"
              size="small"
              class="ctrl"
              @update:value="
                v => {
                  navMenu.iconSize = Math.max(12, Math.min(32, Math.floor(v || 16)));
                  commitNav({ iconSize: navMenu.iconSize });
                }
              "
            />
          </div>
          <div class="field">
            <span class="label">圆角</span>
            <NInputNumber
              :value="toNumberOrNull(navMenu.borderRadius)"
              :min="0"
              :max="24"
              :step="1"
              size="small"
              class="ctrl"
              @update:value="
                v => {
                  navMenu.borderRadius = Math.max(0, Math.min(24, Math.floor(v || 0)));
                  commitNav({ borderRadius: navMenu.borderRadius });
                }
              "
            />
          </div>
          <div class="field">
            <span class="label">显示指示条</span>
            <NSwitch
              :value="navMenu.showIndicator === true"
              size="small"
              @update:value="
                v => {
                  navMenu.showIndicator = v;
                  onShowIndicatorChange();
                }
              "
            />
          </div>
          <template v-if="navMenu.showIndicator">
            <div class="field">
              <span class="label">指示条样式</span>
              <NSelect
                :value="String(navMenu.indicatorStyle)"
                :options="indicatorOptions"
                size="small"
                class="ctrl"
                @update:value="
                  v => {
                    navMenu.indicatorStyle = v;
                    commitNav({ indicatorStyle: v });
                  }
                "
              />
            </div>
            <div class="field">
              <span class="label">指示条颜色</span>
              <div class="ctrl-inline">
                <NColorPicker
                  :value="String(navMenu.indicatorColor)"
                  size="small"
                  @update:value="
                    v => {
                      if (v) {
                        navMenu.indicatorColor = v;
                        commitNav({ indicatorColor: v });
                      }
                    }
                  "
                />
                <NInput
                  :value="String(navMenu.indicatorColor)"
                  size="small"
                  class="color-text"
                  @update:value="
                    v => {
                      navMenu.indicatorColor = v;
                      commitNav({ indicatorColor: v });
                    }
                  "
                />
              </div>
            </div>
          </template>
          <div class="field">
            <span class="label">菜单项高度</span>
            <NInputNumber
              :value="toNumberOrNull(navMenu.itemHeight)"
              :min="28"
              :max="80"
              :step="2"
              size="small"
              class="ctrl"
              @update:value="
                v => {
                  navMenu.itemHeight = Math.max(28, Math.min(80, Math.floor(v || 32)));
                  commitNav({ itemHeight: navMenu.itemHeight });
                }
              "
            />
          </div>
          <div class="field">
            <span class="label">项间距</span>
            <NInputNumber
              :value="toNumberOrNull(navMenu.itemGap)"
              :min="0"
              :max="24"
              :step="1"
              size="small"
              class="ctrl"
              @update:value="
                v => {
                  navMenu.itemGap = Math.max(0, Math.min(24, Math.floor(v || 0)));
                  commitNav({ itemGap: navMenu.itemGap });
                }
              "
            />
          </div>
          <div class="field">
            <span class="label">只展开一项</span>
            <NSwitch
              :value="navMenu.uniqueOpened === true"
              size="small"
              @update:value="
                v => {
                  navMenu.uniqueOpened = v;
                  commitNav({ uniqueOpened: v });
                }
              "
            />
          </div>
          <div class="field">
            <span class="label">子菜单触发</span>
            <NRadioGroup
              :value="navMenu.menuTrigger"
              class="radio-h"
              size="small"
              @update:value="
                v => {
                  navMenu.menuTrigger = v;
                  commitNav({ menuTrigger: v });
                }
              "
            >
              <NRadio value="hover">悬停</NRadio>
              <NRadio value="click">点击</NRadio>
            </NRadioGroup>
          </div>
          <div class="field">
            <span class="label">折叠动画</span>
            <NSwitch
              :value="navMenu.collapseTransition === true"
              size="small"
              @update:value="
                v => {
                  navMenu.collapseTransition = v;
                  commitNav({ collapseTransition: v });
                }
              "
            />
          </div>
          <div class="field">
            <span class="label">路由模式</span>
            <NSwitch
              :value="navMenu.router === true"
              size="small"
              @update:value="
                v => {
                  navMenu.router = v;
                  commitNav({ router: v });
                }
              "
            />
          </div>
          <div class="field span-2">
            <span class="label">默认选中</span>
            <NInput
              :value="String(navMenu.defaultActive)"
              size="small"
              placeholder="菜单项编号，空则自动选中第一项"
              class="ctrl"
              @update:value="
                v => {
                  navMenu.defaultActive = v;
                  commitNav({ defaultActive: v });
                }
              "
            />
          </div>
        </div>

        <div class="section-title span-2">显示数量与更多</div>
        <div class="form-grid">
          <div class="field">
            <span class="label">默认显示 N 项</span>
            <NInputNumber
              :value="toNumberOrNull(navMenu.visibleCount)"
              :min="0"
              :max="99"
              :step="1"
              size="small"
              class="ctrl"
              @update:value="
                v => {
                  navMenu.visibleCount = Math.max(0, Math.min(99, Math.floor(v || 0)));
                  commitNav({ visibleCount: navMenu.visibleCount });
                }
              "
            />
          </div>
          <div class="field">
            <span class="label">说明</span>
            <span class="hint">0=全部显示；>0 时仅前 N 个一级项，其余进「更多」（紧跟第 N 项后）</span>
          </div>
          <div v-if="menuLayout === 'top'" class="field">
            <span class="label">菜单位置</span>
            <NRadioGroup
              :value="navMenu.topMenuAlign"
              class="radio-h"
              size="small"
              @update:value="
                v => {
                  navMenu.topMenuAlign = v;
                  commitNav({ topMenuAlign: v });
                }
              "
            >
              <NRadio value="left">居左</NRadio>
              <NRadio value="center">居中</NRadio>
            </NRadioGroup>
          </div>
          <div class="field">
            <span class="label">更多样式</span>
            <NRadioGroup
              :value="navMenu.moreStyle"
              class="radio-h"
              size="small"
              @update:value="
                v => {
                  navMenu.moreStyle = v;
                  commitNav({ moreStyle: v });
                }
              "
            >
              <NRadio value="normal">常规</NRadio>
              <NRadio value="app">应用</NRadio>
            </NRadioGroup>
          </div>
          <div class="field">
            <span class="label">更多图标</span>
            <div class="ctrl-inline">
              <img v-if="navMenu.moreIconUrl" class="thumb" :src="String(navMenu.moreIconUrl)" alt="" />
              <label class="lc-upload-btn">
                <input type="file" accept="image/*" class="hidden-input" @change="onUpload($event, 'moreIconUrl')" />
                {{ navMenu.moreIconUrl ? '更换' : '上传' }}
              </label>
              <NButton
                v-if="navMenu.moreIconUrl"
                size="small"
                text
                type="error"
                @click="
                  navMenu.moreIconUrl = '';
                  commitNav({ moreIconUrl: '' });
                "
              >
                清除
              </NButton>
            </div>
          </div>
        </div>

        <div class="section-title span-2">菜单前 Logo / 系统名称</div>
        <div class="form-grid">
          <div class="field">
            <span class="label">显示品牌</span>
            <NSwitch
              :value="navMenu.showBrand === true"
              size="small"
              @update:value="
                v => {
                  navMenu.showBrand = v;
                  commitNav({ showBrand: v });
                }
              "
            />
          </div>
          <div class="field">
            <span class="label">显示用户头像</span>
            <NSwitch
              :value="navMenu.showUserAvatar === true"
              size="small"
              @update:value="
                v => {
                  navMenu.showUserAvatar = v;
                  commitNav({ showUserAvatar: v });
                }
              "
            />
          </div>
          <div class="field">
            <span class="label">系统名称</span>
            <NInput
              :value="String(navMenu.brandTitle)"
              size="small"
              placeholder="如：钉瓜瓜"
              class="ctrl"
              @update:value="
                v => {
                  navMenu.brandTitle = v;
                  commitNav({ brandTitle: v });
                }
              "
            />
          </div>
          <div class="field">
            <span class="label">名称颜色</span>
            <div class="ctrl-inline">
              <NColorPicker
                :value="String(navMenu.brandTitleColor)"
                size="small"
                @update:value="
                  v => {
                    if (v) {
                      navMenu.brandTitleColor = v;
                      commitNav({ brandTitleColor: v });
                    }
                  }
                "
              />
              <NInput
                :value="String(navMenu.brandTitleColor)"
                size="small"
                class="color-text"
                @update:value="
                  v => {
                    navMenu.brandTitleColor = v;
                    commitNav({ brandTitleColor: v });
                  }
                "
              />
            </div>
          </div>
          <div class="field">
            <span class="label">名称字号</span>
            <NInputNumber
              :value="toNumberOrNull(navMenu.brandTitleFontSize)"
              :min="12"
              :max="36"
              :step="1"
              size="small"
              class="ctrl"
              @update:value="
                v => {
                  navMenu.brandTitleFontSize = Math.max(12, Math.min(36, Math.floor(v || 16)));
                  commitNav({ brandTitleFontSize: navMenu.brandTitleFontSize });
                }
              "
            />
          </div>
          <div class="field span-2">
            <span class="label">Logo</span>
            <div class="ctrl-inline">
              <img v-if="navMenu.brandLogoUrl" class="thumb logo-thumb" :src="String(navMenu.brandLogoUrl)" alt="" />
              <label class="lc-upload-btn">
                <input type="file" accept="image/*" class="hidden-input" @change="onUpload($event, 'brandLogoUrl')" />
                {{ navMenu.brandLogoUrl ? '更换' : '上传' }}
              </label>
              <NButton
                v-if="navMenu.brandLogoUrl"
                size="small"
                text
                type="error"
                @click="
                  navMenu.brandLogoUrl = '';
                  commitNav({ brandLogoUrl: '' });
                "
              >
                清除
              </NButton>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="lc-dialog__ft">
          <NButton size="small" @click="resetNavMenu">恢复默认</NButton>
          <NButton size="small" type="primary" @click="navDialogVisible = false">完成</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
/* 对齐 design LayoutContainerConfig.vue 的两列网格 */
.layout-container-config {
  padding: 2px 0 8px;
  /* 根容器覆盖全局 .title-config 的两列网格：本组件是「区块标题 + 子网格(form-grid)」结构，
   * 根容器必须单列排布，两列网格由内部的 .form-grid 承担。2026-10-10 chenweihua */
  display: block;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin: 12px 0 8px;
}
.section-title:first-child {
  margin-top: 2px;
}

.form-grid,
.bg-pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 16px;
}

.field {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.span-2 {
  grid-column: 1 / -1;
}

.label {
  flex: 0 0 96px;
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  line-height: 28px;
  white-space: nowrap;
}

.ctrl {
  flex: 1;
  min-width: 0;
}

.ctrl-inline {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  flex-wrap: wrap;
}

.color-text {
  flex: 1;
  min-width: 72px;
}

.hint {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  line-height: 1.4;
}

.help-tip,
.dialog-tip {
  margin: 0;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  line-height: 1.5;
}
.help-tip a,
.dialog-tip a {
  color: #409eff;
}

.thumb {
  width: 28px;
  height: 28px;
  object-fit: contain;
  border-radius: 4px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.logo-thumb {
  width: auto;
  max-width: 80px;
  height: 28px;
}

.radio-h {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 4px 8px;
}

.bg-block {
  padding: 8px 10px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: var(--fill-2, rgb(247, 248, 250));
  min-width: 0;
}

.bg-block-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-2, rgb(102, 102, 102));
  margin-bottom: 6px;
}

.lc-upload-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 4px 12px;
  font-size: 12px;
  line-height: 20px;
  color: #374151;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #d1d5db;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
}
.lc-upload-btn:hover {
  border-color: #60a5fa;
  color: #2563eb;
}

.lc-dialog__bd {
  max-height: 60vh;
  overflow-y: auto;
  padding-right: 4px;
}
.lc-dialog__ft {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.hidden-input {
  display: none;
}
</style>
