<script setup lang="ts">
const props = withDefaults(defineProps<Props>(), {
  show: false,
  type: '',
  data: '',
  name: '',
  cls: ''
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'change', data: any, cls: string): void;
}>();

/**
 * 样式设计器占位组件
 * TODO: 待从j前端完整迁移 Designer 功能
 */
defineOptions({ name: 'Designer' });

interface Props {
  show?: boolean;
  type?: string;
  data?: any;
  name?: string;
  cls?: string;
}

function handleClose() {
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="props.show"
    :mask-closable="false"
    preset="card"
    title="样式设计"
    :style="{ width: '800px' }"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <NSpace vertical>
      <NAlert type="info">样式设计器组件待实现，请联系开发人员完成功能迁移。</NAlert>
      <NText>类型: {{ props.type }}</NText>
      <NText>名称: {{ props.name }}</NText>
    </NSpace>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭</NButton>
        <NButton type="primary" @click="emit('change', props.data, props.cls)">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
