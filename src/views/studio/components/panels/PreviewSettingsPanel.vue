<script setup lang="ts">
/**
 * 页级预览设置：画框布局（全屏/居中/指定高宽，宽高支持 px/%）。
 *
 * 预览视口按 contain 摆画布（放得下 1:1、放不下等比缩小，见 preview/index.vue 的
 * applyPreviewViewport）—— 这里只管「画框多大、怎么摆」。
 * contentMode 的 UI 已于 20261002 摘除，字段仍由 previewSettings 解析（老 page.preview 带着它）；
 * 摘 UI 留字段的完整理由见下方「这里原本有『内容』一档」那段注释。20261002-chenweihua
 * 20261008-chenweihua：提示文案与注释同步成 contain 口径（原写「固定 100%，zoom=1」已不成立）。
 *
 * 直接读写 document store；落库进 page.preview（PageContent）。
 * 变量勿命名 document：会与浏览器全局 document 撞名，导致 setXxx is not a function。
 * 20260923-chenweihua
 * 依赖：stores/document、core/previewSettings
 * 被依赖：PanelRight（未选中「文档」区）
 */

import { computed } from 'vue';
import type { PagePreviewSettings, PreviewLayoutMode, PreviewLength, PreviewLengthUnit } from '../../types/schema';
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

/**
 * 这里原本有「内容」一档（仅预览画布 / 预览页面），20261002 已摘除 UI。
 *
 * 摘的理由：预览视口改成固定 100% 后它不再影响缩放；而它唯一剩下的输出
 * `data-content` 在 studio.css 里没有任何规则消费。留着只会让人以为「选了没生效」是 bug。
 *
 * 为什么不连带删字段：老 page.preview 数据里都带着 contentMode，删字段要连带做数据迁移；
 * 且预览视口将来若重新引入「整页 / 单画布」的差别，这个字段正好接得上。
 * 所以取「摘 UI、留数据」这一档：UI 不骗人，老数据不炸。20261002-chenweihua
 */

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
      <!--
        20261008-chenweihua：提示要把「画框」与「画布」的关系说清。
        实际踩过的坑：用户看到旧提示「按画布 100% 显示」，就把「指定高宽」填成 100px，
        结果画布被塞进 100×100 的框、缩成缩略图。现在填小值会被钳到画布尺寸。
      -->
      <PanelTitleHint
        text="本页永久预览链生效；预览按画布 100% 显示（画布多大就多大，与编辑器缩放值无关）。「指定高宽」只决定画框：填得比画布小会按画布尺寸显示。"
      />
    </h4>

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
