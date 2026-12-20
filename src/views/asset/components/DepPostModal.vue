<script setup lang="ts">
// F0-2：折旧计提弹框（选期间 → 预览计提结果 → 确认过账）。
// 依赖：@/service/api/asset、demo/index、demo/finance、cell。被依赖：finance.vue。
// 约束：过账属破坏操作必须二次确认；预览按三种折旧法计算并单列尾差；后台态失败不回退种子。
import { computed, reactive, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import { addDepPeriod, postDepreciation, previewDepreciation } from '@/service/api/asset';
import type { DepPreviewItemVO, DepPreviewLineDTO } from '@/types/api/asset';
import { db, fmtMoney } from '../demo';
import { isBackendMode } from '../demo/source';
import AsTable from './AsTable.vue';
import { moneyCell, tagCell } from './cell';

const props = defineProps<{ show: boolean }>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'posted'): void;
}>();

defineOptions({ name: 'DepPostModal' });

const modalStyle = { width: '900px' };
const message = useMessage();
const dialog = useDialog();
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({ period: '202612' });
const previewRows = ref<DepPreviewItemVO[]>([]);
const previewed = ref(false);
const posting = ref(false);

const periodOptions = computed(() => {
  const rows = db.periods.map(p => ({ label: `${p.period}（${p.status}）`, value: p.period }));
  return rows;
});

const methodLabel: Record<string, string> = {
  STRAIGHT: '平均年限法',
  DOUBLE_DECLINING: '双倍余额递减法',
  UNITS: '工作量法',
  SUM_OF_YEARS: '年数总和法'
};

const previewColumns: DataTableColumns<DepPreviewItemVO> = [
  { title: '资产', key: 'assetNo', width: 220, render: (r: DepPreviewItemVO) => `${r.assetNo} ${r.assetName ?? ''}` },
  {
    title: '方法',
    key: 'method',
    width: 132,
    render: (r: DepPreviewItemVO) => methodLabel[r.method ?? ''] ?? r.method ?? '—'
  },
  {
    title: '原值',
    key: 'originalValue',
    width: 120,
    render: (r: DepPreviewItemVO) => moneyCell(fmtMoney(Number(r.originalValue ?? 0)))
  },
  {
    title: '本期折旧',
    key: 'periodAmount',
    width: 120,
    render: (r: DepPreviewItemVO) => moneyCell(fmtMoney(Number(r.periodAmount ?? 0)))
  },
  {
    title: '累计(前)',
    key: 'accumulatedBefore',
    width: 120,
    render: (r: DepPreviewItemVO) => moneyCell(fmtMoney(Number(r.accumulatedBefore ?? 0)))
  },
  {
    title: '累计(后)',
    key: 'accumulatedAfter',
    width: 120,
    render: (r: DepPreviewItemVO) => moneyCell(fmtMoney(Number(r.accumulatedAfter ?? 0)))
  },
  {
    title: '净值',
    key: 'netValue',
    width: 120,
    render: (r: DepPreviewItemVO) => moneyCell(fmtMoney(Number(r.netValue ?? 0)))
  },
  {
    title: '尾差',
    key: 'tailAdjust',
    width: 100,
    render: (r: DepPreviewItemVO) => {
      const tail = Number(r.tailAdjust ?? 0);
      return tail ? tagCell(fmtMoney(tail), 'warning') : '—';
    }
  }
];

const totalAmount = computed(() => previewRows.value.reduce((s, r) => s + Number(r.periodAmount ?? 0), 0));
const tailCount = computed(() => previewRows.value.filter(r => Number(r.tailAdjust ?? 0) !== 0).length);
const periodStatus = computed(() => db.periods.find(p => p.period === form.period)?.status ?? '未开始');

watch(
  () => props.show,
  v => {
    if (v) {
      previewRows.value = [];
      previewed.value = false;
      const active = db.periods.find(p => p.status === '进行中');
      form.period = active?.period ?? '202612';
    }
  }
);

// 后端计提引擎的入参是按资产逐行给出的计算口径；由卡片字段组装 lines，金额一律转字符串。
function buildLines(): DepPreviewLineDTO[] {
  return db.assets
    .filter(a => a.isFixedAsset && a.valueConfirmed && !a.isDepreciatedFull)
    .map(a => {
      const monthly = a.usefulLifeMonths > 0 ? (a.originalValue * (1 - a.salvageRate)) / a.usefulLifeMonths : 0;
      const usedMonths = monthly > 0 ? Math.floor(a.accumulatedDepreciation / monthly) : 0;
      return {
        assetId: a.id,
        method: a.depMethod,
        originalValue: String(a.originalValue),
        salvageRate: String(a.salvageRate),
        usefulLife: String(a.usefulLifeMonths),
        usedMonths: String(usedMonths),
        periodUnits: '1',
        totalUnits: String(a.usefulLifeMonths)
      };
    });
}

async function doPreview(): Promise<void> {
  if (!form.period) {
    message.warning('请选择计提期间');
    return;
  }
  const period = db.periods.find(p => p.period === form.period);
  if (period?.status === '已结账') {
    message.error('该期间已结账，不能计提；请先反结账');
    return;
  }
  if (isBackendMode()) {
    // 后台态请求真实计提预览；失败不拿演示公式冒充后台结果。
    try {
      previewRows.value = await previewDepreciation({ period: form.period, lines: buildLines() });
      previewed.value = true;
      message.info('预览已生成（取自后台计提引擎）：仅展示，尚未过账');
    } catch {
      previewRows.value = [];
      previewed.value = false;
    }
    return;
  }
  // 演示态本地按直线法生成预览，公式独立实现：月折旧 = (原值-残值) / 使用月数，最后一期补尾差。
  previewRows.value = db.assets
    .filter(a => a.isFixedAsset && a.valueConfirmed && !a.isDepreciatedFull)
    .map(a => {
      const depreciable = a.originalValue * (1 - a.salvageRate);
      const monthly = a.usefulLifeMonths > 0 ? depreciable / a.usefulLifeMonths : 0;
      const isLast = a.usefulLifeMonths <= 1;
      const tail = isLast ? depreciable - a.accumulatedDepreciation - monthly : 0;
      return {
        assetId: a.id,
        assetNo: a.assetNo,
        assetName: a.name,
        method: a.depMethod,
        originalValue: String(a.originalValue),
        periodAmount: String(monthly + tail),
        accumulatedBefore: String(a.accumulatedDepreciation),
        accumulatedAfter: String(a.accumulatedDepreciation + monthly + tail),
        netValue: String(Math.max(a.salvageRate * a.originalValue, a.netValue - monthly - tail)),
        tailAdjust: String(tail)
      };
    });
  previewed.value = true;
  message.info('预览已生成：仅展示计提结果，尚未过账');
}

async function ensurePeriod(): Promise<boolean> {
  const exists = db.periods.some(p => p.period === form.period);
  if (exists) return true;
  try {
    await addDepPeriod({ period: form.period });
    return true;
  } catch {
    return false;
  }
}

async function doPost(): Promise<void> {
  if (!previewed.value || !previewRows.value.length) {
    message.warning('请先生成计提预览');
    return;
  }
  dialog.warning({
    title: '确认过账折旧计提',
    content: `确认将期间 ${form.period} 的折旧计提过账？共 ${previewRows.value.length} 件资产，合计 ${fmtMoney(totalAmount.value)} 元。过账后该期间计提记录锁定，重复过账将被拒绝。`,
    positiveText: '确认过账',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (!isBackendMode()) {
        // 演示态：把预览结果落到本地期间与折旧记录，仅存当前会话。
        const active = db.periods.find(p => p.period === form.period);
        if (active) {
          active.depAmount = totalAmount.value;
          active.assetCount = previewRows.value.length;
        }
        db.vouchers.unshift({
          id: `VC${Date.now()}`,
          period: form.period,
          voucherNo: `PZ-2026-${form.period.slice(-2)}-${String(db.vouchers.length + 1).padStart(4, '0')}`,
          assetCount: previewRows.value.length,
          amount: totalAmount.value,
          status: '已推送',
          targetSystem: '金蝶云·财务',
          pushTime: '2026-12-20 10:00'
        });
        showProxy.value = false;
        emit('posted');
        message.success('折旧已过账并生成凭证（演示数据仅存于当前会话）');
        return;
      }
      const periodReady = await ensurePeriod();
      if (!periodReady) return;
      try {
        const result = await postDepreciation({ period: form.period, lines: buildLines() });
        message.success(
          `期间 ${form.period} 已过账：${result.count ?? previewRows.value.length} 件，合计 ${fmtMoney(Number(result.totalAmount ?? totalAmount.value))} 元，凭证 ${(result.voucherNos ?? []).join('、') || '已生成'}`
        );
        showProxy.value = false;
        emit('posted');
      } catch {
        // 后台失败不回退种子，预览保持供重试
      }
    }
  });
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    title="折旧计提 · 预览与过账"
    :style="modalStyle"
    :mask-closable="false"
  >
    <div class="dep-bar">
      <NForm label-placement="left" size="small" :show-feedback="false">
        <NFormItem label="计提期间">
          <NSelect v-model:value="form.period" :options="periodOptions" class="dep-period-select" />
        </NFormItem>
      </NForm>
      <span class="dep-period-status">期间状态：{{ periodStatus }}</span>
      <NButton size="small" type="primary" @click="doPreview">生成预览</NButton>
    </div>

    <div class="dep-summary">
      <span>
        计提资产
        <strong>{{ previewRows.length }}</strong>
        件
      </span>
      <span>
        本期折旧合计
        <strong class="dep-money">{{ fmtMoney(totalAmount) }}</strong>
        元
      </span>
      <span>
        尾差调整
        <strong>{{ tailCount }}</strong>
        笔
      </span>
    </div>

    <AsTable
      v-if="previewed"
      :rows="previewRows"
      :columns="previewColumns"
      row-key="assetId"
      :page-size="10"
      :actions="[]"
      empty-text="该期间无满足计提条件的资产"
    />
    <NEmpty v-else description="选择期间后点击「生成预览」查看计提结果（尚未过账）" size="small" />

    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" :disabled="!previewed" :loading="posting" @click="doPost">
          确认过账
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.dep-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
}

.dep-period-select {
  width: 180px;
}

.dep-period-status {
  font-size: 12px;
  color: var(--text-3);
}

.dep-summary {
  display: flex;
  gap: 24px;
  align-items: center;
  margin-bottom: 12px;
  padding: 10px 12px;
  font-size: 13px;
  color: var(--text-2);
  background: var(--fill-2);
  border-radius: 6px;
}

.dep-summary strong {
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}

.dep-money {
  font-weight: 600;
}
</style>
