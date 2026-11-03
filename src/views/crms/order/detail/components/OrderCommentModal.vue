<script setup lang="ts">
/**
 * 订单详情 · 评论弹窗
 *
 * 20261029-chenweihua：原型在订单动态的每条跟进上有「评论」行内动作，
 * 点开是「评论(3)」的浮层，底下是「请输入评论内容」的输入框。
 * 后端没有评论表（进度总表 BP-04），这里保留浮层与输入框，
 * 提交按钮禁用并说明原因 —— 不塞假评论，也不给一个点了没反应的按钮。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NEmpty, NInput, NModal, NSpace, NTooltip } from 'naive-ui';

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 评论条数 */
  count?: number;
}

const props = withDefaults(defineProps<Props>(), { count: 0 });

const emit = defineEmits<{
  'update:show': [value: boolean];
}>();

/** 评论输入 */
const content = ref('');

/** 打开时清空输入 */
watch(
  () => props.show,
  () => {
    if (props.show) content.value = '';
  }
);

/** 弹窗标题（原型是「评论(3)」这种带条数的标题） */
const title = computed(() => `评论(${props.count})`);
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '520px', maxHeight: '85vh' }"
    class="order-comment"
    :title="title"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => emit('update:show', v)"
  >
    <NEmpty description="未查询到相关数据" size="small" />

    <NInput
      :value="content"
      type="textarea"
      :rows="3"
      class="order-comment__input"
      placeholder="请输入评论内容"
      @update:value="v => (content = v)"
    />

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NTooltip>
          <template #trigger>
            <NButton type="primary" disabled>确定</NButton>
          </template>
          后端暂无评论表（进度总表 BP-04），接入评论接口后此处可提交评论
        </NTooltip>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.order-comment__input {
  margin-top: 12px;
}
</style>
