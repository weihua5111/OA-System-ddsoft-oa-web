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
  /**
   * 外壳形态，缺省 drawer（保持 cycle / key-result / 复盘三处原样）。
   * 20261104-chenweihua 新增 modal：新建目标这类「一屏填完」的短表单用居中弹框更合适，
   * 侧滑抽屉适合需要边看列表边录的场景，两种形态共用同一套提交/取消行为。
   */
  mode?: 'drawer' | 'modal';
  /**
   * 弹框形态的宽度，缺省 560px。
   * 20261107-chenweihua：目标表单要排三列「标签在左、控件在右」，
   * 560px 下每列只剩不到 100px，输入框会被挤成一条缝，故由调用方按字段密度传入。
   */
  width?: string;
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
    <!--
      20261106-chenweihua:页脚补了一个可选具名插槽。复盘是「保存草稿」+「提交」两个动作，
      默认的单个提交按钮装不下第二种意图；用插槽覆盖而不是加 props，
      是为了让 cycle / key-result 这些单动作表单完全不受影响（不传即用默认页脚）。
    -->
    <!--
      20261104-chenweihua 弹框形态：
      卡片式 NModal 自带标题栏与右上角关闭，和 NDrawerContent 的 closable 行为对齐；
      表单内容套一层 __body，字段超出视口时只在弹框内滚动，避免整页被撑高。
    -->
    <NModal
      v-if="mode === 'modal'"
      :show="show"
      preset="card"
      :title="title"
      :style="{ width: width || '560px', maxWidth: '92vw' }"
      @update:show="emit('update:show', $event)"
    >
      <div class="okr-write-drawer__body">
        <slot />
      </div>
      <template #footer>
        <slot name="footer">
          <NSpace justify="end">
            <NButton :disabled="submitting" @click="close">取消</NButton>
            <NButton type="primary" :loading="submitting" @click="emit('submit')">提交</NButton>
          </NSpace>
        </slot>
      </template>
    </NModal>

    <NDrawer v-else :show="show" :width="480" @update:show="emit('update:show', $event)">
      <NDrawerContent :title="title" closable>
        <slot />
        <template #footer>
          <slot name="footer">
            <NSpace justify="end">
              <NButton :disabled="submitting" @click="close">取消</NButton>
              <NButton type="primary" :loading="submitting" @click="emit('submit')">提交</NButton>
            </NSpace>
          </slot>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.okr-write-drawer {
  font-family: var(--okr-font-family);
}

/* 只在弹框形态下生效：抽屉的内容区由 NDrawerContent 自己管滚动 */
.okr-write-drawer__body {
  max-height: 62vh;
  overflow-y: auto;
}
</style>
