<script setup lang="ts">
// 20261225-chenweihua：W11 项目隔离策略与外部账号。策略卡片 + 开关 + 编辑弹窗；外部账号列表（状态/关键词/分页），
// 启用停用、延期；底部访问日志摘要。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { cfgAccessApi } from '../api/cfg-access-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ExternalAccount, ScopePolicy } from '../demo/ext/cfg-access';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditConfigScope' });

const loading = ref(false);
const err = ref('');
const policies = ref<ScopePolicy[]>([]);
const accounts = ref<ExternalAccount[]>([]);
const total = ref(0);
const logs = ref<Awaited<ReturnType<typeof cfgAccessApi.log.list>>>([]);

const query = reactive({ status: null as string | null, keyword: '', pageNum: 1, pageSize: 8 });

const policyModal = reactive({ show: false, id: '', form: { name: '', description: '' } });
const extendModal = reactive({ show: false, id: '', account: '', months: 12 });

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const POLICY_TYPE_MAP: Record<string, string> = { ORG: '组织隔离', PROJECT: '项目隔离', DATA: '数据隔离' };
const ACCOUNT_STATUS_MAP: Record<string, { label: string; type: 'success' | 'default' | 'error' }> = {
  ACTIVE: { label: '启用', type: 'success' },
  DISABLED: { label: '停用', type: 'default' },
  EXPIRED: { label: '已过期', type: 'error' }
};

async function loadPolicies(): Promise<void> {
  policies.value = await cfgAccessApi.policy.list();
}

async function loadAccounts(): Promise<void> {
  const p = await cfgAccessApi.ext.page({
    status: query.status || undefined,
    keyword: query.keyword.trim() || undefined,
    pageNum: query.pageNum,
    pageSize: query.pageSize
  });
  accounts.value = p.rows;
  total.value = p.total;
}

async function loadLogs(): Promise<void> {
  logs.value = await cfgAccessApi.log.list(8);
}

async function loadAll(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    await Promise.all([loadPolicies(), loadAccounts(), loadLogs()]);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(loadAll);

function search(): void {
  query.pageNum = 1;
  loadAccounts();
}

async function togglePolicy(p: ScopePolicy): Promise<void> {
  try {
    await cfgAccessApi.policy.toggle(p.id);
    toastOk(p.enabled ? '策略已停用' : '策略已启用');
    await loadPolicies();
  } catch (e) {
    toastError(e);
  }
}

function openPolicyModal(p: ScopePolicy): void {
  policyModal.id = p.id;
  policyModal.form = { name: p.name, description: p.description };
  policyModal.show = true;
}

async function submitPolicy(): Promise<void> {
  if (!policyModal.form.name.trim()) {
    toastError('请填写策略名称');
    return;
  }
  try {
    await cfgAccessApi.policy.update(policyModal.id, policyModal.form);
    toastOk('策略已保存');
    policyModal.show = false;
    await loadPolicies();
  } catch (e) {
    toastError(e);
  }
}

async function toggleAccount(a: ExternalAccount): Promise<void> {
  try {
    await cfgAccessApi.ext.toggle(a.id);
    toastOk(a.status === 'ACTIVE' ? '账号已停用' : '账号已启用');
    await loadAccounts();
  } catch (e) {
    toastError(e);
  }
}

function openExtend(a: ExternalAccount): void {
  extendModal.id = a.id;
  extendModal.account = a.account;
  extendModal.months = 12;
  extendModal.show = true;
}

async function submitExtend(): Promise<void> {
  try {
    await cfgAccessApi.ext.extend(extendModal.id, extendModal.months);
    toastOk('账号已延期并恢复启用');
    extendModal.show = false;
    await loadAccounts();
  } catch (e) {
    toastError(e);
  }
}

type AccessLog = Awaited<ReturnType<typeof cfgAccessApi.log.list>>[number];

const accountColumns = [
  {
    title: '账号',
    key: 'account',
    width: 150,
    render: (a: ExternalAccount) => h('span', { class: 'mono' }, a.account)
  },
  { title: '所属单位', key: 'unit', minWidth: 140 },
  {
    title: '联系人 / 来源',
    key: 'contact',
    minWidth: 160,
    render: (a: ExternalAccount) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, a.contact), h('div', { class: 'sub' }, a.source)])
  },
  { title: '有效期至', key: 'expireAt', width: 120 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (a: ExternalAccount) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: ACCOUNT_STATUS_MAP[a.status].type },
        () => ACCOUNT_STATUS_MAP[a.status].label
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (a: ExternalAccount) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openExtend(a) }, () => '延期'),
        h(
          NButton,
          {
            text: true,
            type: a.status === 'ACTIVE' ? 'warning' : 'success',
            size: 'tiny',
            onClick: () => toggleAccount(a)
          },
          () => (a.status === 'ACTIVE' ? '停用' : '启用')
        )
      ])
  }
];

const logColumns = [
  { title: '账号', key: 'account', width: 150, render: (l: AccessLog) => h('span', { class: 'mono' }, l.account) },
  { title: '操作', key: 'action', minWidth: 120 },
  { title: '来源地址', key: 'ip', minWidth: 140 },
  { title: '时间', key: 'at', width: 160 },
  {
    title: '结果',
    key: 'result',
    width: 90,
    render: (l: AccessLog) =>
      h(NTag, { size: 'tiny', bordered: false, type: l.result === '成功' ? 'success' : 'error' }, () => l.result)
  }
];
</script>

<template>
  <AuditPage title="项目隔离策略与外部账号" desc="组织 / 项目 / 数据多层隔离策略；外部单位账号有效期管控与访问日志摘要">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          clearable
          placeholder="账号状态"
          style="width: 130px"
          :options="[
            { label: '启用', value: 'ACTIVE' },
            { label: '停用', value: 'DISABLED' },
            { label: '已过期', value: 'EXPIRED' }
          ]"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          placeholder="账号 / 单位名称"
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="隔离策略" extra="开关控制策略生效范围">
        <div class="policy-grid">
          <div v-for="p in policies" :key="p.id" class="policy-card">
            <div class="policy-head">
              <div class="policy-name">
                {{ p.name }}
                <NTag size="tiny" :bordered="false" type="info">{{ POLICY_TYPE_MAP[p.ruleType] || p.ruleType }}</NTag>
              </div>
              <NSwitch :value="p.enabled" size="small" @update:value="togglePolicy(p)" />
            </div>
            <p class="policy-desc">{{ p.description }}</p>
            <div class="policy-meta">
              <span>责任人：{{ p.ownerName }}</span>
              <span>更新：{{ p.updatedAt }}</span>
              <NButton text type="primary" size="tiny" @click="openPolicyModal(p)">编辑</NButton>
            </div>
          </div>
          <div v-if="!policies.length"><NEmpty description="暂无隔离策略" size="small" /></div>
        </div>
      </PanelCard>

      <PanelCard title="外部账号管理" extra="到期账号自动停用，到期前 7 天提醒">
        <NDataTable
          class="dt"
          :columns="accountColumns"
          :data="accounts"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ExternalAccount) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无外部账号" size="small" />
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), loadAccounts())">
            上一页
          </NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), loadAccounts())">
            下一页
          </NButton>
        </div>
      </PanelCard>

      <PanelCard title="访问日志摘要" extra="最近 8 条访问记录">
        <NDataTable
          class="dt"
          :columns="logColumns"
          :data="logs"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AccessLog) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无访问日志" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>

    <NModal v-model:show="policyModal.show" preset="card" title="编辑隔离策略" style="width: 520px">
      <div class="form">
        <div class="f-row">
          <label>
            策略名称
            <i>*</i>
          </label>
          <NInput v-model:value="policyModal.form.name" size="small" maxlength="64" />
        </div>
        <div class="f-row span2">
          <label>策略说明</label>
          <NInput v-model:value="policyModal.form.description" type="textarea" size="small" :rows="4" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="policyModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitPolicy">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="extendModal.show" preset="card" title="账号延期" style="width: 440px">
      <div class="form">
        <div class="f-row">
          <label>账号</label>
          <span class="ro">{{ extendModal.account }}</span>
        </div>
        <div class="f-row">
          <label>延期期限</label>
          <NSelect
            v-model:value="extendModal.months"
            size="small"
            :options="[
              { label: '3 个月', value: 3 },
              { label: '6 个月', value: 6 },
              { label: '12 个月', value: 12 }
            ]"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="extendModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitExtend">确认延期</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.policy-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 16px;
}
.policy-card {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px;
  min-width: 0;
}
.policy-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.policy-name {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  min-width: 0;
}
.policy-desc {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.55;
  color: var(--pv-text-2);
}
.policy-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
.ro {
  color: var(--pv-text);
  font-weight: 500;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
