<script setup lang="ts">
// 20261127-chenweihua：冻结基线弹窗（名称+备注）。
// 为什么不走 pmBaselineApi.freeze：后端 projectId 是 @RequestParam（查询参数），
// 而 pm.ts 封装把整个 body 当 JSON 发，缺查询参数必 400（契约缺口已报告）。
// 这里用同一 request 实例、同一端点，把 projectId 放查询参数，不私造新接口。
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { request } from '@/service/request';
import { pmCall } from '../f7Request';

const props = defineProps<{ show: boolean; projectId: string }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'done'): void }>();

const message = useMessage();
const submitting = ref(false);
const form = ref<{ name: string; remark: string }>({ name: '', remark: '' });

watch(
  () => props.show,
  v => {
    if (v) form.value = { name: '', remark: '' };
  }
);

function close() {
  emit('update:show', false);
}

async function submit() {
  submitting.value = true;
  try {
    await pmCall<string>(
      request<string>({
        url: '/pm/baseline/freeze',
        method: 'post',
        params: { projectId: props.projectId },
        data: { name: form.value.name.trim() || null, remark: form.value.remark.trim() || null }
      })
    );
    message.success('基线已冻结，全部任务计划已快照');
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
    title="冻结基线"
    class="baseline-freeze-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <NAlert type="info" :bordered="false" class="freeze-tip">
      冻结将快照全部任务的计划开始/结束/工期/预估工时与里程碑计划日期，版本号自动 +1；冻结后改期不影响基线值。
    </NAlert>
    <NForm label-placement="top">
      <NFormItem label="基线名称">
        <NInput v-model:value="form.name" placeholder="留空则自动命名（基线 V{n}）" :maxlength="100" />
      </NFormItem>
      <NFormItem label="备注">
        <NInput
          v-model:value="form.remark"
          type="textarea"
          :rows="3"
          :maxlength="500"
          placeholder="冻结背景说明（可选）"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">冻结</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.baseline-freeze-modal {
  width: 460px;
  max-width: calc(100vw - 32px);
}
.freeze-tip {
  margin-bottom: 12px;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
