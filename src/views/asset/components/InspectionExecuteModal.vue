<script setup lang="ts">
// F0-4：点检执行弹框（逐项录入 + 读数 + 拍照占位 + 异常一键转工单）。
// 依赖：@/service/api/asset、demo/index、demo/source、cell。被依赖：maintenance.vue。
// 约束：异常必须填描述才允许转工单；转工单属写操作需二次确认；拍照仅占位（后端接真实附件）。
import { computed, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import { abnormalToWorkOrder, saveInspectionRecord } from '@/service/api/asset';
import type { AbnormalToWoDTO, InspectionRecordDTO } from '@/types/api/asset';
import type { InspectionRecordVO } from '@/types/api/asset-f0';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { InspectionTask } from '../demo/f0-types';
import { tagCell } from './cell';

const props = defineProps<{ show: boolean; task: InspectionTask | null }>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'executed', abnormal: boolean): void;
}>();

defineOptions({ name: 'InspectionExecuteModal' });

const modalStyle = { width: '820px' };
const message = useMessage();
const dialog = useDialog();
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

interface ReadingRow {
  item: string;
  standard: string;
  value: string;
  abnormal: boolean;
}
const readings = ref<ReadingRow[]>([]);
const photoCount = ref(0);
const abnormalDesc = ref('');
// 20261220-chenweihua：后台转工单按点检记录 ID 关联，提交记录后才有；演示态不用。
const lastRecordId = ref('');

const defaultItems = [
  { item: '设备外观', standard: '无破损、无漏油' },
  { item: '运行温度', standard: '≤ 60 ℃' },
  { item: '压力/真空', standard: '在额定区间' },
  { item: '安全装置', standard: '齐全有效' }
];

watch(
  () => props.show,
  v => {
    if (v) {
      readings.value = defaultItems.map(i => ({
        ...i,
        value: '',
        abnormal: false
      }));
      photoCount.value = 0;
      abnormalDesc.value = '';
      lastRecordId.value = '';
    }
  }
);

const hasAbnormal = computed(() => readings.value.some(r => r.abnormal));
const assetOptions = computed(() => db.assets.slice(0, 8).map(a => ({ label: a.name, value: a.assetNo })));
const selectedAsset = ref('');

const readingColumns: DataTableColumns<ReadingRow> = [
  { title: '点检项', key: 'item', width: 140 },
  {
    title: '标准',
    key: 'standard',
    minWidth: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '实测读数',
    key: 'value',
    width: 180,
    // naive DataTable render 签名为 (rowData, rowIndex)，行数据在第一个参数
    render: (row: ReadingRow) => {
      return row.value || '—';
    }
  },
  {
    title: '判定',
    key: 'abnormal',
    width: 96,
    render: (row: ReadingRow) => tagCell(row.abnormal ? '异常' : '正常', row.abnormal ? 'error' : 'success')
  }
];

function setReading(row: ReadingRow, value: string): void {
  row.value = value;
  // 读数小于标准阈值示例：含「低」「超」等描述即标异常，真实判定由后端规则处理。
  row.abnormal = /低|超|异|泄露|漏/.test(value);
}

function takePhoto(): void {
  // 拍照留痕占位：后端接真实附件后替换为上传组件，此处仅模拟一张照片。
  photoCount.value += 1;
  message.info(`已记录第 ${photoCount.value} 张现场照片（拍照留痕占位）`);
}

async function submit(): Promise<void> {
  if (!props.task) return;
  const empty = readings.value.find(r => !r.value.trim());
  if (empty) {
    message.warning(`请录入「${empty.item}」的实测读数`);
    return;
  }
  if (hasAbnormal.value && !abnormalDesc.value.trim()) {
    message.warning('存在异常项，请填写异常描述');
    return;
  }
  // 20261220-chenweihua：readings 传 JSON 文本；照片与经纬度是占位，后台态不传，避免把假附件 ID / 假坐标写进库。
  const payload: InspectionRecordDTO = {
    taskId: props.task.id,
    result: hasAbnormal.value ? 'ABNORMAL' : 'NORMAL',
    abnormalDesc: abnormalDesc.value.trim() || undefined,
    readings: JSON.stringify(Object.fromEntries(readings.value.map(r => [r.item, r.value])))
  };
  if (isBackendMode()) {
    try {
      const vo: InspectionRecordVO = await saveInspectionRecord(payload);
      lastRecordId.value = vo.id ?? '';
      emit('executed', hasAbnormal.value);
      if (hasAbnormal.value) {
        message.success('点检记录已提交（已同步后台），可继续把异常转工单');
        return;
      }
      message.success('点检记录已提交（已同步后台）');
      showProxy.value = false;
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  db.inspectionRecords.unshift({
    id: `IR${Date.now()}`,
    taskId: props.task.id,
    assetNo: props.task.taskNo,
    result: hasAbnormal.value ? '异常' : '正常',
    readings: readings.value.map(r => `${r.item}:${r.value}`).join(' / '),
    photo: photoCount.value > 0,
    abnormalDesc: abnormalDesc.value.trim() || undefined,
    time: '2026-12-20 10:00',
    operator: props.task.assignee
  });
  showProxy.value = false;
  emit('executed', hasAbnormal.value);
  message.success('点检记录已提交（演示数据仅存于当前会话）');
}

function toWorkOrder(): void {
  if (!props.task || !hasAbnormal.value) {
    message.warning('当前无异常项可转工单');
    return;
  }
  // 20261220-chenweihua：后台按点检记录转工单（recordId），资产由记录带出，不需要也不接受前端指定资产。
  if (isBackendMode()) {
    if (!lastRecordId.value) {
      message.warning('请先提交点检记录，再转工单（后台按点检记录关联工单）');
      return;
    }
    dialog.warning({
      title: '异常转工单',
      content: `确认将异常「${abnormalDesc.value.trim()}」转为工单？工单将关联本次点检记录。`,
      positiveText: '确认转单',
      negativeText: '取消',
      onPositiveClick: async () => {
        const payload: AbnormalToWoDTO = {
          recordId: lastRecordId.value,
          remark: abnormalDesc.value.trim() || undefined
        };
        try {
          const vo = await abnormalToWorkOrder(payload);
          message.success(`异常已转工单 ${vo.workOrderNo ?? ''}（已同步后台）`);
          showProxy.value = false;
        } catch {
          // 请求层已原样弹出后端错误
        }
      }
    });
    return;
  }
  if (!selectedAsset.value) {
    message.warning('请选择异常资产');
    return;
  }
  dialog.warning({
    title: '异常转工单',
    content: `确认将异常「${abnormalDesc.value.trim()}」转为报修工单？工单将关联原点检记录 ${props.task.taskNo}。`,
    positiveText: '确认转单',
    negativeText: '取消',
    onPositiveClick: () => {
      // 20261220-chenweihua：后台分支已在上方按 recordId 处理，这里只走演示态写种子。
      const no = `WO-20261220-${String(db.workOrders.length + 1).padStart(5, '0')}`;
      db.workOrders.unshift({
        id: `W${Date.now()}`,
        orderNo: no,
        type: '巡检异常',
        source: '巡检',
        assetNo: selectedAsset.value,
        assetName: db.assets.find(a => a.assetNo === selectedAsset.value)?.name ?? '',
        location: '',
        criticality: 'B',
        reporter: props.task!.assignee,
        reportTime: '2026-12-20 10:05',
        faultCode: '',
        faultName: '点检异常',
        urgency: '紧急',
        status: '已报修',
        laborCost: 0,
        spareCost: 0,
        outsourceCost: 0,
        spares: [],
        reworkCount: 0
      });
      message.success(`异常已转工单 ${no}（演示数据仅存于当前会话）`);
    }
  });
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="点检执行 · 逐项录入" :style="modalStyle" :mask-closable="false">
    <div class="insp-head">
      <span v-if="task">任务 {{ task.taskNo }} · {{ task.plan }} · 执行人 {{ task.assignee }}</span>
      <NButton size="small" @click="takePhoto">＋ 拍照留痕（{{ photoCount }}）</NButton>
    </div>
    <NDataTable
      size="small"
      :bordered="false"
      :columns="readingColumns"
      :data="readings"
      :row-key="(r: ReadingRow) => r.item"
    />
    <div class="insp-inputs">
      <div v-for="row in readings" :key="row.item" class="insp-input-row">
        <span>{{ row.item }}：</span>
        <NInput
          :value="row.value"
          size="tiny"
          placeholder="录入实测读数"
          @update:value="(v: string) => setReading(row, v)"
        />
      </div>
    </div>
    <NFormItem label="异常描述" :show-feedback="false">
      <NInput v-model:value="abnormalDesc" type="textarea" :rows="2" placeholder="存在异常时必填，将随工单流转" />
    </NFormItem>
    <div class="insp-to-wo">
      <NSelect
        v-if="!isBackendMode()"
        v-model:value="selectedAsset"
        filterable
        :options="assetOptions"
        placeholder="选择异常资产"
        class="insp-asset-select"
      />
      <NButton size="small" :disabled="!hasAbnormal" @click="toWorkOrder">异常转工单</NButton>
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="submit">提交点检记录</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.insp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  font-size: 13px;
  color: var(--text-2);
}

.insp-inputs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 16px;
  margin: 12px 0;
}

.insp-input-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-2);
}

.insp-to-wo {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-top: 12px;
  padding: 10px 12px;
  background: var(--fill-2);
  border-radius: 6px;
}

.insp-asset-select {
  width: 320px;
}
</style>
