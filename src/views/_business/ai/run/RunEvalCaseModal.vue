<script setup lang="ts">
/**
 * 运行记录加入评测集弹窗。20261228-chenweihua：复用本次运行输入作为用例，可填写期望文本与判定方式。
 */
import { ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NInput, NModal, NSelect, NSpace, NSwitch, useMessage } from 'naive-ui';
import { createEvalCase } from '@/service/api/ai';
import type { AiRun } from '@/types/api/ai';
import { errText } from '../shared';

const props = defineProps<{ show: boolean; run: AiRun | null }>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void; (e: 'saved'): void }>();

defineOptions({ name: 'AiRunEvalCaseModal' });

const message = useMessage();
const saving = ref(false);
const form = ref({ name: '', expectedText: '', matchMode: 'CONTAINS', enabled: true });

watch(
  () => props.show,
  show => {
    if (!show || !props.run) return;
    form.value = {
      name: `运行 #${props.run.id.slice(-6)}`,
      expectedText: '',
      matchMode: 'CONTAINS',
      enabled: true
    };
  }
);

async function save(): Promise<void> {
  if (!props.run?.agentId) {
    message.warning('该运行未关联智能体，无法加入评测集');
    return;
  }
  if (!form.value.name.trim()) {
    message.warning('请填写用例名称');
    return;
  }
  saving.value = true;
  try {
    await createEvalCase({
      name: form.value.name.trim(),
      agentId: props.run.agentId,
      inputText: props.run.inputText || '',
      expectedText: form.value.expectedText.trim(),
      matchMode: form.value.matchMode,
      enabled: form.value.enabled
    });
    message.success('已加入评测集');
    emit('update:show', false);
    emit('saved');
  } catch (e) {
    message.error(errText(e));
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NModal :show="show" preset="card" title="加入评测集" style="width: 560px" @update:show="emit('update:show', $event)">
    <NForm :model="form" label-placement="left" label-width="90">
      <NFormItem label="用例名称">
        <NInput v-model:value="form.name" maxlength="80" placeholder="如：请假制度咨询" />
      </NFormItem>
      <NFormItem label="测试输入">
        <NInput :value="run?.inputText || ''" type="textarea" :rows="3" disabled />
      </NFormItem>
      <NFormItem label="判定方式">
        <NSelect
          v-model:value="form.matchMode"
          :options="[
            { label: '回答包含期望文本', value: 'CONTAINS' },
            { label: '回答不包含期望文本', value: 'NOT_CONTAINS' }
          ]"
        />
      </NFormItem>
      <NFormItem label="期望文本">
        <NInput
          v-model:value="form.expectedText"
          type="textarea"
          :rows="2"
          placeholder="可选；填写后按包含/不包含判定，留空仅判断运行是否成功"
        />
      </NFormItem>
      <NFormItem label="启用">
        <NSwitch v-model:value="form.enabled" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="saving" @click="save">保存用例</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
