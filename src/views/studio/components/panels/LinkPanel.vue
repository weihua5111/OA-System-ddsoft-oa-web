<script setup lang="ts">
/**
 * 元素超链接面板：给任意选中节点挂一个跳转地址（文档 34 §8 之外的轻量交互）。
 *
 * 与事件面板的分工：这里只做「点一下就跳」，不做条件、不串多动作。
 * 需要串联或带变量时仍去事件页配 openUrl 动作；两者同时存在时预览端以本字段优先。
 *
 * 多选时按第一个节点的配置回显，改动写到全部选中节点（与其他属性面板一致）。
 * 20261005-chenweihua
 *
 * 20261030-chenweihua（用户要求）：
 *   1. 本面板不再由 PanelRight 独立成组挂载，改经 StylePanel 的 `link` 插槽注入到
 *      「位置之后、效果之前」，与外观各组的纵向顺序对齐；
 *   2. 标题行改为与其他属性组同款的折叠头，**默认收起**；
 *   3. 删掉底部说明文字（用户：占空间）。空 URL 即取消链接的行为由占位符表达。
 */

import { computed, ref, watch } from 'vue';
import { useDocumentStore, useSelectionStore } from '../../stores';
import {
  ELEMENT_LINK_DEFAULT,
  LINK_SIZE_MAX,
  LINK_SIZE_MIN,
  clampLinkSize,
  readElementLink
} from '../../core/elementLink';
import type { ElementLink, ElementLinkOpenType, ElementLinkUnit } from '../../types/link';

defineOptions({ name: 'StudioLinkPanel' });

const document = useDocumentStore();
const selection = useSelectionStore();

/** 面板作用于全部选中节点；link 与类型无关，不做类型过滤 */
const ids = computed(() => selection.selectedIds.filter(id => document.componentById.has(id)));
const first = computed(() => (ids.value.length ? document.componentById.get(ids.value[0]) : undefined));

/**
 * 选中节点的链接内容快照；空 URL 视为没有链接。
 * 必须显式读 version：文档是浅层结构，只改节点上的 link 不会让 node 对象换新引用。
 */
const linkKey = computed(() => {
  void document.version;
  const link = readElementLink(first.value?.link);
  return link ? JSON.stringify(link) : '';
});

/** 面板内正在编辑的值：控件改一下即整份落库，所以它只负责回显，不承担「未提交的配置」 */
const draft = ref<ElementLink>({ ...ELEMENT_LINK_DEFAULT });

/**
 * 分组折叠态。**刻意不做「随选区变化重置」**：
 * 用户要求默认收起，若像旧版 StylePanel 那样用 watch 在选中项变化时清态，
 * 点标题刚展开就被抹回去，表现就是「点了没反应」。20261030-chenweihua
 */
const collapsed = ref(true);

/**
 * 只在「选中项变了」或「链接内容真变了」时重置草稿。
 * 依据取内容串而不是对象引用：文档是浅层响应式，任何结构变更都会换一次 doc 引用，
 * 按引用重置会在用户正往输入框里敲 URL 时把没提交的输入冲掉。
 */
watch(
  () => `${ids.value.join(',')}|${linkKey.value}`,
  () => {
    const link = readElementLink(first.value?.link);
    draft.value = link ? { ...link } : { ...ELEMENT_LINK_DEFAULT };
  },
  { immediate: true }
);

/**
 * 提交一份配置。
 * 空 URL 表示取消链接：调 null 让 store 把字段删掉，节点不留空壳；
 * 原本就没有链接时 store 判定无变化、不会推撤销记录。
 */
function commit(patch: Partial<ElementLink> = {}) {
  if (!ids.value.length) return;
  const next: ElementLink = { ...draft.value, ...patch };
  draft.value = next;
  const url = next.url.trim();
  if (!url) {
    document.setNodeLink(ids.value, null);
    return;
  }
  document.setNodeLink(ids.value, { ...next, url });
}

function onUrlInput(event: Event) {
  draft.value.url = (event.target as HTMLInputElement).value;
}

function onUrlCommit() {
  commit({ url: draft.value.url.trim() });
}

function onOpenType(openType: ElementLinkOpenType) {
  commit({ openType });
}

function onSizeType(event: Event) {
  commit({ windowSizeType: (event.target as HTMLSelectElement).value as ElementLink['windowSizeType'] });
}

function onUnit(key: 'widthUnit' | 'heightUnit', event: Event) {
  const unit = (event.target as HTMLSelectElement).value as ElementLinkUnit;
  commit(key === 'widthUnit' ? { widthUnit: unit } : { heightUnit: unit });
}

/** 输入过程只回显，松手才换算落库：避免每敲一个数字就写一次文档 */
function onSizeInput(key: 'windowWidth' | 'windowHeight', event: Event) {
  const raw = (event.target as HTMLInputElement).value;
  // 空串交给 Number() 得 0，回显成 0 会把用户正在清空重打的输入框改成 "0"
  if (raw.trim() === '') return;
  const value = Number(raw);
  if (!Number.isFinite(value)) return;
  if (key === 'windowWidth') draft.value.windowWidth = value;
  else draft.value.windowHeight = value;
}

/**
 * 松手时夹到 100~2000 再落库。
 * 夹取后的值要显式写回输入框：落库值没变化时 Vue 不会重渲染这个 input，
 * 不写回就会出现「框里空着、数据是 800」的两张皮。
 */
function onSizeCommit(key: 'windowWidth' | 'windowHeight', event: Event) {
  const el = event.target as HTMLInputElement;
  const value = clampLinkSize(el.value, ELEMENT_LINK_DEFAULT[key]);
  el.value = String(value);
  commit(key === 'windowWidth' ? { windowWidth: value } : { windowHeight: value });
}
</script>

<template>
  <section v-if="ids.length" class="studio-group">
    <!--
      折叠头：与外观各组（填充/外观/描边/尺寸/位置/效果/混合模式）同款，默认收起。
      20261030-chenweihua 用户要求「超链接也是默认收起不展开」。
    -->
    <button type="button" class="studio-attr-section__head" @click="collapsed = !collapsed">
      <span class="studio-attr-section__chevron" :class="{ 'is-collapsed': collapsed }">
        <span class="i-lucide-chevron-down" />
      </span>
      <span class="studio-attr-section__label">超链接</span>
    </button>

    <template v-if="!collapsed">
      <!-- URL 行：原「超链接」标题与输入框同行，现标题已由折叠头承担，改成标准属性行 -->
      <div class="studio-prop">
        <span class="studio-prop__label">URL</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="url"
            placeholder="https://"
            aria-label="URL"
            :value="draft.url"
            @input="onUrlInput"
            @change="onUrlCommit"
          />
        </div>
      </div>

      <div class="studio-prop">
        <span class="studio-prop__label">打开方式</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': draft.openType === 'modal' }"
            :aria-pressed="draft.openType === 'modal'"
            @click="onOpenType('modal')"
          >
            模态弹窗
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': draft.openType === 'blank' }"
            :aria-pressed="draft.openType === 'blank'"
            @click="onOpenType('blank')"
          >
            新浏览器窗口
          </button>
        </div>
      </div>

      <template v-if="draft.openType === 'modal'">
        <div class="studio-prop">
          <span class="studio-prop__label">窗口大小</span>
          <div class="studio-prop__body">
            <select class="studio-select" :value="draft.windowSizeType" @change="onSizeType">
              <option value="custom">自定义大小</option>
              <option value="fullscreen">全屏</option>
              <option value="small">小窗口 400×300</option>
              <option value="medium">中窗口 600×450</option>
              <option value="large">大窗口 800×600</option>
            </select>
          </div>
        </div>

        <!-- 20261012 用户要求：自定义大小的宽/高同一行，label 在上、数值+单位在下 -->
        <template v-if="draft.windowSizeType === 'custom'">
          <div class="studio-prop--duo">
            <div class="studio-field">
              <span class="studio-prop__label">宽</span>
              <div class="studio-field__inline">
                <input
                  class="studio-input"
                  type="number"
                  :min="LINK_SIZE_MIN"
                  :max="LINK_SIZE_MAX"
                  :value="draft.windowWidth"
                  @input="onSizeInput('windowWidth', $event)"
                  @change="onSizeCommit('windowWidth', $event)"
                />
                <select
                  class="studio-select studio-link-unit"
                  :value="draft.widthUnit"
                  @change="onUnit('widthUnit', $event)"
                >
                  <option value="px">px</option>
                  <option value="%">%</option>
                </select>
              </div>
            </div>
            <div class="studio-field">
              <span class="studio-prop__label">高</span>
              <div class="studio-field__inline">
                <input
                  class="studio-input"
                  type="number"
                  :min="LINK_SIZE_MIN"
                  :max="LINK_SIZE_MAX"
                  :value="draft.windowHeight"
                  @input="onSizeInput('windowHeight', $event)"
                  @change="onSizeCommit('windowHeight', $event)"
                />
                <select
                  class="studio-select studio-link-unit"
                  :value="draft.heightUnit"
                  @change="onUnit('heightUnit', $event)"
                >
                  <option value="px">px</option>
                  <option value="%">%</option>
                </select>
              </div>
            </div>
          </div>
        </template>
      </template>
    </template>
  </section>
</template>

<style scoped>
/* 单位选择器只占固定宽度，把剩余宽度留给数值输入 */
.studio-link-unit {
  flex: 0 0 56px;
  width: 56px;
}

/* 宽/高同行时：数值输入与单位下拉在同一行里。
   20261030：.studio-field 改成「label 在左、控件在右」的一行布局后，
   这个包裹层是 .studio-field 的 flex 子项，必须自己占满剩余宽度，
   否则它按内容收缩、右侧留出一截空白。 */
.studio-field__inline {
  display: flex;
  flex: 1 1 auto;
  gap: 4px;
  align-items: center;
  min-width: 0;
}

.studio-field__inline .studio-input {
  flex: 1 1 auto;
  min-width: 0;
}
</style>
