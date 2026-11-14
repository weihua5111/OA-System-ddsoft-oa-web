<script setup lang="ts">
/**
 * 20261114-chenweihua：脑图编辑器底部条。
 *
 * <p><b>为什么改成悬浮胶囊</b>：官方 demo 的底栏是「贴着底部居中、白色圆角、纯图标」的一小条，
 * 不占通栏、不吃画布高度。之前那根通栏状态栏在长相上差得远（灰底、贴边、带文字分隔），
 * 用户拿 demo 一比就说「不是一个东西」。</p>
 *
 * <p>只保留有实际行为的项：官方那条里的「语言切换」在本项目（中文单语）没有可切换目标，
 * 放上去就是假按钮，因此不做。</p>
 */
import { computed, ref } from 'vue';
import { NIcon, NInput } from 'naive-ui';
import {
  AppstoreOutlined,
  BulbFilled,
  BulbOutlined,
  CompressOutlined,
  ExpandOutlined,
  FullscreenOutlined,
  PlayCircleOutlined,
  SearchOutlined,
  ZoomInOutlined,
  ZoomOutOutlined
} from '@vicons/antd';

const props = withDefaults(
  defineProps<{
    /** 缩放比例（内核 scale 事件回传） */
    scale?: number;
    wordCount?: number;
    nodeCount?: number;
    /** 是否夜间模式 */
    dark?: boolean;
    /** 小地图是否打开 */
    miniMapOn?: boolean;
    /** simple-mind-map 实例（全屏与演示需要知道容器） */
    mindMap: any;
  }>(),
  { scale: 1, wordCount: 0, nodeCount: 0, dark: false, miniMapOn: false }
);

const emit = defineEmits<{
  (e: 'zoom', action: 'in' | 'out' | 'reset' | 'fit'): void;
  (e: 'toggle-dark'): void;
  (e: 'toggle-minimap'): void;
}>();

defineOptions({ name: 'MindMapFooter' });

const mm = computed(() => props.mindMap);
/** 缩放百分比展示 */
const percent = computed(() => `${Math.round((props.scale || 1) * 100)}%`);
/** 演示模式是否进行中（退出由内核的 Esc 处理，这里只用于按钮态） */
const demonstrating = ref(false);

/** 全屏：作用于整个编辑器容器（含工具栏），而不是只把画布全屏 */
async function toggleFullscreen() {
  const root = mm.value?.el?.closest?.('.mindmap-preview') as HTMLElement | null;
  if (!root) return;
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await root.requestFullscreen();
  } catch (err: any) {
    window.$message?.warning(`全屏失败：${err?.message || '浏览器不允许'}`);
  }
}

/** 演示：内核 Demonstrate 插件按节点顺序高亮推进，Esc 退出 */
function toggleDemonstrate() {
  if (!mm.value?.demonstrate) {
    window.$message?.warning('当前内核未加载演示插件');
    return;
  }
  if (demonstrating.value) {
    mm.value.demonstrate.exit();
    demonstrating.value = false;
    return;
  }
  mm.value.demonstrate.enter();
  demonstrating.value = true;
}

/**
 * 搜索：从顶部工具栏挪到底栏（官方 demo 的放大镜就落在这一栏）。
 *
 * <p>命中即跳到该节点；再按回车跳下一个；清空恢复原视图。</p>
 */
const showSearch = ref(false);
const searchText = ref('');
const searching = ref(false);

function toggleSearch() {
  showSearch.value = !showSearch.value;
  if (!showSearch.value) endSearch();
}

function doSearch() {
  if (!mm.value?.search) return;
  const kw = searchText.value.trim();
  if (!kw) {
    endSearch();
    return;
  }
  if (!searching.value) {
    mm.value.search.search(kw, () => {});
    searching.value = true;
    return;
  }
  mm.value.search.searchNext(() => {});
}

function endSearch() {
  mm.value?.search?.endSearch?.();
  searching.value = false;
}
</script>

<template>
  <div class="mm-footer">
    <div class="mm-footer__pill">
      <span class="mm-footer__stat">字数 {{ wordCount }} · 节点 {{ nodeCount }}</span>
      <span class="mm-footer__sep" />

      <button
        type="button"
        class="mm-footer__icon"
        :class="{ 'is-active': showSearch }"
        title="查找节点"
        @click="toggleSearch"
      >
        <NIcon :size="17"><SearchOutlined /></NIcon>
      </button>
      <NInput
        v-if="showSearch"
        v-model:value="searchText"
        size="tiny"
        class="mm-footer__search"
        placeholder="搜索节点，回车跳下一个"
        @keydown.enter.prevent="doSearch"
        @clear="endSearch"
      />

      <span class="mm-footer__sep" />
      <button type="button" class="mm-footer__icon" title="缩小" @click="emit('zoom', 'out')">
        <NIcon :size="17"><ZoomOutOutlined /></NIcon>
      </button>
      <span class="mm-footer__percent">{{ percent }}</span>
      <button type="button" class="mm-footer__icon" title="放大" @click="emit('zoom', 'in')">
        <NIcon :size="17"><ZoomInOutlined /></NIcon>
      </button>
      <button type="button" class="mm-footer__icon" title="适应画布" @click="emit('zoom', 'fit')">
        <NIcon :size="17"><ExpandOutlined /></NIcon>
      </button>
      <button type="button" class="mm-footer__icon" title="恢复 100%" @click="emit('zoom', 'reset')">
        <NIcon :size="17"><CompressOutlined /></NIcon>
      </button>

      <span class="mm-footer__sep" />
      <button
        type="button"
        class="mm-footer__icon"
        :class="{ 'is-active': dark }"
        :title="dark ? '切换为浅色' : '切换为夜间模式'"
        @click="emit('toggle-dark')"
      >
        <NIcon :size="17">
          <BulbFilled v-if="dark" />
          <BulbOutlined v-else />
        </NIcon>
      </button>
      <button
        type="button"
        class="mm-footer__icon"
        :class="{ 'is-active': demonstrating }"
        title="演示（Esc 退出）"
        @click="toggleDemonstrate"
      >
        <NIcon :size="17"><PlayCircleOutlined /></NIcon>
      </button>
      <button
        type="button"
        class="mm-footer__icon"
        :class="{ 'is-active': miniMapOn }"
        :title="miniMapOn ? '关闭小地图' : '打开小地图'"
        @click="emit('toggle-minimap')"
      >
        <NIcon :size="17"><AppstoreOutlined /></NIcon>
      </button>
      <button type="button" class="mm-footer__icon" title="全屏" @click="toggleFullscreen">
        <NIcon :size="17"><FullscreenOutlined /></NIcon>
      </button>
    </div>
  </div>
</template>

<style scoped>
/* 底部居中悬浮胶囊，不再占一行通栏高度 */
.mm-footer {
  position: absolute;
  bottom: 14px;
  left: 50%;
  z-index: 4;
  transform: translateX(-50%);
  pointer-events: none;
}

.mm-footer__pill {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 4px 8px;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  color: #4e5969;
  font-size: 12px;
  pointer-events: auto;
}

.mm-footer__stat {
  padding: 0 4px;
  color: #86909c;
  white-space: nowrap;
}

.mm-footer__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  transition:
    background 0.2s,
    color 0.2s;
}

.mm-footer__icon:hover {
  background: #f2f3f5;
  color: #1d2129;
}

.mm-footer__icon.is-active {
  background: rgba(32, 128, 240, 0.08);
  color: #2080f0;
}

.mm-footer__percent {
  min-width: 44px;
  text-align: center;
}

.mm-footer__sep {
  width: 1px;
  height: 14px;
  margin: 0 6px;
  background: #e5e6eb;
}

.mm-footer__search {
  width: 168px;
  margin-right: 4px;
}
</style>
