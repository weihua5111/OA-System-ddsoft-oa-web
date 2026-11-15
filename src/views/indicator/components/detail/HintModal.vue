<script setup lang="ts">
/**
 * 指标在线动态监测 — 提示语编辑弹窗（FR-IND-13）
 * 依赖：../../data/service
 * 被依赖：../../detail.vue
 * 约束：保存后由父页刷新展示值，DS.hintOf 读的是普通对象、本身不具备响应式。
 */
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { DS } from '../../data/service';

const props = defineProps<{ show: boolean; indicatorId: string; initialText: string }>();

const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [] }>();

const message = useMessage();
const modalStyle = { width: '560px', maxHeight: '85vh' };
const draft = ref('');
const saving = ref(false);

watch(
  () => props.show,
  open => {
    if (open) draft.value = props.initialText;
  }
);

function close() {
  emit('update:show', false);
}

async function save() {
  saving.value = true;
  try {
    await DS.mutate('hintSave', { id: props.indicatorId, text: draft.value });
    message.success('提示语已保存');
    emit('saved');
    close();
  } catch (err) {
    message.error(err instanceof Error ? err.message : '提示语保存失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="编辑提示语（业务部门手工编辑）"
    :style="modalStyle"
    @update:show="emit('update:show', $event)"
  >
    <NForm label-placement="top">
      <NFormItem label="提示内容">
        <NInput
          :value="draft"
          type="textarea"
          :rows="4"
          placeholder="填写业务口径说明，保存后覆盖自动生成文案"
          @update:value="draft = $event"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="im-hint__footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :loading="saving" @click="save">保存</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.im-hint__footer {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  gap: 10px;
}
</style>
