<script setup lang="ts">
// 20261225-chenweihua：W11 开放应用与 Webhook。应用列表（appKey 脱敏 / 状态 / 创建时间）+ 新增应用弹窗；
// Webhook 订阅列表；投递日志（成功 / 失败 / 重试中）+ 重放操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { cfgOpsApi } from '../api/cfg-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { DeliveryLog, OpenApp, Webhook } from '../demo/ext/cfg-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditConfigIntegration' });

const loading = ref(false);
const err = ref('');
const apps = ref<OpenApp[]>([]);
const webhooks = ref<Webhook[]>([]);
const deliveries = ref<DeliveryLog[]>([]);
const total = ref(0);

const query = reactive({ status: null as string | null, keyword: '', pageNum: 1, pageSize: 8 });
const createModal = reactive({ show: false, saving: false, form: { appName: '', description: '' } });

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

function openCreate(): void {
  createModal.form = { appName: '', description: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.appName.trim()) {
    toastError('请填写应用名称');
    return;
  }
  createModal.saving = true;
  try {
    await cfgOpsApi.integration.appCreate(createModal.form);
    toastOk('应用已创建，appKey 已生成');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

async function toggleApp(a: OpenApp): Promise<void> {
  try {
    await cfgOpsApi.integration.appToggle(a.id);
    toastOk(a.status === 'ACTIVE' ? '应用已停用' : '应用已启用');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function toggleWebhook(w: Webhook): Promise<void> {
  try {
    await cfgOpsApi.integration.webhookToggle(w.id);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function replay(d: DeliveryLog): Promise<void> {
  try {
    const res = await cfgOpsApi.integration.deliveryReplay(d.id);
    toastOk(res.message);
    await load();
  } catch (e) {
    toastError(e);
  }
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
  <AuditPage title="开放应用与 Webhook" desc="第三方应用接入凭证、事件订阅回调地址与投递重试记录；已成功记录无需重放">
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
      <NButton size="small" type="primary" @click="openCreate">新增应用</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="开放应用" :extra="`共 ${apps.length} 个应用`">
        <div class="app-grid">
          <div v-for="a in apps" :key="a.id" class="app-card">
            <div class="app-head">
              <div>
                <div class="app-name">{{ a.appName }}</div>
                <div class="app-key mono">{{ a.appKey }}</div>
              </div>
              <NSwitch :value="a.status === 'ACTIVE'" size="small" @update:value="toggleApp(a)" />
            </div>
            <p class="app-desc">{{ a.description }}</p>
            <div class="app-meta">创建于 {{ a.createdAt }}</div>
          </div>
          <div v-if="!apps.length"><NEmpty description="暂无开放应用" size="small" /></div>
        </div>
      </PanelCard>

      <div class="layout">
        <PanelCard title="Webhook 订阅" :extra="`共 ${webhooks.length} 条订阅`">
          <div class="wh-list">
            <div v-for="w in webhooks" :key="w.id" class="wh-row">
              <div class="wh-main">
                <div class="wh-name">{{ w.name }}</div>
                <div class="wh-event mono">{{ w.eventType }} · {{ appName(w.appId) }}</div>
                <div class="wh-url mono">{{ w.url }}</div>
              </div>
              <NSwitch :value="w.enabled" size="small" @update:value="toggleWebhook(w)" />
            </div>
            <div v-if="!webhooks.length"><NEmpty description="暂无 Webhook 订阅" size="small" /></div>
          </div>
        </PanelCard>

        <PanelCard title="投递日志">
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
    </NSpin>

    <NModal v-model:show="createModal.show" preset="card" title="新增开放应用" style="width: 520px">
      <div class="form">
        <div class="f-row">
          <label>
            应用名称
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.appName" size="small" maxlength="64" />
        </div>
        <div class="f-row span2">
          <label>应用说明</label>
          <NInput v-model:value="createModal.form.description" type="textarea" size="small" :rows="3" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">创建应用</NButton>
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
</style>
