<script setup lang="ts">
/**
 * 指标在线动态监测 — 模块工具条
 * 依赖：../store、../data/service
 * 被依赖：ImTopbar.vue（20261119 起上移到外壳通用顶栏，全模块一份）
 * 约束：主题切换与用户信息由外壳顶栏提供，本工具条不自建外壳。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { SelectOption } from 'naive-ui';
import ImDsDrawer from '@/views/indicator/components/ImDsDrawer.vue';
import { DS } from '../data/service';
import { useIndicatorStore } from '../store';

const router = useRouter();
const store = useIndicatorStore();

const search = ref('');
const showDs = ref(false);
const candidates = ref<{ id: string; name: string; code: string; dept: string }[]>([]);

const unitOptions = computed<SelectOption[]>(() => {
  const root = store.orgs[0];
  const secondary = root?.children ?? [];
  return [{ label: '集团总部', value: 'HQ' }, ...secondary.map(o => ({ label: o.name, value: o.id }))];
});

const searchOptions = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return [];
  return candidates.value
    .filter(
      i => i.name.toLowerCase().includes(q) || i.code.toLowerCase().includes(q) || i.dept.toLowerCase().includes(q)
    )
    .slice(0, 8)
    .map(i => ({ label: `${i.name}（${i.code} · ${i.dept}）`, value: i.id }));
});

// 20261115-chenweihua：演示开关对齐 partner PvPartnerTopbar 的「演示数据」开关——开＝演示数据、关＝后台接口。
// 默认开＝演示态（与 partner 一致）；拨关即切后台接口。环境标签沿用「DEV 演示 / 后台模式」，另保留「接口降级」提示。
const demoOn = computed(() => store.dsMode === 'demo');

const envLabel = computed(() => {
  if (store.dsMode === 'demo') return 'DEV 演示';
  return store.fallback ? '接口降级' : '后台模式';
});

const envType = computed<'default' | 'success' | 'warning'>(() => {
  if (store.dsMode === 'demo') return 'default';
  return store.fallback ? 'warning' : 'success';
});

/**
 * 搜索候选：按需加载。
 * 工具条在每个页面都渲染，若在 onMounted 拉全量指标表，等于每次切页都把整库拖回来。
 * 改成「用户聚焦搜索框时才拉一次」，并限制条数。
 */
async function loadCandidates() {
  if (candidates.value.length) return;
  if (!store.orgs.length) await store.loadOrgs();
  const page = await DS.get('indicators', { page: 1, pageSize: 200 });
  candidates.value = page.list
    .filter(i => i.status === '启用')
    .map(i => ({ id: i.id, name: i.name, code: i.code, dept: i.dept }));
}

function onSearchFocus() {
  loadCandidates().catch(() => undefined);
}

function onUnitChange(value: string) {
  store.setUnit(value);
}

// 本仓 ESLint 禁 v-model:xxx，控件一律显式 setter
function setSearch(value: string) {
  search.value = value;
}

function setShowDs(value: boolean) {
  showDs.value = value;
}

function onSearchSelect(value: string | number) {
  search.value = '';
  router.push(`/indicator/detail/${value}`);
}

function onSearchEnter() {
  const q = search.value.trim();
  search.value = '';
  store.setKeyword(q);
  router.push('/indicator/monitor');
}

// 本仓 ESLint 禁 v-model:xxx，开关一律显式 setter
function onDemoToggle(on: boolean) {
  store.setDsMode(on ? 'demo' : 'api');
}

function refresh() {
  store.bump();
}
</script>

<template>
  <div class="im-toolbar">
    <NAutoComplete
      :value="search"
      class="im-toolbar__search"
      size="small"
      :options="searchOptions"
      placeholder="搜索指标名称 / 编码"
      clearable
      @update:value="setSearch"
      @focus="onSearchFocus"
      @select="onSearchSelect"
      @keydown.enter="onSearchEnter"
    />

    <!--
      20261115-chenweihua：数据源一键切换开关，对齐 partner 右上角「演示数据」开关（PvPartnerTopbar）。
      开＝演示数据、关＝后台接口；默认开＝演示态（与 partner 一致），拨关即切后台接口。
    -->
    <div class="im-toolbar__dswrap" :title="demoOn ? '当前使用静态演示数据，关闭后切换为后台接口' : '当前使用后台接口'">
      <span class="im-toolbar__dslabel">演示数据</span>
      <NSwitch :value="demoOn" size="small" @update:value="onDemoToggle" />
    </div>
    <NTag :type="envType" size="small" round class="im-toolbar__env">{{ envLabel }}</NTag>
    <NButton size="tiny" quaternary @click="showDs = true">数据源设置</NButton>

    <div class="im-toolbar__unit">
      <span class="im-toolbar__label">视角</span>
      <NSelect
        :value="store.unitId"
        :options="unitOptions"
        size="small"
        class="im-toolbar__select"
        @update:value="onUnitChange"
      />
    </div>

    <span class="im-toolbar__time">{{ store.refreshAt }}</span>
    <NButton size="tiny" quaternary @click="refresh">刷新</NButton>

    <ImDsDrawer :show="showDs" @update:show="setShowDs" />
  </div>
</template>

<style scoped>
.im-toolbar {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.im-toolbar__search {
  width: 240px;
}

/* 20261115-chenweihua：演示开关外框对齐 partner PvPartnerTopbar 的 .demo-switch（描边胶囊），
   高度对齐同排 small 控件（28px）；配色走宿主主题令牌，不引 partner 的 --pv-*。 */
.im-toolbar__dswrap {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 7px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid rgb(var(--base-text-color) / 0.15);
  border-radius: 14px;
}

.im-toolbar__dslabel {
  font-size: 12px;
  font-weight: 600;
  color: rgb(var(--base-text-color) / 0.75);
}

/* 环境标签高度对齐同排 small 控件（28px），双类选择器压过 Naive 的 .n-tag 单类规则 */
.im-toolbar .im-toolbar__env {
  height: 28px;
}

.im-toolbar__unit {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
}

.im-toolbar__label {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.65);
}

.im-toolbar__select {
  width: 150px;
}

.im-toolbar__time {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.5);
}
</style>
