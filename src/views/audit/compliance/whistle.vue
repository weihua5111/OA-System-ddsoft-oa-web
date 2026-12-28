<script setup lang="ts">
// 20261225-chenweihua：FE-W16-04 举报（吹哨）管理（渠道、对象、事项分类、保密等级、核查状态；敏感字段脱敏）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import { complianceOpsApi } from '../api/compliance-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { Whistle, WhistleChannel, WhistleQuery, WhistleSecrecy, WhistleStatus } from '../demo/ext/compliance-ops';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  complianceOpsState,
  genId,
  nowText,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ComplianceWhistle' });

const router = useRouter();

const loading = ref(false);
const err = ref('');
const rows = ref<Whistle[]>([]);
const total = ref(0);
const stats = reactive({ total: 0, pending: 0, investigating: 0, filed: 0 });

const query = reactive<WhistleQuery & { keyword: string; pageNum: number; pageSize: number }>({
  channel: undefined,
  status: undefined,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const CHANNEL_MAP: Record<WhistleChannel, string> = {
  HOTLINE: '热线',
  EMAIL: '邮箱',
  MAILBOX: '信箱',
  ONLINE: '线上平台'
};
const CHANNEL_OPTIONS = (Object.keys(CHANNEL_MAP) as WhistleChannel[]).map(v => ({ label: CHANNEL_MAP[v], value: v }));

const STATUS_MAP: Record<WhistleStatus, { label: string; type: 'default' | 'info' | 'warning' | 'success' | 'error' }> =
  {
    PENDING: { label: '待受理', type: 'default' },
    ACCEPTED: { label: '已受理', type: 'info' },
    INVESTIGATING: { label: '核查中', type: 'warning' },
    FEEDBACK: { label: '已反馈', type: 'success' },
    FILED: { label: '已转立案', type: 'success' },
    REJECTED: { label: '不予受理', type: 'error' }
  };
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as WhistleStatus[]).map(v => ({
  label: STATUS_MAP[v].label,
  value: v
}));

const SECRECY_MAP: Record<WhistleSecrecy, string> = { PUBLIC: '公开', CONFIDENTIAL: '保密', SECRET: '机密' };

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await complianceOpsApi.whistle.page({
      channel: query.channel,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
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

async function loadStats(): Promise<void> {
  try {
    const p = await complianceOpsApi.whistle.page({ pageNum: 1, pageSize: 500 });
    stats.total = p.total;
    stats.pending = p.rows.filter(r => r.status === 'PENDING').length;
    stats.investigating = p.rows.filter(r => r.status === 'INVESTIGATING' || r.status === 'ACCEPTED').length;
    stats.filed = p.rows.filter(r => r.status === 'FILED').length;
  } catch {
    /* 统计失败不阻断列表 */
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.channel = undefined;
  query.status = undefined;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  await Promise.all([load(), loadStats()]);
});

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as Whistle | null });

async function openDetail(row: Whistle): Promise<void> {
  try {
    detail.item = await complianceOpsApi.whistle.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 受理 / 不予受理 / 转案 ----------------

const acceptModal = reactive({ show: false, saving: false, currentId: '', dept: '' });
const rejectModal = reactive({ show: false, saving: false, currentId: '', note: '' });
const transferModal = reactive({ show: false, saving: false, currentId: '', summary: '' });

function openAccept(row: Whistle): void {
  acceptModal.currentId = row.id;
  acceptModal.dept = row.dept;
  acceptModal.show = true;
}

async function submitAccept(): Promise<void> {
  if (!acceptModal.dept.trim()) {
    toastError('请填写承办部门 / 联络人');
    return;
  }
  acceptModal.saving = true;
  try {
    await complianceOpsApi.whistle.accept(acceptModal.currentId, acceptModal.dept);
    addTrace(traceKey('compliance-whistle', acceptModal.currentId), '受理举报', `承办部门：${acceptModal.dept}`);
    toastOk('举报已受理');
    acceptModal.show = false;
    await Promise.all([load(), loadStats()]);
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    acceptModal.saving = false;
  }
}

function openReject(row: Whistle): void {
  rejectModal.currentId = row.id;
  rejectModal.note = '';
  rejectModal.show = true;
}

async function submitReject(): Promise<void> {
  if (!rejectModal.note.trim()) {
    toastError('请填写不予受理理由');
    return;
  }
  rejectModal.saving = true;
  try {
    await complianceOpsApi.whistle.reject(rejectModal.currentId, rejectModal.note);
    addTrace(traceKey('compliance-whistle', rejectModal.currentId), '不予受理', rejectModal.note);
    toastOk('已标记不予受理');
    rejectModal.show = false;
    await Promise.all([load(), loadStats()]);
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    rejectModal.saving = false;
  }
}

function openTransfer(row: Whistle): void {
  transferModal.currentId = row.id;
  transferModal.summary = '';
  transferModal.show = true;
}

async function submitTransfer(): Promise<void> {
  if (!transferModal.summary.trim()) {
    toastError('请填写转案摘要');
    return;
  }
  transferModal.saving = true;
  try {
    const caseCode = await complianceOpsApi.whistle.transfer(transferModal.currentId, transferModal.summary);
    addTrace(
      traceKey('compliance-whistle', transferModal.currentId),
      '转立案',
      `生成案件 ${caseCode}；${transferModal.summary}`
    );
    toastOk(`已转立案：${caseCode}`);
    transferModal.show = false;
    await Promise.all([load(), loadStats()]);
    router.push('/audit/compliance/case');
  } catch (e) {
    toastError(e);
  } finally {
    transferModal.saving = false;
  }
}

function goCase(): void {
  router.push('/audit/compliance/case');
}

function secrecyType(secrecy: WhistleSecrecy): 'error' | 'warning' | 'default' {
  if (secrecy === 'SECRET') return 'error';
  if (secrecy === 'CONFIDENTIAL') return 'warning';
  return 'default';
}

// ---------------- C02 深度：新增/编辑/删除/导出/轨迹 ----------------

const EXPORT_COLUMNS = [
  { title: '编号', key: 'code' },
  { title: '举报对象', key: 'targetObject' },
  { title: '事项分类', key: 'category' },
  { title: '渠道', format: (r: Whistle) => CHANNEL_MAP[r.channel] },
  { title: '举报人', key: 'reporter' },
  { title: '受理日期', key: 'acceptDate' },
  { title: '保密等级', format: (r: Whistle) => SECRECY_MAP[r.secrecy] },
  { title: '核查状态', format: (r: Whistle) => STATUS_MAP[r.status].label },
  { title: '承办部门', key: 'dept' },
  { title: '举报事项', key: 'matter' }
];

async function reloadAll(): Promise<void> {
  await Promise.all([load(), loadStats()]);
}

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removeWhistle,
  exportCsvAll,
  exportWordAll,
  modalShow,
  editing,
  openCreate,
  openEdit
} = useC02Depth<Whistle>({
  entity: 'compliance-whistle',
  label: '举报线索',
  stateList: complianceOpsState.whistles,
  baseName: '举报吹哨台账',
  wordTitle: '举报（吹哨）管理台账',
  columns: EXPORT_COLUMNS,
  fetchAll: () =>
    complianceOpsApi.whistle.page({
      channel: query.channel,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    }),
  reload: reloadAll
});

const formFields: DepthField[] = [
  { key: 'targetObject', label: '举报对象', required: true },
  { key: 'reporter', label: '举报人(可匿名)' },
  { key: 'category', label: '事项分类', required: true, placeholder: '如：采购违规 / 财务造假' },
  { key: 'channel', label: '举报渠道', type: 'select', required: true, options: CHANNEL_OPTIONS },
  {
    key: 'secrecy',
    label: '保密等级',
    type: 'select',
    options: (Object.keys(SECRECY_MAP) as WhistleSecrecy[]).map(v => ({ label: SECRECY_MAP[v], value: v }))
  },
  { key: 'dept', label: '承办部门/联络人' },
  { key: 'matter', label: '举报事项', type: 'textarea', required: true, full: true }
];

function saveWhistle(form: Record<string, unknown>): void {
  const isEdit = Boolean(editing.value);
  const old = editing.value;
  if (isEdit && old) {
    old.targetObject = String(form.targetObject || old.targetObject);
    old.reporter = String(form.reporter || '匿名');
    old.category = String(form.category || '');
    old.channel = (form.channel as WhistleChannel) || old.channel;
    old.secrecy = (form.secrecy as WhistleSecrecy) || old.secrecy;
    old.dept = String(form.dept || '');
    old.matter = String(form.matter || '');
    addTrace(traceKey('compliance-whistle', old.id), '编辑举报信息', `更新对「${old.targetObject}」的举报线索`);
    toastOk('举报信息已更新（演示内存态）');
  } else {
    const row: Whistle = {
      id: genId('WH'),
      code: genId('WH'),
      channel: (form.channel as WhistleChannel) || 'ONLINE',
      targetObject: String(form.targetObject || ''),
      category: String(form.category || ''),
      acceptDate: nowText().slice(0, 10),
      secrecy: (form.secrecy as WhistleSecrecy) || 'CONFIDENTIAL',
      status: 'PENDING',
      dept: String(form.dept || ''),
      reporter: String(form.reporter || '匿名'),
      matter: String(form.matter || ''),
      linkedCaseCode: null
    };
    complianceOpsState.whistles.unshift(row);
    addTrace(traceKey('compliance-whistle', row.id), '登记举报线索', `${row.code} 来源${CHANNEL_MAP[row.channel]}`);
    toastOk('举报线索已登记（演示内存态）');
  }
  modalShow.value = false;
  reloadAll();
}

const columns = [
  { title: '编号', key: 'code', width: 120, render: (r: Whistle) => h('span', { class: 'mono' }, r.code) },
  {
    title: '举报对象',
    key: 'targetObject',
    minWidth: 180,
    render: (r: Whistle) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.targetObject),
        h('div', { class: 'cell-sub' }, `举报人：${r.reporter}`)
      ])
  },
  { title: '事项分类', key: 'category', width: 140, ellipsis: { tooltip: true } },
  { title: '渠道', key: 'channel', width: 100, render: (r: Whistle) => CHANNEL_MAP[r.channel] },
  {
    title: '受理日期',
    key: 'acceptDate',
    width: 96,
    render: (r: Whistle) => h('span', { class: 'num' }, r.acceptDate)
  },
  {
    title: '保密等级',
    key: 'secrecy',
    width: 90,
    render: (r: Whistle) =>
      h(NTag, { size: 'tiny', bordered: false, type: secrecyType(r.secrecy) }, () => SECRECY_MAP[r.secrecy])
  },
  {
    title: '核查状态',
    key: 'status',
    width: 100,
    render: (r: Whistle) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_MAP[r.status].type }, () => STATUS_MAP[r.status].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 340,
    fixed: 'right' as const,
    render: (r: Whistle) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(r.id) }, () => '轨迹')
      ];
      if (r.status === 'PENDING') {
        ops.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openAccept(r) }, () => '受理'),
          h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openReject(r) }, () => '不予受理')
        );
      }
      if (r.status !== 'FILED' && r.status !== 'REJECTED') {
        ops.push(
          h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openTransfer(r) }, () => '转案')
        );
      }
      ops.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removeWhistle(r.id, r.code) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除举报线索「${r.code}」？仅影响演示内存数据。`
          }
        )
      );
      return h('div', { class: 'ops' }, ops);
    }
  }
];
</script>

<template>
  <AuditPage
    title="举报（吹哨）管理"
    desc="内外部举报线索受理、保密核查与转案跟踪；举报人信息按匿名 / 代号脱敏展示，仅授权角色可见明细"
  >
    <PageAiAdvice page-key="compliance/whistle" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.channel"
          size="small"
          placeholder="举报渠道"
          clearable
          :options="CHANNEL_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="核查状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 对象 / 事项分类 / 承办部门"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsvAll">导出 CSV</NButton>
      <NButton size="small" @click="exportWordAll">导出 Word</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记举报</NButton>
    </template>


    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">举报总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.pending }}</span>
        <span class="stat-label">待受理</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.investigating }}</span>
        <span class="stat-label">受理 / 核查中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.filed }}</span>
        <span class="stat-label">已转立案</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <PanelCard title="举报线索清单">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: Whistle) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无举报线索，可登记内外部举报并跟踪核查" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">登记举报</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 受理 -->
    <NModal v-model:show="acceptModal.show" preset="card" title="受理举报" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            承办部门
            <i>*</i>
          </label>
          <NInput v-model:value="acceptModal.dept" size="small" placeholder="承办部门 / 联络人" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="acceptModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="acceptModal.saving" @click="submitAccept">确认受理</NButton>
        </div>
      </template>
    </NModal>

    <!-- 不予受理 -->
    <NModal v-model:show="rejectModal.show" preset="card" title="不予受理" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            不予受理理由
            <i>*</i>
          </label>
          <NInput v-model:value="rejectModal.note" type="textarea" size="small" :rows="3" maxlength="300" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="rejectModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="rejectModal.saving" @click="submitReject">确认</NButton>
        </div>
      </template>
    </NModal>

    <!-- 转案 -->
    <NModal v-model:show="transferModal.show" preset="card" title="转立案" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>转案说明</label>
          <NInput
            v-model:value="transferModal.summary"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="300"
            placeholder="默认沿用举报事项摘要，可补充立案要点"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="transferModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="transferModal.saving" @click="submitTransfer">
            生成案件并跳转
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.targetObject }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STATUS_MAP[detail.item.status].type">
              {{ STATUS_MAP[detail.item.status].label }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ CHANNEL_MAP[detail.item.channel] }}渠道</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>举报对象</label>
            {{ detail.item.targetObject }}
          </div>
          <div>
            <label>事项分类</label>
            {{ detail.item.category }}
          </div>
          <div>
            <label>举报人</label>
            {{ detail.item.reporter }}
          </div>
        </div>

        <div class="d-block">
          <label>举报事项</label>
          <p>{{ detail.item.matter }}</p>
        </div>

        <div class="d-grid">
          <div>
            <label>承办部门</label>
            {{ detail.item.dept }}
          </div>
          <div>
            <label>受理日期</label>
            {{ detail.item.acceptDate }}
          </div>
          <div>
            <label>保密等级</label>
            {{ SECRECY_MAP[detail.item.secrecy] }}
          </div>
        </div>

        <div class="d-block">
          <label>关联跳转</label>
          <div class="rel-links">
            <NButton v-if="detail.item.linkedCaseCode" text type="primary" size="tiny" @click="goCase">
              关联案件 {{ detail.item.linkedCaseCode }}
            </NButton>
            <NButton v-else text type="primary" size="tiny" @click="goCase">查看案件台账</NButton>
          </div>
        </div>

        <div class="d-actions">
          <NButton v-if="detail.item.status === 'PENDING'" size="small" type="primary" @click="openAccept(detail.item)">
            受理
          </NButton>
          <NButton v-if="detail.item.status === 'PENDING'" size="small" type="error" @click="openReject(detail.item)">
            不予受理
          </NButton>
          <NButton
            v-if="detail.item.status !== 'FILED' && detail.item.status !== 'REJECTED'"
            size="small"
            type="warning"
            @click="openTransfer(detail.item)"
          >
            转立案
          </NButton>
          <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
          <NButton size="small" @click="openTraces(detail.item.id)">操作轨迹</NButton>
          <NPopconfirm
            @positive-click="
              removeWhistle(detail.item.id, detail.item.code);
              detail.show = false;
            "
          >
            <template #trigger>
              <NButton size="small" type="error">删除线索</NButton>
            </template>
            确认删除该举报线索？仅影响演示内存数据。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <DepthEditModal
      v-model:show="modalShow"
      :title="editing ? '编辑举报信息' : '登记举报线索'"
      :fields="formFields"
      :row="editing"
      @save="saveWhistle"
    />
    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="举报线索操作轨迹" />
  </AuditPage>
</template>

<style scoped>
.d-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: wrap;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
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
  gap: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.rel-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
