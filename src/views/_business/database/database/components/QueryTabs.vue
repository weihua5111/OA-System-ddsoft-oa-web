<script setup lang="ts">
/**
 * 多标签页查询窗口（Navicat 风格）
 * 支持：
 * - 新建/关闭/重命名标签
 * - 双击重命名
 * - 切换标签
 */
import { computed, ref } from 'vue';
import { NButton, NDropdown, NIcon, NInput, NTooltip } from 'naive-ui';

export interface QueryTab {
  id: string;
  name: string;
  content: string;
  dirty?: boolean;
  connectionId?: string | null;
}

interface Props {
  tabs: QueryTab[];
  modelValue: string; // 当前激活的 tab id
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: ''
});

const emit = defineEmits<{
  (e: 'update:modelValue', id: string): void;
  (e: 'new-tab'): void;
  (e: 'close-tab', id: string): void;
  (e: 'rename-tab', payload: { id: string; name: string }): void;
  (e: 'update-tab', payload: { id: string; content: string }): void;
  (e: 'clone-tab', id: string): void;
}>();

const editingTabId = ref<string | null>(null);
const editingName = ref('');

function startEdit(tab: QueryTab) {
  editingTabId.value = tab.id;
  editingName.value = tab.name;
}

function finishEdit(tab: QueryTab) {
  if (editingName.value.trim() && editingName.value !== tab.name) {
    emit('rename-tab', { id: tab.id, name: editingName.value.trim() });
  }
  editingTabId.value = null;
}

function handleClose(e: MouseEvent, tab: QueryTab) {
  e.stopPropagation();
  emit('close-tab', tab.id);
}

/**
 * 重命名输入框的键盘：Enter 提交、Esc 放弃
 *
 * <p>为什么合成一个 {@code @keydown} 而不是写 {@code @keydown.enter} +
 * {@code @keydown.esc}：两个同事件修饰符会被 Vue 编译成 {@code onKeydown: [fn, fn]}，
 * 而 naive-ui 的 NInput 把 {@code onKeydown} 声明成了 {@code Function}，
 * 控制台会为每次按键刷一条 "Invalid prop: type check failed for prop "onKeydown""。
 * 行为其实照旧（数组处理器最终交给 DOM），但那是一片无意义的报错噪音。</p>
 */
function handleRenameKeydown(e: KeyboardEvent, tab: QueryTab) {
  if (e.key === 'Enter') {
    e.preventDefault();
    finishEdit(tab);
    return;
  }
  if (e.key === 'Escape') {
    editingTabId.value = null;
  }
}

const contextMenu = ref<{ x: number; y: number; tab: QueryTab } | null>(null);

function handleContextMenu(e: MouseEvent, tab: QueryTab) {
  e.preventDefault();
  contextMenu.value = { x: e.clientX, y: e.clientY, tab };
}

const contextMenuOptions = computed(() => {
  if (!contextMenu.value) return [];
  return [
    { label: '重命名', key: 'rename' },
    { label: '克隆标签', key: 'clone' },
    { type: 'divider', key: 'd1' },
    { label: '关闭', key: 'close' },
    { label: '关闭其他', key: 'close-others' }
  ];
});

function handleMenuSelect(key: string) {
  if (!contextMenu.value) return;
  const tab = contextMenu.value.tab;
  contextMenu.value = null;
  switch (key) {
    case 'rename':
      startEdit(tab);
      break;
    case 'clone':
      emit('clone-tab', tab.id);
      break;
    case 'close':
      emit('close-tab', tab.id);
      break;
    case 'close-others':
      props.tabs.forEach(t => {
        if (t.id !== tab.id) emit('close-tab', t.id);
      });
      break;
    default:
      // 未知菜单项：菜单是静态写死的，这里只是让 switch 闭合（eslint default-case）
      break;
  }
}
</script>

<template>
  <div class="tab-bar">
    <div class="tab-rail">
      <div class="tab-list">
        <div
          v-for="tab in tabs"
          :key="tab.id"
          class="tab-item"
          :class="{ active: modelValue === tab.id }"
          role="button"
          tabindex="0"
          @click="emit('update:modelValue', tab.id)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          @dblclick="startEdit(tab)"
          @contextmenu="e => handleContextMenu(e, tab)"
        >
          <NIcon size="14" class="tab-icon" aria-hidden="true">
            <i class="i-material-symbols-code-blocks" />
          </NIcon>
          <NInput
            v-if="editingTabId === tab.id"
            v-model:value="editingName"
            size="tiny"
            autofocus
            :on-blur="() => finishEdit(tab)"
            @keydown="e => handleRenameKeydown(e, tab)"
            @click.stop
          />
          <span v-else class="tab-name" :title="tab.name">
            {{ tab.name }}
          </span>
          <!--
            未保存圆点与关闭按钮占同一个位置、按状态交替：
            圆点常驻（「这个标签还有没保存的 SQL」是需要被看见的状态），
            hover / 激活时圆点让位给关闭按钮。
            之所以不做成 v-if/v-else：那样未保存的标签就没有 × 了，
            用户想关也关不掉 —— 圆点是提示，不该把「关闭」这个能力拿走。
          -->
          <span v-if="editingTabId !== tab.id" class="tab-tail" @click.stop="e => handleClose(e, tab)">
            <NIcon class="tab-close" size="12" aria-hidden="true">
              <i class="i-material-symbols-close" />
            </NIcon>
            <span v-if="tab.dirty" class="dirty-mark" title="未保存"></span>
          </span>
        </div>
      </div>

      <NTooltip>
        <template #trigger>
          <NButton text size="small" class="new-tab-btn" @click="emit('new-tab')">
            <NIcon size="14" aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
          </NButton>
        </template>
        新建查询
      </NTooltip>
    </div>

    <!--
      🔴 v-if 而不是常驻 + :show：理由同 ObjectTree ——
      naive-ui 的 NDropdown(trigger="manual") 在 x/y 未赋值时会去渲染空的
      <VTarget> Slot，vueuc 抛「slot should have exactly one child」，
      整个标签栏的渲染被中断（表现就是「标签栏样式很怪/时有时无」）。
      右键菜单只在真有坐标时才挂载，v-if 后 x/y 必然有值，走不到那条路径。
    -->
    <NDropdown
      v-if="contextMenu"
      trigger="manual"
      :x="contextMenu.x"
      :y="contextMenu.y"
      :options="contextMenuOptions"
      :show="true"
      @clickoutside="contextMenu = null"
      @select="handleMenuSelect"
    />
  </div>
</template>

<style scoped>
/*
 * 20261014 重做样式。原实现有三处会直接「露馅」的问题：
 *   1. .active 用 border-bottom: 1px solid #ffffff 去盖住容器边框 ——
 *      硬编码白边，暗色主题下就是一条突兀的白线；
 *   2. 用 margin-bottom: -1px + 边框拼接来伪造「与下方连成一体」，
 *      一旦容器高度或行高变化就错位；
 *   3. background 直接取 --container-bg-color（页面底色），
 *      导致激活态与未激活态几乎无差异，看不出当前是哪个标签。
 * 现在改为：激活标签「抬起」成独立薄片（上圆角 + 两侧与顶部细描边），
 * 配色全部走真实设计令牌，亮/暗两套皮肤都成立。
 *
 * ⚠️ 令牌说明：这里原先用的是 --border-color / --hover-color / --text-color-2 /
 * --primary-color，这些变量在本项目里从未定义，取值解析失败后描边全透明、
 * hover 无反馈、文字回落到继承色。改用 global.css 里真实存在的
 * --line-color / --text-1..3 / --hover-bg-color / --surface-bg-color，
 * 品牌色走 naive-ui 注入的 --n-primary-color。
 */
.tab-bar {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  height: 40px;
  padding: 0 8px 0 6px;
  flex-shrink: 0;
  /* 标签栏底部那条分隔线由 .tab-rail 画，这里不再画，避免双线 */
}

/*
 * 底轨：标签栏与编辑器之间的分隔。
 * 用 inset 的 rgba 而不是 --line-color —— 后者在暗色下会把标签根部
 * 与内容区的界线拉得过于生硬，inset 后保持「一根发丝线」的分量。
 */
.tab-rail {
  position: relative;
  flex: 1;
  display: flex;
  align-items: stretch;
  min-width: 0;
  align-self: stretch;
  border-bottom: 1px solid color-mix(in srgb, var(--line-color) 70%, transparent);
}

.tab-list {
  display: flex;
  flex: 1;
  align-items: stretch;
  gap: 2px;
  overflow-x: auto;
  scrollbar-width: none;
}

.tab-list::-webkit-scrollbar {
  display: none;
}

.tab-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 200px;
  padding: 0 8px 0 12px;
  font-size: 12.5px;
  color: var(--text-2);
  white-space: nowrap;
  border-radius: 7px 7px 0 0;
  cursor: pointer;
  user-select: none;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease;
}

.tab-item:hover {
  background: var(--hover-bg-color);
  color: var(--text-1);
}

.tab-item.active {
  background: var(--surface-bg-color);
  color: var(--n-primary-color);
  font-weight: 500;
  /* 抬起：上 + 左右三边细描边，底部让开给分隔线，视觉上连成一片 */
  box-shadow:
    inset 0 1px 0 color-mix(in srgb, var(--line-color) 70%, transparent),
    inset 1px 0 0 color-mix(in srgb, var(--line-color) 70%, transparent),
    inset -1px 0 0 color-mix(in srgb, var(--line-color) 70%, transparent);
}

/* 激活态左侧的竖色条：替代原先压在边框上的白线，暗色主题下也清晰 */
.tab-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 16px;
  border-radius: 0 2px 2px 0;
  background: var(--n-primary-color);
}

.tab-icon {
  flex-shrink: 0;
  font-size: 14px;
  opacity: 0.8;
}

.tab-item.active .tab-icon {
  opacity: 1;
}

.tab-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tab-tail {
  /* relative：未保存圆点是绝对定位的，要有个定位父级 */
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  border-radius: 4px;
  color: var(--text-3);
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

/* 关闭按钮只在 hover / 激活时露出，减少常驻噪点 */
.tab-close {
  font-size: 12px;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.tab-item:hover .tab-close,
.tab-item.active .tab-close {
  opacity: 1;
}

/*
 * 关闭按钮的 hover 走中性加深而不是红色：
 * 红色要引入 --error-color 这类不一定注入的全局变量，硬编码值在暗色主题下会糊掉。
 * 「底色变浅 + 字色加深」已经足够表达可点击。
 */
.tab-tail:hover {
  background: var(--fill-3);
  color: var(--text-1);
}

.tab-tail:hover .tab-close {
  opacity: 1;
}

/* 未保存：常驻小圆点，不依赖 hover —— 这是需要被看见的状态 */
.dirty-mark {
  position: absolute;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #f0a020;
  transition: opacity 0.15s ease;
}

/*
 * 圆点与关闭按钮同一位置交替：hover / 激活时圆点让位给 ×。
 * 用绝对定位而不是 flex 排列，两个图标才不会互相挤占宽度、标签宽度也不跳。
 */
.tab-item:hover .dirty-mark,
.tab-item.active .dirty-mark {
  opacity: 0;
}

.new-tab-btn {
  flex-shrink: 0;
  align-self: center;
  margin-left: 4px;
  color: var(--text-2);
}
</style>
