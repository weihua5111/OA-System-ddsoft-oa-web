<script setup lang="ts">
// 20261219-chenweihua：规则配置（编码规则 + 预警规则 + 权限矩阵 + 操作审计）。
// 依赖：AsPage/AsPanel/AsTable、demo/index、demo/mode、demo/source、service/api/asset、components/cell。
// 被依赖：路由 /asset/setting。
// 约束：编码规则变更不影响已生成编码；后台态编码预览/保存走接口，未开放的预警写操作明确阻止。
import { computed, reactive, ref, watch } from 'vue';
import { type DataTableColumns, useMessage } from 'naive-ui';
import { previewCodeRule, saveCodeRule as saveCodeRuleApi } from '@/service/api/asset';
import type { CodeRuleSaveDTO, CodeSegmentDTO } from '@/types/api/asset';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import OpenIntegrationPanel from './components/OpenIntegrationPanel.vue';
import { tagCell, twoLineCell } from './components/cell';
import { db, severityTone } from './demo';
import { demoMode } from './demo/mode';
import { BACKEND_BLOCKED_MSG, isBackendMode } from './demo/source';

defineOptions({ name: 'AssetSetting' });

const message = useMessage();
const activeTab = ref('code');

/* ------------------------------ 编码规则 ------------------------------ */

interface Segment {
  type: string;
  label: string;
  value: string;
}

const segments = reactive<Segment[]>([
  { type: 'category_code', label: '分类码', value: '取分类 code_prefix（如 SV）' },
  { type: 'separator', label: '分隔符', value: '-' },
  { type: 'org_code', label: '组织码', value: 'HQ' },
  { type: 'separator', label: '分隔符', value: '-' },
  { type: 'year', label: '年份', value: 'yyyy' },
  { type: 'separator', label: '分隔符', value: '-' },
  { type: 'seq', label: '流水号', value: '6 位 · 按分类+年份复位' }
]);

const backendPreview = ref('');
async function loadPreview(): Promise<void> {
  if (!isBackendMode()) return;
  try {
    backendPreview.value = (await previewCodeRule()).previewCode;
  } catch {
    // 请求层已原样提示；预览值置空，不用演示编码冒充后台预览
    backendPreview.value = '';
  }
}
watch(
  demoMode,
  () => {
    loadPreview();
  },
  { immediate: true }
);

const preview = computed(() => {
  if (isBackendMode()) return backendPreview.value || '—';
  const cat = db.categories.find(c => c.codePrefix === 'SV');
  const seq = String(db.assets.filter(a => a.assetNo.startsWith('SV')).length + 1).padStart(6, '0');
  return `${cat?.codePrefix ?? 'SV'}-HQ-2026-${seq}`;
});

const segmentColumns: DataTableColumns<Segment> = [
  { title: '段类型', key: 'type', width: 148 },
  { title: '说明', key: 'label', width: 132 },
  { title: '参数', key: 'value', minWidth: 240 }
];

async function saveCodeRule(): Promise<void> {
  if (isBackendMode()) {
    const payload: CodeRuleSaveDTO = {
      segments: segments.map(item => ({
        type: item.type as CodeSegmentDTO['type'],
        value: item.type === 'separator' || item.type === 'constant' ? item.value : undefined,
        width: item.type === 'seq' ? 6 : undefined
      }))
    };
    try {
      await saveCodeRuleApi(payload);
      await loadPreview();
      message.success('编码规则已同步后台（已生成编码不受影响）');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  message.success('编码规则已保存（演示）：变更仅对之后新建的资产生效，已生成编码不变');
}

/* ------------------------------ 预警规则 ------------------------------ */

const ruleColumns: DataTableColumns<any> = [
  { title: '规则', key: 'code', width: 240, render: (r: any) => twoLineCell(r.name, r.code) },
  { title: '分类', key: 'type', width: 88 },
  { title: '触发条件', key: 'condition', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '级别', key: 'severity', width: 80, render: (r: any) => tagCell(r.severity, severityTone[r.severity]) },
  { title: '通知对象', key: 'targets', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '渠道', key: 'channels', width: 168, ellipsis: { tooltip: true } },
  { title: '升级策略', key: 'escalation', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '自动化动作', key: 'autoAction', width: 168, ellipsis: { tooltip: true } },
  {
    title: '启用',
    key: 'enabled',
    width: 80,
    render: (r: any) => tagCell(r.enabled ? '启用' : '停用', r.enabled ? 'success' : 'default')
  }
];

function toggleRule(row: any): void {
  if (isBackendMode()) {
    message.warning(`预警规则接口未纳入 M1 契约。${BACKEND_BLOCKED_MSG}`);
    return;
  }
  row.enabled = !row.enabled;
  message.success(`规则「${row.name}」已${row.enabled ? '启用' : '停用'}（已生成的预警记录不受影响）`);
}

/* ------------------------------ 权限矩阵 ------------------------------ */

const permRows = [
  {
    role: '资产管理员',
    ledger: '读写（单据）',
    master: '读写',
    bill: '创建/生效/冲销',
    finance: '查看',
    ops: '查看',
    inventory: '组织/复核',
    alert: '处理',
    audit: '查看'
  },
  {
    role: '部门资产员',
    ledger: '本部门读',
    master: '读',
    bill: '创建/提交',
    finance: '—',
    ops: '报修',
    inventory: '执行盘点',
    alert: '查看',
    audit: '—'
  },
  {
    role: '部门负责人',
    ledger: '本部门读',
    master: '读',
    bill: '审批',
    finance: '—',
    ops: '查看',
    inventory: '查看',
    alert: '查看',
    audit: '—'
  },
  {
    role: '财务会计',
    ledger: '读（含价值）',
    master: '读',
    bill: '审批（价值类）',
    finance: '读写/结账',
    ops: '—',
    inventory: '盘盈盘亏审批',
    alert: '处理',
    audit: '查看'
  },
  {
    role: '设备工程师',
    ledger: '读',
    master: '读',
    bill: '—',
    finance: '—',
    ops: '处理/完工',
    inventory: '—',
    alert: '处理',
    audit: '—'
  },
  {
    role: '库管员',
    ledger: '读',
    master: '读',
    bill: '—',
    finance: '—',
    ops: '备件出入库',
    inventory: '备件盘点',
    alert: '处理',
    audit: '—'
  },
  {
    role: '审计 / 内控',
    ledger: '只读全量',
    master: '只读',
    bill: '只读',
    finance: '只读',
    ops: '只读',
    inventory: '只读 + 证据链',
    alert: '只读',
    audit: '读写导出'
  }
];

const permColumns: DataTableColumns<any> = [
  { title: '角色', key: 'role', width: 132 },
  { title: '台账', key: 'ledger', width: 148 },
  { title: '主数据', key: 'master', width: 96 },
  { title: '单据', key: 'bill', width: 168 },
  { title: '财务', key: 'finance', width: 148 },
  { title: '运维', key: 'ops', width: 148 },
  { title: '盘点', key: 'inventory', width: 168 },
  { title: '预警', key: 'alert', width: 96 },
  { title: '审计', key: 'audit', width: 132 }
];

/* ------------------------------ 操作审计 ------------------------------ */

const auditColumns: DataTableColumns<any> = [
  { title: '对象', key: 'recordId', width: 220, render: (r: any) => twoLineCell(r.recordId, r.table) },
  { title: '字段', key: 'field', width: 132 },
  { title: '变更前', key: 'before', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '变更后', key: 'after', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '操作人', key: 'operator', width: 96 },
  { title: '来源', key: 'source', width: 80, render: (r: any) => tagCell(r.source, 'info') },
  { title: '时间', key: 'time', width: 148 }
];
</script>

<template>
  <AsPage
    title="规则配置"
    desc="编码规则、预警规则与权限矩阵集中配置；规则变更不影响历史数据（快照原则）；所有配置变更写操作审计。"
  >
    <template #actions>
      <NButton size="small" type="primary" @click="saveCodeRule">保存配置</NButton>
    </template>

    <AsPanel title="配置项">
      <template #extra>
        <NSpace :size="4">
          <NButton
            size="tiny"
            :type="activeTab === 'code' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'code'"
          >
            编码规则
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'alert' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'alert'"
          >
            预警规则
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'perm' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'perm'"
          >
            权限矩阵
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'audit' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'audit'"
          >
            操作审计
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'open' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'open'"
          >
            开放集成
          </NButton>
        </NSpace>
      </template>

      <OpenIntegrationPanel v-if="activeTab === 'open'" />

      <div v-else-if="activeTab === 'code'">
        <NDataTable
          size="small"
          :bordered="false"
          :columns="segmentColumns"
          :data="segments"
          :row-key="(r: any) => r.type + r.value"
        />
        <div class="preview-row">
          <span class="preview-label">下一个编码预览（不占号）</span>
          <strong class="preview-code">{{ preview }}</strong>
          <span class="preview-note">号段通过原子自增预占，保证并发不重号；编码生成后永久不可修改</span>
        </div>
      </div>

      <AsTable
        v-else-if="activeTab === 'alert'"
        :rows="db.alertRules"
        :columns="ruleColumns"
        :search-keys="['code', 'name', 'condition', 'targets']"
        search-placeholder="搜索规则 / 条件 / 通知对象"
        :filters="[
          {
            key: 'type',
            label: '分类',
            options: ['维保', '质保', '借用', '盘点', '库存', '证照', '闲置', '折旧', '一致性', '流程'].map(v => ({
              label: v,
              value: v
            }))
          },
          {
            key: 'severity',
            label: '级别',
            options: ['提示', '警告', '紧急', '严重'].map(v => ({ label: v, value: v }))
          }
        ]"
        :actions="['edit']"
        :page-size="12"
        @edit="toggleRule"
      />

      <NDataTable
        v-else-if="activeTab === 'perm'"
        size="small"
        :bordered="false"
        :columns="permColumns"
        :data="permRows"
        :row-key="(r: any) => r.role"
        :scroll-x="1200"
      />

      <AsTable
        v-else
        :rows="db.auditLogs"
        :columns="auditColumns"
        :search-keys="['recordId', 'table', 'field', 'operator']"
        search-placeholder="搜索对象 / 表 / 字段 / 操作人"
        :filters="[
          { key: 'source', label: '来源', options: ['页面', '接口', '任务', '导入'].map(v => ({ label: v, value: v })) }
        ]"
        :actions="[]"
        :page-size="12"
      />
    </AsPanel>
  </AsPage>
</template>

<style scoped>
.preview-row {
  display: flex;
  gap: 12px;
  align-items: baseline;
  margin-top: 12px;
  padding: 10px 12px;
  background: var(--fill-2);
  border-radius: 6px;
}

.preview-label {
  font-size: 12px;
  color: var(--text-3);
}

.preview-code {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}

.preview-note {
  font-size: 12px;
  color: var(--text-3);
}
</style>
