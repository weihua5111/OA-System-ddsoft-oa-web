<script setup lang="ts">
// 20261220-chenweihua：设备报修弹框，演示态生成工单并按资产关键度写入 SLA 响应/修复时限。
// 依赖：naive-ui、../demo、../demo/source、../demo/types。被依赖：work-order.vue。
// 约束：终态资产不可报修（04 册 R-OP-030）；后台态不发请求、不假成功。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { db, isFinalStatus } from '../demo';
import { isBackendMode } from '../demo/source';
import type { Criticality, WorkOrder } from '../demo/types';

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submitted', orderNo: string): void;
}>();
defineOptions({ name: 'WorkOrderReportModal' });

const BACKEND_PENDING_MSG = '工单写操作待后端批次 2 接入，暂不可用';
const message = useMessage();
const modalStyle = { width: '600px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

// 20261220-chenweihua：demo 无关键度→SLA 映射，按种子量级定义（A 30 分/4 小时，B 2 小时/24 小时，C 24 小时/72 小时）。
const SLA_MINUTES: Record<Criticality, { response: number; repair: number }> = {
  A: { response: 30, repair: 240 },
  B: { response: 120, repair: 1440 },
  C: { response: 1440, repair: 4320 }
};

const form = reactive({
  assetNo: '',
  faultCode: 'FC-SMT-03',
  urgency: '紧急' as WorkOrder['urgency'],
  reporter: '周鹏',
  desc: ''
});

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, { assetNo: '', faultCode: 'FC-SMT-03', urgency: '紧急', reporter: '周鹏', desc: '' });
  }
);

const faultOptions = computed(() =>
  db.faultCodes.flatMap(g => g.children.map(c => ({ label: `${c.code} ${c.name}`, value: c.code })))
);

const assetOptions = computed(() => db.assets.map(a => ({ label: `${a.name}（${a.assetNo}）`, value: a.assetNo })));

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function fmtDateTime(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function fmtCompactDate(d: Date): string {
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
}

function addMinutes(base: Date, minutes: number): Date {
  return new Date(base.getTime() + minutes * 60000);
}

function submitReport(): void {
  if (isBackendMode()) {
    message.warning(BACKEND_PENDING_MSG);
    return;
  }
  const asset = db.assets.find(a => a.assetNo === form.assetNo);
  if (!asset) {
    message.warning('请选择报修资产');
    return;
  }
  if (isFinalStatus(asset.status)) {
    message.error(`资产状态为「${asset.status}」，终态资产不可报修（04 册 R-OP-030）`);
    return;
  }
  if (!form.desc.trim()) {
    message.warning('请填写故障现象');
    return;
  }
  const fault = db.faultCodes.flatMap(g => g.children).find(c => c.code === form.faultCode);
  const now = new Date();
  const sla = SLA_MINUTES[asset.criticality] ?? SLA_MINUTES.C;
  const reportTime = fmtDateTime(now);
  const responseDeadline = fmtDateTime(addMinutes(now, sla.response));
  const repairDeadline = fmtDateTime(addMinutes(now, sla.repair));
  const no = `WO-${fmtCompactDate(now)}-${String(db.workOrders.length + 1).padStart(5, '0')}`;
  db.workOrders.unshift({
    id: `W${Date.now()}`,
    orderNo: no,
    type: 'CM',
    source: '报修',
    assetNo: asset.assetNo,
    assetName: asset.name,
    location: asset.locationPath.split('/').pop() ?? '',
    criticality: asset.criticality,
    reporter: form.reporter,
    reportTime,
    faultCode: form.faultCode,
    faultName: fault?.name ?? '未知故障',
    urgency: form.urgency,
    status: '已报修',
    responseDeadline,
    repairDeadline,
    laborCost: 0,
    spareCost: 0,
    outsourceCost: 0,
    spares: [],
    reworkCount: 0
  });
  emit('submitted', no);
  showProxy.value = false;
  message.success(
    `报修成功：${no}，关键度 ${asset.criticality} 已生成 SLA（响应 ${responseDeadline} / 修复 ${repairDeadline}）`
  );
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="设备报修" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="88" size="small">
      <NFormItem label="报修资产">
        <NSelect
          v-model:value="form.assetNo"
          filterable
          :options="assetOptions"
          placeholder="终态资产不可选（后端同样校验）"
        />
      </NFormItem>
      <NFormItem label="故障码"><NSelect v-model:value="form.faultCode" :options="faultOptions" /></NFormItem>
      <NFormItem label="紧急程度">
        <NSelect v-model:value="form.urgency" :options="['普通', '紧急', '特急'].map(v => ({ label: v, value: v }))" />
      </NFormItem>
      <NFormItem label="报修人"><NInput v-model:value="form.reporter" /></NFormItem>
      <NFormItem label="故障现象">
        <NInput v-model:value="form.desc" type="textarea" :rows="3" placeholder="描述现象、发生时间与影响范围" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="submitReport">提交报修</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
