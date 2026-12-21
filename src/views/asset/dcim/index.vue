<script setup lang="ts">
// DCIM 外壳：一级域页签（URL ?tab= 同步，可刷新/直达/分享）+ 真实后台数据一次装载。
// 依赖：vue/vue-router、naive-ui、各业务域组件、use-dcim-data。
// 约束：无演示态；空库显示各域空态引导；写入后仅重载所属域，不整体刷新 18 个接口。
import { type Component, computed, onMounted, ref, watch } from 'vue';
import { type LocationQueryRaw, useRoute, useRouter } from 'vue-router';
import { NButton, NSpin, NTab, NTabs, useMessage } from 'naive-ui';
import DcimAlerts from './DcimAlerts.vue';
import DcimAssets from './DcimAssets.vue';
import DcimEnergy from './DcimEnergy.vue';
import DcimFloorplan from './DcimFloorplan.vue';
import DcimGateway from './DcimGateway.vue';
import DcimMonitor from './DcimMonitor.vue';
import DcimNetwork from './DcimNetwork.vue';
import DcimOps from './DcimOps.vue';
import DcimOverview from './DcimOverview.vue';
import DcimSecurity from './DcimSecurity.vue';
import DcimSpace from './DcimSpace.vue';
import DcimWorkorder from './DcimWorkorder.vue';
import { type DcimScope, dcimLoading, isDemoMode, loadAllDcim, reloadScope, sourceLabel } from './use-dcim-data';

defineOptions({ name: 'AssetDcim' });

type TabKey =
  | 'overview'
  | 'assets'
  | 'space'
  | 'floorplan'
  | 'room3d'
  | 'network'
  | 'monitor'
  | 'gateway'
  | 'alerts'
  | 'ops'
  | 'workorder'
  | 'energy'
  | 'security';

const TABS: { key: TabKey; label: string; scope: DcimScope | 'all' }[] = [
  { key: 'overview', label: '总览', scope: 'all' },
  { key: 'assets', label: '资产台账', scope: 'ledger' },
  { key: 'space', label: '机房空间', scope: 'space' },
  { key: 'floorplan', label: '机房图纸', scope: 'space' },
  { key: 'room3d', label: '3D 机房', scope: 'space' },
  { key: 'network', label: '网络与连接', scope: 'network' },
  { key: 'monitor', label: '动环监控', scope: 'monitor' },
  { key: 'gateway', label: '动环网关', scope: 'monitor' },
  { key: 'alerts', label: '告警中心', scope: 'monitor' },
  { key: 'ops', label: '运维流程', scope: 'ops' },
  { key: 'workorder', label: '运维工单', scope: 'ops' },
  { key: 'energy', label: '能效管理', scope: 'energy' },
  { key: 'security', label: '安全合规', scope: 'security' }
];

const COMPONENTS: Record<TabKey, Component> = {
  overview: DcimOverview,
  assets: DcimAssets,
  space: DcimSpace,
  floorplan: DcimFloorplan,
  room3d: DcimSpace,
  network: DcimNetwork,
  monitor: DcimMonitor,
  gateway: DcimGateway,
  alerts: DcimAlerts,
  ops: DcimOps,
  workorder: DcimWorkorder,
  energy: DcimEnergy,
  security: DcimSecurity
};

const route = useRoute();
const router = useRouter();
const message = useMessage();

function resolveTab(raw: unknown): TabKey {
  const value = typeof raw === 'string' ? raw : '';
  // 兼容旧直达链接 ?tab=space&view=room3d
  if (value === 'space' && route.query.view === 'room3d') return 'room3d';
  return TABS.some(t => t.key === value) ? (value as TabKey) : 'overview';
}

const activeTab = ref<TabKey>(resolveTab(route.query.tab));

/** 告警定位目标：来自 @go 对象载荷写入的 query，或直达 URL；消费后清空避免重复触发 */
const focusDevice = computed(() => {
  const raw = route.query.focus;
  return typeof raw === 'string' ? raw : '';
});
const focusRack = computed(() => {
  const raw = route.query.rack;
  return typeof raw === 'string' ? raw : '';
});

watch(
  () => route.query.tab,
  raw => {
    const tab = resolveTab(raw);
    if (tab !== activeTab.value) activeTab.value = tab;
  }
);

const currentComponent = computed(() => COMPONENTS[activeTab.value]);
const currentScope = computed(() => TABS.find(t => t.key === activeTab.value)?.scope ?? 'all');
const refreshing = ref(false);

interface GoPayload {
  tab: string;
  focus?: string;
  rack?: string;
  severity?: string;
}

/** 一级页签切换（兼容字符串 tab 与告警定位的带 focus 对象载荷） */
function switchTab(payload: string | GoPayload): void {
  const key = typeof payload === 'string' ? payload : payload.tab;
  if (!TABS.some(t => t.key === key)) return;
  const tab = key as TabKey;
  activeTab.value = tab;
  const query: LocationQueryRaw = { ...route.query, tab };
  if ((tab === 'room3d' || tab === 'floorplan') && typeof payload !== 'string' && (payload.focus || payload.rack)) {
    if (payload.focus) query.focus = payload.focus;
    if (payload.rack) query.rack = payload.rack;
    if (payload.severity) query.severity = payload.severity;
  } else {
    delete query.focus;
    delete query.rack;
    delete query.severity;
  }
  router.replace({ path: route.path, query });
}

/** 3D 已消费定位：清掉 focus/rack/severity query，避免刷新/回退重复触发 */
function onFocusConsumed(): void {
  if (!route.query.focus && !route.query.rack && !route.query.severity) return;
  const query = { ...route.query };
  delete query.focus;
  delete query.rack;
  delete query.severity;
  router.replace({ path: route.path, query });
}

async function refresh(): Promise<void> {
  refreshing.value = true;
  try {
    if (currentScope.value === 'all') await loadAllDcim();
    else await reloadScope(currentScope.value);
    message.success('数据已刷新');
  } finally {
    refreshing.value = false;
  }
}

onMounted(() => {
  loadAllDcim();
});
</script>

<template>
  <div class="dcim-page">
    <header class="dcim-head">
      <div class="dcim-head-main">
        <h1 class="dcim-title">数据中心（DCIM）</h1>
        <p class="dcim-sub">自用大型数据中心 · 资产 / 空间 / 连接 / 监控 / 告警 / 运维 / 能效一体化管理</p>
      </div>
      <div class="dcim-head-side">
        <span v-if="isDemoMode" class="dcim-source-badge is-demo" :title="`当前数据源：${sourceLabel}（非真实采集）`">
          演示模拟 · 非真实采集
        </span>
        <span v-else class="dcim-source-badge is-real" :title="`当前数据源：${sourceLabel}`">真实数据</span>
        <NButton size="small" :loading="refreshing" @click="refresh">刷新</NButton>
      </div>
    </header>

    <div class="dcim-tabs">
      <NTabs :value="activeTab" type="line" size="small" @update:value="v => switchTab(String(v))">
        <NTab v-for="tab in TABS" :key="tab.key" :name="tab.key">{{ tab.label }}</NTab>
      </NTabs>
    </div>

    <NSpin :show="dcimLoading && !refreshing">
      <section class="dcim-body">
        <component
          :is="currentComponent"
          :key="activeTab"
          v-bind="
            activeTab === 'room3d'
              ? { 'initial-view': 'room3d', 'focus-device': focusDevice, 'focus-rack': focusRack }
              : activeTab === 'floorplan'
                ? { 'focus-item': focusDevice }
                : {}
          "
          @go="switchTab"
          @focus-consumed="onFocusConsumed"
        />
      </section>
    </NSpin>
  </div>
</template>

<style scoped>
.dcim-page {
  display: flex;
  flex-direction: column;
  min-width: 0;
  color: var(--text-1);
}

.dcim-head {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 20px;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 4px;
}

.dcim-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--text-1);
}

.dcim-sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-3);
}

.dcim-head-side {
  display: flex;
  gap: 10px;
  align-items: center;
}

.dcim-source-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  font-size: 11px;
  line-height: 1.6;
  letter-spacing: 0.02em;
  white-space: nowrap;
  border-radius: 4px;
}

.dcim-source-badge.is-demo {
  color: rgb(var(--warning-color));
  background: color-mix(in srgb, rgb(var(--warning-color)) 12%, transparent);
  border: 1px solid color-mix(in srgb, rgb(var(--warning-color)) 35%, transparent);
}

.dcim-source-badge.is-real {
  color: rgb(var(--success-color));
  background: color-mix(in srgb, rgb(var(--success-color)) 10%, transparent);
  border: 1px solid color-mix(in srgb, rgb(var(--success-color)) 30%, transparent);
}

.dcim-tabs {
  margin-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}

.dcim-body {
  min-width: 0;
  padding-bottom: 24px;
}
</style>
