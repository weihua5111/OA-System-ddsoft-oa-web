<script setup lang="ts">
// 20261225-chenweihua：W11 消息模板与订阅。模板列表（场景/渠道筛选 + 分页），模板编辑（标题/正文变量），
// 订阅配置（事件类型 → 接收角色），试发按钮。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { cfgOpsApi } from '../api/cfg-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { NotifyChannel, NotifyTemplate, Subscription } from '../demo/ext/cfg-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditConfigNotify' });

const loading = ref(false);
const err = ref('');
const rows = ref<NotifyTemplate[]>([]);
const total = ref(0);
const subscriptions = ref<Subscription[]>([]);
const current = ref<NotifyTemplate | null>(null);
const draft = reactive({ title: '', body: '', scene: '', channel: 'INNER' as NotifyChannel });

const query = reactive({ channel: null as string | null, keyword: '', pageNum: 1, pageSize: 8 });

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
    current.value = await cfgOpsApi.notify.templateDetail(t.id);
    draft.title = current.value.title;
    draft.body = current.value.body;
    draft.scene = current.value.scene;
    draft.channel = current.value.channel;
  } catch (e) {
    toastError(e);
  }
}

async function saveTemplate(): Promise<void> {
  if (!current.value) return;
  if (!draft.title.trim()) {
    toastError('请填写模板标题');
    return;
  }
  if (!draft.body.trim()) {
    toastError('请填写模板正文内容');
    return;
  }
  try {
    await cfgOpsApi.notify.templateSave({
      id: current.value.id,
      scene: draft.scene,
      channel: draft.channel,
      title: draft.title,
      body: draft.body,
      variables: current.value.variables
    });
    toastOk('模板已保存');
    await load();
    await openTemplate(current.value);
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
    await load();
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
    width: 160,
    render: (t: NotifyTemplate) =>
      h('div', { class: 'ops', onClick: (e: MouseEvent) => e.stopPropagation() }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTemplate(t) }, () => '编辑'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', disabled: t.status !== 'ENABLE', onClick: () => send(t) },
          () => '试发'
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
  <AuditPage title="消息模板与订阅" desc="按事件场景维护站内信 / 邮件 / 短信模板，配置事件订阅角色；停用模板不可试发">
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
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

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
            <NEmpty description="暂无消息模板" size="small" />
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
        <PanelCard title="模板编辑" :extra="current?.scene || '选择模板'">
          <div v-if="current" class="form">
            <div class="f-row">
              <label>消息场景</label>
              <NInput v-model:value="draft.scene" size="small" />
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
            <div class="var-list">
              可用变量：
              <span v-for="v in current.variables" :key="v" class="mono">&#123;&#123;{{ v }}&#125;&#125;</span>
            </div>
            <div class="row-actions">
              <NButton size="small" type="primary" @click="saveTemplate">保存模板</NButton>
              <NButton size="small" :disabled="current.status !== 'ENABLE'" @click="send(current)">试发</NButton>
            </div>
          </div>
          <div v-else class="empty">从左侧列表选择模板后编辑</div>
        </PanelCard>

        <PanelCard title="订阅配置" extra="事件类型 → 接收角色">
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
              <NSwitch :value="s.enabled" size="small" @update:value="toggleSubscription(s)" />
            </div>
            <div v-if="!subscriptions.length"><NEmpty description="暂无订阅配置" size="small" /></div>
          </div>
        </PanelCard>
      </div>
    </NSpin>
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
</style>
