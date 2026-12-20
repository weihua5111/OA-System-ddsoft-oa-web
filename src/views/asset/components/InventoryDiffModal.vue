<script setup lang="ts">
// F0-8：盘点差异处理弹框（确认后回写台账位置/状态/责任人）。
// 依赖：@/service/api/asset、demo/index、demo/source。被依赖：inventory.vue。
// 约束：回写属破坏操作必须二次确认；只有位置不符类才回写位置；处理后留事件流水。
import { computed, reactive, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { confirmInventoryDiff } from '@/service/api/asset';
import type { DiffConfirmDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';

const props = defineProps<{ show: boolean; row: DiffRow | null }>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'confirmed'): void;
}>();

defineOptions({ name: 'InventoryDiffModal' });

interface DiffRow {
  assetId: string;
  assetNo: string;
  assetName: string;
  diffType: string;
  planLocation?: string;
  actualLocation?: string;
}
const modalStyle = { width: '560px' };
const message = useMessage();
const dialog = useDialog();
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({ conclusion: '', writeback: true, targetField: 'location', targetValue: '' });

watch(
  () => props.show,
  v => {
    if (v) {
      Object.assign(form, { conclusion: '', writeback: true, targetField: 'location', targetValue: '' });
      if (props.row?.diffType === '位置不符') {
        form.targetField = 'location';
        form.targetValue = props.row.actualLocation ?? '';
      }
    }
  }
);

const canWriteback = computed(() => props.row?.diffType === '位置不符' || props.row?.diffType === '状态不符');

function submit(): void {
  if (!form.conclusion.trim()) {
    message.warning('请填写处理结论');
    return;
  }
  if (form.writeback && canWriteback.value && !form.targetValue.trim()) {
    message.warning('回写目标值不能为空');
    return;
  }
  dialog.warning({
    title: '确认差异处理并回写台账',
    content: `确认处理「${props.row?.assetNo ?? ''}」的差异？${form.writeback ? `将回写资产的${form.targetField === 'location' ? '位置' : '状态'}为「${form.targetValue}」，并写入事件流水。` : '仅记录处理结论，不回写台账。'}`,
    positiveText: '确认处理',
    negativeText: '取消',
    onPositiveClick: async () => {
      const payload: DiffConfirmDTO = {
        resultId: props.row?.assetId ?? '',
        conclusion: form.conclusion.trim(),
        writeback: form.writeback,
        targetField: form.targetField,
        targetValue: form.targetValue
      };
      if (isBackendMode()) {
        try {
          await confirmInventoryDiff(payload);
          message.success('差异已处理并回写台账（已同步后台）');
          showProxy.value = false;
          emit('confirmed');
        } catch {
          // 请求层已原样弹出后端错误
        }
        return;
      }
      if (form.writeback && canWriteback.value) {
        const asset = db.assets.find(a => a.assetNo === props.row?.assetNo);
        if (asset && form.targetField === 'location') asset.locationPath = form.targetValue;
      }
      db.events.unshift({
        id: `EV${Date.now()}`,
        assetId: props.row?.assetId ?? '',
        type: '盘点回写',
        time: '2026-12-20 10:15',
        operator: '王建国',
        dept: '资产管理部',
        location: form.targetValue || '',
        source: '任务',
        note: form.conclusion.trim()
      });
      const result = db.inventoryResults.find(r => r.assetNo === props.row?.assetNo && r.handleStatus === '待处理');
      if (result) {
        result.handleStatus = '已处理';
        result.conclusion = form.conclusion.trim();
        result.reviewer = '王建国';
      }
      showProxy.value = false;
      emit('confirmed');
      message.success('差异已处理并回写台账（演示数据仅存于当前会话）');
    }
  });
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="盘点差异处理" :style="modalStyle" :mask-closable="false">
    <NDescriptions :column="1" size="small" label-placement="left" bordered>
      <NDescriptionsItem label="资产">{{ row ? `${row.assetName}（${row.assetNo}）` : '—' }}</NDescriptionsItem>
      <NDescriptionsItem label="差异类型">{{ row?.diffType ?? '—' }}</NDescriptionsItem>
      <NDescriptionsItem v-if="row?.planLocation" label="账载位置">{{ row.planLocation }}</NDescriptionsItem>
      <NDescriptionsItem v-if="row?.actualLocation" label="实盘位置">{{ row.actualLocation }}</NDescriptionsItem>
    </NDescriptions>
    <NForm label-placement="left" label-width="84" size="small" class="diff-form">
      <NFormItem label="处理结论">
        <NInput v-model:value="form.conclusion" type="textarea" :rows="2" placeholder="说明差异原因与处理依据" />
      </NFormItem>
      <NFormItem label="回写台账">
        <NSwitch v-model:value="form.writeback" />
      </NFormItem>
      <NFormItem v-if="form.writeback && canWriteback" label="回写字段">
        <NSelect
          v-model:value="form.targetField"
          :options="[
            { label: '位置', value: 'location' },
            { label: '状态', value: 'status' }
          ]"
        />
      </NFormItem>
      <NFormItem v-if="form.writeback && canWriteback" label="目标值">
        <NInput v-model:value="form.targetValue" placeholder="回写后的值" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="submit">确认处理</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.diff-form {
  margin-top: 16px;
}
</style>
