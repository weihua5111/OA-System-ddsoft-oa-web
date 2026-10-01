<script setup lang="ts">
/**
 * 页级预览设置：内容范围 + 布局（全屏/居中/指定高宽，宽高支持 px/%）。
 *
 * 直接读写 document store；落库进 page.preview（PageContent）。
 * 变量勿命名 document：会与浏览器全局 document 撞名，导致 setXxx is not a function。
 * 20260923-chenweihua
 * 依赖：stores/document、core/previewSettings
 * 被依赖：PanelRight（未选中「文档」区）
 */

import { computed } from 'vue';
import type {
  PagePreviewSettings,
  PreviewContentMode,
  PreviewLayoutMode,
  PreviewLength,
  PreviewLengthUnit
} from '../../types/schema';
import { isFixedSizeLayout, resolvePagePreview } from '../../core/previewSettings';
import { useDocumentStore } from '../../stores';
import PanelTitleHint from '../commons/PanelTitleHint.vue';

defineOptions({ name: 'StudioPreviewSettingsPanel' });

const docStore = useDocumentStore();

/** 必须读 version：doc 是 shallowRef，改 page.preview 后 currentPage 仍是同一引用，不读 version 则芯片不亮。20260923-chenweihua */
const current = computed<PagePreviewSettings>(() => {
  void docStore.version;
  return resolvePagePreview(docStore.currentPage?.preview);
});

/** 内容模式：短标签 + 行为说明，便于自由配置。20260923-chenweihua */
const CONTENT_OPTIONS: {
  value: PreviewContentMode;
  label: string;
  hint: string;
}[] = [
  {
    value: 'canvas',
    label: '仅预览画布',
    hint: '整块画板等比 fit 进当前屏幕，各端都看到完整画板（推荐多屏一致）'
  },
  {
    value: 'page',
    label: '预览页面',
    hint: '沿用编辑时 page.view（绝对缩放），分辨率不同可见范围会不同'
  }
];

/** UI 只暴露三档；指定高宽合并宽高输入。20260923-chenweihua */
const LAYOUT_OPTIONS: { value: PreviewLayoutMode; label: string }[] = [
  { value: 'fullscreen', label: '全屏预览' },
  { value: 'centered', label: '居中预览' },
  { value: 'fixedSize', label: '指定高宽' }
];

const showFixedSize = computed(() => isFixedSizeLayout(current.value.layout));

function patch(partial: Partial<PagePreviewSettings>) {
  const next: PagePreviewSettings = { ...current.value, ...partial };
  if (next.layout === 'fixedSize') {
    if (!next.width) next.width = { value: 100, unit: '%' };
    if (!next.height) next.height = { value: 100, unit: '%' };
  }
  if (next.layout === 'fullscreen' || next.layout === 'centered') {
    delete next.width;
    delete next.height;
  }
  const store = useDocumentStore();
  if (typeof store.setPagePreview !== 'function') {
    console.error('[studio] setPagePreview 未就绪，请硬刷新编辑器');
    return;
  }
  store.setPagePreview(next);
}

function setContentMode(mode: PreviewContentMode) {
  patch({ contentMode: mode });
}

function setLayout(layout: PreviewLayoutMode) {
  patch({ layout });
}

function setLength(key: 'width' | 'height', patchLen: Partial<PreviewLength>) {
  const prev = current.value[key] ?? { value: 100, unit: '%' as PreviewLengthUnit };
  patch({ [key]: { ...prev, ...patchLen } });
}

function onLengthValue(key: 'width' | 'height', event: Event) {
  const raw = (event.target as HTMLInputElement).value;
  const value = Number(raw);
  if (!Number.isFinite(value)) return;
  setLength(key, { value });
}

function onLengthUnit(key: 'width' | 'height', event: Event) {
  const unit = (event.target as HTMLSelectElement).value as PreviewLengthUnit;
  if (unit !== 'px' && unit !== '%') return;
  setLength(key, { unit });
}
</script>

<template>
  <section class="studio-group studio-preview-settings">
    <h4 class="studio-group__title">
      预览设置
      <PanelTitleHint text="本页永久预览链生效；改完后打开预览即可验证。" />
    </h4>

    <div class="studio-prop studio-prop--stack">
      <span class="studio-prop__label">
        内容
        <PanelTitleHint text="「仅预览画布」整块画板 fit 进屏幕；「预览页面」沿用编辑时 page.view（绝对缩放）。" />
      </span>
      <div class="studio-prop__body">
        <div class="studio-seg studio-seg--nowrap">
          <button
            v-for="item in CONTENT_OPTIONS"
            :key="item.value"
            type="button"
            class="studio-chip"
            :class="{ 'is-active': current.contentMode === item.value }"
            :title="item.hint"
            @click="setContentMode(item.value)"
          >
            {{ item.label }}
          </button>
        </div>
      </div>
    </div>

    <div class="studio-prop studio-prop--stack">
      <span class="studio-prop__label">布局</span>
      <div class="studio-prop__body">
        <div class="studio-seg studio-seg--nowrap">
          <button
            v-for="item in LAYOUT_OPTIONS"
            :key="item.value"
            type="button"
            class="studio-chip"
            :class="{ 'is-active': item.value === 'fixedSize' ? showFixedSize : current.layout === item.value }"
            @click="setLayout(item.value)"
          >
            {{ item.label }}
          </button>
        </div>
      </div>
    </div>

    <template v-if="showFixedSize">
      <!-- 20261001-chenweihua：宽/高并排一行，避免各占一行把面板拉长 -->
      <div class="studio-size-grid">
        <div class="studio-prop studio-prop--stack">
          <span class="studio-prop__label">宽度</span>
          <div class="studio-prop__body">
            <input
              class="studio-input studio-input--num"
              type="number"
              min="0"
              step="1"
              :value="current.width?.value ?? 100"
              @change="onLengthValue('width', $event)"
            />
            <select class="studio-select" :value="current.width?.unit ?? '%'" @change="onLengthUnit('width', $event)">
              <option value="px">px</option>
              <option value="%">%</option>
            </select>
          </div>
        </div>

        <div class="studio-prop studio-prop--stack">
          <span class="studio-prop__label">高度</span>
          <div class="studio-prop__body">
            <input
              class="studio-input studio-input--num"
              type="number"
              min="0"
              step="1"
              :value="current.height?.value ?? 100"
              @change="onLengthValue('height', $event)"
            />
            <select class="studio-select" :value="current.height?.unit ?? '%'" @change="onLengthUnit('height', $event)">
              <option value="px">px</option>
              <option value="%">%</option>
            </select>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
/* 宽/高并排两列。20261001-chenweihua */
.studio-size-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

/*
 * 数值框占单元格一半宽。
 * 20261001-chenweihua：原来是 flex:1 吃满「单元格减单位下拉」的剩余宽度，单个数字框过宽；
 * 改成一半后与旁边的 px/% 下拉搭配更紧凑，多出的空白落在右侧，不影响读数。
 */
.studio-size-grid .studio-input--num {
  flex: 0 0 50%;
  min-width: 0;
}

.studio-size-grid .studio-select {
  flex: 0 0 auto;
  width: auto;
}

/*
 * label 在上、body 通栏在下。
 * 20261001-chenweihua：原来是 flex-start，body 被压成内容宽，导致「内容 / 布局」两行的
 * .studio-seg 只有按钮那么宽，跟「背景」面板撑满面板的 .studio-bg-types 对不齐；
 * 改 stretch 后 body 撑满面板内容宽，.studio-seg--nowrap 的 width:100% 才真正生效。
 */
.studio-prop--stack {
  align-items: stretch;
  margin-bottom: 4px;
}

.studio-prop__label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

/* 一行两列强制不换行，文案完整露出。20260923-chenweihua */
.studio-seg--nowrap {
  flex-wrap: nowrap;
  width: 100%;
}

.studio-seg--nowrap .studio-chip {
  flex: 1 1 0;
  min-width: 0;
  padding: 0 6px;
  white-space: nowrap;
}
</style>
