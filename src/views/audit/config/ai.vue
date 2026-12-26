<script setup lang="ts">
// 20261226：需求追溯 FE-W11-04（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：W11 AI 配置。Tab1 模型供应商（列表 + 新增/编辑/停用/测试连接，不绑定厂商）；
// Tab2 Agent 配置（启停、prompt 摘要、阈值）；Tab3 评测集与用量成本（用量表 + 成本统计条）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NSelect, NSpin, NSwitch, NTab, NTabs, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { cfgPlatformApi } from '../api/cfg-platform-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AiAgent, AiProvider, EvalSet, UsageRow } from '../demo/ext/cfg-platform';
import PageAiAdvice from '../components/PageAiAdvice.vue';

defineOptions({ name: 'AuditConfigAi' });

const loading = ref(false);
const err = ref('');
const activeTab = ref('provider');

const providers = ref<AiProvider[]>([]);
const agents = ref<AiAgent[]>([]);
const evalSets = ref<EvalSet[]>([]);
const usageRows = ref<UsageRow[]>([]);
const summary = ref({ totalCalls: 0, totalTokens: 0, totalCost: 0 });

const providerModal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: { name: '', vendorType: 'ZHIPU' as AiProvider['vendorType'], model: '', endpoint: '', description: '' }
});

const VENDOR_MAP: Record<string, string> = {
  ZHIPU: '智谱',
  DEEPSEEK: 'DeepSeek',
  OPENAI: 'OpenAI',
  CLAUDE: 'Claude',
  LOCAL: '本地私有化',
  OTHER: '其他'
};

const VENDOR_OPTIONS = Object.entries(VENDOR_MAP).map(([value, label]) => ({ label, value }));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [p, a, e, u, s] = await Promise.all([
      cfgPlatformApi.ai.providers(),
      cfgPlatformApi.ai.agents(),
      cfgPlatformApi.ai.evalSets(),
      cfgPlatformApi.ai.usageRows(),
      cfgPlatformApi.ai.usageSummary()
    ]);
    providers.value = p;
    agents.value = a;
    evalSets.value = e;
    usageRows.value = u;
    summary.value = s;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function openCreate(): void {
  providerModal.mode = 'create';
  providerModal.id = '';
  providerModal.form = { name: '', vendorType: 'ZHIPU', model: '', endpoint: '', description: '' };
  providerModal.show = true;
}

function openEdit(p: AiProvider): void {
  providerModal.mode = 'edit';
  providerModal.id = p.id;
  providerModal.form = {
    name: p.name,
    vendorType: p.vendorType,
    model: p.model,
    endpoint: p.endpoint,
    description: p.description
  };
  providerModal.show = true;
}

async function submitProvider(): Promise<void> {
  if (!providerModal.form.name.trim()) {
    toastError('请填写供应商名称');
    return;
  }
  if (!providerModal.form.model.trim()) {
    toastError('请填写模型名称');
    return;
  }
  const endpoint = providerModal.form.endpoint.trim();
  if (endpoint && !/^https?:\/\/\S+$/i.test(endpoint)) {
    toastError('接入地址需以 http:// 或 https:// 开头且不能包含空格');
    return;
  }
  providerModal.saving = true;
  try {
    await cfgPlatformApi.ai.providerSave(providerModal.form);
    toastOk(providerModal.mode === 'create' ? '供应商已创建' : '供应商已保存');
    providerModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    providerModal.saving = false;
  }
}

async function toggleProvider(p: AiProvider): Promise<void> {
  try {
    await cfgPlatformApi.ai.providerToggle(p.id);
    toastOk(p.status === 'ACTIVE' ? '供应商已停用' : '供应商已启用');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function testProvider(p: AiProvider): Promise<void> {
  try {
    const res = await cfgPlatformApi.ai.providerTest(p.id);
    toastOk(res.message);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function toggleAgent(a: AiAgent): Promise<void> {
  try {
    await cfgPlatformApi.ai.agentToggle(a.id);
    await load();
  } catch (e) {
    toastError(e);
  }
}

const costTotal = computed(() => summary.value.totalCost.toFixed(2));

const providerColumns = [
  { title: '供应商名称', key: 'name', minWidth: 140 },
  {
    title: '厂商类型',
    key: 'vendorType',
    width: 110,
    render: (p: AiProvider) =>
      h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => VENDOR_MAP[p.vendorType] || p.vendorType)
  },
  { title: '模型', key: 'model', minWidth: 140, render: (p: AiProvider) => h('span', { class: 'mono' }, p.model) },
  {
    title: '接入地址',
    key: 'endpoint',
    minWidth: 180,
    render: (p: AiProvider) => h('span', { class: 'ellipsis' }, p.endpoint)
  },
  {
    title: '响应耗时',
    key: 'latency',
    width: 110,
    render: (p: AiProvider) => h('span', { class: 'tabular' }, p.status === 'ACTIVE' ? `${p.latency} ms` : '-')
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (p: AiProvider) =>
      h(NTag, { size: 'tiny', bordered: false, type: p.status === 'ACTIVE' ? 'success' : 'default' }, () =>
        p.status === 'ACTIVE' ? '启用' : '停用'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 200,
    render: (p: AiProvider) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            disabled: p.status !== 'ACTIVE',
            onClick: () => testProvider(p)
          },
          () => '测试连接'
        ),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(p) }, () => '编辑'),
        h(
          NButton,
          {
            text: true,
            type: p.status === 'ACTIVE' ? 'warning' : 'success',
            size: 'tiny',
            onClick: () => toggleProvider(p)
          },
          () => (p.status === 'ACTIVE' ? '停用' : '启用')
        )
      ])
  }
];

const usageColumns = [
  {
    title: '模型',
    key: 'modelName',
    minWidth: 140,
    render: (u: UsageRow) => h('span', { class: 'mono' }, u.modelName)
  },
  { title: '日期', key: 'date', width: 120 },
  {
    title: '调用次数',
    key: 'calls',
    width: 100,
    render: (u: UsageRow) => h('span', { class: 'tabular' }, String(u.calls))
  },
  {
    title: 'Tokens',
    key: 'tokens',
    width: 120,
    render: (u: UsageRow) => h('span', { class: 'tabular' }, u.tokens.toLocaleString())
  },
  {
    title: '成本（元）',
    key: 'cost',
    width: 120,
    render: (u: UsageRow) => h('span', { class: 'tabular' }, u.cost.toFixed(2))
  }
];
</script>

<template>
  <AuditPage title="AI 配置" desc="模型供应商、智能体与评测用量；供应商按厂商类型可插拔配置，不绑定特定模型渠道">
    <PageAiAdvice page-key="config/ai" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <NTabs v-model:value="activeTab" type="line" size="small">
        <NTab name="provider" tab="模型供应商" />
        <NTab name="agent" tab="Agent 配置" />
        <NTab name="eval" tab="评测集与用量成本" />
      </NTabs>

      <div v-if="activeTab === 'provider'">
        <PanelCard title="供应商列表" extra="不绑定特定厂商，可新增渠道并测试连接">
          <div class="row-actions">
            <NButton size="small" type="primary" @click="openCreate">新增供应商</NButton>
          </div>
          <NDataTable
            class="dt mt"
            :columns="providerColumns"
            :data="providers"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: AiProvider) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无供应商" size="small" />
            </template>
          </NDataTable>
        </PanelCard>
      </div>

      <div v-if="activeTab === 'agent'" class="agent-grid">
        <NEmpty v-if="!agents.length" description="暂无 Agent 配置" size="small" />
        <PanelCard v-for="a in agents" :key="a.id" :title="a.name" :extra="a.purpose">
          <div class="agent-row">
            <div class="agent-label">使用模型</div>
            <div class="agent-value mono">{{ a.modelName }}</div>
          </div>
          <div class="agent-row">
            <div class="agent-label">匹配阈值</div>
            <div class="agent-value tabular">{{ a.threshold }}</div>
          </div>
          <div class="agent-row">
            <div class="agent-label">今日调用</div>
            <div class="agent-value tabular">{{ a.usageToday }} 次</div>
          </div>
          <p class="agent-prompt">{{ a.promptSummary }}</p>
          <div class="row-actions">
            <NSwitch :value="a.enabled" size="small" @update:value="toggleAgent(a)" />
            <span class="switch-text">{{ a.enabled ? '已启用' : '已停用' }}</span>
          </div>
        </PanelCard>
      </div>

      <div v-if="activeTab === 'eval'">
        <div class="kpi-row">
          <div class="kpi-cell">
            <div class="kpi-num">{{ summary.totalCalls }}</div>
            <div class="kpi-label">累计调用次数</div>
          </div>
          <div class="kpi-cell">
            <div class="kpi-num">{{ summary.totalTokens.toLocaleString() }}</div>
            <div class="kpi-label">消耗 Tokens</div>
          </div>
          <div class="kpi-cell">
            <div class="kpi-num">¥ {{ costTotal }}</div>
            <div class="kpi-label">估算成本（元）</div>
          </div>
        </div>

        <PanelCard title="评测集" extra="通过口径与案例数">
          <div class="eval-grid">
            <div v-for="e in evalSets" :key="e.id" class="eval-card">
              <div class="eval-name">{{ e.name }}</div>
              <div class="eval-meta">案例 {{ e.caseCount }} 条 · 更新 {{ e.updatedAt }}</div>
              <div class="eval-rate">
                <span class="rate-num tabular">{{ e.passRate }}%</span>
                <div class="rate-track"><div class="rate-fill" :style="{ width: `${e.passRate}%` }" /></div>
              </div>
            </div>
          </div>
          <NEmpty v-if="!evalSets.length" description="暂无评测集" size="small" />
        </PanelCard>

        <PanelCard title="模型用量明细">
          <NDataTable
            class="dt"
            :columns="usageColumns"
            :data="usageRows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: UsageRow) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无用量记录" size="small" />
            </template>
          </NDataTable>
        </PanelCard>
      </div>
    </NSpin>

    <NModal
      v-model:show="providerModal.show"
      preset="card"
      :title="providerModal.mode === 'create' ? '新增供应商' : '编辑供应商'"
      style="width: 520px"
    >
      <div class="form">
        <div class="f-row">
          <label>
            供应商名称
            <i>*</i>
          </label>
          <NInput v-model:value="providerModal.form.name" size="small" maxlength="64" />
        </div>
        <div class="f-row">
          <label>厂商类型</label>
          <NSelect v-model:value="providerModal.form.vendorType" size="small" :options="VENDOR_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            模型名称
            <i>*</i>
          </label>
          <NInput v-model:value="providerModal.form.model" size="small" maxlength="64" />
        </div>
        <div class="f-row">
          <label>接入地址</label>
          <NInput v-model:value="providerModal.form.endpoint" size="small" maxlength="120" />
        </div>
        <div class="f-row span2">
          <label>说明</label>
          <NInput
            v-model:value="providerModal.form.description"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="200"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="providerModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="providerModal.saving" @click="submitProvider">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.row-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.mt {
  margin-top: 12px;
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ellipsis) {
  display: block;
  max-width: 200px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.ops) {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.agent-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 16px;
}
.agent-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  margin-bottom: 8px;
}
.agent-label {
  color: var(--pv-muted);
}
.agent-value {
  color: var(--pv-text);
}
.agent-prompt {
  margin: 8px 0 12px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.switch-text {
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.kpi-cell {
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.eval-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}
.eval-card {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  padding: 16px;
  min-width: 0;
}
.eval-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.eval-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.eval-rate {
  margin-top: 12px;
}
.rate-num {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.rate-track {
  margin-top: 6px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.rate-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-success);
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
