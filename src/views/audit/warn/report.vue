<script setup lang="ts">
// 20261225-chenweihua：FE-W28-04 预警报告与订阅。
// 模板 / 周期 / 状态筛选；生成报告（loading → 预览面板：事件总数、分级分布、处置率、TOP 指标）；
// 审核发布；订阅配置列表（开关启停 + 新增订阅弹窗）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { warnOpsApi } from '../api/warn-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { WarnReport, WarnSubscription } from '../demo/ext/warn-ops';

defineOptions({ name: 'AuditWarnReport' });

const STATUS_MAP: Record<string, string> = { DRAFT: '草稿', GENERATED: '已生成', PUBLISHED: '已发布' };
const STATUS_OPTIONS = Object.entries(STATUS_MAP).map(([value, label]) => ({ label, value }));
const TEMPLATE_OPTIONS = ['周期报告', '专项分析', '对标报告'].map(v => ({ label: v, value: v }));
const PERIOD_OPTIONS = ['月度', '季度', '年度', '半年', '专项'].map(v => ({ label: v, value: v }));
const CHANNEL_OPTIONS = ['邮件', '企业消息', '短信'].map(v => ({ label: v, value: v }));

function statusTagType(status: string): 'default' | 'warning' | 'success' {
  if (status === 'DRAFT') return 'default';
  if (status === 'GENERATED') return 'warning';
  return 'success';
}

const loading = ref(false);
const err = ref('');
const rows = ref<WarnReport[]>([]);
const subs = ref<WarnSubscription[]>([]);
const selected = ref<WarnReport | null>(null);
const generating = ref(false);

const query = reactive({
  keyword: '',
  template: null as string | null,
  period: null as string | null,
  status: null as string | null
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, subList] = await Promise.all([
      warnOpsApi.report.page({
        keyword: query.keyword.trim() || undefined,
        template: query.template || undefined,
        period: query.period || undefined,
        status: query.status || undefined,
        pageNum: 1,
        pageSize: 50
      }),
      warnOpsApi.report.subscriptions()
    ]);
    rows.value = page.rows || [];
    subs.value = subList || [];
    if (!selected.value && rows.value.length) selected.value = rows.value[0];
    else if (selected.value) selected.value = rows.value.find(r => r.id === selected.value?.id) || null;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    subs.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  load();
}

function reset(): void {
  query.keyword = '';
  query.template = null;
  query.period = null;
  query.status = null;
  load();
}

async function openReport(r: WarnReport): Promise<void> {
  selected.value = r;
}

async function generate(r: WarnReport): Promise<void> {
  generating.value = true;
  try {
    const res = await warnOpsApi.report.generate(r.id);
    toastOk('报告已生成');
    selected.value = res;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    generating.value = false;
  }
}

async function publish(r: WarnReport): Promise<void> {
  try {
    const res = await warnOpsApi.report.publish(r.id);
    toastOk('报告已发布');
    selected.value = res;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 订阅 ----------------

const subModal = reactive({ show: false, name: '', channel: '邮件', period: '月度', saving: false });

function openSubCreate(): void {
  subModal.name = '';
  subModal.channel = '邮件';
  subModal.period = '月度';
  subModal.show = true;
}

async function toggleSub(s: WarnSubscription): Promise<void> {
  try {
    await warnOpsApi.report.subToggle(s.id);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function submitSub(): Promise<void> {
  if (!subModal.name.trim()) {
    toastError('请填写订阅名称');
    return;
  }
  subModal.saving = true;
  try {
    await warnOpsApi.report.subCreate({
      name: subModal.name.trim(),
      channel: subModal.channel,
      period: subModal.period
    });
    toastOk('订阅已新增');
    subModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    subModal.saving = false;
  }
}

const levelDist = computed(() => {
  const r = selected.value;
  if (!r) return [];
  return [
    { label: '严重', value: r.critical, color: 'var(--pv-error)' },
    { label: '高', value: r.high, color: 'var(--pv-warning)' },
    { label: '中', value: r.medium, color: 'var(--pv-info)' },
    { label: '低', value: r.low, color: 'var(--pv-success)' }
  ];
});

const reportColumns = [
  { title: '编号', key: 'code', width: 128, render: (r: WarnReport) => h('span', { class: 'mono' }, r.code) },
  {
    title: '报告标题',
    key: 'title',
    minWidth: 180,
    render: (r: WarnReport) =>
      h('button', { class: 'link', type: 'button', onClick: () => openReport(r) }, () => r.title)
  },
  { title: '模板', key: 'template', width: 96 },
  { title: '周期', key: 'period', width: 80 },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: WarnReport) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '生成时间',
    key: 'generatedAt',
    width: 130,
    render: (r: WarnReport) => h('span', { class: 'sub-text' }, r.generatedAt || '—')
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (r: WarnReport) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', loading: generating.value, onClick: () => generate(r) },
          () => '生成'
        ),
        h(
          NButton,
          {
            text: true,
            type: 'success',
            size: 'tiny',
            disabled: r.status !== 'GENERATED',
            title: '仅已生成报告可发布',
            onClick: () => publish(r)
          },
          () => '发布'
        )
      ])
  }
];

function reportRowClass(r: WarnReport): string {
  return selected.value?.id === r.id ? 'active' : '';
}
</script>

<template>
  <AuditPage title="预警报告" desc="预警事件周期 / 专项 / 对标报告：生成预览、分级分布、处置率与订阅配置">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="报告标题 / 编号 / 发布人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.template"
          size="small"
          placeholder="报告模板"
          clearable
          :options="TEMPLATE_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.period"
          size="small"
          placeholder="周期"
          clearable
          :options="PERIOD_OPTIONS"
          style="width: 100px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="layout">
      <div class="card">
        <NSpin :show="loading">
          <NDataTable
            class="dt"
            :columns="reportColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: WarnReport) => r.id"
            :row-class-name="reportRowClass"
          >
            <template #empty>
              <NEmpty description="暂无预警报告" size="small" />
            </template>
          </NDataTable>
        </NSpin>
      </div>

      <div class="side">
        <div class="card preview">
          <div class="panel-head">
            <span class="panel-title">报告预览</span>
            <span class="panel-hint">{{ selected ? selected.period : '未选择报告' }}</span>
          </div>
          <template v-if="selected">
            <div class="kpi-row">
              <div class="kpi">
                <div class="kpi-label">事件总数</div>
                <div class="kpi-value">{{ selected.total }}</div>
              </div>
              <div class="kpi">
                <div class="kpi-label">处置率</div>
                <div class="kpi-value">
                  {{ selected.handledRate }}
                  <small>%</small>
                </div>
              </div>
            </div>

            <div class="block">
              <label>分级分布</label>
              <div class="dist">
                <div v-for="d in levelDist" :key="d.label" class="dist-row">
                  <span class="dist-label">{{ d.label }}</span>
                  <div class="dist-track">
                    <div
                      class="dist-fill"
                      :style="{
                        width: (selected.total ? (d.value / selected.total) * 100 : 0) + '%',
                        background: d.color
                      }"
                    />
                  </div>
                  <span class="dist-val">{{ d.value }}</span>
                </div>
              </div>
            </div>

            <div class="block">
              <label>TOP 指标</label>
              <div v-if="selected.topIndicators.length" class="top-list">
                <div v-for="t in selected.topIndicators" :key="t.name" class="top-row">
                  <span class="top-name">{{ t.name }}</span>
                  <span class="top-meta">{{ t.count }} 起 · 当前 {{ t.value }}</span>
                </div>
              </div>
              <NEmpty v-else description="生成后展示 TOP 指标" size="small" />
            </div>
          </template>
          <NEmpty v-else description="选择左侧报告查看预览" size="small" />
        </div>

        <div class="card">
          <div class="panel-head">
            <span class="panel-title">订阅配置</span>
            <NButton size="tiny" type="primary" @click="openSubCreate">新增订阅</NButton>
          </div>
          <div class="sub-list">
            <div v-for="s in subs" :key="s.id" class="sub-row">
              <div class="sub-main">
                <div class="sub-name">{{ s.name }}</div>
                <div class="sub-meta">{{ s.channel }} · {{ s.period }}</div>
              </div>
              <NSwitch :value="s.enabled" size="small" @update:value="toggleSub(s)" />
            </div>
            <div v-if="!subs.length"><NEmpty description="暂无订阅" size="small" /></div>
          </div>
        </div>
      </div>
    </div>

    <!-- 新增订阅 -->
    <NModal v-model:show="subModal.show" preset="card" title="新增订阅" style="width: 480px">
      <div class="form-block">
        <label>订阅名称</label>
        <NInput v-model:value="subModal.name" size="small" placeholder="部门 / 岗位 / 负责人" />
        <label>推送渠道</label>
        <NSelect v-model:value="subModal.channel" size="small" :options="CHANNEL_OPTIONS" />
        <label>推送周期</label>
        <NSelect v-model:value="subModal.period" size="small" :options="PERIOD_OPTIONS" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="subModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="subModal.saving" @click="submitSub">保存</NButton>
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
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-hint {
  font-size: 12px;
  color: var(--pv-muted);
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
.dt :deep(.n-data-table-tr.active .n-data-table-td) {
  background: var(--pv-fill);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 12px;
}
.kpi {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 4px;
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-value small {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-muted);
}
.block {
  margin-bottom: 12px;
}
.block label {
  display: block;
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.dist {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dist-row {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) 36px;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.dist-label {
  color: var(--pv-text-2);
}
.dist-track {
  height: 8px;
  border-radius: 2px;
  background: var(--pv-fill);
  overflow: hidden;
}
.dist-fill {
  height: 100%;
  border-radius: 2px;
}
.dist-val {
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.top-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.top-name {
  color: var(--pv-text);
  font-size: 12px;
}
.top-meta {
  color: var(--pv-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.sub-list {
  display: flex;
  flex-direction: column;
}
.sub-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.sub-row:last-child {
  border-bottom: 0;
}
.sub-main {
  min-width: 0;
}
.sub-name {
  color: var(--pv-text);
  font-size: 12px;
}
.sub-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.muted {
  color: var(--pv-muted);
  font-size: 12px;
}
.form-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.form-block label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
</style>
