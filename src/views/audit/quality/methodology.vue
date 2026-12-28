<script setup lang="ts">
// 20261225-chenweihua：FE-W21-09 审计方法论：组件卡片（分类筛选）+ 详情抽屉（用途/场景/版本/引用次数）+ 新增组件 / 发布版本 / 停用。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { NButton, NDrawer, NDrawerContent, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import { qmsReviewApi } from '../api/qms-review-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportRowsAuto } from '../demo/ext/depth-C11';
import { METHOD_CATEGORY_MAP, METHOD_CATEGORY_OPTIONS, METHOD_STATUS_MAP } from '../demo/ext/qms-review';
import type { MethodCategory, QmsMethod } from '../demo/ext/qms-review';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditQmsMethodology' });

const loading = ref(false);
const err = ref('');
const rows = ref<QmsMethod[]>([]);
const detail = ref<QmsMethod | null>(null);

const query = reactive({ keyword: '', category: null as string | null });

function statusType(s: QmsMethod['status']): 'success' | 'default' | 'error' {
  if (s === 'PUBLISHED') return 'success';
  if (s === 'DEPRECATED') return 'error';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    rows.value = await qmsReviewApi.method.list({ ...query });
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

function search(): void {
  load();
}

async function openDetail(row: QmsMethod): Promise<void> {
  try {
    detail.value = await qmsReviewApi.method.get(row.id);
  } catch (e) {
    toastError(e);
  }
}

const detailShow = computed({
  get: () => Boolean(detail.value),
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});

// ---------------- 新增组件 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { name: '', category: 'PROCEDURE' as MethodCategory, purpose: '', scenario: '', owner: '' }
});

function openCreate(): void {
  createModal.form = { name: '', category: 'PROCEDURE', purpose: '', scenario: '', owner: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.name.trim()) {
    toastError('请填写组件名称');
    return;
  }
  if (!createModal.form.purpose.trim()) {
    toastError('请填写用途说明');
    return;
  }
  if (!createModal.form.owner.trim()) {
    toastError('请填写维护岗位');
    return;
  }
  createModal.saving = true;
  try {
    await qmsReviewApi.method.create(createModal.form);
    toastOk('方法论组件已新增');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 发布版本 ----------------

const publishModal = reactive({ show: false, id: '', note: '' });

function openPublish(row: QmsMethod): void {
  publishModal.id = row.id;
  publishModal.note = '';
  publishModal.show = true;
}

async function submitPublish(): Promise<void> {
  try {
    await qmsReviewApi.method.publishVersion(publishModal.id, publishModal.note);
    toastOk('新版本已发布');
    publishModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function deprecate(row: QmsMethod): Promise<void> {
  try {
    await qmsReviewApi.method.deprecate(row.id);
    toastOk('组件已停用');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const C11_TITLE_MAP = {
  id: '编号',
  code: '编号',
  name: '名称',
  title: '标题',
  status: '状态',
  keyword: '关键词',
  createdAt: '创建时间',
  updatedAt: '更新时间',
  createTime: '创建时间',
  ownerName: '负责人',
  owner: '责任部门',
  ownerDept: '归口部门',
  desc: '说明',
  description: '描述',
  level: '等级',
  type: '类型',
  result: '结果',
  action: '动作',
  remark: '备注',
  opinion: '意见',
  conclusion: '结论',
  score: '得分',
  total: '综合得分',
  year: '年度',
  category: '分类',
  dimension: '维度',
  domainName: '所属领域',
  method: '方法',
  frequency: '频率',
  dueDate: '截止日期',
  finishedAt: '完成时间',
  operator: '操作人',
  reason: '原因',
  measure: '整改措施',
  deadline: '整改期限',
  progress: '进度',
  grade: '评级',
  version: '版本',
  publisher: '发布人',
  publishedAt: '发布时间',
  deptName: '部门',
  projectName: '项目名称',
  auditPeriod: '审计期间',
  scope: '范围',
  objective: '目标',
  content: '内容',
  detail: '详情',
  sampleSize: '样本量',
  findingCount: '发现数',
  riskLevel: '风险等级',
  closeOpinion: '闭环意见',
  summary: '总结',
  note: '备注说明',
  value: '数值',
  unit: '单位',
  target: '目标值',
  actual: '实际值',
  trend: '趋势',
  classify: '密级',
  contacts: '联系方式',
  amount: '金额'
};

async function c11ExportCsv(): Promise<void> {
  try {
    const list = await qmsReviewApi.method.list({ ...query });
    exportRowsAuto({
      fileBase: '审计方法论组件',
      title: '审计方法论组件',
      rows: list as unknown as Record<string, unknown>[],
      titleMap: C11_TITLE_MAP
    });
    toastOk(`已导出 ${list.length} 条记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

onMounted(load);
</script>

<template>
  <AuditPage title="审计方法论" desc="审计程序库、底稿模板、抽样方法、风险评估模型与报告模板等审计方法资产的统一管理">
    <PageAiAdvice page-key="quality/methodology" />
    <template #actions>
      <NButton size="small" @click="c11ExportCsv">导出 CSV</NButton>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="组件名称 / 维护岗位"
          clearable
          class="filter-input"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="组件分类"
          clearable
          :options="METHOD_CATEGORY_OPTIONS"
          class="filter-select"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增组件</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="method-grid">
        <div v-for="row in rows" :key="row.id" class="method-card" @click="openDetail(row)">
          <div class="card-head">
            <span class="card-name" :title="row.name">{{ row.name }}</span>
            <NTag size="tiny" :bordered="false" :type="statusType(row.status)">
              {{ METHOD_STATUS_MAP[row.status] }}
            </NTag>
          </div>
          <div class="card-tags">
            <NTag size="tiny" :bordered="false">{{ METHOD_CATEGORY_MAP[row.category] }}</NTag>
            <span class="mono">{{ row.code }}</span>
          </div>
          <p class="card-purpose" :title="row.purpose">{{ row.purpose }}</p>
          <div class="card-meta">
            <span>
              版本
              <b>{{ row.version }}</b>
            </span>
            <span>引用 {{ row.refCount }} 次</span>
            <span>{{ row.owner }}</span>
          </div>
          <div class="card-ops" @click.stop>
            <NButton v-if="row.status !== 'DEPRECATED'" text type="primary" size="tiny" @click="openPublish(row)">
              发布版本
            </NButton>
            <NPopconfirm v-if="row.status !== 'DEPRECATED'" @positive-click="deprecate(row)">
              <template #trigger>
                <NButton text type="error" size="tiny">停用</NButton>
              </template>
              确认停用组件「{{ row.name }}」？停用后不再用于新审计项目。
            </NPopconfirm>
          </div>
        </div>
      </div>

      <div v-if="!rows.length"><NEmpty description="暂无方法论组件" size="small" /></div>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="560" placement="right">
      <NDrawerContent v-if="detail" :title="detail.name" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false">{{ METHOD_CATEGORY_MAP[detail.category] }}</NTag>
          <NTag size="small" :bordered="false" :type="statusType(detail.status)">
            {{ METHOD_STATUS_MAP[detail.status] }}
          </NTag>
          <span class="mono">{{ detail.code }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>当前版本</label>
            {{ detail.version }}
          </div>
          <div>
            <label>引用次数</label>
            {{ detail.refCount }} 次
          </div>
          <div>
            <label>维护岗位</label>
            {{ detail.owner }}
          </div>
        </div>
        <div class="d-block">
          <label>用途说明</label>
          <p>{{ detail.purpose }}</p>
        </div>
        <div class="d-block">
          <label>适用场景</label>
          <p>{{ detail.scenario }}</p>
        </div>
        <div class="d-block">
          <label>版本记录（{{ detail.versions.length }}）</label>
          <ul class="ver-list">
            <li v-for="v in detail.versions" :key="v.version">
              <div class="ver-head">
                <span class="ver-no">v{{ v.version }}</span>
                <span class="ver-date">{{ v.date }}</span>
              </div>
              <p>{{ v.note }}</p>
            </li>
          </ul>
        </div>
        <div v-if="detail.status !== 'DEPRECATED'" class="d-actions">
          <NButton size="small" type="primary" @click="openPublish(detail)">发布版本</NButton>
          <NPopconfirm @positive-click="deprecate(detail)">
            <template #trigger>
              <NButton size="small">停用组件</NButton>
            </template>
            确认停用组件「{{ detail.name }}」？停用后不再用于新审计项目。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增组件 -->
    <NModal v-model:show="createModal.show" preset="card" :style="{ width: '560px' }" title="新增方法论组件">
      <div class="form-grid">
        <div class="f-row span2">
          <label>组件名称</label>
          <NInput v-model:value="createModal.form.name" size="small" maxlength="60" />
        </div>
        <div class="f-row">
          <label>组件分类</label>
          <NSelect v-model:value="createModal.form.category" size="small" :options="METHOD_CATEGORY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>维护岗位</label>
          <NInput v-model:value="createModal.form.owner" size="small" maxlength="30" />
        </div>
        <div class="f-row span2">
          <label>用途说明</label>
          <NInput v-model:value="createModal.form.purpose" type="textarea" size="small" :rows="3" maxlength="200" />
        </div>
        <div class="f-row span2">
          <label>适用场景</label>
          <NInput v-model:value="createModal.form.scenario" type="textarea" size="small" :rows="3" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 发布版本 -->
    <NModal v-model:show="publishModal.show" preset="card" :style="{ width: '480px' }" title="发布新版本">
      <div class="f-row span2">
        <label>版本说明</label>
        <NInput
          v-model:value="publishModal.note"
          type="textarea"
          size="small"
          :rows="3"
          maxlength="200"
          placeholder="本次修订的主要内容与适用范围"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="publishModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitPublish">发布</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.filter-input {
  width: 220px;
}
.filter-select {
  width: 130px;
}
.method-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 16px;
}
.method-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
  cursor: pointer;
  transition: border-color 0.15s ease;
}
.method-card:hover {
  border-color: var(--pv-primary);
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.card-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.card-tags {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  color: var(--pv-muted);
}
.card-purpose {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 12px;
  color: var(--pv-muted);
}
.card-meta b {
  color: var(--pv-text);
  font-weight: 600;
}
.card-ops {
  display: flex;
  gap: 8px;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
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
}
.ver-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ver-list li {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.ver-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}
.ver-no {
  font-weight: 600;
  color: var(--pv-text);
}
.ver-date {
  font-size: 11px;
  color: var(--pv-muted);
}
.d-actions {
  display: flex;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
</style>
