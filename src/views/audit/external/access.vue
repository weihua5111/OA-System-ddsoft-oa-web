<script setup lang="ts">
// 20261225-chenweihua：外部账号授权（FE-W01-10）。授权台账 + 到期自动失效 + 撤销 +
// 到期回收扫描 + 越范围访问校验演示；口径对齐契约 3.1~3.7、R-EXT-001。
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C03';
import { defEvalExtApi } from '../api/def-eval-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AccessCmd, AccessQuery, ExternalAccess } from '../types/def-eval-ext';
import { c03Csv } from '../demo/ext/depth-C03';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const STATUS_MAP: Record<string, string> = { ACTIVE: '有效', EXPIRED: '已过期', REVOKED: '已撤销' };
const STATUS_OPTIONS = Object.keys(STATUS_MAP).map(v => ({ value: v, label: STATUS_MAP[v] }));

const rows = ref<ExternalAccess[]>([]);
const total = ref(0);
const loading = ref(false);
const err = ref('');
const filters = reactive<AccessQuery & { keyword: string; pageNum: number; pageSize: number }>({
  keyword: '',
  status: '',
  orgId: '',
  pageNum: 1,
  pageSize: 10
});

const stats = ref({ active: 0, soon: 0, expired: 0, revoked: 0 });

function isExpired(a: ExternalAccess): boolean {
  return a.status === 'EXPIRED' || (a.expiresAt != null && dayjs(a.expiresAt).isBefore(dayjs()));
}

function soonExpire(a: ExternalAccess): boolean {
  return (
    a.status === 'ACTIVE' &&
    a.expiresAt != null &&
    dayjs(a.expiresAt).diff(dayjs(), 'day') <= 7 &&
    dayjs(a.expiresAt).isAfter(dayjs())
  );
}

async function loadStats(): Promise<void> {
  try {
    const page = await defEvalExtApi.external.accessPage({ pageNum: 1, pageSize: 500 });
    const all = page.rows || [];
    stats.value = {
      active: all.filter(a => a.status === 'ACTIVE' && !isExpired(a)).length,
      soon: all.filter(soonExpire).length,
      expired: all.filter(isExpired).length,
      revoked: all.filter(a => a.status === 'REVOKED').length
    };
  } catch {
    // 统计取数失败不阻断列表
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await defEvalExtApi.external.accessPage({
      keyword: filters.keyword.trim() || undefined,
      status: filters.status || undefined,
      orgId: filters.orgId || undefined,
      pageNum: filters.pageNum,
      pageSize: filters.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && filters.pageNum > 1) {
      filters.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

/** 按当前筛选导出外部账号授权台账全量 CSV */
async function exportAccesses(): Promise<void> {
  try {
    const page = await defEvalExtApi.external.accessPage({
      keyword: filters.keyword.trim() || undefined,
      status: filters.status || undefined,
      orgId: filters.orgId || undefined,
      pageNum: 1,
      pageSize: 1000
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的授权记录');
      return;
    }
    c03Csv(
      '外部访问授权台账',
      [
        '申请人',
        '外部机构',
        '账号',
        '用途',
        '授权范围',
        '只读',
        '下载上限',
        '水印',
        '到期时间',
        '撤销时间',
        '最近访问',
        '状态',
        '备注',
        '创建时间'
      ],
      list.map(a => [
        a.applicantName,
        a.agencyName || '',
        a.accountName || '',
        a.purpose || '',
        a.scopeText || a.resourceScope || '',
        Number(a.readonly) === 1 ? '是' : '否',
        a.downloadLimit ?? '',
        a.watermarkText || '',
        a.expiresAt || '',
        a.revokedAt || '',
        a.lastAccessAt || '',
        STATUS_MAP[a.status as string] || a.status,
        a.remark || '',
        a.createdAt || ''
      ])
    );
    toastOk(`已导出 ${list.length} 条授权记录（当前筛选全量）`);
  } catch (e) {
    toastError(e);
  }
}

onMounted(async () => {
  await Promise.all([loadStats(), load()]);
});

function search(): void {
  filters.pageNum = 1;
  load();
}

function reset(): void {
  filters.keyword = '';
  filters.status = '';
  filters.orgId = '';
  filters.pageNum = 1;
  load();
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / filters.pageSize)));

function scopeText(a: ExternalAccess): string {
  if (!a.resourceScope) return a.scopeText || '-';
  try {
    const v = JSON.parse(a.resourceScope) as string[];
    return Array.isArray(v) ? v.join('、') : a.resourceScope;
  } catch {
    return a.resourceScope;
  }
}

function statusTagType(a: ExternalAccess): 'error' | 'default' | 'warning' | 'success' {
  if (isExpired(a)) return 'error';
  if (a.status === 'REVOKED') return 'default';
  if (soonExpire(a)) return 'warning';
  return 'success';
}

// ---------------- 新建 / 编辑授权 ----------------

const modal = reactive({
  show: false,
  id: '',
  saving: false,
  form: {
    applicantName: '',
    agencyName: '',
    accountName: '',
    purpose: '',
    scopeText: '',
    scopeList: '',
    readonly: true,
    downloadLimit: null as number | null,
    watermarkText: '',
    expiresAt: null as number | null,
    remark: ''
  }
});

function openCreate(): void {
  modal.id = '';
  modal.form = {
    applicantName: '',
    agencyName: '',
    accountName: '',
    purpose: '',
    scopeText: '',
    scopeList: '',
    readonly: true,
    downloadLimit: null,
    watermarkText: '',
    expiresAt: null,
    remark: ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.applicantName.trim()) {
    toastError('请填写外部人员姓名');
    return;
  }
  if (!f.expiresAt) {
    toastError('请选择有效期');
    return;
  }
  const scopeArr = f.scopeList
    .split(/[,，、]/)
    .map(s => s.trim())
    .filter(Boolean);
  // 表单允许以 null 显式清空可空字段；API 契约类型仅声明 undefined，边界处做一次精确断言，运行时请求体不变。
  const cmd: Omit<AccessCmd, 'resourceScope' | 'downloadLimit' | 'watermarkText'> & {
    resourceScope?: string | null;
    downloadLimit?: number | null;
    watermarkText?: string | null;
  } = {
    applicantName: f.applicantName.trim(),
    agencyName: f.agencyName,
    accountName: f.accountName,
    purpose: f.purpose,
    resourceScope: scopeArr.length ? JSON.stringify(scopeArr) : null,
    scopeText: f.scopeText,
    readonly: f.readonly ? 1 : 0,
    downloadLimit: f.downloadLimit ?? null,
    watermarkText: f.watermarkText || null,
    expiresAt: new Date(f.expiresAt).toISOString().slice(0, 10),
    remark: f.remark
  };
  modal.saving = true;
  try {
    if (modal.id) await defEvalExtApi.external.accessUpdate(modal.id, cmd as AccessCmd);
    else await defEvalExtApi.external.accessCreate(cmd as AccessCmd);
    toastOk('授权已保存');
    modal.show = false;
    await Promise.all([loadStats(), load()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function revoke(a: ExternalAccess): Promise<void> {
  try {
    await defEvalExtApi.external.accessRevoke(a.id);
    toastOk(`已撤销 ${a.applicantName} 的授权`);
    await Promise.all([loadStats(), load()]);
  } catch (e) {
    toastError(e);
  }
}

async function expireScan(): Promise<void> {
  try {
    const r = await defEvalExtApi.external.accessExpireScan();
    toastOk(`到期回收扫描完成：回收 ${r.recycled} 个账号`);
    await Promise.all([loadStats(), load()]);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 越范围校验演示 ----------------

const checkModal = reactive({ show: false, accessId: '', scope: '', result: '', failed: false });

function openCheck(): void {
  checkModal.accessId = rows.value[0]?.id || '';
  checkModal.scope = '';
  checkModal.result = '';
  checkModal.failed = false;
  checkModal.show = true;
}

async function runCheck(): Promise<void> {
  checkModal.result = '';
  checkModal.failed = false;
  try {
    const r = await defEvalExtApi.external.accessCheck({
      accessId: checkModal.accessId,
      scope: checkModal.scope.trim()
    });
    checkModal.result = `允许访问：${r.accountName || r.accessId}，范围 ${r.scope}`;
  } catch (e) {
    checkModal.failed = true;
    checkModal.result = errText(e, '403 拒绝');
  }
}

const columns = [
  { title: '外部人员', key: 'applicantName', width: 110 },
  {
    title: '机构',
    key: 'agencyName',
    width: 130,
    ellipsis: { tooltip: true },
    render: (a: ExternalAccess) => a.agencyName || '-'
  },
  {
    title: '账号',
    key: 'accountName',
    width: 120,
    render: (a: ExternalAccess) => h('span', { class: 'mono' }, a.accountName || '-')
  },
  {
    title: '授权范围',
    key: 'scope',
    minWidth: 160,
    ellipsis: { tooltip: true },
    render: (a: ExternalAccess) => scopeText(a)
  },
  {
    title: '有效期至',
    key: 'expiresAt',
    width: 110,
    render: (a: ExternalAccess) => h('span', { class: 'num' }, a.expiresAt || '-')
  },
  {
    title: '只读',
    key: 'readonly',
    width: 70,
    render: (a: ExternalAccess) => (Number(a.readonly) === 1 ? '是' : '否')
  },
  {
    title: '下载限制',
    key: 'downloadLimit',
    width: 100,
    render: (a: ExternalAccess) => h('span', { class: 'num' }, a.downloadLimit ?? '不限')
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (a: ExternalAccess) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(a) }, () =>
        isExpired(a) ? '已失效' : STATUS_MAP[a.status] || a.status
      )
  },
  {
    title: '最近访问',
    key: 'lastAccessAt',
    width: 140,
    render: (a: ExternalAccess) => h('span', { class: 'num' }, a.lastAccessAt || '-')
  },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    render: (a: ExternalAccess) =>
      a.status !== 'REVOKED' && !isExpired(a)
        ? h(
            NPopconfirm,
            { onPositiveClick: () => revoke(a) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '撤销'),
              default: () => `确认撤销 ${a.applicantName} 的访问授权？撤销后即刻失效。`
            }
          )
        : null
  }
];

function rowClassName(a: ExternalAccess): string {
  return isExpired(a) ? 'expired' : '';
}
</script>

<template>
  <AuditPage title="外部账号授权" desc="外审 / 监管机构访问授权、只读与水印管控、到期自动回收、越范围访问校验">
    <PageAiAdvice page-key="external/access" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="filters.keyword"
          size="small"
          placeholder="人员 / 机构 / 账号"
          clearable
          style="width: 190px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="filters.status"
          size="small"
          clearable
          placeholder="状态"
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput v-model:value="filters.orgId" size="small" placeholder="单位标识" clearable style="width: 110px" />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportAccesses">导出</NButton>
      <NButton size="small" @click="openCheck">越范围访问校验</NButton>
      <NPopconfirm positive-text="执行扫描" negative-text="取消" @positive-click="expireScan">
        <template #trigger>
          <NButton size="small" type="warning">到期回收扫描</NButton>
        </template>
        将扫描全部已到期授权并自动回收账号，确认执行？
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新建授权</NButton>
    </template>

    <section class="kpis">
      <div class="kpi">
        <div class="k-num">{{ stats.active }}</div>
        <div class="k-label">有效授权</div>
      </div>
      <div class="kpi">
        <div class="k-num warn">{{ stats.soon }}</div>
        <div class="k-label">即将到期（7 天内）</div>
      </div>
      <div class="kpi">
        <div class="k-num alert">{{ stats.expired }}</div>
        <div class="k-label">已过期 / 已失效</div>
      </div>
      <div class="kpi">
        <div class="k-num">{{ stats.revoked }}</div>
        <div class="k-label">已撤销</div>
      </div>
    </section>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(a: ExternalAccess) => a.id"
          :row-class-name="rowClassName"
        >
          <template #empty>
            <NEmpty description="暂无授权数据" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">共 {{ total }} 条</span>
        <NButton size="tiny" :disabled="filters.pageNum <= 1" @click="((filters.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ filters.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="filters.pageNum >= pageCount" @click="((filters.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 新建授权 -->
    <NModal v-model:show="modal.show" preset="card" title="新建外部授权" style="width: 680px">
      <div class="form-grid">
        <div class="f-row">
          <label>
            外部人员
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.applicantName" size="small" />
        </div>
        <div class="f-row">
          <label>所属机构</label>
          <NInput v-model:value="modal.form.agencyName" size="small" />
        </div>
        <div class="f-row">
          <label>账号名</label>
          <NInput v-model:value="modal.form.accountName" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>用途</label>
          <NInput v-model:value="modal.form.purpose" size="small" />
        </div>
        <div class="f-row span2">
          <label>授权对象 / 用途说明</label>
          <NInput v-model:value="modal.form.scopeText" size="small" />
        </div>
        <div class="f-row span2">
          <label>资源范围</label>
          <NInput
            v-model:value="modal.form.scopeList"
            size="small"
            placeholder="多个范围用逗号分隔，如 ledger:2026, report:12"
          />
        </div>
        <div class="f-row">
          <label>
            有效期至
            <i>*</i>
          </label>
          <NSelect
            v-model:value="modal.form.expiresAt"
            size="small"
            :options="[30, 90, 180, 360].map(d => ({ value: Date.now() + d * 86400000, label: `${d} 天后` }))"
            placeholder="选择有效期限"
          />
        </div>
        <div class="f-row">
          <label>下载限制</label>
          <NInputNumber v-model:value="modal.form.downloadLimit" size="small" :min="0" placeholder="不限" />
        </div>
        <div class="f-row">
          <label>只读访问</label>
          <NSwitch v-model:value="modal.form.readonly" size="small" />
        </div>
        <div class="f-row">
          <label>水印文本</label>
          <NInput v-model:value="modal.form.watermarkText" size="small" maxlength="60" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="modal.form.remark" size="small" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 越范围访问校验 -->
    <NModal v-model:show="checkModal.show" preset="card" title="越范围访问校验（R-EXT-001）" style="width: 520px">
      <div class="form-stack">
        <div class="f-row">
          <label>授权记录</label>
          <NSelect
            v-model:value="checkModal.accessId"
            size="small"
            :options="rows.map(a => ({ value: a.id, label: `${a.applicantName}（${a.accountName || a.id}）` }))"
          />
        </div>
        <div class="f-row">
          <label>访问资源范围</label>
          <NInput v-model:value="checkModal.scope" size="small" placeholder="如 ledger:2026" />
        </div>
        <NButton size="small" type="primary" :disabled="!checkModal.accessId" @click="runCheck">校验</NButton>
        <div v-if="checkModal.result" class="check-result" :class="{ fail: checkModal.failed }">
          {{ checkModal.result }}
        </div>
      </div>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
}
.k-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.k-num.warn {
  color: var(--pv-warning);
}
.k-num.alert {
  color: var(--pv-error);
}
.k-label {
  margin-top: 4px;
  font-size: 13px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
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
.dt :deep(.n-data-table-tr.expired .n-data-table-td) {
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 10px;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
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
.form-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.check-result {
  padding: 12px 16px;
  border: 1px solid var(--pv-success);
  border-radius: var(--pv-radius);
  color: var(--pv-success);
  font-size: 12px;
}
.check-result.fail {
  border-color: var(--pv-error);
  color: var(--pv-error);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
