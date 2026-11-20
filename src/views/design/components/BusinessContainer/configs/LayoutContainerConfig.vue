<script lang="ts" setup>
/**
 * 20260914-chenweihua-布局容器设置（一行两列；改完立刻刷画布，点保存才落库）
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import {
  LAYOUT_LEFT_INDICATOR_STYLES,
  LAYOUT_TOP_INDICATOR_STYLES,
  type LayoutContainerConfig,
  type LayoutNavIndicatorStyle,
  defaultLayoutContainerConfig,
  defaultLayoutNavMenuConfig,
  resolveLayoutIndicatorStyle
} from '@/views/design/types/businessContainer';
import { uploadDesignAsset } from '@/views/design/api/file';
import { mergeLayoutRegionBackground } from '@/views/design/utils/layoutBackground';
import LayoutRegionBgConfig from './LayoutRegionBgConfig.vue';

const props = defineProps<{
  modelValue: LayoutContainerConfig;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: LayoutContainerConfig): void;
}>();

function mergeLocal(val?: Partial<LayoutContainerConfig> | null): LayoutContainerConfig {
  const src = val || {};
  const d = defaultLayoutContainerConfig;
  const menuLayout = (src.menuLayout || d.menuLayout) === 'left' ? 'left' : 'top';
  const navMerged = { ...d.navMenu, ...(src.navMenu || {}) };
  // 20260914-chenweihua-旧数据指示条不在当前布局可选集时校正
  navMerged.indicatorStyle = resolveLayoutIndicatorStyle(menuLayout, navMerged.indicatorStyle);
  // 旧数据无 showIndicator：style=none → 关，否则开
  if (typeof (src.navMenu as any)?.showIndicator !== 'boolean') {
    const rawStyle = String((src.navMenu as any)?.indicatorStyle || '');
    navMerged.showIndicator = rawStyle !== 'none';
  } else {
    navMerged.showIndicator = Boolean(navMerged.showIndicator);
  }
  // 20260914-chenweihua-N 空/非法 → 0（全部显示）
  const vc = Number(navMerged.visibleCount);
  navMerged.visibleCount = Number.isFinite(vc) && vc > 0 ? Math.floor(vc) : 0;
  if (navMerged.moreStyle !== 'app') navMerged.moreStyle = 'normal';
  const bfs = Number(navMerged.brandTitleFontSize);
  navMerged.brandTitleFontSize = Number.isFinite(bfs) && bfs > 0 ? Math.floor(bfs) : d.navMenu.brandTitleFontSize;
  if (!navMerged.brandTitleColor) navMerged.brandTitleColor = d.navMenu.brandTitleColor;
  if (navMerged.topMenuAlign !== 'center') navMerged.topMenuAlign = 'left';
  const padSrc = src.mainPadding || {};
  const padBase = d.mainPadding;
  const mainPadding = {
    top: coercePad(padSrc.top ?? padBase.top),
    right: coercePad(padSrc.right ?? padBase.right),
    bottom: coercePad(padSrc.bottom ?? padBase.bottom),
    left: coercePad(padSrc.left ?? padBase.left),
    linked: padSrc.linked !== false
  };
  const br = Number(src.mainBorderRadius);
  const mainBorderRadius = Number.isFinite(br) && br > 0 ? Math.floor(br) : 0;
  return {
    ...d,
    ...src,
    menuLayout,
    navMenu: navMerged,
    headerBackground: mergeLayoutRegionBackground(d.headerBackground, src.headerBackground),
    asideBackground: mergeLayoutRegionBackground(d.asideBackground, src.asideBackground),
    mainBackground: mergeLayoutRegionBackground(d.mainBackground, src.mainBackground),
    footerBackground: mergeLayoutRegionBackground(d.footerBackground, src.footerBackground),
    mainPadding,
    mainBorderRadius,
    // 20260914-chenweihua-高度归一化为 px 字符串，非法回默认
    headerHeight: formatHeightPx(parseHeightPx(src.headerHeight ?? d.headerHeight, 60), 60),
    footerHeight: formatHeightPx(parseHeightPx(src.footerHeight ?? d.footerHeight, 60), 60),
    asideWidth: formatHeightPx(parseHeightPx(src.asideWidth ?? d.asideWidth, 200), 200)
  };
}

function coercePad(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** 20260914-chenweihua-高度字符串 ↔ 数字 px（默认 60） */
function parseHeightPx(raw: unknown, fallback = 60): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.floor(raw);
  const n = Number.parseInt(String(raw ?? '').replace(/px/gi, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function formatHeightPx(n: number, fallback = 60): string {
  const v = Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
  return `${v}px`;
}

const headerHeightPx = computed({
  get: () => parseHeightPx(local.headerHeight, 60),
  set: (v: number) => {
    local.headerHeight = formatHeightPx(v, 60);
  }
});

const footerHeightPx = computed({
  get: () => parseHeightPx(local.footerHeight, 60),
  set: (v: number) => {
    local.footerHeight = formatHeightPx(v, 60);
  }
});

const asideWidthPx = computed({
  get: () => parseHeightPx(local.asideWidth, 200),
  set: (v: number) => {
    local.asideWidth = formatHeightPx(v, 200);
  }
});

const onHeaderHeightChange = (v: number | undefined) => {
  headerHeightPx.value = parseHeightPx(v, 60);
  emitUpdate();
};

const onFooterHeightChange = (v: number | undefined) => {
  footerHeightPx.value = parseHeightPx(v, 60);
  emitUpdate();
};

const onAsideWidthChange = (v: number | undefined) => {
  asideWidthPx.value = parseHeightPx(v, 200);
  emitUpdate();
};

const local = reactive<LayoutContainerConfig>(mergeLocal(props.modelValue));

const menuTypeList = ref<{ id: string; name: string }[]>([]);
const menuLoading = ref(false);
const navDialogVisible = ref(false);

/** 20260914-chenweihua-设置改动立刻上抛刷画布（含文本/取色拖动） */
let emitTimer: ReturnType<typeof setTimeout> | null = null;

const flushEmitUpdate = () => {
  if (emitTimer) {
    clearTimeout(emitTimer);
    emitTimer = null;
  }
  emit('update:modelValue', mergeLocal(local));
};

/** 所有控件立刻上抛 */
const emitUpdate = () => {
  flushEmitUpdate();
};

/** 兼容旧名：同样立刻上抛 */
const emitUpdateDebounced = () => {
  flushEmitUpdate();
};

/** 20260914-chenweihua-取色拖动中实时刷画布（防抖） */
const onNavColorActive = (key: keyof typeof local.navMenu, color: string | null) => {
  if (!color) return;
  (local.navMenu as any)[key] = color;
  emitUpdateDebounced();
};

const onMenuChange = (id: string) => {
  const hit = menuTypeList.value.find(m => m.id === id);
  local.menuName = hit?.name || '';
  emitUpdate();
};

const onMenuLayoutChange = () => {
  if (local.menuLayout === 'top') {
    local.navMenu.mode = 'horizontal';
    local.showHeader = true;
    local.navMenu.collapse = false;
    local.direction = 'vertical';
  } else {
    local.navMenu.mode = 'vertical';
    local.showAside = true;
    local.direction = 'horizontal';
  }
  // 20260914-chenweihua-切布局时校正指示条到该布局可选集
  local.navMenu.indicatorStyle = resolveLayoutIndicatorStyle(local.menuLayout, local.navMenu.indicatorStyle);
  emitUpdate();
};

const resetNavMenu = () => {
  Object.assign(local.navMenu, {
    ...defaultLayoutNavMenuConfig,
    mode: local.menuLayout === 'left' ? 'vertical' : 'horizontal',
    indicatorStyle: resolveLayoutIndicatorStyle(local.menuLayout, null)
  });
  emitUpdate();
};

const moreIconInputRef = ref<HTMLInputElement | null>(null);
const brandLogoInputRef = ref<HTMLInputElement | null>(null);
const uploadBusy = ref(false);

async function uploadToField(file: File | undefined, field: 'moreIconUrl' | 'brandLogoUrl') {
  if (!file) return;
  uploadBusy.value = true;
  try {
    const url = await uploadDesignAsset(file);
    if (url) {
      local.navMenu[field] = url;
      emitUpdate();
      ElMessage.success('上传成功');
    }
  } catch (e) {
    console.error(e);
    ElMessage.error('上传失败');
  } finally {
    uploadBusy.value = false;
  }
}

/** 20260914-chenweihua-主区边距：联动时改一边同步四边 */
function setMainPad(side: 'top' | 'right' | 'bottom' | 'left' | 'all', value: number | undefined) {
  const n = coercePad(value);
  if (side === 'all' || local.mainPadding.linked) {
    local.mainPadding.top = n;
    local.mainPadding.right = n;
    local.mainPadding.bottom = n;
    local.mainPadding.left = n;
  } else {
    local.mainPadding[side] = n;
  }
  emitUpdate();
}

function onMainPadLinkedChange() {
  if (local.mainPadding.linked) {
    setMainPad('all', local.mainPadding.top);
  } else {
    emitUpdate();
  }
}

/** 20260914-chenweihua-指示条样式（开关开启后才选；不含「无」） */
const indicatorOptions = computed(() => {
  const styles = local.menuLayout === 'left' ? LAYOUT_LEFT_INDICATOR_STYLES : LAYOUT_TOP_INDICATOR_STYLES;
  const labels: Record<LayoutNavIndicatorStyle, string> = {
    none: '无',
    bar: '粗条',
    line: '细线',
    dot: '圆点',
    pill: '圆角条',
    underline: '底边线'
  };
  return styles.map(value => ({ value, label: labels[value] }));
});

const onShowIndicatorChange = () => {
  if (local.navMenu.showIndicator) {
    local.navMenu.indicatorStyle = resolveLayoutIndicatorStyle(local.menuLayout, local.navMenu.indicatorStyle);
  }
  emitUpdate();
};

const loadMenuTypeList = async () => {
  menuLoading.value = true;
  try {
    const res: any = await fetchGetMenuTypeList();
    const list = res?.data || [];
    menuTypeList.value = (Array.isArray(list) ? list : [])
      .map((item: any) => ({
        id: String(item.idStr || item.id || ''),
        name: item.name || ''
      }))
      .filter((m: { id: string }) => m.id);
  } catch (err) {
    console.error('布局容器加载菜单列表失败', err);
  } finally {
    menuLoading.value = false;
  }
};

watch(
  () => props.modelValue,
  val => {
    if (!val) return;
    Object.assign(local, mergeLocal(val));
  },
  { deep: true }
);

onMounted(() => {
  loadMenuTypeList();
});

// 20260914-chenweihua-关面板前冲掉未发出的防抖，避免最后一次输入丢失
onBeforeUnmount(() => {
  if (emitTimer) flushEmitUpdate();
});
</script>

<template>
  <div class="layout-container-config">
    <div class="section-title">菜单与主区</div>
    <div class="form-grid">
      <div class="field">
        <span class="label">绑定菜单</span>
        <ElSelect
          v-model="local.menuId"
          filterable
          clearable
          placeholder="同菜单管理"
          :loading="menuLoading"
          class="ctrl"
          @change="onMenuChange"
        >
          <ElOption v-for="m in menuTypeList" :key="m.id" :label="m.name" :value="m.id" />
        </ElSelect>
      </div>
      <div class="field">
        <span class="label">菜单位置</span>
        <div class="ctrl-inline">
          <ElRadioGroup v-model="local.menuLayout" @change="onMenuLayoutChange">
            <ElRadio value="top">顶部</ElRadio>
            <ElRadio value="left">侧边</ElRadio>
          </ElRadioGroup>
          <ElButton type="primary" size="small" @click="navDialogVisible = true">菜单设置</ElButton>
        </div>
      </div>
      <div class="field span-2">
        <span class="label">打开方式</span>
        <ElRadioGroup v-model="local.mainOpenMode" class="radio-h" @change="emitUpdate">
          <ElRadio value="auto">自动(站内嵌入)</ElRadio>
          <ElRadio value="iframe">一律 iframe</ElRadio>
          <ElRadio value="designPage">一律设计页</ElRadio>
        </ElRadioGroup>
      </div>
    </div>

    <div class="section-title">区域背景</div>
    <div class="bg-pair">
      <div v-if="local.menuLayout === 'top'" class="bg-block">
        <div class="bg-block-title">顶栏</div>
        <LayoutRegionBgConfig
          :model-value="local.headerBackground"
          @update:model-value="
            v => {
              local.headerBackground = v;
              emitUpdate();
            }
          "
        />
      </div>
      <div v-if="local.menuLayout === 'left'" class="bg-block">
        <div class="bg-block-title">侧栏</div>
        <LayoutRegionBgConfig
          :model-value="local.asideBackground"
          @update:model-value="
            v => {
              local.asideBackground = v;
              emitUpdate();
            }
          "
        />
      </div>
      <div class="bg-block">
        <div class="bg-block-title">主区</div>
        <LayoutRegionBgConfig
          :model-value="local.mainBackground"
          @update:model-value="
            v => {
              local.mainBackground = v;
              emitUpdate();
            }
          "
        />
      </div>
      <div v-if="local.showFooter" class="bg-block">
        <div class="bg-block-title">底栏</div>
        <LayoutRegionBgConfig
          :model-value="local.footerBackground"
          @update:model-value="
            v => {
              local.footerBackground = v;
              emitUpdate();
            }
          "
        />
      </div>
    </div>

    <div class="section-title">主区边距</div>
    <div class="form-grid">
      <div class="field">
        <span class="label">统一边距</span>
        <ElSwitch v-model="local.mainPadding.linked" @change="onMainPadLinkedChange" />
      </div>
      <div v-if="local.mainPadding.linked" class="field">
        <span class="label">边距(px)</span>
        <ElInputNumber
          :model-value="local.mainPadding.top"
          :min="0"
          :max="120"
          :step="1"
          controls-position="right"
          class="ctrl"
          @change="(v: number | undefined) => setMainPad('all', v)"
        />
      </div>
      <template v-else>
        <div class="field">
          <span class="label">上</span>
          <ElInputNumber
            :model-value="local.mainPadding.top"
            :min="0"
            :max="120"
            controls-position="right"
            class="ctrl"
            @change="(v: number | undefined) => setMainPad('top', v)"
          />
        </div>
        <div class="field">
          <span class="label">下</span>
          <ElInputNumber
            :model-value="local.mainPadding.bottom"
            :min="0"
            :max="120"
            controls-position="right"
            class="ctrl"
            @change="(v: number | undefined) => setMainPad('bottom', v)"
          />
        </div>
        <div class="field">
          <span class="label">左</span>
          <ElInputNumber
            :model-value="local.mainPadding.left"
            :min="0"
            :max="120"
            controls-position="right"
            class="ctrl"
            @change="(v: number | undefined) => setMainPad('left', v)"
          />
        </div>
        <div class="field">
          <span class="label">右</span>
          <ElInputNumber
            :model-value="local.mainPadding.right"
            :min="0"
            :max="120"
            controls-position="right"
            class="ctrl"
            @change="(v: number | undefined) => setMainPad('right', v)"
          />
        </div>
      </template>
      <div class="field">
        <span class="label">圆角(px)</span>
        <ElInputNumber
          v-model="local.mainBorderRadius"
          :min="0"
          :max="48"
          :step="1"
          controls-position="right"
          class="ctrl"
          @change="emitUpdate"
        />
      </div>
    </div>

    <div class="section-title">区域高度</div>
    <div class="form-grid">
      <template v-if="local.menuLayout === 'top'">
        <div class="field">
          <span class="label">显示顶栏</span>
          <ElSwitch v-model="local.showHeader" @change="emitUpdate" />
        </div>
        <div class="field">
          <span class="label">顶栏高度</span>
          <ElInputNumber
            :model-value="headerHeightPx"
            :min="32"
            :max="200"
            :step="1"
            :disabled="!local.showHeader"
            controls-position="right"
            class="ctrl"
            @change="onHeaderHeightChange"
            @input="onHeaderHeightChange"
          />
        </div>
      </template>
      <template v-else>
        <div class="field">
          <span class="label">显示侧栏</span>
          <ElSwitch v-model="local.showAside" @change="emitUpdate" />
        </div>
        <div class="field">
          <span class="label">侧栏宽度</span>
          <ElInputNumber
            :model-value="asideWidthPx"
            :min="80"
            :max="480"
            :step="1"
            :disabled="!local.showAside"
            controls-position="right"
            class="ctrl"
            @change="onAsideWidthChange"
            @input="onAsideWidthChange"
          />
        </div>
      </template>
      <div class="field">
        <span class="label">显示底栏</span>
        <ElSwitch v-model="local.showFooter" @change="emitUpdate" />
      </div>
      <div class="field">
        <span class="label">底栏高度</span>
        <ElInputNumber
          :model-value="footerHeightPx"
          :min="24"
          :max="160"
          :step="1"
          :disabled="!local.showFooter"
          controls-position="right"
          class="ctrl"
          @change="onFooterHeightChange"
          @input="onFooterHeightChange"
        />
      </div>
      <p class="help-tip span-2">主区高度不单独设置：容器高度 − 顶栏 − 底栏（侧栏布局再扣侧栏宽度后的剩余区域）。</p>
      <template v-if="local.menuLayout === 'top'">
        <div class="field span-2">
          <span class="label">排列方向</span>
          <ElRadioGroup v-model="local.direction" class="radio-h" @change="emitUpdate">
            <ElRadio value="vertical">垂直</ElRadio>
            <ElRadio value="horizontal">水平</ElRadio>
          </ElRadioGroup>
        </div>
      </template>
      <p v-else class="help-tip span-2">侧栏模式下外层固定为水平排列，保证侧栏在左侧。</p>
    </div>

    <div class="section-title">底栏内容</div>
    <div class="form-grid">
      <div v-if="local.showFooter" class="field">
        <span class="label">版本文字</span>
        <ElInput v-model="local.footerText" placeholder="版权 / 版本" class="ctrl" @input="emitUpdateDebounced" />
      </div>
      <div v-if="local.showFooter" class="field">
        <span class="label">链接地址</span>
        <ElInput v-model="local.footerUrl" placeholder="点击新窗口打开" class="ctrl" @input="emitUpdateDebounced" />
      </div>
      <p v-if="!local.showFooter" class="help-tip span-2">开启「显示底栏」后可配置版本文字与链接。</p>
    </div>

    <ElDialog v-model="navDialogVisible" title="菜单设置" width="760px" append-to-body destroy-on-close>
      <p class="dialog-tip">
        官方说明：
        <a href="https://element.eleme.cn/#/zh-CN/component/menu" target="_blank" rel="noopener noreferrer">
          Element 导航菜单
        </a>
      </p>
      <div class="form-grid">
        <div class="field">
          <span class="label">菜单模式</span>
          <ElRadioGroup v-model="local.navMenu.mode" class="radio-h" @change="emitUpdate">
            <ElRadio value="horizontal">水平</ElRadio>
            <ElRadio value="vertical">垂直</ElRadio>
          </ElRadioGroup>
        </div>
        <div class="field">
          <span class="label">折叠收起</span>
          <ElSwitch
            v-model="local.navMenu.collapse"
            :disabled="local.navMenu.mode !== 'vertical'"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">菜单背景</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.navMenu.backgroundColor"
              @change="emitUpdate"
              @active-change="(c: string | null) => onNavColorActive('backgroundColor', c)"
            />
            <ElInput
              v-model="local.navMenu.backgroundColor"
              class="color-text"
              placeholder="transparent"
              @input="emitUpdateDebounced"
            />
          </div>
        </div>
        <div class="field span-2">
          <span class="hint">默认透明以露出顶栏/侧栏区域背景；设实色则只盖在菜单条上</span>
        </div>
        <div class="field">
          <span class="label">弹出层背景</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.navMenu.popupBackgroundColor"
              @change="emitUpdate"
              @active-change="(c: string | null) => onNavColorActive('popupBackgroundColor', c)"
            />
            <ElInput v-model="local.navMenu.popupBackgroundColor" class="color-text" @input="emitUpdateDebounced" />
          </div>
        </div>
        <div class="field">
          <span class="label">默认文字颜色</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.navMenu.textColor"
              @change="emitUpdate"
              @active-change="(c: string | null) => onNavColorActive('textColor', c)"
            />
            <ElInput v-model="local.navMenu.textColor" class="color-text" @input="emitUpdateDebounced" />
          </div>
        </div>
        <div class="field">
          <span class="label">选中文字颜色</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.navMenu.activeTextColor"
              @change="emitUpdate"
              @active-change="(c: string | null) => onNavColorActive('activeTextColor', c)"
            />
            <ElInput v-model="local.navMenu.activeTextColor" class="color-text" @input="emitUpdateDebounced" />
          </div>
        </div>
        <div class="field">
          <span class="label">选中项背景</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.navMenu.activeBackgroundColor"
              @change="emitUpdate"
              @active-change="(c: string | null) => onNavColorActive('activeBackgroundColor', c)"
            />
            <ElInput v-model="local.navMenu.activeBackgroundColor" class="color-text" @input="emitUpdateDebounced" />
          </div>
        </div>
        <div class="field">
          <span class="label">悬停文字颜色</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.navMenu.hoverTextColor"
              @change="emitUpdate"
              @active-change="(c: string | null) => onNavColorActive('hoverTextColor', c)"
            />
            <ElInput v-model="local.navMenu.hoverTextColor" class="color-text" @input="emitUpdateDebounced" />
          </div>
        </div>
        <div class="field">
          <span class="label">悬停背景</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.navMenu.hoverBackgroundColor"
              @change="emitUpdate"
              @active-change="(c: string | null) => onNavColorActive('hoverBackgroundColor', c)"
            />
            <ElInput v-model="local.navMenu.hoverBackgroundColor" class="color-text" @input="emitUpdateDebounced" />
          </div>
        </div>
        <div class="field">
          <span class="label">字号</span>
          <ElInputNumber
            v-model="local.navMenu.fontSize"
            :min="12"
            :max="24"
            :step="1"
            controls-position="right"
            class="ctrl"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">字重</span>
          <ElSelect v-model="local.navMenu.fontWeight" class="ctrl" @change="emitUpdate">
            <ElOption label="常规(400)" :value="400" />
            <ElOption label="中等(500)" :value="500" />
            <ElOption label="半粗(600)" :value="600" />
            <ElOption label="加粗(700)" :value="700" />
          </ElSelect>
        </div>
        <div class="field">
          <span class="label">图标大小</span>
          <ElInputNumber
            v-model="local.navMenu.iconSize"
            :min="12"
            :max="32"
            :step="1"
            controls-position="right"
            class="ctrl"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">圆角</span>
          <ElInputNumber
            v-model="local.navMenu.borderRadius"
            :min="0"
            :max="24"
            :step="1"
            controls-position="right"
            class="ctrl"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">显示指示条</span>
          <ElSwitch v-model="local.navMenu.showIndicator" @change="onShowIndicatorChange" />
        </div>
        <template v-if="local.navMenu.showIndicator">
          <div class="field">
            <span class="label">指示条样式</span>
            <ElSelect v-model="local.navMenu.indicatorStyle" class="ctrl" @change="emitUpdate">
              <ElOption v-for="opt in indicatorOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
            </ElSelect>
          </div>
          <div class="field">
            <span class="label">指示条颜色</span>
            <div class="ctrl-inline">
              <ElColorPicker
                v-model="local.navMenu.indicatorColor"
                @change="emitUpdate"
                @active-change="(c: string | null) => onNavColorActive('indicatorColor', c)"
              />
              <ElInput v-model="local.navMenu.indicatorColor" class="color-text" @input="emitUpdateDebounced" />
            </div>
          </div>
        </template>
        <div class="field">
          <span class="label">菜单项高度</span>
          <ElInputNumber
            v-model="local.navMenu.itemHeight"
            :min="28"
            :max="80"
            :step="2"
            controls-position="right"
            class="ctrl"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">项间距</span>
          <ElInputNumber
            v-model="local.navMenu.itemGap"
            :min="0"
            :max="24"
            :step="1"
            controls-position="right"
            class="ctrl"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">只展开一项</span>
          <ElSwitch v-model="local.navMenu.uniqueOpened" @change="emitUpdate" />
        </div>
        <div class="field">
          <span class="label">子菜单触发</span>
          <ElRadioGroup v-model="local.navMenu.menuTrigger" class="radio-h" @change="emitUpdate">
            <ElRadio value="hover">悬停</ElRadio>
            <ElRadio value="click">点击</ElRadio>
          </ElRadioGroup>
        </div>
        <div class="field">
          <span class="label">折叠动画</span>
          <ElSwitch v-model="local.navMenu.collapseTransition" @change="emitUpdate" />
        </div>
        <div class="field">
          <span class="label">路由模式</span>
          <ElSwitch v-model="local.navMenu.router" @change="emitUpdate" />
        </div>
        <div class="field span-2">
          <span class="label">默认选中</span>
          <ElInput
            v-model="local.navMenu.defaultActive"
            placeholder="菜单项编号，空则自动选中第一项"
            class="ctrl"
            @input="emitUpdateDebounced"
          />
        </div>

        <div class="section-title span-2">显示数量与更多</div>
        <div class="field">
          <span class="label">默认显示 N 项</span>
          <ElInputNumber
            v-model="local.navMenu.visibleCount"
            :min="0"
            :max="99"
            :step="1"
            controls-position="right"
            class="ctrl"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">说明</span>
          <span class="hint">0=全部显示；>0 时仅前 N 个一级项，其余进「更多」（紧跟第 N 项后）</span>
        </div>
        <div v-if="local.menuLayout === 'top'" class="field">
          <span class="label">菜单位置</span>
          <ElRadioGroup v-model="local.navMenu.topMenuAlign" class="radio-h" @change="emitUpdate">
            <ElRadio value="left">居左</ElRadio>
            <ElRadio value="center">居中</ElRadio>
          </ElRadioGroup>
        </div>
        <div class="field">
          <span class="label">更多样式</span>
          <ElRadioGroup v-model="local.navMenu.moreStyle" class="radio-h" @change="emitUpdate">
            <ElRadio value="normal">常规</ElRadio>
            <ElRadio value="app">应用</ElRadio>
          </ElRadioGroup>
        </div>
        <div class="field">
          <span class="label">更多图标</span>
          <div class="ctrl-inline">
            <img v-if="local.navMenu.moreIconUrl" class="thumb" :src="local.navMenu.moreIconUrl" alt="" />
            <ElButton size="small" :loading="uploadBusy" @click="moreIconInputRef?.click()">上传</ElButton>
            <ElButton
              v-if="local.navMenu.moreIconUrl"
              size="small"
              @click="
                local.navMenu.moreIconUrl = '';
                emitUpdate();
              "
            >
              清除
            </ElButton>
            <input
              ref="moreIconInputRef"
              type="file"
              accept="image/*"
              class="hidden-input"
              @change="
                e => {
                  const f = (e.target as HTMLInputElement).files?.[0];
                  (e.target as HTMLInputElement).value = '';
                  uploadToField(f, 'moreIconUrl');
                }
              "
            />
          </div>
        </div>

        <div class="section-title span-2">菜单前 Logo / 系统名称</div>
        <div class="field">
          <span class="label">显示品牌</span>
          <ElSwitch v-model="local.navMenu.showBrand" @change="emitUpdate" />
        </div>
        <div class="field">
          <span class="label">显示用户头像</span>
          <ElSwitch v-model="local.navMenu.showUserAvatar" @change="emitUpdate" />
        </div>
        <div class="field">
          <span class="label">系统名称</span>
          <ElInput
            v-model="local.navMenu.brandTitle"
            placeholder="如：钉瓜瓜"
            class="ctrl"
            @input="emitUpdateDebounced"
          />
        </div>
        <div class="field">
          <span class="label">名称颜色</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.navMenu.brandTitleColor"
              @change="emitUpdate"
              @active-change="(c: string | null) => onNavColorActive('brandTitleColor', c)"
            />
            <ElInput v-model="local.navMenu.brandTitleColor" class="color-text" @input="emitUpdateDebounced" />
          </div>
        </div>
        <div class="field">
          <span class="label">名称字号</span>
          <ElInputNumber
            v-model="local.navMenu.brandTitleFontSize"
            :min="12"
            :max="36"
            :step="1"
            controls-position="right"
            class="ctrl"
            @change="emitUpdate"
          />
        </div>
        <div class="field span-2">
          <span class="label">Logo</span>
          <div class="ctrl-inline">
            <img v-if="local.navMenu.brandLogoUrl" class="thumb logo-thumb" :src="local.navMenu.brandLogoUrl" alt="" />
            <ElButton size="small" :loading="uploadBusy" @click="brandLogoInputRef?.click()">上传</ElButton>
            <ElButton
              v-if="local.navMenu.brandLogoUrl"
              size="small"
              @click="
                local.navMenu.brandLogoUrl = '';
                emitUpdate();
              "
            >
              清除
            </ElButton>
            <input
              ref="brandLogoInputRef"
              type="file"
              accept="image/*"
              class="hidden-input"
              @change="
                e => {
                  const f = (e.target as HTMLInputElement).files?.[0];
                  (e.target as HTMLInputElement).value = '';
                  uploadToField(f, 'brandLogoUrl');
                }
              "
            />
          </div>
        </div>
      </div>
      <template #footer>
        <ElButton @click="resetNavMenu">恢复默认</ElButton>
        <ElButton type="primary" @click="navDialogVisible = false">完成</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<style scoped lang="scss">
.layout-container-config {
  padding: 2px 0 8px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin: 12px 0 8px;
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

.hidden-input {
  display: none;
}

.radio-h {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 4px 8px;
}

.help-tip,
.dialog-tip {
  margin: 0;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  line-height: 1.5;

  a {
    color: #409eff;
  }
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
</style>
