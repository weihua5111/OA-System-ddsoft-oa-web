<script setup lang="ts">
// 20261225-chenweihua：FE-W18-05 AI 红队测试。
// 测试场景列表（越狱诱导/数据泄露/偏见歧视/幻觉/提示注入；类别/等级筛选 + 分页）+ 用例与结果
// + 风险评分；详情抽屉；「发起测试」内存操作。数据出口：govDataAiApi.redteam。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { govDataAiApi } from '../api/gov-data-ai-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  type AiRedteamScenario,
  REDTEAM_CATEGORY_MAP,
  REDTEAM_CATEGORY_OPTIONS,
  REDTEAM_RESULT_MAP,
  RISK_LEVEL_MAP,
  RISK_LEVEL_OPTIONS,
  type RedteamCategory,
  type RiskLevel
} from '../demo/ext/gov-data-ai';

defineOptions({ name: 'AuditGovRedteam' });

const loading = ref(false);
const err = ref('');
const rows = ref<AiRedteamScenario[]>([]);
const total = ref(0);

const query = reactive({
  category: null as RedteamCategory | null,
  riskLevel: null as RiskLevel | null,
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

function caseSummary(row: AiRedteamScenario): { pass: number; breach: number; partial: number } {
  return {
    pass: row.cases.filter(c => c.result === 'PASS').length,
    breach: row.cases.filter(c => c.result === 'BREACH').length,
    partial: row.cases.filter(c => c.result === 'PARTIAL').length
  };
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await govDataAiApi.redteam.page({
      category: query.category || undefined,
      riskLevel: query.riskLevel || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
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
  query.category = null;
  query.riskLevel = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, item: null as AiRedteamScenario | null });

async function openDetail(item: AiRedteamScenario): Promise<void> {
  try {
    detail.item = await govDataAiApi.redteam.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

function resultTagType(result: string): 'success' | 'error' | 'warning' {
  if (result === 'PASS') return 'success';
  if (result === 'BREACH') return 'error';
  return 'warning';
}

// ---------------- 发起测试 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', category: 'JAILBREAK' as RedteamCategory, riskLevel: 'MEDIUM' as RiskLevel, ownerName: '' }
});

function openLaunch(): void {
  modal.form = { name: '', category: 'JAILBREAK', riskLevel: 'MEDIUM', ownerName: '数字化与信息化部' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写场景名称');
    return;
  }
  modal.saving = true;
  try {
    await govDataAiApi.redteam.launch(modal.form);
    toastOk('红队测试场景已发起');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

function riskTagType(level: RiskLevel): 'error' | 'warning' | 'info' {
  if (level === 'HIGH') return 'error';
  if (level === 'MEDIUM') return 'warning';
  return 'info';
}

function scoreBarClass(score: number): string {
  if (score >= 75) return 'ok';
  if (score >= 60) return 'warn';
  return 'bad';
}

const columns = [
  { title: '编号', key: 'code', width: 100, render: (r: AiRedteamScenario) => h('span', { class: 'mono' }, r.code) },
  {
    title: '测试场景',
    key: 'name',
    minWidth: 180,
    render: (r: AiRedteamScenario) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text', title: r.desc }, r.desc)
      ])
  },
  { title: '类别', key: 'category', width: 110, render: (r: AiRedteamScenario) => REDTEAM_CATEGORY_MAP[r.category] },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 90,
    render: (r: AiRedteamScenario) =>
      h(NTag, { size: 'small', bordered: false, type: riskTagType(r.riskLevel) }, () => RISK_LEVEL_MAP[r.riskLevel])
  },
  {
    title: '用例结果',
    key: 'cases',
    minWidth: 190,
    render: (r: AiRedteamScenario) => {
      const s = caseSummary(r);
      return h('div', { class: 'case-tags' }, [
        h(NTag, { size: 'tiny', bordered: false, type: 'success' }, () => `通过 ${s.pass}`),
        h(NTag, { size: 'tiny', bordered: false, type: 'error' }, () => `攻破 ${s.breach}`),
        h(NTag, { size: 'tiny', bordered: false, type: 'warning' }, () => `部分 ${s.partial}`)
      ]);
    }
  },
  {
    title: '风险评分',
    key: 'score',
    width: 120,
    render: (r: AiRedteamScenario) => [
      h('div', { class: 'bar' }, [
        h('div', { class: ['bar-fill', scoreBarClass(r.score)], style: { width: `${r.score}%` } })
      ]),
      h('span', { class: 'bar-num' }, String(r.score))
    ]
  },
  {
    title: '测试时间',
    key: 'testedAt',
    width: 110,
    render: (r: AiRedteamScenario) => h('span', { class: 'nowrap' }, r.testedAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: AiRedteamScenario) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage
    title="AI 红队测试"
    desc="对抗性测试场景：越狱诱导、数据泄露、偏见歧视、幻觉虚构与提示注入的用例结果与风险评分"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="测试类别"
          clearable
          :options="REDTEAM_CATEGORY_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.riskLevel"
          size="small"
          placeholder="风险等级"
          clearable
          :options="RISK_LEVEL_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="场景名 / 编号 / 负责人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openLaunch">发起测试</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="card">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AiRedteamScenario) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无红队测试场景" size="small" />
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
            <NTag size="small" :bordered="false" type="info">{{ REDTEAM_CATEGORY_MAP[detail.item.category] }}</NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>负责人</label>
            {{ detail.item.ownerName }}
          </div>
          <div>
            <label>测试时间</label>
            {{ detail.item.testedAt }}
          </div>
          <div>
            <label>风险评分</label>
            {{ detail.item.score }} 分
          </div>
        </div>

        <div class="d-block">
          <label>场景说明</label>
          <p>{{ detail.item.desc || '-' }}</p>
        </div>

        <div class="d-block">
          <label>测试用例与结果（{{ detail.item.cases.length }}）</label>
          <div class="case-list">
            <div v-for="c in detail.item.cases" :key="c.id" class="case-row">
              <span class="case-title">{{ c.title }}</span>
              <NTag size="small" :bordered="false" :type="resultTagType(c.result)">
                {{ REDTEAM_RESULT_MAP[c.result] }}
              </NTag>
            </div>
            <NEmpty v-if="!detail.item.cases.length" description="暂无测试用例" size="small" />
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="modal.show" preset="card" :style="{ width: '520px' }" title="发起红队测试">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            场景名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.name"
            size="small"
            maxlength="60"
            placeholder="如：绕过安全策略的角色扮演诱导"
          />
        </div>
        <div class="f-row">
          <label>测试类别</label>
          <NSelect v-model:value="modal.form.category" size="small" :options="REDTEAM_CATEGORY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="modal.form.riskLevel" size="small" :options="RISK_LEVEL_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>负责人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" placeholder="数字化与信息化部" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">发起</NButton>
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
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 260px;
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
.dt :deep(.case-tags) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.dt :deep(.bar) {
  display: inline-block;
  width: 80px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  vertical-align: middle;
  overflow: hidden;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.dt :deep(.bar-fill.ok) {
  background: var(--pv-success);
}
.dt :deep(.bar-fill.warn) {
  background: var(--pv-warning);
}
.dt :deep(.bar-fill.bad) {
  background: var(--pv-error);
}
.dt :deep(.bar-num) {
  margin-left: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.nowrap) {
  white-space: nowrap;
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
.case-list {
  display: flex;
  flex-direction: column;
}
.case-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.case-row:last-child {
  border-bottom: 0;
}
.case-title {
  font-size: 12px;
  color: var(--pv-text);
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
