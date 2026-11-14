<script setup lang="ts">
/**
 * 20261114-chenweihua：脑图画布 / 节点的右键菜单壳。
 *
 * <p>simple-mind-map 的 npm 包只发内核和插件，官方 demo 那套 Vue2 + element-ui 的右键菜单
 * 在它仓库的 web 目录里，搬不过来。内核只负责把右键事件抛给宿主
 * （节点上是 node_contextmenu，画布空白是 contextmenu），菜单长什么样、有哪些项都得宿主自己画 ——
 * 这个组件就是那层壳：只做「定位 + 展示 + 抛 key」，具体命令由 MindMapPreview 执行，
 * 免得组件里再存一份内核状态。</p>
 */
import { computed } from 'vue';

interface MenuEntry {
  key: string;
  label: string;
  divider?: boolean;
  danger?: boolean;
  disabled?: boolean;
}

const props = withDefaults(
  defineProps<{
    visible: boolean;
    x: number;
    y: number;
    /** 右键落在节点上为 true，落在画布空白为 false */
    hasNode: boolean;
    /** 只读态：只留视图类动作 */
    readonly?: boolean;
    canPaste?: boolean;
    /** 当前节点是否展开（决定菜单里显示「展开」还是「收起」） */
    expanded?: boolean;
  }>(),
  { readonly: false, canPaste: false, expanded: true }
);

const emit = defineEmits<{
  (e: 'pick', key: string): void;
  (e: 'close'): void;
}>();

const MENU_WIDTH = 190;

/** 菜单高度按条目粗估，只用于把菜单拽回视口内，不追求像素级精确 */
const posStyle = computed(() => {
  const estimated = props.hasNode ? 520 : 200;
  const maxLeft = Math.max(8, window.innerWidth - MENU_WIDTH - 8);
  const maxTop = Math.max(8, window.innerHeight - estimated - 8);
  const left = Math.min(Math.max(8, props.x), maxLeft);
  const top = Math.min(Math.max(8, props.y), maxTop);
  return { left: `${left}px`, top: `${top}px` };
});

const nodeEntries = computed<MenuEntry[]>(() => {
  if (props.readonly) {
    return [
      { key: 'fit', label: '回到根节点' },
      { key: 'expand-all', label: '展开所有节点' },
      { key: 'unexpand-all', label: '收起所有节点' }
    ];
  }
  return [
    { key: 'insert-node', label: '插入同级节点' },
    { key: 'insert-child', label: '插入子节点' },
    { key: 'insert-parent', label: '插入父节点', divider: true },
    { key: 'copy', label: '复制节点' },
    { key: 'cut', label: '剪切节点' },
    { key: 'paste', label: '粘贴节点', disabled: !props.canPaste, divider: true },
    { key: 'up', label: '上移一个节点' },
    { key: 'down', label: '下移一个节点', divider: true },
    { key: 'image', label: '插入图片' },
    { key: 'icon', label: '插入图标' },
    { key: 'link', label: '插入超链接' },
    { key: 'note', label: '插入备注' },
    { key: 'tag', label: '插入标签', divider: true },
    { key: 'generalization', label: '新增概要' },
    { key: props.expanded ? 'collapse-node' : 'expand-node', label: props.expanded ? '收起该节点' : '展开该节点' },
    { key: 'remove', label: '删除节点', danger: true, divider: true }
  ];
});

const canvasEntries = computed<MenuEntry[]>(() => {
  if (props.readonly) {
    return [
      { key: 'fit', label: '回到根节点' },
      { key: 'expand-all', label: '展开所有节点' },
      { key: 'unexpand-all', label: '收起所有节点' },
      { key: 'fit-canvas', label: '适应画布', divider: true }
    ];
  }
  return [
    { key: 'paste', label: '粘贴节点', disabled: !props.canPaste },
    { key: 'fit', label: '回到根节点' },
    { key: 'expand-all', label: '展开所有节点' },
    { key: 'unexpand-all', label: '收起所有节点', divider: true },
    { key: 'fit-canvas', label: '适应画布' }
  ];
});

const entries = computed(() => (props.hasNode ? nodeEntries.value : canvasEntries.value));

function onPick(entry: MenuEntry) {
  if (entry.disabled) return;
  emit('pick', entry.key);
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="visible"
      class="mm-ctx-mask"
      @mousedown="emit('close')"
      @contextmenu.prevent="emit('close')"
      @wheel="emit('close')"
    />
    <div v-if="visible" class="mm-ctx" :style="posStyle" @contextmenu.prevent>
      <template v-for="entry in entries" :key="entry.key">
        <div v-if="entry.divider" class="mm-ctx__divider" />
        <button
          type="button"
          class="mm-ctx__item"
          :class="{ 'mm-ctx__item--danger': entry.danger, 'mm-ctx__item--disabled': entry.disabled }"
          @click="onPick(entry)"
        >
          {{ entry.label }}
        </button>
      </template>
    </div>
  </Teleport>
</template>

<style scoped>
.mm-ctx-mask {
  position: fixed;
  inset: 0;
  /* 遮罩只负责「点别处关闭」，必须透明，否则右键菜单背后会压一层灰 */
  background: transparent;
  z-index: 3000;
}

.mm-ctx {
  position: fixed;
  z-index: 3001;
  width: 190px;
  padding: 4px;
  border-radius: 8px;
  background: #fff;
  box-shadow:
    0 6px 24px rgba(0, 0, 0, 0.14),
    0 0 1px rgba(0, 0, 0, 0.2);
  animation: mm-ctx-in 120ms ease-out;
}

@keyframes mm-ctx-in {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.mm-ctx__item {
  display: flex;
  align-items: center;
  width: 100%;
  height: 30px;
  padding: 0 10px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: #333639;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.mm-ctx__item:hover {
  background: #e8f3ff;
  color: #1677ff;
}

.mm-ctx__item--danger {
  color: #d03050;
}

.mm-ctx__item--danger:hover {
  background: #ffecec;
  color: #d03050;
}

.mm-ctx__item--disabled {
  color: #c2c6cc;
  cursor: not-allowed;
}

.mm-ctx__item--disabled:hover {
  background: transparent;
  color: #c2c6cc;
}

.mm-ctx__divider {
  height: 1px;
  margin: 4px 6px;
  background: #f0f0f0;
}
</style>
