<script setup lang="ts">
// 20261225-chenweihua：W11 项目隔离策略与外部账号。策略卡片 + 开关 + 编辑弹窗；外部账号列表（状态/关键词/分页），
// 启用停用、延期；底部访问日志摘要。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { cfgAccessApi } from '../api/cfg-access-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace, todayText } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import type { ExternalAccount, ScopePolicy } from '../demo/ext/cfg-access';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditConfigScope' });

const loading = ref(false);
const err = ref('');
const policies = ref<ScopePolicy[]>([]);
const accounts = ref<ExternalAccount[]>([]);
const total = ref(0);
const logs = ref<Awaited<ReturnType<typeof cfgAccessApi.log.list>>>([]);
const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const query = reactive({ status: null as string | null, keyword: '', pageNum: 1, pageSize: 8 });

const policyModal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: { name: '', code: '', ruleType: 'ORG' as ScopePolicy['ruleType'], description: '', ownerName: '' }
});
const extendModal = reactive({ show: false, id: '', account: '', months: 12, saving: false });
const accountModal = reactive({
  show: false,
  saving: false,
  form: { account: '', unit: '', contact: '', source: '外部协作', expireAt: '' as string | null }
});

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
    addTrace(p.enabled ? '停用隔离策略' : '启用隔离策略', p.name);
    toastOk(p.enabled ? '策略已停用' : '策略已启用');
    await loadPolicies();
  } catch (e) {
    toastError(e);
  }
}

function openPolicyCreate(): void {
  policyModal.mode = 'create';
  policyModal.id = '';
  policyModal.form = { name: '', code: '', ruleType: 'ORG', description: '', ownerName: '' };
  policyModal.show = true;
}

function openPolicyEdit(p: ScopePolicy): void {
  policyModal.mode = 'edit';
  policyModal.id = p.id;
  policyModal.form = {
    name: p.name,
    code: p.code,
    ruleType: p.ruleType,
    description: p.description,
    ownerName: p.ownerName
  };
  policyModal.show = true;
}

async function submitPolicy(): Promise<void> {
  const f = policyModal.form;
  if (!f.name.trim()) {
    toastError('请填写策略名称');
    return;
  }
  if (policyModal.mode === 'create' && !/^[A-Z][A-Z0-9_]{1,31}$/.test(f.code.trim().toUpperCase())) {
    toastError('策略编码需为大写字母开头，2-32 位大写字母/数字/下划线');
    return;
  }
  policyModal.saving = true;
  try {
    if (policyModal.mode === 'create') {
      await cfgAccessApi.policy.create({ ...f, code: f.code.trim().toUpperCase() });
      addTrace('新增隔离策略', f.name);
      toastOk('策略已创建（前端演示内存态，刷新复位）');
    } else {
      await cfgAccessApi.policy.update(policyModal.id, { name: f.name, description: f.description });
      addTrace('编辑隔离策略', f.name);
      toastOk('策略已保存');
    }
    policyModal.show = false;
    await loadPolicies();
  } catch (e) {
    toastError(e);
  } finally {
    policyModal.saving = false;
  }
}

async function removePolicy(p: ScopePolicy): Promise<void> {
  try {
    await cfgAccessApi.policy.remove(p.id);
    addTrace('删除隔离策略', p.name);
    toastOk('策略已删除');
    await loadPolicies();
  } catch (e) {
    toastError(e);
  }
}

async function toggleAccount(a: ExternalAccount): Promise<void> {
  try {
    await cfgAccessApi.ext.toggle(a.id);
    addTrace(a.status === 'ACTIVE' ? '停用外部账号' : '启用外部账号', a.account);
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
  extendModal.saving = true;
  try {
    await cfgAccessApi.ext.extend(extendModal.id, extendModal.months);
    addTrace('外部账号延期', `${extendModal.account} +${extendModal.months} 个月`);
    toastOk('账号已延期并恢复启用');
    extendModal.show = false;
    await loadAccounts();
  } catch (e) {
    toastError(e);
  } finally {
    extendModal.saving = false;
  }
}

function openAccountCreate(): void {
  accountModal.form = { account: '', unit: '', contact: '', source: '外部协作', expireAt: todayText() };
  accountModal.show = true;
}

async function submitAccountCreate(): Promise<void> {
  const f = accountModal.form;
  if (!f.account.trim()) {
    toastError('请填写外部账号');
    return;
  }
  if (!f.unit.trim()) {
    toastError('请填写所属单位');
    return;
  }
  if (!f.expireAt) {
    toastError('请选择到期日期');
    return;
  }
  accountModal.saving = true;
  try {
    await cfgAccessApi.ext.create({ ...f, expireAt: f.expireAt });
    addTrace('新增外部账号', `${f.account}（${f.unit}）`);
    toastOk('外部账号已创建（前端演示内存态，刷新复位）');
    accountModal.show = false;
    await loadAccounts();
  } catch (e) {
    toastError(e);
  } finally {
    accountModal.saving = false;
  }
}

async function removeAccount(a: ExternalAccount): Promise<void> {
  try {
    await cfgAccessApi.ext.remove(a.id);
    addTrace('删除外部账号', a.account);
    toastOk('账号已删除');
    await loadAccounts();
  } catch (e) {
    toastError(e);
  }
}

async function exportAccounts(): Promise<void> {
  try {
    const p = await cfgAccessApi.ext.page({
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!p.rows.length) {
      toastError('当前筛选结果为空，无可导出数据');
      return;
    }
    downloadCsv(
      `外部账号清单-${fileStamp()}.csv`,
      ['账号', '所属单位', '联系人', '来源', '到期日', '状态', '创建时间'],
      p.rows.map(a => [
        a.account,
        a.unit,
        a.contact,
        a.source,
        a.expireAt,
        ACCOUNT_STATUS_MAP[a.status].label,
        a.createdAt
      ])
    );
    toastOk(`已导出 ${p.rows.length} 个外部账号（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

function exportPolicies(): void {
  downloadCsv(
    `隔离策略清单-${fileStamp()}.csv`,
    ['策略名称', '编码', '类型', '状态', '责任人', '更新时间', '说明'],
    policies.value.map(p => [
      p.name,
      p.code,
      POLICY_TYPE_MAP[p.ruleType] || p.ruleType,
      p.enabled ? '启用' : '停用',
      p.ownerName,
      p.updatedAt,
      p.description
    ])
  );
  toastOk(`已导出 ${policies.value.length} 条隔离策略（CSV）`);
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
    width: 240,
    render: (a: ExternalAccount) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openExtend(a) }, () => '延期'),
        h(
          NPopconfirm,
          { onPositiveClick: () => toggleAccount(a) },
          {
            trigger: () =>
              h(NButton, { text: true, type: a.status === 'ACTIVE' ? 'warning' : 'success', size: 'tiny' }, () =>
                a.status === 'ACTIVE' ? '停用' : '启用'
              ),
            default: () => `确认${a.status === 'ACTIVE' ? '停用' : '启用'}外部账号「${a.account}」？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeAccount(a) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除外部账号「${a.account}」？删除后不可恢复，访问日志仍保留。`
          }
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
  <AuditPage
    title="项目隔离策略与外部账号"
    desc="组织 / 项目 / 数据多层隔离策略；外部单位账号有效期管控与访问日志摘要（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('config/scope')" page-key="config/scope" />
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
      <NButton size="small" @click="exportPolicies">导出策略</NButton>
      <NButton size="small" @click="exportAccounts">导出账号</NButton>
      <NButton size="small" type="primary" @click="openAccountCreate">新增外部账号</NButton>
      <NButton size="small" type="primary" @click="openPolicyCreate">新增策略</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="loadAll">重试</NButton>
    </div>

    <NSpin :show="loading">
      <PanelCard title="隔离策略">
        <template #extra>
          <NButton size="tiny" @click="exportPolicies">导出</NButton>
          <NButton size="tiny" type="primary" @click="openPolicyCreate">新增策略</NButton>
        </template>
        <div class="policy-grid">
          <div v-for="p in policies" :key="p.id" class="policy-card">
            <div class="policy-head">
              <div class="policy-name">
                {{ p.name }}
                <NTag size="tiny" :bordered="false" type="info">{{ POLICY_TYPE_MAP[p.ruleType] || p.ruleType }}</NTag>
              </div>
              <NSwitch :value="p.enabled" size="small" @update:value="togglePolicy(p)" />
            </div>
            <p class="policy-desc">{{ p.description || '暂无说明' }}</p>
            <div class="policy-meta">
              <span>编码：{{ p.code }}</span>
              <span>责任人：{{ p.ownerName }}</span>
              <span>更新：{{ p.updatedAt }}</span>
              <NButton text type="primary" size="tiny" @click="openPolicyEdit(p)">编辑</NButton>
              <NPopconfirm @positive-click="removePolicy(p)">
                <template #trigger>
                  <NButton text type="error" size="tiny">删除</NButton>
                </template>
                确认删除策略「{{ p.name }}」？删除后相关隔离规则不再生效。
              </NPopconfirm>
            </div>
          </div>
          <NEmpty v-if="!policies.length" description="暂无隔离策略" size="small">
            <template #extra>
              <NButton size="small" type="primary" @click="openPolicyCreate">新增策略</NButton>
            </template>
          </NEmpty>
        </div>
      </PanelCard>

      <PanelCard title="外部账号管理">
        <template #extra>
          <NButton size="tiny" @click="exportAccounts">导出</NButton>
          <NButton size="tiny" type="primary" @click="openAccountCreate">新增账号</NButton>
        </template>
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
            <NEmpty description="暂无符合条件的外部账号" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openAccountCreate">新增外部账号</NButton>
              </template>
            </NEmpty>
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

      <PanelCard title="本次会话操作轨迹">
        <div v-if="!traces.length" class="trace-empty">
          暂无写操作记录；策略与账号的新增、编辑、启停、延期、删除后在此留痕（仅本次会话）。
        </div>
        <ul v-else class="trace-list">
          <li v-for="(t, i) in traces" :key="i">
            <span class="trace-at">{{ t.at }}</span>
            <span class="trace-action">{{ t.action }}</span>
            <span v-if="t.note" class="trace-note">{{ t.note }}</span>
            <span class="trace-op">{{ t.operator }}</span>
          </li>
        </ul>
      </PanelCard>
    </NSpin>

    <NModal
      v-model:show="policyModal.show"
      preset="card"
      :title="policyModal.mode === 'create' ? '新增隔离策略' : '编辑隔离策略'"
      style="width: 560px"
    >
      <div class="form">
        <div class="f-row">
          <label>
            策略名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="policyModal.form.name"
            size="small"
            maxlength="64"
            placeholder="如：审计项目数据隔离"
          />
        </div>
        <div class="f-row">
          <label>
            策略编码
            <i>*</i>
          </label>
          <NInput
            v-model:value="policyModal.form.code"
            size="small"
            maxlength="32"
            :disabled="policyModal.mode === 'edit'"
            placeholder="大写字母开头，如 ORG_AUDIT"
          />
        </div>
        <div class="f-row">
          <label>隔离类型</label>
          <NSelect
            v-model:value="policyModal.form.ruleType"
            size="small"
            :disabled="policyModal.mode === 'edit'"
            :options="[
              { label: '组织隔离', value: 'ORG' },
              { label: '项目隔离', value: 'PROJECT' },
              { label: '数据隔离', value: 'DATA' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="policyModal.form.ownerName" size="small" maxlength="32" />
        </div>
        <div class="f-row span2">
          <label>策略说明</label>
          <NInput v-model:value="policyModal.form.description" type="textarea" size="small" :rows="4" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" :disabled="policyModal.saving" @click="policyModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="policyModal.saving" @click="submitPolicy">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="accountModal.show" preset="card" title="新增外部账号" style="width: 520px">
      <div class="form">
        <div class="f-row">
          <label>
            外部账号
            <i>*</i>
          </label>
          <NInput v-model:value="accountModal.form.account" size="small" maxlength="64" placeholder="如 ext_audit_01" />
        </div>
        <div class="f-row">
          <label>
            所属单位
            <i>*</i>
          </label>
          <NInput
            v-model:value="accountModal.form.unit"
            size="small"
            maxlength="100"
            placeholder="如：XX会计师事务所"
          />
        </div>
        <div class="f-row">
          <label>联系人</label>
          <NInput v-model:value="accountModal.form.contact" size="small" maxlength="32" />
        </div>
        <div class="f-row">
          <label>来源</label>
          <NSelect
            v-model:value="accountModal.form.source"
            size="small"
            :options="[
              { label: '外部协作', value: '外部协作' },
              { label: '第三方审计', value: '第三方审计' },
              { label: '监管检查', value: '监管检查' },
              { label: '外包服务', value: '外包服务' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>
            到期日期
            <i>*</i>
          </label>
          <NDatePicker
            v-model:formatted-value="accountModal.form.expireAt"
            type="date"
            size="small"
            value-format="yyyy-MM-dd"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" :disabled="accountModal.saving" @click="accountModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="accountModal.saving" @click="submitAccountCreate">
            创建
          </NButton>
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
          <NButton size="small" :disabled="extendModal.saving" @click="extendModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="extendModal.saving" @click="submitExtend">确认延期</NButton>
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
.trace-empty {
  font-size: 12px;
  color: var(--pv-muted);
  padding: 4px 0;
}
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  padding: 6px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.trace-at {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  color: var(--pv-text-2);
}
.trace-op {
  margin-left: auto;
  color: var(--pv-muted);
}
</style>
