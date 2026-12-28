<script setup lang="ts">
// 20261225-chenweihua：FE-W18-02 隐私保护审计。
// 个人信息处理场景清单（等级/状态筛选 + 分页）+ 合规检查项（告知同意/最小必要/跨境传输/留存期限）
// 与整改项；详情抽屉。数据出口：govDataAiApi.privacy。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import SpecialMethodPanel from '../special/parts/SpecialMethodPanel.vue';
import AuditPage from '../components/AuditPage.vue';
import { govDataAiApi } from '../api/gov-data-ai-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  type C11ExportColumn,
  type C11Trace,
  applyOverlay,
  exportRowsCsv,
  nextId,
  overlayCreate,
  overlayMergeDetail,
  overlayRemove,
  overlayUpdate,
  todayText,
  useC11BatchDelete
} from '../demo/ext/depth-C11';
import {
  CHECK_STATUS_MAP,
  PRIVACY_STATUS_MAP,
  PRIVACY_STATUS_OPTIONS,
  type PrivacyRemedy,
  type PrivacyScene,
  type PrivacyStatus,
  RISK_LEVEL_MAP,
  RISK_LEVEL_OPTIONS,
  type RiskLevel
} from '../demo/ext/gov-data-ai';

type DetailItem = PrivacyScene & { traces?: C11Trace[] };
const OV_KEY = 'c11-gov-privacy';
const REMEDY_FLOW: Record<PrivacyRemedy['status'], PrivacyRemedy['status'] | null> = {
  OPEN: 'FIXING',
  FIXING: 'CLOSED',
  CLOSED: null
};
const REMEDY_NEXT_LABEL: Record<PrivacyRemedy['status'], string> = {
  OPEN: '开始整改',
  FIXING: '闭环',
  CLOSED: '已闭环'
};
const REMEDY_STATUS_TEXT: Record<PrivacyRemedy['status'], string> = {
  OPEN: '待整改',
  FIXING: '整改中',
  CLOSED: '已闭环'
};

defineOptions({ name: 'AuditGovPrivacy' });

const loading = ref(false);
const err = ref('');
const rows = ref<PrivacyScene[]>([]);
const allRows = ref<PrivacyScene[]>([]);
const total = ref(0);

const query = reactive({
  riskLevel: null as RiskLevel | null,
  status: null as PrivacyStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const stats = computed(() => ({
  total: allRows.value.length,
  high: allRows.value.filter(r => r.riskLevel === 'HIGH').length,
  fixing: allRows.value.filter(r => r.status === 'FIXING').length
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, allPage] = await Promise.all([
      govDataAiApi.privacy.page({
        riskLevel: query.riskLevel || undefined,
        status: query.status || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      // 顶部统计卡为全量口径，不能只统计当前分页
      govDataAiApi.privacy.page({ pageNum: 1, pageSize: 500 })
    ]);
    rows.value = applyOverlay(OV_KEY, page.rows || []);
    total.value = page.total || 0;
    allRows.value = applyOverlay(OV_KEY, allPage.rows || []);
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    allRows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.riskLevel = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, item: null as DetailItem | null });

async function openDetail(item: PrivacyScene): Promise<void> {
  try {
    const remote = await govDataAiApi.privacy.detail(item.id);
    detail.item = overlayMergeDetail(OV_KEY, remote);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 导出 / 新增 / 编辑 / 删除 ----------------

async function exportCsv(): Promise<void> {
  try {
    const page = await govDataAiApi.privacy.page({
      riskLevel: query.riskLevel || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 5000
    });
    const data = applyOverlay(OV_KEY, page.rows || []);
    const columns: C11ExportColumn<PrivacyScene>[] = [
      { title: '编号', key: 'code' },
      { title: '处理场景', key: 'name' },
      { title: '信息类型', key: 'infoType' },
      { title: '合规依据', key: 'basis' },
      { title: '风险等级', format: r => RISK_LEVEL_MAP[r.riskLevel] },
      { title: '合规状态', format: r => PRIVACY_STATUS_MAP[r.status] },
      { title: '负责人', key: 'ownerName' },
      { title: '更新时间', key: 'updatedAt' }
    ];
    exportRowsCsv({ fileBase: '隐私保护审计场景', title: '隐私保护审计-个人信息处理场景', columns, rows: data });
    toastOk(`已导出 ${data.length} 条场景记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

const formModal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: {
    name: '',
    infoType: '',
    basis: '《中华人民共和国个人信息保护法》',
    riskLevel: 'MEDIUM' as RiskLevel,
    status: 'REVIEW' as PrivacyStatus,
    ownerName: '',
    desc: ''
  }
});

function openCreate(): void {
  formModal.mode = 'create';
  formModal.id = '';
  formModal.form = {
    name: '',
    infoType: '',
    basis: '《中华人民共和国个人信息保护法》',
    riskLevel: 'MEDIUM',
    status: 'REVIEW',
    ownerName: '',
    desc: ''
  };
  formModal.show = true;
}

function openEdit(row: PrivacyScene): void {
  formModal.mode = 'edit';
  formModal.id = row.id;
  formModal.form = {
    name: row.name,
    infoType: row.infoType,
    basis: row.basis,
    riskLevel: row.riskLevel,
    status: row.status,
    ownerName: row.ownerName,
    desc: row.desc
  };
  formModal.show = true;
}

async function submitForm(): Promise<void> {
  const f = formModal.form;
  if (!f.name.trim()) {
    toastError('请填写处理场景名称');
    return;
  }
  if (!f.infoType.trim()) {
    toastError('请填写涉及信息类型');
    return;
  }
  if (!f.ownerName.trim()) {
    toastError('请填写负责人');
    return;
  }
  formModal.saving = true;
  try {
    if (formModal.mode === 'create') {
      const id = nextId('PRV');
      const row: PrivacyScene = {
        id,
        code: `PRV-${Date.now().toString().slice(-6)}`,
        name: f.name.trim(),
        infoType: f.infoType.trim(),
        basis: f.basis.trim(),
        riskLevel: f.riskLevel,
        status: f.status,
        ownerName: f.ownerName.trim(),
        updatedAt: todayText(),
        desc: f.desc.trim(),
        checks: [],
        remedies: []
      };
      overlayCreate(OV_KEY, row, { action: '新增隐私场景', detail: row.name });
      toastOk('场景已新增（演示内存态，刷新还原）');
    } else {
      overlayUpdate(OV_KEY, formModal.id, {
        patch: {
          ...f,
          name: f.name.trim(),
          infoType: f.infoType.trim(),
          basis: f.basis.trim(),
          ownerName: f.ownerName.trim(),
          desc: f.desc.trim(),
          updatedAt: todayText()
        },
        action: '编辑隐私场景',
        detail: f.name.trim()
      });
      toastOk('场景已保存（演示内存态）');
    }
    formModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    formModal.saving = false;
  }
}

async function removeRow(row: PrivacyScene): Promise<void> {
  overlayRemove(OV_KEY, row.id, { action: '删除隐私场景', detail: row.name });
  toastOk('已删除（演示内存态，刷新还原）');
  if (detail.item?.id === row.id) detail.show = false;
  await load();
}

const { checkedKeys, onCheckedRowKeys, removeChecked } = useC11BatchDelete({
  ovKey: OV_KEY,
  action: '批量删除隐私场景',
  label: '隐私场景',
  rows: () => rows.value,
  reload: load
});

// ---------------- 整改子表状态机与维护 ----------------

const remedyModal = reactive({ show: false, title: '', owner: '' });

function openRemedyModal(): void {
  remedyModal.title = '';
  remedyModal.owner = detail.item?.ownerName || '';
  remedyModal.show = true;
}

function addRemedy(): void {
  if (!detail.item) return;
  if (!remedyModal.title.trim()) {
    toastError('请填写整改项标题');
    return;
  }
  const remedy: PrivacyRemedy = {
    id: nextId('PRM'),
    title: remedyModal.title.trim(),
    owner: remedyModal.owner.trim() || detail.item.ownerName,
    status: 'OPEN'
  };
  const remedies = [...detail.item.remedies, remedy];
  overlayUpdate(OV_KEY, detail.item.id, { patch: { remedies }, action: '新增整改项', detail: remedy.title });
  detail.item = { ...detail.item, remedies };
  remedyModal.show = false;
  toastOk('整改项已登记并留痕');
}

function advanceRemedy(r: PrivacyRemedy): void {
  if (!detail.item) return;
  const next = REMEDY_FLOW[r.status];
  if (!next) {
    toastError('该整改项已闭环，无需流转');
    return;
  }
  const remedies = detail.item.remedies.map(x => (x.id === r.id ? { ...x, status: next } : x));
  overlayUpdate(OV_KEY, detail.item.id, {
    patch: { remedies },
    action: '整改状态流转',
    detail: `${r.title}：${REMEDY_STATUS_TEXT[r.status]} → ${REMEDY_STATUS_TEXT[next]}`
  });
  detail.item = { ...detail.item, remedies };
  toastOk(`已流转为「${REMEDY_STATUS_TEXT[next]}」`);
}

function removeRemedy(id: string): void {
  if (!detail.item) return;
  const remedies = detail.item.remedies.filter(x => x.id !== id);
  overlayUpdate(OV_KEY, detail.item.id, { patch: { remedies }, action: '删除整改项', detail: id });
  detail.item = { ...detail.item, remedies };
  toastOk('整改项已删除');
}

function exportDetail(): void {
  if (!detail.item) return;
  exportRowsCsv({
    fileBase: `隐私场景-${detail.item.code}`,
    title: `隐私保护场景 ${detail.item.code}`,
    columns: [
      { title: '编号', key: 'code' },
      { title: '场景', key: 'name' },
      { title: '整改项', format: r => r.remedies.map(x => `${x.title}(${REMEDY_STATUS_TEXT[x.status]})`).join('；') }
    ],
    rows: [detail.item]
  });
}

function checkTagType(status: string): 'success' | 'error' | 'warning' | 'info' {
  if (status === 'PASS') return 'success';
  if (status === 'FAIL') return 'error';
  if (status === 'WARN') return 'warning';
  return 'info';
}

function remedyStatusTag(status: string): 'warning' | 'info' | 'success' {
  if (status === 'OPEN') return 'warning';
  if (status === 'FIXING') return 'info';
  return 'success';
}

function riskTagType(level: RiskLevel): 'error' | 'warning' | 'info' {
  if (level === 'HIGH') return 'error';
  if (level === 'MEDIUM') return 'warning';
  return 'info';
}

function statusTagType(status: PrivacyStatus): 'success' | 'info' | 'warning' {
  if (status === 'COMPLY') return 'success';
  if (status === 'REVIEW') return 'info';
  return 'warning';
}

const columns = [
  { type: 'selection' as const },
  { title: '编号', key: 'code', width: 100, render: (r: PrivacyScene) => h('span', { class: 'mono' }, r.code) },
  {
    title: '处理场景',
    key: 'name',
    minWidth: 170,
    render: (r: PrivacyScene) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text', title: r.desc }, r.desc)
      ])
  },
  {
    title: '涉及信息类型',
    key: 'infoType',
    minWidth: 150,
    render: (r: PrivacyScene) => h('span', { class: 'ellipsis', title: r.infoType }, r.infoType)
  },
  {
    title: '合规依据',
    key: 'basis',
    minWidth: 150,
    render: (r: PrivacyScene) => h('span', { class: 'ellipsis', title: r.basis }, r.basis)
  },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 90,
    render: (r: PrivacyScene) =>
      h(NTag, { size: 'small', bordered: false, type: riskTagType(r.riskLevel) }, () => RISK_LEVEL_MAP[r.riskLevel])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: PrivacyScene) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => PRIVACY_STATUS_MAP[r.status])
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'ops',
    width: 168,
    render: (r: PrivacyScene) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRow(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除场景「${r.name}」？演示态刷新后还原。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="隐私保护审计" desc="个人信息处理场景清单：涉及信息类型、合规依据、风险等级、合规检查项与整改跟踪">
    <PageAiAdvice page-key="governance/privacy" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.riskLevel"
          size="small"
          placeholder="风险等级"
          clearable
          :options="RISK_LEVEL_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="合规状态"
          clearable
          :options="PRIVACY_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="场景名 / 信息类型 / 负责人"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增场景</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">处理场景</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.high }}</span>
        <span class="stat-label">高风险场景</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.fixing }}</span>
        <span class="stat-label">整改中</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="card">
        <div class="batch-bar">
          <NPopconfirm @positive-click="removeChecked">
            <template #trigger>
              <NButton size="small" type="error" ghost :disabled="!checkedKeys.length">
                批量删除
                <template v-if="checkedKeys.length">（已选 {{ checkedKeys.length }}）</template>
              </NButton>
            </template>
            确认删除勾选的 {{ checkedKeys.length }} 个隐私场景？仅删除选中记录，演示态刷新后还原。
          </NPopconfirm>
        </div>
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: PrivacyScene) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheckedRowKeys"
        >
          <template #empty>
            <NEmpty description="暂无个人信息处理场景" size="small" />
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
      </div>
    </NSpin>

    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag
              size="small"
              :bordered="false"
              :type="
                detail.item.riskLevel === 'HIGH' ? 'error' : detail.item.riskLevel === 'MEDIUM' ? 'warning' : 'info'
              "
            >
              {{ RISK_LEVEL_MAP[detail.item.riskLevel] }}
            </NTag>
            <NTag
              size="small"
              :bordered="false"
              :type="detail.item.status === 'COMPLY' ? 'success' : detail.item.status === 'REVIEW' ? 'info' : 'warning'"
            >
              {{ PRIVACY_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>负责人</label>
            {{ detail.item.ownerName }}
          </div>
          <div>
            <label>更新时间</label>
            {{ detail.item.updatedAt }}
          </div>
          <div>
            <label>风险等级</label>
            {{ RISK_LEVEL_MAP[detail.item.riskLevel] }}
          </div>
        </div>

        <div class="d-block">
          <label>涉及信息类型</label>
          <p>{{ detail.item.infoType }}</p>
        </div>
        <div class="d-block">
          <label>合规依据</label>
          <p>{{ detail.item.basis }}</p>
        </div>
        <div class="d-block">
          <label>场景说明</label>
          <p>{{ detail.item.desc || '-' }}</p>
        </div>

        <div class="d-block">
          <label>合规检查项</label>
          <div class="check-grid">
            <div v-for="c in detail.item.checks" :key="c.key" class="check-row">
              <span>{{ c.label }}</span>
              <NTag size="small" :bordered="false" :type="checkTagType(c.status)">
                {{ CHECK_STATUS_MAP[c.status] }}
              </NTag>
            </div>
            <NEmpty v-if="!detail.item.checks.length" description="暂无合规检查项" size="small" />
          </div>
        </div>

        <div class="d-block">
          <div class="block-head">
            <label>整改项（{{ detail.item.remedies.length }}）</label>
            <NButton size="tiny" type="primary" @click="openRemedyModal">新增整改项</NButton>
          </div>
          <div v-if="detail.item.remedies.length" class="issue-list">
            <div v-for="r in detail.item.remedies" :key="r.id" class="issue-row">
              <NTag size="small" :bordered="false" :type="remedyStatusTag(r.status)">
                {{ REMEDY_STATUS_TEXT[r.status] || r.status }}
              </NTag>
              <div class="issue-main">
                <div class="issue-title">{{ r.title }}</div>
                <div class="issue-desc">责任人：{{ r.owner }}</div>
              </div>
              <NButton v-if="REMEDY_FLOW[r.status]" text type="primary" size="tiny" @click="advanceRemedy(r)">
                {{ REMEDY_NEXT_LABEL[r.status] }}
              </NButton>
              <NButton text type="error" size="tiny" @click="removeRemedy(r.id)">删除</NButton>
            </div>
          </div>
          <NEmpty v-else description="暂无整改项，可点击右上角「新增整改项」登记" size="small" />
        </div>

        <div class="d-block">
          <label>操作轨迹（{{ detail.item.traces?.length || 0 }}）</label>
          <div v-if="detail.item.traces?.length" class="trace-list">
            <div v-for="t in detail.item.traces" :key="t.id" class="trace-row">
              <span class="trace-time">{{ t.at }}</span>
              <span class="trace-action">{{ t.action }}</span>
              <span class="trace-detail">{{ t.detail }}</span>
              <span class="trace-op">{{ t.operator }}</span>
            </div>
          </div>
          <NEmpty v-else description="暂无本地维护轨迹" size="small" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportDetail">导出本条</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail.item!)">编辑场景</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="formModal.show"
      preset="card"
      :style="{ width: '600px' }"
      :title="formModal.mode === 'create' ? '新增隐私保护场景' : '编辑隐私保护场景'"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            场景名称
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.name" size="small" maxlength="80" />
        </div>
        <div class="f-row span2">
          <label>
            信息类型
            <i>*</i>
          </label>
          <NInput
            v-model:value="formModal.form.infoType"
            size="small"
            placeholder="如：身份证号、人脸生物特征、行踪轨迹"
          />
        </div>
        <div class="f-row span2">
          <label>合规依据</label>
          <NInput v-model:value="formModal.form.basis" size="small" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="formModal.form.riskLevel" size="small" :options="RISK_LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>合规状态</label>
          <NSelect v-model:value="formModal.form.status" size="small" :options="PRIVACY_STATUS_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>
            负责人
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.ownerName" size="small" maxlength="20" />
        </div>
        <div class="f-row span2">
          <label>场景说明</label>
          <NInput
            v-model:value="formModal.form.desc"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="300"
            show-count
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="formModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="formModal.saving" @click="submitForm">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="remedyModal.show" preset="card" :style="{ width: '460px' }" title="新增整改项">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            整改标题
            <i>*</i>
          </label>
          <NInput v-model:value="remedyModal.title" size="small" maxlength="80" />
        </div>
        <div class="f-row span2">
          <label>责任人</label>
          <NInput v-model:value="remedyModal.owner" size="small" maxlength="20" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="remedyModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="addRemedy">登记</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="governance/privacy" />
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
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
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.batch-bar {
  display: flex;
  justify-content: flex-end;
  padding-bottom: 10px;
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
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 280px;
}
.dt :deep(.ellipsis) {
  display: block;
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
.check-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
}
.check-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text);
}
.issue-list {
  display: flex;
  flex-direction: column;
}
.issue-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.issue-row:last-child {
  border-bottom: 0;
}
.issue-title {
  font-size: 12px;
  color: var(--pv-text);
}
.issue-desc {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.issue-main {
  flex: 1;
  min-width: 0;
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.block-head label {
  margin-bottom: 0;
}
.trace-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 220px;
  overflow-y: auto;
}
.trace-row {
  display: grid;
  grid-template-columns: 128px 84px 1fr auto;
  gap: 8px;
  align-items: baseline;
  padding: 6px 8px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 11px;
}
.trace-time {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.trace-action {
  color: var(--pv-primary);
  font-weight: 600;
  white-space: nowrap;
}
.trace-detail {
  color: var(--pv-text-2);
  min-width: 0;
}
.trace-op {
  color: var(--pv-faint);
  white-space: nowrap;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
