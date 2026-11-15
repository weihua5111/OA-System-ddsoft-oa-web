<script setup lang="ts">
/**
 * 指标在线动态监测 — 模块工具条
 * 依赖：../store、../data/service
 * 被依赖：ImPage.vue（模块每个页面顶部）
 * 约束：主题切换与用户信息由宿主布局提供，本工具条不自建外壳。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { SelectOption } from 'naive-ui';
import ImDsDrawer from '@/views/indicator/components/ImDsDrawer.vue';
import { DS } from '../data/service';
import type { DsMode } from '../data/service';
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

const dsLabel = computed(() => {
  if (store.dsMode === 'demo') return '演示数据';
  return store.fallback ? '接口降级' : '接口数据';
});

const dsType = computed<'default' | 'success' | 'warning'>(() => {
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

function quickSwitch() {
  const next: DsMode = store.dsMode === 'demo' ? 'api' : 'demo';
  store.setDsMode(next);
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

    <NTag :type="dsType" size="small" round class="im-toolbar__ds" @click="showDs = true">
      {{ dsLabel }}
    </NTag>
    <NTooltip>
      <template #trigger>
        <NButton size="tiny" quaternary @click="quickSwitch">切换数据源</NButton>
      </template>
      在演示数据与后台接口之间一键切换
    </NTooltip>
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

/* 20261115-chenweihua：数据源标签高度对齐同排 small 尺寸的搜索框 / 下拉（28px），
   双类选择器保证压过 Naive 的 .n-tag 单类规则 */
.im-toolbar .im-toolbar__ds {
  height: 28px;
  cursor: pointer;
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
