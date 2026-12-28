<script setup lang="ts">
// 20261225-chenweihua：W11 消息模板与订阅。模板列表（场景/渠道筛选 + 分页），模板编辑（标题/正文变量），
// 订阅配置（事件类型 → 接收角色），试发按钮。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { cfgOpsApi } from '../api/cfg-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import type { NotifyChannel, NotifyTemplate, Subscription } from '../demo/ext/cfg-ops';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditConfigNotify' });

const loading = ref(false);
const err = ref('');
const rows = ref<NotifyTemplate[]>([]);
const total = ref(0);
const subscriptions = ref<Subscription[]>([]);
const current = ref<NotifyTemplate | null>(null);
const creating = ref(false);
const saving = ref(false);
const draft = reactive({ title: '', body: '', scene: '', channel: 'INNER' as NotifyChannel });
const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const subModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { eventType: '', roleName: '', channel: 'INNER' as NotifyChannel, enabled: true }
});

const query = reactive({ channel: null as string | null, keyword: '', pageNum: 1, pageSize: 8 });

const editorVisible = computed(() => Boolean(current.value) || creating.value);

const CHANNEL_MAP: Record<string, { label: string; type: 'info' | 'warning' | 'error' }> = {
  INNER: { label: '站内信', type: 'info' },
  EMAIL: { label: '邮件', type: 'warning' },
  SMS: { label: '短信', type: 'error' }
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
    const [p, subs] = await Promise.all([
      cfgOpsApi.notify.templatePage({
        channel: query.channel || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      cfgOpsApi.notify.subscriptions()
    ]);
    rows.value = p.rows;
    total.value = p.total;
    subscriptions.value = subs;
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

async function openTemplate(t: NotifyTemplate): Promise<void> {
  try {
    creating.value = false;
    current.value = await cfgOpsApi.notify.templateDetail(t.id);
    draft.title = current.value.title;
    draft.body = current.value.body;
    draft.scene = current.value.scene;
    draft.channel = current.value.channel;
  } catch (e) {
    toastError(e);
  }
}

function openCreate(): void {
  current.value = null;
  creating.value = true;
  draft.title = '';
  draft.body = '';
  draft.scene = '';
  draft.channel = 'INNER';
}

async function saveTemplate(): Promise<void> {
  if (!draft.scene.trim()) {
    toastError('请填写消息场景');
    return;
  }
  if (!draft.title.trim()) {
    toastError('请填写模板标题');
    return;
  }
  if (!draft.body.trim()) {
    toastError('请填写模板正文内容');
    return;
  }
  saving.value = true;
  try {
    const id = await cfgOpsApi.notify.templateSave({
      id: current.value?.id,
      scene: draft.scene.trim(),
      channel: draft.channel,
      title: draft.title.trim(),
      body: draft.body,
      variables: current.value?.variables || []
    });
    addTrace(current.value ? '编辑消息模板' : '新增消息模板', draft.title.trim());
    toastOk('模板已保存（前端演示内存态，刷新复位）');
    creating.value = false;
    await load();
    const saved = rows.value.find(r => r.id === id);
    if (saved) await openTemplate(saved);
  } catch (e) {
    toastError(e);
  } finally {
    saving.value = false;
  }
}

async function removeTemplate(t: NotifyTemplate): Promise<void> {
  try {
    await cfgOpsApi.notify.templateRemove(t.id);
    addTrace('删除消息模板', t.title);
    toastOk('模板已删除');
    if (current.value?.id === t.id) {
      current.value = null;
      creating.value = false;
    }
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function toggleTemplate(t: NotifyTemplate): Promise<void> {
  try {
    await cfgOpsApi.notify.templateToggle(t.id);
    addTrace(t.status === 'ENABLE' ? '停用消息模板' : '启用消息模板', t.title);
    toastOk(t.status === 'ENABLE' ? '模板已停用' : '模板已启用');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function send(t: NotifyTemplate): Promise<void> {
  try {
    const res = await cfgOpsApi.notify.send(t.id);
    toastOk(res.message);
  } catch (e) {
    toastError(e);
  }
}

async function toggleSubscription(s: Subscription): Promise<void> {
  try {
    await cfgOpsApi.notify.subscriptionToggle(s.id);
    addTrace(s.enabled ? '停用订阅' : '启用订阅', `${s.eventType} → ${s.roleName}`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function openSubModal(s?: Subscription): void {
  subModal.id = s?.id || '';
  subModal.form = {
    eventType: s?.eventType || '',
    roleName: s?.roleName || '',
    channel: s?.channel || 'INNER',
    enabled: s?.enabled ?? true
  };
  subModal.show = true;
}

async function submitSub(): Promise<void> {
  const f = subModal.form;
  if (!f.eventType.trim()) {
    toastError('请填写事件类型');
    return;
  }
  if (!f.roleName.trim()) {
    toastError('请填写接收角色');
    return;
  }
  subModal.saving = true;
  try {
    await cfgOpsApi.notify.subscriptionSave({ id: subModal.id || undefined, ...f });
    addTrace(subModal.id ? '编辑订阅配置' : '新增订阅配置', `${f.eventType} → ${f.roleName}`);
    toastOk('订阅配置已保存（前端演示内存态，刷新复位）');
    subModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    subModal.saving = false;
  }
}

async function removeSub(s: Subscription): Promise<void> {
  try {
    await cfgOpsApi.notify.subscriptionRemove(s.id);
    addTrace('删除订阅配置', `${s.eventType} → ${s.roleName}`);
    toastOk('订阅已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportTemplates(): Promise<void> {
  try {
    const p = await cfgOpsApi.notify.templatePage({
      channel: query.channel || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!p.rows.length) {
      toastError('当前筛选下无可导出模板');
      return;
    }
    downloadCsv(
      `消息模板-${fileStamp()}.csv`,
      ['场景', '渠道', '标题', '状态', '更新时间', '负责人'],
      p.rows.map(t => [
        t.scene,
        CHANNEL_MAP[t.channel].label,
        t.title,
        t.status === 'ENABLE' ? '启用' : '停用',
        t.updatedAt,
        t.ownerName
      ])
    );
    addTrace('导出消息模板 CSV', `${p.rows.length} 条`);
    toastOk(`已导出 ${p.rows.length} 条模板（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '消息场景', key: 'scene', width: 120 },
  {
    title: '渠道',
    key: 'channel',
    width: 100,
    render: (t: NotifyTemplate) =>
      h(NTag, { size: 'tiny', bordered: false, type: CHANNEL_MAP[t.channel].type }, () => CHANNEL_MAP[t.channel].label)
  },
  { title: '模板标题', key: 'title', minWidth: 160 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (t: NotifyTemplate) =>
      h(NTag, { size: 'tiny', bordered: false, type: t.status === 'ENABLE' ? 'success' : 'default' }, () =>
        t.status === 'ENABLE' ? '启用' : '停用'
      )
  },
  { title: '更新时间', key: 'updatedAt', width: 150 },
  {
    title: '操作',
    key: 'ops',
    width: 250,
    render: (t: NotifyTemplate) =>
      h('div', { class: 'ops', onClick: (e: MouseEvent) => e.stopPropagation() }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTemplate(t) }, () => '编辑'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', disabled: t.status !== 'ENABLE', onClick: () => send(t) },
          () => '试发'
        ),
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => toggleTemplate(t) }, () =>
          t.status === 'ENABLE' ? '停用' : '启用'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeTemplate(t) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除模板「${t.title}」？删除后不可恢复。`
          }
        )
      ])
  }
];

function rowProps(t: NotifyTemplate): Record<string, unknown> {
  return {
    class: current.value?.id === t.id ? 'row-active' : '',
    style: 'cursor: pointer',
    onClick: () => openTemplate(t)
  };
}
</script>

<template>
  <AuditPage
    title="消息模板与订阅"
    desc="按事件场景维护站内信 / 邮件 / 短信模板，配置事件订阅角色；停用模板不可试发（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('config/notify')" page-key="config/notify" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.channel"
          size="small"
          clearable
          placeholder="渠道"
          style="width: 130px"
          :options="[
            { label: '站内信', value: 'INNER' },
            { label: '邮件', value: 'EMAIL' },
            { label: '短信', value: 'SMS' }
          ]"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          placeholder="场景 / 标题"
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportTemplates">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增模板</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <PanelCard title="消息模板">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: NotifyTemplate) => r.id"
          :row-props="rowProps"
        >
          <template #empty>
            <NEmpty description="当前筛选下暂无消息模板" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增模板</NButton>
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

      <div class="layout">
        <PanelCard
          :title="creating ? '新增消息模板' : '模板编辑'"
          :extra="current?.scene || (creating ? '未保存' : '选择模板')"
        >
          <div v-if="editorVisible" class="form">
            <div class="f-row">
              <label>
                消息场景
                <i>*</i>
              </label>
              <NInput v-model:value="draft.scene" size="small" maxlength="64" placeholder="如：审计整改超期提醒" />
            </div>
            <div class="f-row">
              <label>投递渠道</label>
              <NSelect
                v-model:value="draft.channel"
                size="small"
                :options="[
                  { label: '站内信', value: 'INNER' },
                  { label: '邮件', value: 'EMAIL' },
                  { label: '短信', value: 'SMS' }
                ]"
              />
            </div>
            <div class="f-row">
              <label>
                标题
                <i>*</i>
              </label>
              <NInput v-model:value="draft.title" size="small" maxlength="64" />
            </div>
            <div class="f-row span2">
              <label>正文（可用变量见下方列表）</label>
              <NInput v-model:value="draft.body" type="textarea" :rows="6" size="small" />
            </div>
            <div v-if="current?.variables?.length" class="var-list">
              可用变量：
              <span v-for="v in current.variables" :key="v" class="mono">&#123;&#123;{{ v }}&#125;&#125;</span>
            </div>
            <div class="row-actions">
              <NButton size="small" type="primary" :loading="saving" @click="saveTemplate">保存模板</NButton>
              <NButton v-if="current" size="small" :disabled="current.status !== 'ENABLE'" @click="send(current)">
                试发
              </NButton>
              <NButton v-if="creating" size="small" :disabled="saving" @click="creating = false">取消</NButton>
            </div>
          </div>
          <div v-else class="empty">从左侧列表选择模板后编辑，或点击右上角“新增模板”</div>
        </PanelCard>

        <PanelCard title="订阅配置">
          <template #extra>
            <NButton size="tiny" type="primary" @click="openSubModal()">新增订阅</NButton>
          </template>
          <div class="sub-list">
            <div v-for="s in subscriptions" :key="s.id" class="sub-row">
              <div class="sub-main">
                <div class="sub-event">{{ s.eventType }}</div>
                <div class="sub-meta">
                  {{ s.roleName }}
                  <NTag size="tiny" :bordered="false" :type="CHANNEL_MAP[s.channel].type">
                    {{ CHANNEL_MAP[s.channel].label }}
                  </NTag>
                </div>
              </div>
              <div class="sub-ops">
                <NSwitch :value="s.enabled" size="small" @update:value="toggleSubscription(s)" />
                <NButton text type="primary" size="tiny" @click="openSubModal(s)">编辑</NButton>
                <NPopconfirm @positive-click="removeSub(s)">
                  <template #trigger>
                    <NButton text type="error" size="tiny">删除</NButton>
                  </template>
                  确认删除订阅「{{ s.eventType }} → {{ s.roleName }}」？
                </NPopconfirm>
              </div>
            </div>
            <NEmpty v-if="!subscriptions.length" description="暂无订阅配置，点击右上角新增" size="small" />
          </div>
        </PanelCard>

        <PanelCard title="本次会话操作轨迹">
          <div v-if="!traces.length" class="trace-empty">
            暂无写操作记录；模板与订阅的新增、编辑、启停、删除、试发、导出后在此留痕（仅本次会话）。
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
      </div>
    </NSpin>

    <NModal
      v-model:show="subModal.show"
      preset="card"
      :title="subModal.id ? '编辑订阅' : '新增订阅'"
      style="width: 480px"
    >
      <div class="form">
        <div class="f-row">
          <label>
            事件类型
            <i>*</i>
          </label>
          <NInput
            v-model:value="subModal.form.eventType"
            size="small"
            maxlength="64"
            placeholder="如：AUDIT_FINDING_OVERDUE"
          />
        </div>
        <div class="f-row">
          <label>
            接收角色
            <i>*</i>
          </label>
          <NInput v-model:value="subModal.form.roleName" size="small" maxlength="64" placeholder="如：审计部整改专员" />
        </div>
        <div class="f-row">
          <label>渠道</label>
          <NSelect
            v-model:value="subModal.form.channel"
            size="small"
            :options="[
              { label: '站内信', value: 'INNER' },
              { label: '邮件', value: 'EMAIL' },
              { label: '短信', value: 'SMS' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>启用</label>
          <NSwitch v-model:value="subModal.form.enabled" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" :disabled="subModal.saving" @click="subModal.show = false">取消</NButton>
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
  margin-bottom: 12px;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
  cursor: pointer;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.n-data-table-tr.row-active .n-data-table-td) {
  background: var(--pv-primary-softer);
}
.dt :deep(.ops) {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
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
.var-list {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-primary);
}
.row-actions {
  display: flex;
  gap: 8px;
}
.sub-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.sub-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.sub-row:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.sub-main {
  min-width: 0;
}
.sub-event {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.sub-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.sub-ops {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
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
