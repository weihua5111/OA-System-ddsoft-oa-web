<script setup lang="ts">
// 20261219-chenweihua：维修工单（报修 → 受理 → 派工 → 处理 → 验收 → 关闭闭环）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、components/cell。被依赖：路由 /asset/work-order。
// 约束：终态资产不可报修；停机时长必填时间；备件扣减不得为负；完工必须填故障原因与措施（04 册 R-OP-030/034/037）。
import { computed, reactive, ref, watch } from 'vue';
import { type DataTableColumns, useMessage } from 'naive-ui';
import { recommendKnowledge, referenceKnowledge } from '@/service/api/asset';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import { moneyCell, numCell, tagCell, toneFrom, twoLineCell } from './components/cell';
import { criticalityLabel, criticalityTone, db, fmtMoney, isFinalStatus, kpi, woStatusTone } from './demo';
import { blockDemoWrite, isBackendMode } from './demo/source';
import { mapKnowledgeVO } from './demo/f0-map';
import type { Knowledge } from './demo/f0-types';
import type { WorkOrder } from './demo/types';

defineOptions({ name: 'AssetWorkOrder' });

const message = useMessage();
const detail = ref<WorkOrder | null>(null);
const detailShow = computed({
  get: () => detail.value !== null,
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});
const reportShow = ref(false);
const modalStyle = { width: '600px' };

const form = reactive({
  assetNo: '',
  faultCode: 'FC-SMT-03',
  urgency: '紧急' as WorkOrder['urgency'],
  reporter: '周鹏',
  desc: ''
});

const faultOptions = computed(() =>
  db.faultCodes.flatMap(g => g.children.map(c => ({ label: `${c.code} ${c.name}`, value: c.code })))
);

const assetOptions = computed(() => db.assets.map(a => ({ label: `${a.name}（${a.assetNo}）`, value: a.assetNo })));

const rows = computed(() => db.workOrders);

const urgencyTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  特急: 'error',
  紧急: 'warning',
  普通: 'default'
};

const columns: DataTableColumns<WorkOrder> = [
  {
    title: '工单',
    key: 'orderNo',
    width: 240,
    render: (r: WorkOrder) => twoLineCell(r.faultName, `${r.orderNo} · ${r.source}`)
  },
  { title: '资产', key: 'assetNo', width: 220, render: (r: WorkOrder) => twoLineCell(r.assetName, r.assetNo) },
  {
    title: '关键度',
    key: 'criticality',
    width: 96,
    render: (r: WorkOrder) => tagCell(criticalityLabel[r.criticality], criticalityTone[r.criticality])
  },
  {
    title: '紧急度',
    key: 'urgency',
    width: 80,
    render: (r: WorkOrder) => tagCell(r.urgency, toneFrom(urgencyTone, r.urgency))
  },
  { title: '报修', key: 'reportTime', width: 168, render: (r: WorkOrder) => twoLineCell(r.reporter, r.reportTime) },
  { title: '处理人', key: 'assignee', width: 132, render: (r: WorkOrder) => r.assignee ?? '未派工' },
  { title: '状态', key: 'status', width: 96, render: (r: WorkOrder) => tagCell(r.status, woStatusTone[r.status]) },
  {
    title: '停机(h)',
    key: 'downtimeHours',
    width: 88,
    render: (r: WorkOrder) => (r.downtimeHours !== undefined ? numCell(r.downtimeHours) : '—')
  },
  {
    title: '费用',
    key: 'cost',
    width: 110,
    render: (r: WorkOrder) => moneyCell(fmtMoney(r.laborCost + r.spareCost + r.outsourceCost))
  }
];

const spareColumns: DataTableColumns<any> = [
  { title: '备件', key: 'partCode', width: 200, render: (r: any) => twoLineCell(r.partName, r.partCode) },
  { title: '数量', key: 'qty', width: 72, render: (r: any) => numCell(r.qty) },
  { title: '批次', key: 'batch', width: 148 }
];

const recommended = ref<Knowledge[]>([]);

// 推荐方案按故障码匹配历史知识：后台态走接口（按引用+评分排序），演示态取本地生效条目。
async function loadRecommendations(faultCode: string): Promise<void> {
  if (!faultCode) {
    recommended.value = [];
    return;
  }
  if (isBackendMode()) {
    try {
      recommended.value = (await recommendKnowledge(faultCode)).map(mapKnowledgeVO);
    } catch {
      recommended.value = [];
    }
    return;
  }
  recommended.value = db.knowledgeBase.filter(k => k.faultCode === faultCode && k.status === '生效').slice(0, 3);
}

// 引用方案会让知识条目引用计数 +1（F0-7 验收点），后台态走接口，演示态改本地计数。
async function reference(k: Knowledge): Promise<void> {
  const woNo = detail.value?.orderNo ?? '';
  if (isBackendMode()) {
    try {
      await referenceKnowledge(k.id, woNo);
      k.uses += 1;
      message.success(`已引用方案「${k.title}」，引用计数 +1（已同步后台）`);
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  k.uses += 1;
  message.success(`已引用方案「${k.title}」，引用计数 +1（演示数据仅存于当前会话）`);
}

function openDetail(row: WorkOrder): void {
  detail.value = row;
  loadRecommendations(row.faultCode);
}

watch(detail, w => {
  if (!w) recommended.value = [];
});

function advance(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  const w = detail.value;
  if (!w) return;
  const next: Record<string, WorkOrder['status']> = {
    已报修: '已受理',
    已受理: '已派工',
    已派工: '处理中',
    处理中: '待验收',
    待验收: '已关闭'
  };
  const to = next[w.status];
  if (!to) {
    message.warning(`当前状态「${w.status}」无可推进动作`);
    return;
  }
  w.status = to;
  if (to === '已派工' && !w.assignee) w.assignee = '郑凯';
  if (to === '已关闭') {
    w.acceptance = '通过';
    w.finishTime ??= '2026-12-19 11:30';
  }
  message.success(`工单 ${w.orderNo} 状态推进为「${to}」（演示）`);
}

function submitReport(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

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
  const no = `WO-20261219-${String(db.workOrders.length + 1).padStart(5, '0')}`;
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
    reportTime: '2026-12-19 10:40',
    faultCode: form.faultCode,
    faultName: fault?.name ?? '未知故障',
    urgency: form.urgency,
    status: '已报修',
    laborCost: 0,
    spareCost: 0,
    outsourceCost: 0,
    spares: [],
    reworkCount: 0
  });
  reportShow.value = false;
  message.success(`报修成功：${no}，已按关键度 ${asset.criticality} 生成 SLA 时限`);
}

function demoNotice(text: string, ok = false): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;
  if (ok) message.success(text);
  else message.info(text);
}
</script>

<template>
  <AsPage
    title="维修工单"
    desc="闭环：报修 → 受理 → 派工 → 处理 → 验收 → 关闭；SLA 按关键度自动计算；维修费用与停机时长回写资产卡片。"
  >
    <template #actions>
      <NButton size="small" type="primary" @click="reportShow = true">＋ 报修</NButton>
    </template>

    <div class="kpi-grid">
      <AsKpi
        label="未关闭工单"
        :value="kpi.woOpen.value"
        sub="含待验收与处理中"
        icon="mdi:clipboard-text-clock-outline"
        tone="primary"
      />
      <AsKpi
        label="超 SLA"
        :value="kpi.woOverdue.value"
        sub="响应/修复时限按关键度"
        icon="mdi:timer-alert-outline"
        tone="danger"
      />
      <AsKpi
        label="工单费用合计"
        :value="fmtMoney(kpi.woTotalCost.value)"
        sub="人工 + 备件 + 委外"
        icon="mdi:cash-100"
        tone="warning"
      />
      <AsKpi
        label="累计停机"
        :value="`${kpi.downtimeTotal.value} 小时`"
        :sub="`MTTR ${kpi.mttr.value.toFixed(1)} 小时`"
        icon="mdi:timer-off-outline"
        tone="info"
      />
    </div>

    <AsPanel title="工单列表" :extra="`${rows.length} 单 · 「查看」看备件消耗、费用与 SLA`">
      <AsTable
        :rows="rows"
        :columns="columns"
        :search-keys="['orderNo', 'assetNo', 'assetName', 'faultName', 'assignee', 'reporter']"
        search-placeholder="搜索工单号 / 资产 / 故障 / 处理人"
        :filters="[
          {
            key: 'status',
            label: '状态',
            options: ['已报修', '已受理', '已派工', '处理中', '已暂停', '待验收', '已关闭', '已取消'].map(v => ({
              label: v,
              value: v
            }))
          },
          {
            key: 'type',
            label: '类型',
            options: [
              { label: 'PM 计划', value: 'PM' },
              { label: 'CM 故障', value: 'CM' },
              { label: '巡检异常', value: '巡检异常' },
              { label: '委外', value: '委外' }
            ]
          }
        ]"
        :actions="['view']"
        :page-size="10"
        @view="openDetail"
      />
    </AsPanel>

    <NDrawer v-model:show="detailShow" :width="860" placement="right">
      <NDrawerContent v-if="detail" :title="`${detail.faultName} · ${detail.orderNo}`" closable>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="资产">{{ detail.assetName }}（{{ detail.assetNo }}）</NDescriptionsItem>
          <NDescriptionsItem label="位置">{{ detail.location }}</NDescriptionsItem>
          <NDescriptionsItem label="类型 / 来源">{{ detail.type }} / {{ detail.source }}</NDescriptionsItem>
          <NDescriptionsItem label="故障码">{{ detail.faultCode }} {{ detail.faultName }}</NDescriptionsItem>
          <NDescriptionsItem label="报修人 / 时间">{{ detail.reporter }} / {{ detail.reportTime }}</NDescriptionsItem>
          <NDescriptionsItem label="处理人">{{ detail.assignee ?? '未派工' }}</NDescriptionsItem>
          <NDescriptionsItem label="响应时限">{{ detail.responseDeadline ?? '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="修复时限">{{ detail.repairDeadline ?? '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="到场 / 开始">
            {{ detail.arriveTime ?? '—' }} / {{ detail.startTime ?? '—' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="完工">{{ detail.finishTime ?? '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="停机时长">
            {{ detail.downtimeHours !== undefined ? `${detail.downtimeHours} 小时` : '—' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="返修次数">{{ detail.reworkCount }}</NDescriptionsItem>
          <NDescriptionsItem label="验收 / 满意度">
            {{ detail.acceptance ?? '—' }} / {{ detail.satisfaction ?? '—' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="故障原因" :span="2">{{ detail.cause ?? '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="处理措施" :span="2">{{ detail.action ?? '—' }}</NDescriptionsItem>
        </NDescriptions>

        <div class="block-title">备件消耗（{{ detail.spares.length }}）</div>
        <NDataTable
          size="small"
          :bordered="false"
          :columns="spareColumns"
          :data="detail.spares"
          :row-key="(r: any) => r.partCode + r.batch"
        />
        <NEmpty v-if="!detail.spares.length" description="本工单未消耗备件" size="small" />

        <div class="block-title">费用构成</div>
        <div class="cost-row">
          <span>人工 {{ fmtMoney(detail.laborCost) }}</span>
          <span>备件 {{ fmtMoney(detail.spareCost) }}</span>
          <span>委外 {{ fmtMoney(detail.outsourceCost) }}</span>
          <strong>合计 {{ fmtMoney(detail.laborCost + detail.spareCost + detail.outsourceCost) }}</strong>
        </div>

        <div class="block-title">推荐方案（按故障码 {{ detail.faultCode }} 匹配）</div>
        <div v-if="recommended.length" class="recommend-list">
          <div v-for="k in recommended" :key="k.id" class="recommend-item">
            <strong>{{ k.title }}</strong>
            <span>原因：{{ k.cause }}</span>
            <span>措施：{{ k.action }}</span>
            <span class="recommend-meta">引用 {{ k.uses }} · 评分 {{ k.rating }} · 平均 {{ k.avgHours }} 小时</span>
            <NButton size="tiny" text type="primary" class="recommend-ref" @click="reference(k)">引用此方案</NButton>
          </div>
        </div>
        <NEmpty v-else description="该故障码暂无生效的历史方案" size="small" />

        <div class="rule-note">
          规则：完工必须填写故障原因与处理措施（≥ 10
          字）；标记停机必须填停机时间；验收不通过回到处理中并计返修次数；关闭后不可修改，只能追加备注。
        </div>

        <template #footer>
          <NSpace>
            <NButton size="small" type="primary" @click="advance">推进状态</NButton>
            <NButton size="small" @click="demoNotice('已发送催办通知（演示）')">催办</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="reportShow" preset="card" title="设备报修" :style="modalStyle" :mask-closable="false">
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
          <NSelect
            v-model:value="form.urgency"
            :options="['普通', '紧急', '特急'].map(v => ({ label: v, value: v }))"
          />
        </NFormItem>
        <NFormItem label="报修人"><NInput v-model:value="form.reporter" /></NFormItem>
        <NFormItem label="故障现象">
          <NInput v-model:value="form.desc" type="textarea" :rows="3" placeholder="描述现象、发生时间与影响范围" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton size="small" @click="reportShow = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitReport">提交报修</NButton>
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

.block-title {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.cost-row {
  display: flex;
  gap: 16px;
  align-items: center;
  padding: 10px 12px;
  font-size: 13px;
  color: var(--text-2);
  background: var(--fill-2);
  border-radius: 6px;
}

.cost-row strong {
  margin-left: auto;
  font-weight: 600;
  color: var(--text-1);
}

.recommend-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.recommend-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
  background: var(--fill-2);
  border-left: 3px solid var(--primary-color);
  border-radius: 4px;
}

.recommend-item strong {
  font-size: 13px;
  color: var(--text-1);
}

.recommend-meta {
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.recommend-ref {
  align-self: flex-start;
}

.rule-note {
  margin-top: 16px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-2);
}
</style>
