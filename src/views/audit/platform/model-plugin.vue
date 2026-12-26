<script setup lang="ts">
// FE-AUDIT-108：模型插件市场（插件卡片 / 列表双视图、安装状态、版本兼容性、安装/更新/卸载演示操作）。
// 数据来源：demo/ext/fe-audit-107-114.ts；安装/更新/卸载改写页面内存态并写入会话操作留痕，不发起真实请求。
import { computed, defineOptions, h, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { toastError, toastOk } from '../feedback';
import {
  MODEL_PLUGINS,
  type ModelPlugin,
  type PluginCompat,
  type PluginInstallStatus
} from '../demo/ext/fe-audit-107-114';

defineOptions({ name: 'AuditPlatformModelPlugin' });

const PLATFORM_VERSION = '3.2.6';
const OPERATOR = '当前用户（演示态）';

const plugins = ref<ModelPlugin[]>(MODEL_PLUGINS.map(p => ({ ...p, tags: [...p.tags] })));
const viewMode = ref<'card' | 'table'>('card');
const keyword = ref('');
const category = ref<string | null>(null);
const compat = ref<PluginCompat | null>(null);
const installStatus = ref<PluginInstallStatus | null>(null);

const CATEGORY_OPTIONS = computed(() => {
  const set = new Set(plugins.value.map(p => p.category));
  return [...set].map(c => ({ label: c, value: c }));
});
const COMPAT_OPTIONS = [
  { label: '完全兼容', value: 'COMPATIBLE' },
  { label: '部分兼容', value: 'PARTIAL' },
  { label: '不兼容', value: 'INCOMPATIBLE' }
];
const STATUS_OPTIONS = [
  { label: '已安装', value: 'INSTALLED' },
  { label: '可更新', value: 'UPDATE_AVAILABLE' },
  { label: '未安装', value: 'NOT_INSTALLED' }
];

const COMPAT_META: Record<PluginCompat, { text: string; tone: 'green' | 'yellow' | 'red' }> = {
  COMPATIBLE: { text: '完全兼容', tone: 'green' },
  PARTIAL: { text: '部分兼容', tone: 'yellow' },
  INCOMPATIBLE: { text: '不兼容', tone: 'red' }
};
const STATUS_META: Record<PluginInstallStatus, { text: string; type: 'success' | 'warning' | 'default' }> = {
  INSTALLED: { text: '已安装', type: 'success' },
  UPDATE_AVAILABLE: { text: '可更新', type: 'warning' },
  NOT_INSTALLED: { text: '未安装', type: 'default' }
};

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return plugins.value.filter(p => {
    if (category.value && p.category !== category.value) return false;
    if (compat.value && p.compatibility !== compat.value) return false;
    if (installStatus.value && p.installStatus !== installStatus.value) return false;
    if (kw && !`${p.name} ${p.vendor} ${p.desc} ${p.tags.join(' ')}`.toLowerCase().includes(kw)) return false;
    return true;
  });
});

const stats = computed(() => ({
  total: plugins.value.length,
  installed: plugins.value.filter(p => p.installStatus === 'INSTALLED').length,
  updatable: plugins.value.filter(p => p.installStatus === 'UPDATE_AVAILABLE').length,
  notInstalled: plugins.value.filter(p => p.installStatus === 'NOT_INSTALLED').length,
  compatible: plugins.value.filter(p => p.compatibility === 'COMPATIBLE').length,
  categories: new Set(plugins.value.map(p => p.category)).size
}));

// ---------------- 会话操作留痕 ----------------

interface OpLog {
  time: string;
  action: string;
  target: string;
  detail: string;
  operator: string;
}
const opLogs = ref<OpLog[]>([]);
const logShow = ref(false);

function pushLog(action: string, p: ModelPlugin, detail: string): void {
  opLogs.value.unshift({
    time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    action,
    target: `${p.name}（${p.id}）`,
    detail,
    operator: OPERATOR
  });
}

function resetFilter(): void {
  keyword.value = '';
  category.value = null;
  compat.value = null;
  installStatus.value = null;
}

function install(p: ModelPlugin): void {
  if (p.compatibility === 'INCOMPATIBLE') {
    toastError(`「${p.name}」与当前平台版本 ${PLATFORM_VERSION} 不兼容，无法安装`);
    pushLog('安装拦截', p, `兼容性校验未通过（${COMPAT_META.INCOMPATIBLE.text}），安装被阻止`);
    return;
  }
  p.installStatus = 'INSTALLED';
  p.version = p.latestVersion;
  pushLog('安装', p, `已安装版本 ${p.version}，状态写回当前演示会话内存`);
  toastOk(`插件「${p.name}」已安装 ${p.version}（演示会话内存态）`);
}
function update(p: ModelPlugin): void {
  const from = p.version;
  p.installStatus = 'INSTALLED';
  p.version = p.latestVersion;
  pushLog('更新', p, `版本由 ${from} 更新至 ${p.version}`);
  toastOk(`插件「${p.name}」已更新至 ${p.version}`);
}
function uninstall(p: ModelPlugin): void {
  const from = p.version;
  p.installStatus = 'NOT_INSTALLED';
  p.version = p.latestVersion;
  pushLog('卸载', p, `已卸载版本 ${from}，安装状态重置为未安装`);
  toastOk(`插件「${p.name}」已卸载（演示会话内存态）`);
}

const detail = ref<ModelPlugin | null>(null);
const detailShow = ref(false);
function openDetail(p: ModelPlugin): void {
  detail.value = p;
  detailShow.value = true;
}
function closeDetail(): void {
  detailShow.value = false;
  detail.value = null;
}

const columns = [
  {
    title: '插件',
    key: 'name',
    minWidth: 240,
    render: (r: ModelPlugin) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('span', { class: 'cell-sub' }, `${r.vendor} · ${r.id}`)
      ])
  },
  { title: '分类', key: 'category', width: 110 },
  {
    title: '版本',
    key: 'version',
    width: 130,
    render: (r: ModelPlugin) => h('span', { class: 'num' }, `${r.version} → ${r.latestVersion}`)
  },
  {
    title: '兼容性',
    key: 'compatibility',
    width: 100,
    render: (r: ModelPlugin) => h(LightTag, { tone: COMPAT_META[r.compatibility].tone, text: COMPAT_META[r.compatibility].text })
  },
  {
    title: '安装状态',
    key: 'installStatus',
    width: 100,
    render: (r: ModelPlugin) => h(NTag, { size: 'small', bordered: false, type: STATUS_META[r.installStatus].type }, () => STATUS_META[r.installStatus].text)
  },
  {
    title: '下载量',
    key: 'downloads',
    width: 90,
    render: (r: ModelPlugin) => h('span', { class: 'num' }, `${(r.downloads / 10000).toFixed(1)} 万`)
  },
  {
    title: '评分',
    key: 'rating',
    width: 80,
    render: (r: ModelPlugin) => h('span', { class: 'num rating' }, `★ ${r.rating.toFixed(1)}`)
  },
  { title: '更新时间', key: 'updatedAt', width: 110 },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    fixed: 'right' as const,
    render: (r: ModelPlugin) => {
      const btns = [h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')];
      if (r.installStatus === 'NOT_INSTALLED') {
        btns.push(h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => install(r) }, () => '安装'));
      } else if (r.installStatus === 'UPDATE_AVAILABLE') {
        btns.push(h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => update(r) }, () => '更新'));
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => uninstall(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '卸载'),
              default: () => `确认卸载插件「${r.name}」？`
            }
          )
        );
      } else {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => uninstall(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '卸载'),
              default: () => `确认卸载插件「${r.name}」？`
            }
          )
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage
    title="模型插件市场"
    desc="审计 AI 能力插件目录：按分类、兼容性与安装状态检索，支持安装、更新、卸载与版本兼容校验（FE-AUDIT-108）"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NInput v-model:value="keyword" size="small" placeholder="插件名称 / 厂商 / 能力标签" clearable class="w-240" />
        <NSelect v-model:value="category" size="small" placeholder="能力分类" clearable :options="CATEGORY_OPTIONS" class="w-140" />
        <NSelect v-model:value="compat" size="small" placeholder="兼容性" clearable :options="COMPAT_OPTIONS" class="w-130" />
        <NSelect v-model:value="installStatus" size="small" placeholder="安装状态" clearable :options="STATUS_OPTIONS" class="w-130" />
        <NButton size="small" @click="resetFilter">重置</NButton>
      </div>
      <NRadioGroup v-model:value="viewMode" size="small">
        <NRadioButton value="card">卡片视图</NRadioButton>
        <NRadioButton value="table">列表视图</NRadioButton>
      </NRadioGroup>
      <NButton size="small" @click="logShow = true">操作留痕（{{ opLogs.length }}）</NButton>
    </template>

    <section class="stat-grid">
      <div class="stat"><span class="stat-k">插件总数</span><b class="stat-v">{{ stats.total }}</b><span class="stat-s">覆盖 {{ stats.categories }} 大审计能力域</span></div>
      <div class="stat"><span class="stat-k">已安装</span><b class="stat-v">{{ stats.installed }}</b><span class="stat-s">运行中插件</span></div>
      <div class="stat"><span class="stat-k">可更新</span><b class="stat-v warn">{{ stats.updatable }}</b><span class="stat-s">新版本已发布</span></div>
      <div class="stat"><span class="stat-k">未安装</span><b class="stat-v">{{ stats.notInstalled }}</b><span class="stat-s">可按需安装</span></div>
      <div class="stat"><span class="stat-k">完全兼容</span><b class="stat-v good">{{ stats.compatible }}</b><span class="stat-s">当前平台 {{ PLATFORM_VERSION }}</span></div>
    </section>

    <PanelCard
      title="插件目录"
      :extra="`筛选结果 ${filtered.length} 个 · 安装与兼容性以平台版本 ${PLATFORM_VERSION} 为准`"
    >
      <div v-if="viewMode === 'card'">
        <div v-if="filtered.length" class="card-grid">
          <article v-for="p in filtered" :key="p.id" class="plugin-card">
            <div class="pc-head">
              <button class="pc-name" type="button" @click="openDetail(p)">{{ p.name }}</button>
              <LightTag :tone="COMPAT_META[p.compatibility].tone" :text="COMPAT_META[p.compatibility].text" />
            </div>
            <div class="pc-vendor">{{ p.vendor }} · {{ p.category }}</div>
            <p class="pc-desc">{{ p.desc }}</p>
            <div class="pc-tags">
              <span v-for="t in p.tags" :key="t" class="pc-tag">{{ t }}</span>
            </div>
            <div class="pc-meta">
              <span>版本 <b class="num">{{ p.version }}</b><template v-if="p.version !== p.latestVersion"> / 最新 {{ p.latestVersion }}</template></span>
              <span>★ {{ p.rating.toFixed(1) }}</span>
              <span>{{ (p.downloads / 10000).toFixed(1) }} 万次下载</span>
            </div>
            <div class="pc-foot">
              <NTag size="small" :bordered="false" :type="STATUS_META[p.installStatus].type">{{ STATUS_META[p.installStatus].text }}</NTag>
              <div class="pc-ops">
                <NButton size="tiny" text type="primary" @click="openDetail(p)">详情</NButton>
                <NButton v-if="p.installStatus === 'NOT_INSTALLED'" size="tiny" type="primary" @click="install(p)">安装</NButton>
                <NButton v-else-if="p.installStatus === 'UPDATE_AVAILABLE'" size="tiny" type="warning" @click="update(p)">更新</NButton>
                <NPopconfirm v-else @positive-click="uninstall(p)">
                  <template #trigger>
                    <NButton size="tiny" type="error" secondary>卸载</NButton>
                  </template>
                  确认卸载插件「{{ p.name }}」？
                </NPopconfirm>
              </div>
            </div>
          </article>
        </div>
        <NEmpty v-else description="没有符合筛选条件的插件" size="small" class="empty-box" />
      </div>

      <NDataTable
        v-else
        class="dt"
        :columns="columns"
        :data="filtered"
        :bordered="false"
        size="small"
        :pagination="false"
        :scroll-x="1280"
        :row-key="(r: ModelPlugin) => r.id"
      >
        <template #empty>
          <NEmpty description="没有符合筛选条件的插件" size="small" />
        </template>
      </NDataTable>
    </PanelCard>

    <NDrawer v-model:show="detailShow" :width="560" placement="right" @update:show="(v: boolean) => { if (!v) closeDetail(); }">
      <NDrawerContent v-if="detail" :title="detail.name" closable>
        <div class="d-meta">
          <LightTag :tone="COMPAT_META[detail.compatibility].tone" :text="COMPAT_META[detail.compatibility].text" />
          <NTag size="small" :bordered="false" :type="STATUS_META[detail.installStatus].type">{{ STATUS_META[detail.installStatus].text }}</NTag>
          <span class="mono">{{ detail.id }}</span>
        </div>
        <p class="d-desc">{{ detail.desc }}</p>
        <div class="d-grid">
          <div><label>提供厂商</label><span>{{ detail.vendor }}</span></div>
          <div><label>能力分类</label><span>{{ detail.category }}</span></div>
          <div><label>当前版本</label><span class="num">{{ detail.version }}</span></div>
          <div><label>最新版本</label><span class="num">{{ detail.latestVersion }}</span></div>
          <div><label>平台要求</label><span>{{ detail.platformReq }}</span></div>
          <div><label>安装包大小</label><span class="num">{{ detail.sizeMb }} MB</span></div>
          <div><label>下载量</label><span class="num">{{ detail.downloads.toLocaleString() }} 次</span></div>
          <div><label>用户评分</label><span class="num">★ {{ detail.rating.toFixed(1) }}</span></div>
          <div><label>更新时间</label><span class="num">{{ detail.updatedAt }}</span></div>
          <div><label>安全资质</label><span>{{ detail.security }}</span></div>
        </div>
        <div class="d-block">
          <label>能力标签</label>
          <div class="pc-tags">
            <span v-for="t in detail.tags" :key="t" class="pc-tag">{{ t }}</span>
          </div>
        </div>
        <div class="d-foot">
          <NButton v-if="detail.installStatus === 'NOT_INSTALLED'" size="small" type="primary" @click="install(detail)">安装插件</NButton>
          <NButton v-else-if="detail.installStatus === 'UPDATE_AVAILABLE'" size="small" type="warning" @click="update(detail)">更新至 {{ detail.latestVersion }}</NButton>
          <NPopconfirm v-else @positive-click="uninstall(detail)">
            <template #trigger>
              <NButton size="small" type="error" secondary>卸载插件</NButton>
            </template>
            确认卸载插件「{{ detail.name }}」？
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="logShow" preset="card" title="插件操作留痕（当前演示会话）" style="width: 680px; max-width: 92vw">
      <div v-if="opLogs.length" class="log-list">
        <div v-for="(log, idx) in opLogs" :key="idx" class="log-item">
          <div class="log-head">
            <NTag size="tiny" :bordered="false" type="info">{{ log.action }}</NTag>
            <span class="log-time">{{ log.time }}</span>
            <span class="log-op">{{ log.operator }}</span>
          </div>
          <div class="log-target">{{ log.target }}</div>
          <div class="log-detail">{{ log.detail }}</div>
        </div>
      </div>
      <NEmpty v-else description="本次会话暂无插件安装 / 更新 / 卸载记录" size="small" />
    </NModal>
  </AuditPage>
</template>

<style scoped>
.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.stat-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.stat-v {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-v.good {
  color: rgb(var(--success-color));
}
.stat-v.warn {
  color: rgb(var(--warning-color));
}
.stat-s {
  font-size: 11px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.w-240 {
  width: 240px;
}
.w-140 {
  width: 140px;
}
.w-130 {
  width: 130px;
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
}
.plugin-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  min-width: 0;
}
.pc-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.pc-name {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 14px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  line-height: 1.4;
}
.pc-name:hover {
  color: var(--pv-primary);
}
.pc-vendor {
  font-size: 11px;
  color: var(--pv-muted);
}
.pc-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.pc-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.pc-tag {
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.pc-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 11px;
  color: var(--pv-muted);
}
.pc-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--pv-border-soft);
}
.pc-ops {
  display: flex;
  align-items: center;
  gap: 8px;
}
.empty-box {
  padding: 32px 0;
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
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.rating) {
  color: rgb(var(--warning-color));
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.d-desc {
  margin: 0 0 16px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
  margin-bottom: 16px;
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.d-grid span {
  font-size: 12px;
  color: var(--pv-text);
}
.d-block {
  margin-bottom: 16px;
}
.d-block label {
  display: block;
  margin-bottom: 8px;
  font-size: 11px;
  color: var(--pv-muted);
}
.d-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.log-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 60vh;
  overflow-y: auto;
}
.log-item {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.log-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
}
.log-time {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.log-op {
  margin-left: auto;
  font-size: 11px;
  color: var(--pv-muted);
}
.log-target {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.log-detail {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
</style>
