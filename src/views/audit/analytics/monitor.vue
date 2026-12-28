<script setup lang="ts">
// 20261225-chenweihua：FE-W06-08 数据监测方案。监测对象、触发条件（阈值/周期/事件）、频率与触发记录；
// 新增/编辑方案弹窗、启用停用、触发记录抽屉、关键词/启用状态筛选 + 分页。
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
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { analyticsCoreApi } from '../api/analytics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08FilterDeleted, c08Now, useC08Delete, useC08Traces } from '../demo/ext/depth-C08';
import { TRIGGER_KIND_MAP, TRIGGER_KIND_OPTIONS } from '../demo/ext/analytics-core';
import type { MonitorScheme, TriggerKind } from '../demo/ext/analytics-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAnalyticsMonitor' });

const loading = ref(false);
const err = ref('');
const rows = ref<MonitorScheme[]>([]);
const total = ref(0);

const query = reactive({
  keyword: '',
  enabled: null as boolean | null,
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

const enabledOptions = [
  { label: '启用', value: true },
  { label: '停用', value: false }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await analyticsCoreApi.monitor.page({
      keyword: query.keyword.trim() || undefined,
      enabled: query.enabled,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = c08FilterDeleted('analytics.monitor', page.rows || []);
    total.value = page.total;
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

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function resetQuery(): void {
  query.keyword = '';
  query.enabled = null;
  search();
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    name: '',
    object: '',
    triggerKind: 'THRESHOLD' as TriggerKind,
    triggerCondition: '',
    frequency: '每日',
    dept: ''
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = { name: '', object: '', triggerKind: 'THRESHOLD', triggerCondition: '', frequency: '每日', dept: '' };
  modal.show = true;
}

function openEdit(item: MonitorScheme): void {
  modal.mode = 'edit';
  modal.id = item.id;
  modal.form = {
    name: item.name,
    object: item.object,
    triggerKind: item.triggerKind,
    triggerCondition: item.triggerCondition,
    frequency: item.frequency,
    dept: item.dept
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写方案名称');
    return;
  }
  if (!f.object.trim()) {
    toastError('请填写监测对象');
    return;
  }
  if (!f.triggerCondition.trim()) {
    toastError('请填写触发条件（阈值 / 周期 / 事件规则）');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await analyticsCoreApi.monitor.create(f);
      toastOk('监测方案已创建');
    } else {
      await analyticsCoreApi.monitor.update(modal.id, f);
      toastOk('监测方案已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const toggleId = ref('');

async function toggle(item: MonitorScheme): Promise<void> {
  toggleId.value = item.id;
  try {
    await analyticsCoreApi.monitor.toggle(item.id);
    toastOk(item.enabled ? `方案「${item.name}」已停用` : `方案「${item.name}」已启用`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    toggleId.value = '';
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as MonitorScheme | null });
const { removingId, removeOne } = useC08Delete('analytics.monitor', load, {
  entityLabel: '监测方案',
  closeDetail: () => {
    detail.show = false;
  }
});
const { traces: detailTraces, refresh: refreshTraces } = useC08Traces('analytics.monitor');
type TriggerRecord = MonitorScheme['records'][number];
const recordList = ref<TriggerRecord[]>([]);
const newRecord = reactive({ condition: '', detail: '' });

function addRecord(): void {
  if (!newRecord.condition.trim() || !newRecord.detail.trim()) {
    toastError('请填写触发条件与触发说明');
    return;
  }
  recordList.value.unshift({ time: c08Now(), condition: newRecord.condition.trim(), detail: newRecord.detail.trim() });
  if (detail.item) {
    detail.item.records = [...recordList.value];
    detail.item.triggerCount = recordList.value.length;
  }
  newRecord.condition = '';
  newRecord.detail = '';
  toastOk('触发记录已登记（演示内存态）');
}

function removeRecord(index: number): void {
  recordList.value.splice(index, 1);
  if (detail.item) {
    detail.item.records = [...recordList.value];
    detail.item.triggerCount = recordList.value.length;
  }
}

async function openDetail(item: MonitorScheme): Promise<void> {
  try {
    detail.item = await analyticsCoreApi.monitor.detail(item.id);
    recordList.value = [...(detail.item.records || [])];
    detail.show = true;
    refreshTraces(item.id);
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '方案编号', key: 'code', width: 110, render: (r: MonitorScheme) => h('span', { class: 'mono' }, r.code) },
  {
    title: '方案名称',
    key: 'name',
    minWidth: 150,
    render: (r: MonitorScheme) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  {
    title: '监测对象',
    key: 'object',
    minWidth: 130,
    render: (r: MonitorScheme) => h('span', { class: 'ellipsis', title: r.object }, r.object)
  },
  { title: '触发方式', key: 'triggerKind', width: 90, render: (r: MonitorScheme) => TRIGGER_KIND_MAP[r.triggerKind] },
  {
    title: '触发条件',
    key: 'triggerCondition',
    minWidth: 160,
    render: (r: MonitorScheme) => h('span', { class: 'ellipsis', title: r.triggerCondition }, r.triggerCondition)
  },
  { title: '频率', key: 'frequency', width: 90 },
  { title: '责任部门', key: 'dept', width: 100 },
  {
    title: '最近触发',
    key: 'lastTriggerAt',
    width: 130,
    render: (r: MonitorScheme) => h('span', { class: 'num' }, r.lastTriggerAt)
  },
  {
    title: '触发次数',
    key: 'triggerCount',
    width: 80,
    render: (r: MonitorScheme) => h('span', { class: 'num' }, String(r.triggerCount))
  },
  {
    title: '状态',
    key: 'enabled',
    width: 80,
    render: (r: MonitorScheme) =>
      h(NTag, { size: 'small', bordered: false, type: r.enabled ? 'success' : 'default' }, () =>
        r.enabled ? '启用' : '停用'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 256,
    fixed: 'right' as const,
    render: (r: MonitorScheme) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '记录'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeOne(r.id, r.name) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === r.id }, () => '删除'),
            default: () => `确认删除监测方案「${r.name}」？演示内存态，刷新复位。`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => toggle(r), positiveText: '确认', negativeText: '取消' },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: r.enabled ? 'warning' : 'success',
                  size: 'tiny',
                  loading: toggleId.value === r.id
                },
                () => (r.enabled ? '停用' : '启用')
              ),
            default: () =>
              r.enabled
                ? `确认停用监测方案「${r.name}」？停用后不再产生新的触发记录。`
                : `确认启用监测方案「${r.name}」？启用后按频率持续监测。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="数据监测方案" desc="按阈值、周期或事件配置监测方案，跟踪触发记录与触发次数，异常自动进入预警中心">
    <PageAiAdvice page-key="analytics/monitor" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="方案名称 / 对象 / 部门 / 编号"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.enabled as unknown as string | null"
          size="small"
          placeholder="启用状态"
          clearable
          class="f-select"
          :options="enabledOptions as unknown as { label: string; value: string | number }[]"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="resetQuery">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增方案</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <PanelCard title="方案清单" extra="触发方式：阈值 / 周期 / 事件">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: MonitorScheme) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的监测方案，可新增监测方案" size="small">
              <NButton size="small" type="primary" @click="openCreate">新增方案</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </PanelCard>

    <!-- 新增 / 编辑 -->
    <NDrawer v-model:show="modal.show" :width="560" placement="right">
      <NDrawerContent :title="modal.mode === 'create' ? '新增监测方案' : '编辑监测方案'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              方案名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="80" />
          </div>
          <div class="f-row">
            <label>
              监测对象
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.object" size="small" placeholder="如 应付账款余额 / 合同付款节点" />
          </div>
          <div class="f-row">
            <label>触发方式</label>
            <NSelect v-model:value="modal.form.triggerKind" size="small" :options="TRIGGER_KIND_OPTIONS" />
          </div>
          <div class="f-row span2">
            <label>
              触发条件
              <i>*</i>
            </label>
            <NInput
              v-model:value="modal.form.triggerCondition"
              type="textarea"
              size="small"
              :rows="2"
              placeholder="如 单月发生额超过 5000 万元或较上期增长超过 30%"
            />
          </div>
          <div class="f-row">
            <label>监测频率</label>
            <NInput v-model:value="modal.form.frequency" size="small" />
          </div>
          <div class="f-row">
            <label>责任部门</label>
            <NInput v-model:value="modal.form.dept" size="small" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 触发记录抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ TRIGGER_KIND_MAP[detail.item.triggerKind] }}</span>
            <span>累计触发 {{ detail.item.triggerCount }} 次</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>监测对象</label>
            {{ detail.item.object }}
          </div>
          <div>
            <label>监测频率</label>
            {{ detail.item.frequency }}
          </div>
          <div>
            <label>责任部门</label>
            {{ detail.item.dept || '-' }}
          </div>
        </div>
        <div class="d-block">
          <label>触发条件</label>
          <p>{{ detail.item.triggerCondition }}</p>
        </div>
        <div class="d-block">
          <div class="sub-head">
            <label>触发记录（{{ recordList.length }}）</label>
          </div>
          <div class="record-add">
            <NInput v-model:value="newRecord.condition" size="small" placeholder="触发条件，如：余额超过阈值" />
            <NInput v-model:value="newRecord.detail" size="small" placeholder="触发说明 / 命中对象" />
            <NButton size="small" type="primary" ghost @click="addRecord">登记记录</NButton>
          </div>
          <div v-for="(rec, idx) in recordList" :key="`${rec.time}-${idx}`" class="log-row">
            <span class="log-time">{{ rec.time }}</span>
            <span class="log-cond">{{ rec.condition }}</span>
            <span class="log-msg">{{ rec.detail }}</span>
            <NButton text type="error" size="tiny" @click="removeRecord(idx)">删除</NButton>
          </div>
          <div v-if="!recordList.length"><NEmpty description="暂无触发记录，可手工登记" size="small" /></div>
        </div>
        <div class="d-block">
          <div class="sub-head"><span>操作留痕</span></div>
          <div v-if="!detailTraces.length" class="trace-empty">暂无本会话操作留痕</div>
          <div v-for="t in detailTraces" :key="t.at + t.action" class="trace-row">
            <span class="trace-time">{{ t.at }}</span>
            <span class="trace-action">{{ t.action }}</span>
            <span class="trace-note">{{ t.note }}</span>
            <span class="trace-operator">{{ t.operator }}</span>
          </div>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" type="primary" @click="detail.item && openEdit(detail.item)">编辑方案</NButton>
            <NPopconfirm @positive-click="detail.item && toggle(detail.item)">
              <template #trigger>
                <NButton size="small" :type="detail.item?.enabled ? 'warning' : 'success'">
                  {{ detail.item?.enabled ? '停用' : '启用' }}
                </NButton>
              </template>
              确认切换该方案启用状态？
            </NPopconfirm>
            <NPopconfirm @positive-click="detail.item && removeOne(detail.item.id, detail.item.name)">
              <template #trigger>
                <NButton size="small" type="error" ghost :disabled="!detail.item">删除</NButton>
              </template>
              确认删除该监测方案？演示内存态，刷新复位。
            </NPopconfirm>
            <NButton size="small" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-keyword {
  width: 230px;
}
.f-select {
  width: 140px;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  display: block;
  max-width: 200px;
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
}
.log-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.log-row:last-child {
  border-bottom: 0;
}
.log-time {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.log-cond {
  font-size: 12px;
  color: var(--pv-text-2);
}
.log-msg {
  flex: 1;
  color: var(--pv-text);
  line-height: 1.5;
}
.empty-inline {
  font-size: 12px;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .d-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
