<script setup lang="ts">
// 20261219-chenweihua：单据中心（9 类生命周期单据 + 状态机 + 生效/冲销演示）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、components/cell、vue-router。
// 被依赖：路由 /asset/bill。
// 约束：审批 ≠ 生效；已生效不可编辑只能冲销；在途单据同一资产唯一（02 册 R-BL-001/003/010）。
import { computed, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { type DataTableColumns, useMessage } from 'naive-ui';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import { moneyCell, numCell, tagCell, toneFrom, twoLineCell } from './components/cell';
import { approveTone, billTypeLabel, db, effectTone, fmtMoney, kpi } from './demo';
import { blockDemoWrite } from './demo/source';
import type { Bill, BillType } from './demo/types';

defineOptions({ name: 'AssetBill' });

const route = useRoute();
const message = useMessage();

const activeType = ref<'ALL' | BillType>('ALL');
const detail = ref<Bill | null>(null);
const detailShow = computed({
  get: () => detail.value !== null,
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});
const createShow = ref(false);
const modalStyle = { width: '640px' };

const form = reactive({
  type: 'RECV' as BillType,
  title: '',
  applicant: '吴磊',
  dept: '研发部',
  reason: '',
  assetNos: [] as string[]
});

const typeTabs = computed(() => [
  { label: '全部', value: 'ALL' as const, count: db.bills.length },
  ...(['IN', 'RECV', 'RET', 'BORROW', 'RETURN', 'TRANSFER', 'CHANGE', 'SCRAP', 'DISPOSE', 'LOSS'] as BillType[]).map(
    t => ({
      label: billTypeLabel[t],
      value: t,
      count: db.bills.filter(b => b.type === t).length
    })
  )
]);

const rows = computed(() => {
  const no = String(route.query.billNo ?? '');
  return db.bills.filter(b => {
    if (no && b.billNo !== no) return false;
    if (activeType.value !== 'ALL' && b.type !== activeType.value) return false;
    return true;
  });
});

const columns: DataTableColumns<Bill> = [
  { title: '单据', key: 'billNo', width: 260, render: (r: Bill) => twoLineCell(r.title, r.billNo) },
  { title: '类型', key: 'type', width: 96, render: (r: Bill) => tagCell(billTypeLabel[r.type], 'info') },
  { title: '申请人', key: 'applicant', width: 132, render: (r: Bill) => twoLineCell(r.applicant, r.dept) },
  { title: '申请时间', key: 'applyTime', width: 148 },
  {
    title: '审批',
    key: 'approveStatus',
    width: 88,
    render: (r: Bill) => tagCell(r.approveStatus, approveTone[r.approveStatus])
  },
  {
    title: '生效',
    key: 'effectStatus',
    width: 96,
    render: (r: Bill) => tagCell(r.effectStatus, effectTone[r.effectStatus])
  },
  { title: '资产数', key: 'assetCount', width: 80, render: (r: Bill) => numCell(r.assetCount) },
  {
    title: '金额',
    key: 'amount',
    width: 110,
    render: (r: Bill) => (r.amount !== undefined ? moneyCell(fmtMoney(r.amount)) : '—')
  }
];

const itemStatusTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  已执行: 'success',
  执行失败: 'error',
  待执行: 'warning'
};

const itemColumns: DataTableColumns<any> = [
  { title: '资产', key: 'assetNo', width: 200, render: (r: any) => twoLineCell(r.assetName, r.assetNo) },
  { title: '数量', key: 'quantity', width: 72, render: (r: any) => numCell(r.quantity) },
  { title: '变更前', key: 'before', minWidth: 180, ellipsis: { tooltip: true }, render: (r: any) => r.before ?? '—' },
  { title: '变更后', key: 'after', minWidth: 200, ellipsis: { tooltip: true }, render: (r: any) => r.after ?? '—' },
  {
    title: '行状态',
    key: 'itemStatus',
    width: 96,
    render: (r: any) => tagCell(r.itemStatus, toneFrom(itemStatusTone, r.itemStatus))
  }
];

/** 审批轨迹（演示：按单据状态推导，正式由流程引擎回传） */
const flowSteps = computed(() => {
  const b = detail.value;
  if (!b) return [];
  const steps = [{ label: '提交申请', time: b.applyTime, done: true, actor: b.applicant }];
  steps.push({
    label: '部门负责人审批',
    time: b.approveStatus === '草稿' ? '—' : b.applyTime,
    done: b.approveStatus === '已通过' || b.approveStatus === '已驳回',
    actor: '部门负责人'
  });
  steps.push({
    label: '资产管理员审批',
    time: b.approveStatus === '已通过' ? b.applyTime : '—',
    done: b.approveStatus === '已通过',
    actor: '李敏'
  });
  steps.push({
    label: '执行生效',
    time: b.effectTime ?? '—',
    done: b.effectStatus === '已生效',
    actor: b.applicant
  });
  return steps;
});

function openDetail(row: Bill): void {
  detail.value = row;
}

function effect(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  const b = detail.value;
  if (!b) return;
  if (b.approveStatus !== '已通过') {
    message.error(`审批状态为「${b.approveStatus}」，只有已通过的单据可执行生效（02 册 R-BL-001）`);
    return;
  }
  if (b.effectStatus === '已生效') {
    message.warning('该单据已生效，不可重复执行');
    return;
  }
  b.effectStatus = '已生效';
  b.effectTime = '2026-12-19 10:30';
  b.items.forEach(i => {
    i.itemStatus = '已执行';
  });
  message.success(`单据 ${b.billNo} 已生效，台账与事件流水同步更新（演示）`);
}

function reverse(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  const b = detail.value;
  if (!b) return;
  if (b.effectStatus !== '已生效') {
    message.warning('只有已生效单据可冲销；未生效单据请用作废');
    return;
  }
  message.error('冲销前置校验：该资产在源单据之后已被其他单据改变，请先冲销后续单据（02 册 R-BL-111）');
}

function submitCreate(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  if (!form.title.trim() || !form.reason.trim()) {
    message.warning('单据标题与申请原因为必填项');
    return;
  }
  const no = `BL-20261219-${String(db.bills.length + 1).padStart(5, '0')}`;
  db.bills.unshift({
    id: `B${Date.now()}`,
    billNo: no,
    type: form.type,
    title: form.title.trim(),
    applicant: form.applicant,
    dept: form.dept,
    applyTime: '2026-12-19 10:20',
    reason: form.reason.trim(),
    approveStatus: '草稿',
    effectStatus: '未生效',
    assetCount: form.assetNos.length || 1,
    items: (form.assetNos.length ? form.assetNos : ['PC-HQ-2025-000104']).map(no2 => {
      const a = db.assets.find(x => x.assetNo === no2);
      return {
        assetNo: no2,
        assetName: a?.name ?? '—',
        quantity: 1,
        before: a ? `状态=${a.status}` : '—',
        after: '待执行',
        itemStatus: '待执行' as const
      };
    })
  });
  createShow.value = false;
  message.success(`草稿已保存：${no}（提交后进入审批流）`);
}

const assetOptions = computed(() =>
  db.assets
    .filter(a => a.status === 'IDLE' || a.status === 'INUSE')
    .map(a => ({ label: `${a.name}（${a.assetNo}）`, value: a.assetNo }))
);

function demoNotice(text: string, ok = false): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;
  if (ok) message.success(text);
  else message.info(text);
}
</script>

<template>
  <AsPage
    title="单据中心"
    desc="资产状态只能由单据生效改变；审批通过 ≠ 生效；已生效单据不可编辑，只能冲销；同一资产同一类型只能有一张在途单据。"
  >
    <template #actions>
      <NButton size="small" type="primary" @click="createShow = true">＋ 新建单据</NButton>
    </template>

    <div class="kpi-grid">
      <AsKpi
        label="在途单据"
        :value="kpi.billInflight.value"
        sub="审批中 + 已通过未生效"
        icon="mdi:file-clock-outline"
        tone="primary"
      />
      <AsKpi
        label="超期未完成"
        :value="kpi.billOverdue.value"
        sub="超过期望完成日期"
        icon="mdi:timer-alert-outline"
        tone="warning"
      />
      <AsKpi
        label="已驳回"
        :value="kpi.billRejected.value"
        sub="需修改后重新提交"
        icon="mdi:file-cancel-outline"
        tone="danger"
      />
      <AsKpi
        label="本月已生效"
        :value="db.bills.filter(b => b.effectStatus === '已生效').length"
        sub="生效后写入台账与事件流水"
        icon="mdi:check-decagram-outline"
        tone="success"
      />
    </div>

    <AsPanel title="单据列表" :extra="`${rows.length} 张 · 「查看」看明细与审批轨迹`">
      <template #extra>
        <NSpace :size="4">
          <NButton
            v-for="t in typeTabs"
            :key="t.value"
            size="tiny"
            :type="activeType === t.value ? 'primary' : 'default'"
            quaternary
            @click="activeType = t.value"
          >
            {{ t.label }}（{{ t.count }}）
          </NButton>
        </NSpace>
      </template>

      <AsTable
        :rows="rows"
        :columns="columns"
        :search-keys="['billNo', 'title', 'applicant', 'dept', 'reason']"
        search-placeholder="搜索单据号 / 标题 / 申请人"
        :filters="[
          {
            key: 'approveStatus',
            label: '审批状态',
            options: ['草稿', '审批中', '已通过', '已驳回', '已撤回'].map(v => ({ label: v, value: v }))
          },
          {
            key: 'effectStatus',
            label: '生效状态',
            options: ['未生效', '已生效', '部分生效', '已作废'].map(v => ({ label: v, value: v }))
          }
        ]"
        :actions="['view']"
        :page-size="10"
        @view="openDetail"
      />
    </AsPanel>

    <NDrawer v-model:show="detailShow" :width="900" placement="right">
      <NDrawerContent v-if="detail" :title="`${detail.title}`" closable>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="单据号">{{ detail.billNo }}</NDescriptionsItem>
          <NDescriptionsItem label="类型">{{ billTypeLabel[detail.type] }}</NDescriptionsItem>
          <NDescriptionsItem label="申请人 / 部门">{{ detail.applicant }} / {{ detail.dept }}</NDescriptionsItem>
          <NDescriptionsItem label="申请时间">{{ detail.applyTime }}</NDescriptionsItem>
          <NDescriptionsItem label="审批状态">
            <NTag size="small" :bordered="false" :type="approveTone[detail.approveStatus]">
              {{ detail.approveStatus }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="生效状态">
            <NTag size="small" :bordered="false" :type="effectTone[detail.effectStatus]">
              {{ detail.effectStatus }}
            </NTag>
            <span v-if="detail.effectTime" class="inline-note">{{ detail.effectTime }}</span>
          </NDescriptionsItem>
          <NDescriptionsItem label="流程实例">{{ detail.flowInstanceId ?? '未启动（草稿）' }}</NDescriptionsItem>
          <NDescriptionsItem label="期望完成">{{ detail.expectedDate ?? '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="申请原因" :span="2">{{ detail.reason }}</NDescriptionsItem>
        </NDescriptions>

        <div class="block-title">审批与生效轨迹</div>
        <div class="flow">
          <div v-for="(s, i) in flowSteps" :key="i" class="flow-step" :class="{ 'is-done': s.done }">
            <span class="flow-dot" />
            <span class="flow-main">
              <strong>{{ s.label }}</strong>
              <span>{{ s.actor }} · {{ s.time }}</span>
            </span>
          </div>
        </div>

        <div class="block-title">单据明细（{{ detail.items.length }} 行）</div>
        <NDataTable
          size="small"
          :bordered="false"
          :columns="itemColumns"
          :data="detail.items"
          :row-key="(r: any) => r.assetNo"
        />

        <div class="rule-note">
          规则：草稿可删除，非草稿一律不可删除；已生效单据只能冲销（生成反向单据）；冲销前必须校验资产当前值与源单据生效后一致。
        </div>

        <template #footer>
          <NSpace>
            <NButton size="small" type="primary" @click="effect">执行生效</NButton>
            <NButton size="small" @click="reverse">冲销</NButton>
            <NButton size="small" @click="demoNotice('已生成审批待办（演示）')">催办</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="createShow" preset="card" title="新建单据" :style="modalStyle" :mask-closable="false">
      <NForm label-placement="left" label-width="88" size="small">
        <NFormItem label="单据类型">
          <NSelect
            v-model:value="form.type"
            :options="(Object.keys(billTypeLabel) as BillType[]).map(t => ({ label: billTypeLabel[t], value: t }))"
          />
        </NFormItem>
        <NFormItem label="标题">
          <NInput v-model:value="form.title" placeholder="如：研发部领用台式机 2 台" />
        </NFormItem>
        <NFormItem label="申请人"><NInput v-model:value="form.applicant" /></NFormItem>
        <NFormItem label="部门"><NInput v-model:value="form.dept" /></NFormItem>
        <NFormItem label="涉及资产">
          <NSelect
            v-model:value="form.assetNos"
            multiple
            :options="assetOptions"
            placeholder="可多选，冲突资产会提示在途单据"
          />
        </NFormItem>
        <NFormItem label="申请原因"><NInput v-model:value="form.reason" type="textarea" :rows="2" /></NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton size="small" @click="createShow = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitCreate">保存草稿</NButton>
        </NSpace>
      </template>
    </NModal>
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.inline-note {
  margin-left: 8px;
  font-size: 12px;
  color: var(--text-3);
}

.block-title {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.flow {
  display: flex;
  flex-direction: column;
}

.flow-step {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 8px 6px;
  border-bottom: 1px solid var(--line-color);
}

.flow-step:last-child {
  border-bottom: 0;
}

.flow-dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  margin-top: 6px;
  background: var(--text-4);
  border-radius: 50%;
}

.flow-step.is-done .flow-dot {
  background: rgb(var(--primary-color));
}

.flow-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.flow-main strong {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.flow-main span {
  font-size: 12px;
  color: var(--text-3);
}

.rule-note {
  margin-top: 16px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-2);
}
</style>
