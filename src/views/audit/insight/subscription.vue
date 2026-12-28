<script setup lang="ts">
// 20261225-chenweihua：FE-W09-06 分发订阅与阅读回执。
// 订阅配置（订阅人 / 角色 / 频次 / 内容类型开关）+ 订阅列表 + 已读未读与阅读率统计 + 一键催阅。
// 数据出口：insightCoreApi.subscription。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { insightCoreApi } from '../api/insight-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { SUB_FREQ_MAP, subRemind as demoSubRemind } from '../demo/ext/insight-core';
import type { SubFreq, Subscription } from '../demo/ext/insight-core';
import { downloadCsv, fileStamp } from '../demo/ext/depth-C07';
import { getOperator } from './insight-common';

defineOptions({ name: 'AuditInsightSubscription' });

const loading = ref(false);
const err = ref('');
const rows = ref<Subscription[]>([]);
const operator = ref(getOperator());

const CONTENT_TYPES = ['专报', '问题通报', '风险提示', '整改通知'];
const FREQ_OPTIONS = (Object.keys(SUB_FREQ_MAP) as SubFreq[]).map(k => ({ label: SUB_FREQ_MAP[k], value: k }));

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: { subscriber: '', role: '', freq: 'MONTHLY' as SubFreq, contentTypes: [] as string[], enabled: true }
});

const summary = computed(() => {
  const total = rows.value.length;
  const enabled = rows.value.filter(r => r.enabled).length;
  const read = rows.value.reduce((s, r) => s + r.read, 0);
  const all = rows.value.reduce((s, r) => s + r.total, 0);
  const rate = all ? Math.round((read / all) * 1000) / 10 : 0;
  return { total, enabled, disabled: total - enabled, read, unread: all - read, rate };
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    rows.value = await insightCoreApi.subscription.list();
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = { subscriber: '', role: '', freq: 'MONTHLY', contentTypes: [], enabled: true };
  modal.show = true;
}

function openEdit(s: Subscription): void {
  modal.mode = 'edit';
  modal.id = s.id;
  modal.form = {
    subscriber: s.subscriber,
    role: s.role,
    freq: s.freq,
    contentTypes: [...s.contentTypes],
    enabled: s.enabled
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.subscriber.trim()) {
    toastError('订阅人不能为空');
    return;
  }
  if (!modal.form.contentTypes.length) {
    toastError('请至少选择一种推送内容类型');
    return;
  }
  try {
    if (modal.mode === 'create') {
      await insightCoreApi.subscription.create(modal.form);
      toastOk('订阅已新增');
    } else {
      await insightCoreApi.subscription.update(modal.id, modal.form);
      toastOk('订阅配置已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

function toCmd(s: Subscription, enabled?: boolean) {
  return {
    subscriber: s.subscriber,
    role: s.role,
    freq: s.freq,
    contentTypes: [...s.contentTypes],
    enabled: enabled === undefined ? s.enabled : enabled
  };
}

async function toggleEnabled(s: Subscription, enabled: boolean): Promise<void> {
  try {
    await insightCoreApi.subscription.update(s.id, toCmd(s, enabled));
    toastOk(`已${enabled ? '启用' : '停用'}订阅：${s.subscriber}`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeSub(s: Subscription): Promise<void> {
  try {
    await insightCoreApi.subscription.remove(s.id);
    toastOk(`订阅配置已删除：${s.subscriber}`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!rows.value.length) {
    toastError('当前没有可导出的订阅配置');
    return;
  }
  downloadCsv(
    `分发订阅配置_${fileStamp()}.csv`,
    ['订阅人', '角色', '频次', '内容类型', '状态', '已读', '分发总数', '阅读率(%)', '催阅次数', '最近催阅'],
    rows.value.map(s => [
      s.subscriber,
      s.role,
      SUB_FREQ_MAP[s.freq],
      s.contentTypes.join('；'),
      s.enabled ? '已启用' : '已停用',
      s.read,
      s.total,
      readRate(s),
      s.remindCount,
      s.lastRemindAt || ''
    ])
  );
  toastOk(`已导出 ${rows.value.length} 条订阅配置（CSV）`);
}

async function remind(s: Subscription): Promise<void> {
  try {
    // 扩展能力直连演示内存库：携带操作人，累计催阅次数并写入时间线
    const log = demoSubRemind(s.id, operator.value);
    toastOk(`已向 ${s.subscriber} 发送催阅提醒（第 ${s.remindCount + 1} 次 · ${log.time}）`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function readRate(s: Subscription): number {
  return s.total ? Math.round((s.read / s.total) * 100) : 0;
}

const columns = [
  {
    title: '订阅人',
    key: 'subscriber',
    minWidth: 120,
    render: (s: Subscription) => h('span', { class: 'cell-main' }, s.subscriber)
  },
  { title: '角色', key: 'role', width: 120 },
  { title: '频次', key: 'freq', width: 90, render: (s: Subscription) => SUB_FREQ_MAP[s.freq] },
  {
    title: '内容类型',
    key: 'contentTypes',
    minWidth: 180,
    render: (s: Subscription) =>
      h(
        'div',
        { class: 'tag-row' },
        s.contentTypes.map(c => h(NTag, { key: c, size: 'tiny', bordered: false, type: 'info' }, () => c))
      )
  },
  {
    title: '阅读回执',
    key: 'read',
    width: 110,
    render: (s: Subscription) => h('span', { class: 'num' }, `${s.read} / ${s.total}`)
  },
  {
    title: '阅读率',
    key: 'rate',
    width: 160,
    render: (s: Subscription) =>
      h('div', { class: 'prog-row' }, [
        h('div', { class: 'hbar-track' }, [h('div', { class: 'hbar-fill', style: { width: `${readRate(s)}%` } })]),
        h('span', { class: 'prog-val' }, `${readRate(s)}%`)
      ])
  },
  {
    title: '最近催阅',
    key: 'lastRemindAt',
    width: 172,
    render: (s: Subscription) =>
      s.lastRemindAt
        ? h('div', { class: 'remind-cell' }, [
            h('span', { class: 'num remind-time' }, s.lastRemindAt),
            h(NTag, { size: 'tiny', bordered: false, type: 'warning' }, () => `${s.remindCount} 次`)
          ])
        : h('span', { class: 'muted' }, '未催阅')
  },
  {
    title: '状态',
    key: 'enabled',
    width: 110,
    render: (s: Subscription) =>
      h('div', { class: 'status-cell' }, [
        h(NSwitch, {
          size: 'small',
          value: s.enabled,
          'onUpdate:value': (v: boolean) => toggleEnabled(s, v)
        }),
        h(NTag, { size: 'tiny', bordered: false, type: s.enabled ? 'success' : 'default' }, () =>
          s.enabled ? '启用' : '停用'
        )
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    render: (s: Subscription) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(s) }, () => '配置'),
        h(
          NButton,
          { text: true, type: 'warning', size: 'tiny', disabled: s.read >= s.total, onClick: () => remind(s) },
          () => '催阅'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeSub(s) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除「${s.subscriber}」的订阅配置？删除后不再推送。`
          }
        )
      ])
  }
];

onMounted(load);
</script>

<template>
  <AuditPage title="分发订阅与阅读回执" desc="审计要情与通报的订阅配置、阅读回执统计与未读催阅">
    <PageAiAdvice page-key="insight/subscription" />
    <template #actions>
      <NInput v-model:value="operator" size="small" class="operator-input" placeholder="操作人" />
      <NButton size="small" @click="openCreate">新增订阅</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <section class="kpi-row">
        <div class="kpi">
          <div class="kpi-label">订阅配置总数</div>
          <div class="kpi-value">{{ summary.total }}</div>
          <div class="kpi-sub">启用 {{ summary.enabled }} · 停用 {{ summary.disabled }}（含停用配置）</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">已读条目</div>
          <div class="kpi-value">{{ summary.read }}</div>
          <div class="kpi-sub">累计已读回执</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">未读条目</div>
          <div class="kpi-value">{{ summary.unread }}</div>
          <div class="kpi-sub">待阅读回执</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">平均阅读率</div>
          <div class="kpi-value">{{ summary.rate }}%</div>
          <div class="kpi-sub">按已读 / 分发条目统计</div>
        </div>
      </section>

      <section class="panel">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(s: Subscription) => s.id"
        >
          <template #empty>
            <NEmpty description="暂无订阅配置，可新增订阅人及推送频次" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增订阅</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </section>
    </NSpin>

    <NDrawer v-model:show="modal.show" :width="520" placement="right">
      <NDrawerContent :title="modal.mode === 'create' ? '新增订阅' : '编辑订阅配置'" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>
              订阅人
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.subscriber" size="small" />
          </div>
          <div class="f-row">
            <label>角色</label>
            <NInput v-model:value="modal.form.role" size="small" />
          </div>
          <div class="f-row">
            <label>频次</label>
            <NSelect v-model:value="modal.form.freq" size="small" :options="FREQ_OPTIONS" />
          </div>
          <div class="f-row">
            <label>状态</label>
            <NSwitch v-model:value="modal.form.enabled" size="small" />
          </div>
          <div class="f-row span2">
            <label>内容类型</label>
            <NSelect
              v-model:value="modal.form.contentTypes"
              multiple
              size="small"
              :options="CONTENT_TYPES.map(c => ({ label: c, value: c }))"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" @click="submit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 4px;
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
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
.cell-main,
.dt :deep(.cell-main) {
  color: var(--pv-text);
  font-weight: 500;
}
.tag-row,
.dt :deep(.tag-row) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.prog-row,
.dt :deep(.prog-row) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 44px;
  align-items: center;
  gap: 8px;
}
.prog-val,
.dt :deep(.prog-val) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.hbar-track,
.dt :deep(.hbar-track) {
  height: 8px;
  border-radius: 2px;
  background: var(--pv-fill);
  overflow: hidden;
}
.hbar-fill,
.dt :deep(.hbar-fill) {
  height: 100%;
  background: var(--pv-primary);
  border-radius: 2px;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.status-cell,
.dt :deep(.status-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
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
.err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.operator-input {
  width: 150px;
}
.remind-cell,
.dt :deep(.remind-cell) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
.remind-time,
.dt :deep(.remind-time) {
  font-size: 11px;
}
.muted,
.dt :deep(.muted) {
  color: var(--pv-muted);
  font-size: 12px;
}
</style>
