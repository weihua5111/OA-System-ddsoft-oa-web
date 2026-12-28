<script setup lang="ts">
// 20261225-chenweihua：W11 开放应用与 Webhook。应用列表（appKey 脱敏 / 状态 / 创建时间）+ 新增应用弹窗；
// Webhook 订阅列表；投递日志（成功 / 失败 / 重试中）+ 重放操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { cfgOpsApi } from '../api/cfg-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import type { DeliveryLog, OpenApp, Webhook } from '../demo/ext/cfg-ops';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditConfigIntegration' });

const loading = ref(false);
const err = ref('');
const apps = ref<OpenApp[]>([]);
const webhooks = ref<Webhook[]>([]);
const deliveries = ref<DeliveryLog[]>([]);
const total = ref(0);
const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const query = reactive({ status: null as string | null, keyword: '', pageNum: 1, pageSize: 8 });
const appModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { appName: '', description: '' }
});
interface WhFormState {
  name: string;
  appId: string | null;
  eventType: string;
  url: string;
  enabled: boolean;
}
interface WhModalState {
  show: boolean;
  saving: boolean;
  id: string;
  form: WhFormState;
}
const whModal = ref<WhModalState>({
  show: false,
  saving: false,
  id: '',
  form: { name: '', appId: null, eventType: '', url: '', enabled: true }
});

const appOptions = computed(() => apps.value.map(a => ({ label: a.appName, value: a.id })));

const DELIVER_MAP: Record<string, { label: string; type: 'success' | 'error' | 'warning' }> = {
  SUCCESS: { label: '成功', type: 'success' },
  FAIL: { label: '失败', type: 'error' },
  RETRY: { label: '重试中', type: 'warning' }
};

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
    const [a, w, d] = await Promise.all([
      cfgOpsApi.integration.apps(),
      cfgOpsApi.integration.webhooks(),
      cfgOpsApi.integration.deliveryPage({
        status: query.status || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      })
    ]);
    apps.value = a;
    webhooks.value = w;
    deliveries.value = d.rows;
    total.value = d.total;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function openAppModal(a?: OpenApp): void {
  appModal.id = a?.id || '';
  appModal.form = { appName: a?.appName || '', description: a?.description || '' };
  appModal.show = true;
}

async function submitApp(): Promise<void> {
  if (!appModal.form.appName.trim()) {
    toastError('请填写应用名称');
    return;
  }
  appModal.saving = true;
  try {
    if (appModal.id) {
      await cfgOpsApi.integration.appUpdate({ id: appModal.id, ...appModal.form });
      addTrace('编辑开放应用', appModal.form.appName.trim());
      toastOk('应用已更新');
    } else {
      await cfgOpsApi.integration.appCreate(appModal.form);
      addTrace('新增开放应用', appModal.form.appName.trim());
      toastOk('应用已创建，appKey 已生成（前端演示内存态，刷新复位）');
    }
    appModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    appModal.saving = false;
  }
}

async function removeApp(a: OpenApp): Promise<void> {
  try {
    await cfgOpsApi.integration.appRemove(a.id);
    addTrace('删除开放应用', `${a.appName}（关联 Webhook 一并删除）`);
    toastOk('应用及其 Webhook 已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function toggleApp(a: OpenApp): Promise<void> {
  try {
    await cfgOpsApi.integration.appToggle(a.id);
    addTrace(a.status === 'ACTIVE' ? '停用开放应用' : '启用开放应用', a.appName);
    toastOk(a.status === 'ACTIVE' ? '应用已停用' : '应用已启用');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function openWhModal(w?: Webhook): void {
  whModal.value.id = w?.id || '';
  whModal.value.form = {
    name: w?.name || '',
    appId: w?.appId || apps.value[0]?.id || null,
    eventType: w?.eventType || '',
    url: w?.url || '',
    enabled: w?.enabled ?? true
  };
  whModal.value.show = true;
}

async function submitWh(): Promise<void> {
  const f = whModal.value.form;
  if (!f.name.trim()) {
    toastError('请填写订阅名称');
    return;
  }
  if (!f.appId) {
    toastError('请选择所属应用');
    return;
  }
  if (!f.eventType.trim()) {
    toastError('请填写事件类型');
    return;
  }
  if (!/^https?:\/\/.+/.test(f.url.trim())) {
    toastError('回调地址需以 http(s):// 开头');
    return;
  }
  whModal.value.saving = true;
  try {
    await cfgOpsApi.integration.webhookSave({ id: whModal.value.id || undefined, ...f, appId: f.appId });
    addTrace(whModal.value.id ? '编辑 Webhook' : '新增 Webhook', f.name.trim());
    toastOk('Webhook 已保存（前端演示内存态，刷新复位）');
    whModal.value.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    whModal.value.saving = false;
  }
}

async function removeWh(w: Webhook): Promise<void> {
  try {
    await cfgOpsApi.integration.webhookRemove(w.id);
    addTrace('删除 Webhook', w.name);
    toastOk('订阅已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function toggleWebhook(w: Webhook): Promise<void> {
  try {
    await cfgOpsApi.integration.webhookToggle(w.id);
    addTrace(w.enabled ? '停用 Webhook' : '启用 Webhook', w.name);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function replay(d: DeliveryLog): Promise<void> {
  try {
    const res = await cfgOpsApi.integration.deliveryReplay(d.id);
    addTrace('重放投递记录', `${d.event} → ${d.target}`);
    toastOk(res.message);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportDeliveries(): Promise<void> {
  try {
    const p = await cfgOpsApi.integration.deliveryPage({
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!p.rows.length) {
      toastError('当前筛选下无可导出投递记录');
      return;
    }
    downloadCsv(
      `投递日志-${fileStamp()}.csv`,
      ['事件', '目标地址', '投递时间', '状态', '次数'],
      p.rows.map(d => [d.event, d.target, d.at, DELIVER_MAP[d.status].label, d.attempts])
    );
    addTrace('导出投递日志 CSV', `${p.rows.length} 条`);
    toastOk(`已导出 ${p.rows.length} 条投递记录（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

function exportApps(): void {
  if (!apps.value.length) {
    toastError('暂无应用可导出');
    return;
  }
  downloadCsv(
    `开放应用-${fileStamp()}.csv`,
    ['应用名称', 'appKey', '状态', '创建时间', '说明'],
    apps.value.map(a => [a.appName, a.appKey, a.status === 'ACTIVE' ? '启用' : '停用', a.createdAt, a.description])
  );
  addTrace('导出开放应用 CSV', `${apps.value.length} 个`);
  toastOk(`已导出 ${apps.value.length} 个应用（CSV）`);
}

function appName(id: string): string {
  return apps.value.find(a => a.id === id)?.appName || id;
}

const deliveryColumns = [
  { title: '事件', key: 'event', width: 140, render: (d: DeliveryLog) => h('span', { class: 'mono' }, d.event) },
  {
    title: '目标地址',
    key: 'target',
    minWidth: 180,
    render: (d: DeliveryLog) => h('span', { class: 'ellipsis' }, d.target)
  },
  { title: '投递时间', key: 'at', width: 150 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (d: DeliveryLog) =>
      h(NTag, { size: 'tiny', bordered: false, type: DELIVER_MAP[d.status].type }, () => DELIVER_MAP[d.status].label)
  },
  {
    title: '次数',
    key: 'attempts',
    width: 80,
    render: (d: DeliveryLog) => h('span', { class: 'tabular' }, String(d.attempts))
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (d: DeliveryLog) =>
      h(
        NButton,
        { text: true, type: 'primary', size: 'tiny', disabled: d.status === 'SUCCESS', onClick: () => replay(d) },
        () => '重放'
      )
  }
];
</script>

<template>
  <AuditPage
    title="开放应用与 Webhook"
    desc="第三方应用接入凭证、事件订阅回调地址与投递重试记录；已成功记录无需重放（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('config/integration')" page-key="config/integration" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          clearable
          placeholder="投递状态"
          style="width: 120px"
          :options="[
            { label: '成功', value: 'SUCCESS' },
            { label: '失败', value: 'FAIL' },
            { label: '重试中', value: 'RETRY' }
          ]"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          placeholder="事件 / 目标地址"
          style="width: 200px"
          @keyup.enter="search"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportApps">导出应用 CSV</NButton>
      <NButton size="small" @click="exportDeliveries">导出投递 CSV</NButton>
      <NButton size="small" type="primary" @click="openAppModal()">新增应用</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <PanelCard title="开放应用">
        <template #extra>
          <span class="card-extra-text">共 {{ apps.length }} 个应用</span>
        </template>
        <div class="app-grid">
          <div v-for="a in apps" :key="a.id" class="app-card">
            <div class="app-head">
              <div class="app-title">
                <div class="app-name">{{ a.appName }}</div>
                <div class="app-key mono">{{ a.appKey }}</div>
              </div>
              <NSwitch :value="a.status === 'ACTIVE'" size="small" @update:value="toggleApp(a)" />
            </div>
            <p class="app-desc">{{ a.description || '暂无说明' }}</p>
            <div class="app-foot">
              <span class="app-meta">创建于 {{ a.createdAt }}</span>
              <span class="app-ops">
                <NButton text type="primary" size="tiny" @click="openAppModal(a)">编辑</NButton>
                <NPopconfirm @positive-click="removeApp(a)">
                  <template #trigger>
                    <NButton text type="error" size="tiny">删除</NButton>
                  </template>
                  确认删除应用「{{ a.appName }}」？其下 Webhook 订阅将一并删除。
                </NPopconfirm>
              </span>
            </div>
          </div>
          <NEmpty v-if="!apps.length" description="暂无开放应用，点击右上角“新增应用”" size="small" />
        </div>
      </PanelCard>

      <div class="layout">
        <PanelCard title="Webhook 订阅">
          <template #extra>
            <NButton size="tiny" type="primary" @click="openWhModal()">新增订阅</NButton>
          </template>
          <div class="wh-list">
            <div v-for="w in webhooks" :key="w.id" class="wh-row">
              <div class="wh-main">
                <div class="wh-name">{{ w.name }}</div>
                <div class="wh-event mono">{{ w.eventType }} · {{ appName(w.appId) }}</div>
                <div class="wh-url mono">{{ w.url }}</div>
              </div>
              <div class="wh-ops">
                <NSwitch :value="w.enabled" size="small" @update:value="toggleWebhook(w)" />
                <NButton text type="primary" size="tiny" @click="openWhModal(w)">编辑</NButton>
                <NPopconfirm @positive-click="removeWh(w)">
                  <template #trigger>
                    <NButton text type="error" size="tiny">删除</NButton>
                  </template>
                  确认删除 Webhook「{{ w.name }}」？
                </NPopconfirm>
              </div>
            </div>
            <NEmpty v-if="!webhooks.length" description="暂无 Webhook 订阅，点击右上角新增" size="small" />
          </div>
        </PanelCard>

        <PanelCard title="投递日志">
          <template #extra>
            <NButton size="tiny" @click="exportDeliveries">导出 CSV</NButton>
          </template>
          <NDataTable
            class="dt"
            :columns="deliveryColumns"
            :data="deliveries"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: DeliveryLog) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无投递记录" size="small" />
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
      </div>

      <PanelCard title="本次会话操作轨迹" class="trace-card">
        <div v-if="!traces.length" class="trace-empty">
          暂无写操作记录；应用 / Webhook 的增删改、启停、投递重放与导出后在此留痕（仅本次会话）。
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
      v-model:show="appModal.show"
      preset="card"
      :title="appModal.id ? '编辑开放应用' : '新增开放应用'"
      style="width: 520px"
    >
      <div class="form">
        <div class="f-row">
          <label>
            应用名称
            <i>*</i>
          </label>
          <NInput v-model:value="appModal.form.appName" size="small" maxlength="64" />
        </div>
        <div class="f-row span2">
          <label>应用说明</label>
          <NInput v-model:value="appModal.form.description" type="textarea" size="small" :rows="3" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" :disabled="appModal.saving" @click="appModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="appModal.saving" @click="submitApp">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="whModal.show"
      preset="card"
      :title="whModal.id ? '编辑 Webhook' : '新增 Webhook'"
      style="width: 520px"
    >
      <div class="form">
        <div class="f-row">
          <label>
            订阅名称
            <i>*</i>
          </label>
          <NInput v-model:value="whModal.form.name" size="small" maxlength="64" placeholder="如：整改完成回调" />
        </div>
        <div class="f-row">
          <label>
            所属应用
            <i>*</i>
          </label>
          <NSelect v-model:value="whModal.form.appId" size="small" :options="appOptions" placeholder="选择应用" />
        </div>
        <div class="f-row">
          <label>
            事件类型
            <i>*</i>
          </label>
          <NInput
            v-model:value="whModal.form.eventType"
            size="small"
            maxlength="64"
            placeholder="如 AUDIT_FINDING_CLOSED"
          />
        </div>
        <div class="f-row span2">
          <label>
            回调地址
            <i>*</i>
          </label>
          <NInput
            v-model:value="whModal.form.url"
            size="small"
            maxlength="200"
            placeholder="https://example.com/hook"
          />
        </div>
        <div class="f-row">
          <label>启用</label>
          <NSwitch v-model:value="whModal.form.enabled" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" :disabled="whModal.saving" @click="whModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="whModal.saving" @click="submitWh">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
}
.app-card {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px;
  min-width: 0;
}
.app-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.app-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.app-key {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.app-desc {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.app-meta {
  font-size: 11px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.wh-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.wh-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.wh-row:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.wh-main {
  min-width: 0;
}
.wh-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.wh-event,
.wh-url {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.filters {
  display: flex;
  flex-wrap: wrap;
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ellipsis) {
  display: block;
  max-width: 180px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.tabular) {
  font-variant-numeric: tabular-nums;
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.app-title {
  min-width: 0;
}
.app-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.app-ops,
.wh-ops {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}
.card-extra-text {
  font-size: 12px;
  color: var(--pv-muted);
}
.trace-card {
  margin-top: 16px;
}
.trace-empty {
  font-size: 12px;
  color: var(--pv-muted);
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
