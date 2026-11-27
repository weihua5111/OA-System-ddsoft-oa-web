<script setup lang="ts">
// 20261127-chenweihua：重设基线弹窗——必选已批准变更单（pmChangeApi.page status=approved），
// 无已批准变更单时禁用提交并提示，与后端「无批准变更单重设被拒」同口径
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmBaselineApi, pmChangeApi } from '@/service/api/pm';
import type { PmChange, PmPageResult } from '@/types/api/pm';
import { pmCall } from '../f7Request';

const props = defineProps<{ show: boolean; projectId: string }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'done'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const loading = ref(false);
const loadError = ref(false);
const submitting = ref(false);
const approvedChanges = ref<PmChange[]>([]);
const form = ref<{ changeId: string | null; name: string }>({ changeId: null, name: '' });

const options = computed(() =>
  approvedChanges.value.map(c => ({
    label: `${c.changeCode ? `${c.changeCode} · ` : ''}${c.title}`,
    value: String(c.id)
  }))
);
const noApproved = computed(() => !loading.value && !loadError.value && !approvedChanges.value.length);

async function loadApproved() {
  loading.value = true;
  loadError.value = false;
  try {
    const res = await pmCall<PmPageResult<PmChange>>(
      pmChangeApi.page({ projectId: props.projectId, status: 'approved', pageNum: 1, pageSize: 200 })
    );
    approvedChanges.value = res?.rows || [];
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.show,
  v => {
    if (!v) return;
    form.value = { changeId: null, name: '' };
    loadApproved();
  }
);

const rules: FormRules = {
  changeId: { required: true, message: '请选择已批准的变更单', trigger: ['change', 'blur'] }
};

function close() {
  emit('update:show', false);
}

async function submit() {
  if (noApproved.value) return;
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }
  submitting.value = true;
  try {
    await pmCall(pmBaselineApi.reset({ changeId: form.value.changeId, name: form.value.name.trim() || null }));
    message.success('基线已重设并关联变更单');
    close();
    emit('done');
  } catch {
    // 错误全局已提示
  } finally {
    submitting.value = false;
  }
}
const modalStyle = { width: '520px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    title="重设基线"
    class="baseline-reset-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <NSpin v-if="loading" class="reset-spin" />
    <NAlert v-else-if="loadError" type="error" title="已批准变更单加载失败">
      <NButton size="small" @click="loadApproved">重试</NButton>
    </NAlert>
    <template v-else>
      <NAlert v-if="noApproved" type="warning" :bordered="false" class="reset-tip">
        暂无已批准的变更单。重设基线必须关联已批准的范围/进度变更，请先在「变更」tab 完成审批。
      </NAlert>
      <NAlert v-else type="info" :bordered="false" class="reset-tip">
        重设将按当前计划重新快照并生成新版本，全程留痕可追溯。
      </NAlert>
      <NForm ref="formRef" :model="form" :rules="rules" label-placement="top" require-mark-placement="left">
        <NFormItem label="关联变更单（已批准）" path="changeId">
          <NSelect
            v-model:value="form.changeId"
            :options="options"
            :disabled="noApproved"
            filterable
            placeholder="选择已批准的变更单"
          />
        </NFormItem>
        <NFormItem label="基线名称" path="name">
          <NInput
            v-model:value="form.name"
            placeholder="留空则自动命名（基线 V{n}）"
            :maxlength="100"
            :disabled="noApproved"
          />
        </NFormItem>
      </NForm>
    </template>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :loading="submitting" :disabled="loading || loadError || noApproved" @click="submit">
          重设
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.baseline-reset-modal {
  width: 480px;
  max-width: calc(100vw - 32px);
}
.reset-spin {
  display: flex;
  justify-content: center;
  padding: 32px 0;
}
.reset-tip {
  margin-bottom: 12px;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
