<script setup lang="ts">
/**
 * 工作流 Studio 快捷键说明弹窗。20261223-chenweihua
 */
import { NModal } from 'naive-ui';

defineProps<{ show: boolean }>();
const emit = defineEmits<{ 'update:show': [value: boolean] }>();

const shortcuts = [
  { keys: ['Ctrl', 'S'], desc: '保存当前工作流' },
  { keys: ['Ctrl', 'Enter'], desc: '打开调试台' },
  { keys: ['Ctrl', 'Z'], desc: '撤销上一步修改' },
  { keys: ['Ctrl', 'Y'], desc: '重做已撤销修改' },
  { keys: ['Ctrl', 'C'], desc: '复制选中节点' },
  { keys: ['Ctrl', 'V'], desc: '粘贴节点到画布中心' },
  { keys: ['Delete'], desc: '删除选中节点或连线' },
  { keys: ['Ctrl', '1'], desc: '适应画布到全部节点' },
  { keys: ['Esc'], desc: '取消选中 / 关闭浮层' }
];
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: 'min(440px, calc(100vw - 24px))' }"
    title="快捷键"
    :bordered="false"
    @update:show="emit('update:show', $event)"
  >
    <div class="wf-shortcut-list">
      <div v-for="item in shortcuts" :key="item.desc" class="wf-shortcut-row">
        <span class="wf-shortcut-keys">
          <kbd v-for="key in item.keys" :key="key">{{ key }}</kbd>
        </span>
        <span class="wf-shortcut-desc">{{ item.desc }}</span>
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.wf-shortcut-list { display: flex; flex-direction: column; gap: 4px; }
.wf-shortcut-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 7px 8px;
  border-radius: 7px;
  font-size: 12px;
}
.wf-shortcut-row:hover { background: rgb(var(--base-text-color) / 4%); }
.wf-shortcut-keys { display: inline-flex; gap: 4px; }
.wf-shortcut-keys kbd {
  min-width: 22px;
  padding: 1px 6px;
  border-radius: 5px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  border-bottom-width: 2px;
  background: rgb(var(--base-text-color) / 3%);
  font-size: 10px;
  line-height: 17px;
  text-align: center;
  font-family: inherit;
}
.wf-shortcut-desc { color: rgb(var(--base-text-color) / 65%); text-align: right; }
</style>