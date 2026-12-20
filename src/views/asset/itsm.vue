<script setup lang="ts">
// F1-ITSM：SLA 策略与计时 / CMDB 依赖与影响分析两页签。影响分析按依赖边逐层遍历并防环。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、demo/f1-map、demo/source、service/api/asset、cell、各弹框。
// 被依赖：路由 /asset/itsm。
// 约束：删除策略/依赖与超时升级均二次确认；后台态失败只置空，不拿演示种子冒充后台数据。
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import {
  escalateSlaRecord,
  getChangePage,
  getCiRelationPage,
  getImpact,
  getSlaAlerts,
  getSlaPage,
  getSlaRecordPage,
  removeCiRelation,
  removeSla
} from '@/service/api/asset';
import type { ImpactVO, SlaAlertVO } from '@/types/api/asset';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import ChangeModal from './components/ChangeModal.vue';
import CiRelationModal from './components/CiRelationModal.vue';
import SlaModal from './components/SlaModal.vue';
import SlaRecordModal from './components/SlaRecordModal.vue';
import { type TagTone, numCell, tagCell, twoLineCell } from './components/cell';
import { db } from './demo';
import { mapChangeVO, mapCiRelationVO, mapSlaPolicyVO, mapSlaRecordVO } from './demo/f1-map';
import { isBackendMode } from './demo/source';
import type { Change, CiRelation, SlaPolicy, SlaRecord } from './demo/f1-types';

defineOptions({ name: 'AssetItsm' });

const message = useMessage();
const dialog = useDialog();
const activeTab = ref('sla');

interface ImpactAsset {
  assetId: string;
  assetName: string;
  relationType: string;
}
interface ImpactRow {
  level: number;
  assets: ImpactAsset[];
}

const backendPolicies = ref<SlaPolicy[]>([]);
const backendRecords = ref<SlaRecord[]>([]);
const backendRelations = ref<CiRelation[]>([]);
const backendChanges = ref<Change[]>([]);
const backendAlerts = ref<SlaAlertVO[]>([]);

const policyRows = computed(() => (isBackendMode() ? backendPolicies.value : db.slaPolicies));
const recordRows = computed(() => (isBackendMode() ? backendRecords.value : db.slaRecords));
const relationRows = computed(() => (isBackendMode() ? backendRelations.value : db.ciRelations));
const changeRows = computed(() => (isBackendMode() ? backendChanges.value : db.changes));

const editor = reactive({
  sla: { show: false, mode: 'add' as 'add' | 'edit', row: null as SlaPolicy | null },
  record: { show: false },
  relation: { show: false },
  change: { show: false }
});

async function loadAll(): Promise<void> {
  if (!isBackendMode()) return;
  const [policies, records, alerts, relations, changes] = await Promise.allSettled([
    getSlaPage({ pageNum: 1, pageSize: 200 }),
    getSlaRecordPage({ pageNum: 1, pageSize: 200 }),
    getSlaAlerts(),
    getCiRelationPage({ pageNum: 1, pageSize: 200 }),
    getChangePage({ pageNum: 1, pageSize: 200 })
  ]);
  backendPolicies.value = policies.status === 'fulfilled' ? policies.value.rows.map(mapSlaPolicyVO) : [];
  backendRecords.value = records.status === 'fulfilled' ? records.value.rows.map(mapSlaRecordVO) : [];
  backendAlerts.value = alerts.status === 'fulfilled' ? alerts.value : [];
  backendRelations.value = relations.status === 'fulfilled' ? relations.value.rows.map(mapCiRelationVO) : [];
  backendChanges.value = changes.status === 'fulfilled' ? changes.value.rows.map(mapChangeVO) : [];
}

onMounted(loadAll);
watch(isBackendMode, loadAll);

function openSla(mode: 'add' | 'edit', row?: SlaPolicy): void {
  editor.sla.mode = mode;
  editor.sla.row = row ?? null;
  editor.sla.show = true;
}

function deleteSla(row: SlaPolicy): void {
  dialog.warning({
    title: '删除确认',
    content: `确认删除 SLA 策略「${row.policyName}」？已启动的计时不受影响，删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (isBackendMode()) {
        try {
          await removeSla(row.id);
        } catch {
          return;
        }
      } else {
        const index = db.slaPolicies.findIndex(p => p.id === row.id);
        if (index >= 0) db.slaPolicies.splice(index, 1);
      }
      message.success(isBackendMode() ? 'SLA 策略已删除（已同步后台）' : 'SLA 策略已删除（演示数据仅存于当前会话）');
      await loadAll();
    }
  });
}

function deleteRelation(row: CiRelation): void {
  dialog.warning({
    title: '删除确认',
    content: `确认删除依赖「${row.fromAssetName} → ${row.toAssetName}」？影响分析结果会随之变化，删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (isBackendMode()) {
        try {
          await removeCiRelation(row.id);
        } catch {
          return;
        }
      } else {
        const index = db.ciRelations.findIndex(r => r.id === row.id);
        if (index >= 0) db.ciRelations.splice(index, 1);
      }
      message.success(isBackendMode() ? '依赖已删除（已同步后台）' : '依赖已删除（演示数据仅存于当前会话）');
      await loadAll();
    }
  });
}

function escalate(row: SlaRecord): void {
  if (row.status === '已超时') {
    message.warning('该记录已升级，重复升级被拒绝');
    return;
  }
  dialog.warning({
    title: '超时升级',
    content: `确认将 ${row.bizId} 的 SLA 计时升级？升级后记录标记为已超时并通知升级对象，不可撤销。`,
    positiveText: '确认升级',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (isBackendMode()) {
        try {
          await escalateSlaRecord(row.id);
          message.success('SLA 已升级（已同步后台）');
        } catch {
          return;
        }
      } else {
        row.escalateLevel += 1;
        row.breachFlag = true;
        row.status = '已超时';
        message.success('SLA 已升级（演示数据仅存于当前会话）');
      }
      await loadAll();
    }
  });
}

const assetOptions = computed(() => {
  const map = new Map<string, string>();
  relationRows.value.forEach(r => {
    map.set(r.fromAssetId, r.fromAssetName);
    map.set(r.toAssetId, r.toAssetName);
  });
  return [...map.entries()].map(([value, label]) => ({ value, label: `${value} · ${label}` }));
});

const selectedAsset = ref('');
const impactRows = ref<ImpactRow[]>([]);

function demoImpact(root: string): ImpactRow[] {
  const visited = new Set<string>([root]);
  let frontier = [root];
  const rows: ImpactRow[] = [];
  let depth = 0;
  while (frontier.length && depth < 5) {
    const next: string[] = [];
    const assets: ImpactAsset[] = [];
    frontier.forEach(current => {
      db.ciRelations
        .filter(r => r.status === '有效' && r.relationType === '依赖' && r.fromAssetId === current)
        .forEach(r => {
          if (visited.has(r.toAssetId)) return;
          visited.add(r.toAssetId);
          next.push(r.toAssetId);
          assets.push({ assetId: r.toAssetId, assetName: r.toAssetName || r.toAssetId, relationType: r.relationType });
        });
    });
    if (assets.length) rows.push({ level: depth + 1, assets });
    frontier = next;
    depth += 1;
  }
  return rows;
}

async function analyze(): Promise<void> {
  if (!selectedAsset.value) {
    message.warning('请选择起始资产');
    return;
  }
  if (!isBackendMode()) {
    impactRows.value = demoImpact(selectedAsset.value);
    message.success(`影响分析完成，共 ${impactRows.value.reduce((s, r) => s + r.assets.length, 0)} 个资产（演示数据）`);
    return;
  }
  try {
    const data: ImpactVO = await getImpact(selectedAsset.value);
    impactRows.value = (data.levels ?? []).map(level => ({
      level: level.level,
      assets: (level.assets ?? []).map(a => ({
        assetId: a.assetId,
        assetName: a.assetName ?? a.assetId,
        relationType: a.relationType ?? ''
      }))
    }));
    message.success('影响分析已完成（已同步后台）');
  } catch {
    impactRows.value = [];
  }
}

const stateTone: Record<string, TagTone> = {
  启用: 'success',
  停用: 'default',
  计时中: 'info',
  已响应: 'warning',
  已解决: 'success',
  已超时: 'error',
  有效: 'success',
  失效: 'default',
  已登记: 'info',
  已评估: 'success'
};
const priorityTone: Record<string, TagTone> = { P1: 'error', P2: 'warning', P3: 'info', P4: 'default' };

const policyColumns: DataTableColumns<SlaPolicy> = [
  { title: '策略名称', key: 'policyName', width: 210, render: (r: SlaPolicy) => twoLineCell(r.policyName, r.site) },
  {
    title: '优先级',
    key: 'priority',
    width: 84,
    render: (r: SlaPolicy) => tagCell(r.priority, toneFrom(priorityTone, r.priority))
  },
  { title: '业务线', key: 'bizLine', width: 120 },
  { title: '响应(分)', key: 'responseMin', width: 90, render: (r: SlaPolicy) => numCell(r.responseMin) },
  { title: '解决(分)', key: 'resolveMin', width: 90, render: (r: SlaPolicy) => numCell(r.resolveMin) },
  { title: '升级阈值', key: 'escalateMin', width: 96, render: (r: SlaPolicy) => numCell(r.escalateMin) },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: SlaPolicy) => tagCell(r.status, toneFrom(stateTone, r.status))
  }
];
const recordColumns: DataTableColumns<SlaRecord> = [
  { title: '业务', key: 'bizId', width: 180, render: (r: SlaRecord) => twoLineCell(r.bizId, r.bizType) },
  { title: '策略', key: 'policyName', width: 190 },
  { title: '开始', key: 'startTime', width: 150 },
  { title: '响应截止', key: 'responseDue', width: 150 },
  { title: '解决截止', key: 'resolveDue', width: 150 },
  { title: '升级级别', key: 'escalateLevel', width: 90, render: (r: SlaRecord) => numCell(r.escalateLevel) },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: SlaRecord) => tagCell(r.status, toneFrom(stateTone, r.status))
  }
];
const relationColumns: DataTableColumns<CiRelation> = [
  {
    title: '起始资产',
    key: 'fromAssetId',
    width: 200,
    render: (r: CiRelation) => twoLineCell(r.fromAssetName, r.fromAssetId)
  },
  {
    title: '目标资产',
    key: 'toAssetId',
    width: 200,
    render: (r: CiRelation) => twoLineCell(r.toAssetName, r.toAssetId)
  },
  { title: '关系', key: 'relationType', width: 90, render: (r: CiRelation) => tagCell(r.relationType) },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: CiRelation) => tagCell(r.status, toneFrom(stateTone, r.status))
  }
];
const changeColumns: DataTableColumns<Change> = [
  { title: '变更资产', key: 'assetId', width: 190, render: (r: Change) => twoLineCell(r.assetName, r.assetId) },
  { title: '变更描述', key: 'changeDesc', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '影响等级',
    key: 'impactLevel',
    width: 90,
    render: (r: Change) =>
      tagCell(r.impactLevel, toneFrom({ 高: 'error', 中: 'warning', 低: 'default' }, r.impactLevel))
  },
  { title: '影响资产', key: 'affectedAssetIds', width: 220, ellipsis: { tooltip: true } },
  { title: '状态', key: 'status', width: 90, render: (r: Change) => tagCell(r.status, toneFrom(stateTone, r.status)) }
];

const activePolicies = computed(() => policyRows.value.filter(p => p.status === '启用').length);
const breachedRecords = computed(() => recordRows.value.filter(r => r.breachFlag).length);
const effectiveRelations = computed(() => relationRows.value.filter(r => r.status === '有效').length);
const highChanges = computed(() => changeRows.value.filter(c => c.impactLevel === '高').length);
const alertCount = computed(() =>
  isBackendMode() ? backendAlerts.value.length : db.slaRecords.filter(r => r.breachFlag).length
);
const demoAlerts = computed(() => (isBackendMode() ? [] : db.slaRecords.filter(r => r.breachFlag)));

function addCurrent(): void {
  if (activeTab.value === 'sla') openSla('add');
  else editor.relation.show = true;
}
</script>

<template>
  <AsPage
    title="ITSM 服务管理"
    desc="SLA 策略与计时告警 / CMDB 依赖与正向影响分析；超时升级和删除依赖属破坏操作，需二次确认。"
  >
    <template #actions>
      <NButton size="small" type="primary" @click="addCurrent">＋ 新增</NButton>
    </template>

    <div class="kpi-grid">
      <AsKpi label="启用策略" :value="activePolicies" sub="按优先级分级" icon="mdi:clock-check" tone="primary" />
      <AsKpi label="超时记录" :value="breachedRecords" sub="已置 breach 标记" icon="mdi:clock-alert" tone="danger" />
      <AsKpi label="超时告警" :value="alertCount" sub="临近/已超时" icon="mdi:bell-alert" tone="warning" />
      <AsKpi label="有效依赖" :value="effectiveRelations" sub="CMDB 关系边" icon="mdi:graph-outline" tone="info" />
    </div>

    <AsPanel
      title="ITSM 服务数据"
      :extra="`策略 ${policyRows.length} · 计时 ${recordRows.length} · 依赖 ${relationRows.length} · 变更 ${changeRows.length}`"
    >
      <NTabs v-model:value="activeTab" type="line" size="small">
        <NTabPane name="sla" tab="SLA">
          <NAlert v-for="alert in backendAlerts" :key="alert.id" type="warning" :bordered="false" class="alert-row">
            {{ alert.bizType }} {{ alert.bizId }} · {{ alert.kind ?? '临近超时' }} · {{ alert.deadline ?? '—' }}
          </NAlert>
          <NAlert v-for="record in demoAlerts" :key="record.id" type="warning" :bordered="false" class="alert-row">
            {{ record.bizType }} {{ record.bizId }} · 已超时 · {{ record.resolveDue }}
          </NAlert>
          <div class="sub-section">SLA 策略</div>
          <AsTable
            :rows="policyRows"
            :columns="policyColumns"
            :search-keys="['policyName', 'site', 'bizLine']"
            search-placeholder="搜索策略 / 站点 / 业务线"
            :filters="[
              { key: 'priority', label: '优先级', options: ['P1', 'P2', 'P3', 'P4'].map(v => ({ label: v, value: v })) }
            ]"
            :actions="['view', 'edit']"
            :action-labels="{ view: '编辑', edit: '删除' }"
            :page-size="10"
            @view="openSla('edit', $event)"
            @edit="deleteSla"
          >
            <template #toolbar><NButton size="small" @click="openSla('add')">＋ 策略</NButton></template>
          </AsTable>
          <div class="sub-section">SLA 计时记录</div>
          <AsTable
            :rows="recordRows"
            :columns="recordColumns"
            :search-keys="['bizId', 'bizType', 'policyName']"
            search-placeholder="搜索业务 / 策略"
            :filters="[
              {
                key: 'status',
                label: '状态',
                options: ['计时中', '已响应', '已解决', '已超时'].map(v => ({ label: v, value: v }))
              }
            ]"
            :actions="['view']"
            :action-labels="{ view: '升级' }"
            :page-size="10"
            @view="escalate"
          >
            <template #toolbar><NButton size="small" @click="editor.record.show = true">＋ 启动计时</NButton></template>
          </AsTable>
        </NTabPane>

        <NTabPane name="cmdb" tab="CMDB">
          <AsTable
            :rows="relationRows"
            :columns="relationColumns"
            :search-keys="['fromAssetId', 'fromAssetName', 'toAssetId', 'toAssetName']"
            search-placeholder="搜索资产 / 依赖"
            :actions="['edit']"
            :action-labels="{ edit: '删除' }"
            :page-size="10"
            @edit="deleteRelation"
          >
            <template #toolbar><NButton size="small" @click="editor.relation.show = true">＋ 依赖</NButton></template>
          </AsTable>
          <div class="sub-section">影响分析（沿 DEPEND_ON 正向逐层遍历）</div>
          <NSpace :size="8" align="center">
            <NSelect
              v-model:value="selectedAsset"
              :options="assetOptions"
              placeholder="选择起始资产"
              class="asset-select"
            />
            <NButton size="small" type="primary" @click="analyze">分析影响</NButton>
            <NButton size="small" @click="editor.change.show = true">＋ 登记变更</NButton>
          </NSpace>
          <div v-if="impactRows.length" class="impact-tree">
            <div v-for="row in impactRows" :key="row.level" class="impact-level">
              <div class="impact-level-title">第 {{ row.level }} 层 · {{ row.assets.length }} 个资产</div>
              <div v-for="asset in row.assets" :key="asset.assetId" class="impact-node">
                <span class="impact-line">└</span>
                <span>{{ asset.assetName }}</span>
                <NTag size="small" bordered="false" type="info">{{ asset.relationType }}</NTag>
              </div>
            </div>
          </div>
          <NEmpty v-else description="选择资产后点击「分析影响」查看逐层依赖" size="small" />
          <div class="sub-section">变更记录（高风险 {{ highChanges }}）</div>
          <AsTable
            :rows="changeRows"
            :columns="changeColumns"
            :search-keys="['assetId', 'assetName', 'changeDesc']"
            search-placeholder="搜索资产 / 变更描述"
            :actions="[]"
            :page-size="10"
          />
        </NTabPane>
      </NTabs>
    </AsPanel>

    <SlaModal v-model:show="editor.sla.show" :mode="editor.sla.mode" :record="editor.sla.row" @saved="loadAll" />
    <SlaRecordModal v-model:show="editor.record.show" :policies="policyRows" @saved="loadAll" />
    <CiRelationModal v-model:show="editor.relation.show" @saved="loadAll" />
    <ChangeModal v-model:show="editor.change.show" @saved="loadAll" />
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.sub-section {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
}
.alert-row {
  margin-bottom: 8px;
}
.asset-select {
  width: 320px;
}
.impact-tree {
  margin-top: 12px;
  padding: 12px 16px;
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
}
.impact-level + .impact-level {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--line-color);
}
.impact-level-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-2);
}
.impact-node {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 4px 0 4px 12px;
  font-size: 13px;
  color: var(--text-1);
}
.impact-line {
  color: var(--text-3);
}
</style>
