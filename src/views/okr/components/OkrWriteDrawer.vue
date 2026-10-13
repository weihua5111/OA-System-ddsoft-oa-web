<script setup lang="ts">
/**
 * OKR · 写入弹窗外壳（新建目标 / KR / 周期 / 复盘共用）
 *
 * 20261010-chenweihua:
 * - 抽这个组件的首要原因是**行数门禁**：4 个页面各写一遍抽屉壳 + 提交按钮 + 错误提示，
 *   单是重复的模板与样式就会把objective/index.vue 顶过500 行硬约束；
 * - 次要原因是行为统一：四个写入口的「提交中禁用按钮 / 失败 message.error / 成功 message.success」
 *   必须一致，否则用户会以为某个入口坏了 —— 尤其是 loading 态，
 *   写接口有 200ms 延迟，没有 loading 就会表现为「点了没反应」，这正是本轮要修的原始症状；
 * - 表单内容用 slot 透传，本组件不认识任何业务字段；
 * - 🔴 模板里的 N* 组件全部依赖自动按需导入，不手动 import（项目规范）。
 *   组件根节点不能同时是待自动导入的 N* 组件，否则自动导入会把它重写成自引用导致解析失败，
 *   故外层保留一个普通 div 作为样式作用域载体。
 */
defineProps<{
  show: boolean;
  title: string;
  /** 提交中：禁用全部操作，避免重复提交产生两条记录 */
  submitting?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submit'): void;
}>();

function close(): void {
  emit('update:show', false);
}
</script>

<template>
  <div class="okr-write-drawer">
    <NDrawer :show="show" :width="480" @update:show="emit('update:show', $event)">
      <NDrawerContent :title="title" closable>
        <slot />
        <template #footer>
          <NSpace justify="end">
            <NButton :disabled="submitting" @click="close">取消</NButton>
            <NButton type="primary" :loading="submitting" @click="emit('submit')">提交</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.okr-write-drawer {
  font-family: var(--okr-font-family);
}
</style>
