<script setup lang="ts">
/**
 * 指标在线动态监测 — 首页关键指标
 * 依赖：../../constants、../../store、ImIndicatorCard
 * 被依赖：home.vue
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { SelectOption } from 'naive-ui';
import type { IndicatorRow, LampKey } from '@/types/api/indicator';
import ImIndicatorCard from '@/views/indicator/components/ImIndicatorCard.vue';
import { DOMAINS } from '../../constants';
import { useIndicatorStore } from '../../store';

const props = defineProps<{ indicators: IndicatorRow[]; worst: Record<string, LampKey> }>();

const router = useRouter();
const store = useIndicatorStore();

const tab = ref('fav');
const sort = ref('default');
const filterLevel = ref<string | null>(null);
const filterSource = ref<string | null>(null);

const tabs = computed(() => [{ key: 'fav', label: '我的关注' }, ...DOMAINS.map(d => ({ key: d, label: d }))]);

const sortOptions: SelectOption[] = [
  { label: '排序：默认', value: 'default' },
  { label: '监控状态', value: 'level' },
  { label: '数据来源', value: 'source' },
  { label: '名称', value: 'name' },
  { label: '同比', value: 'yoy' }
];

const levelOptions: SelectOption[] = [
  { label: '监测中', value: '监测中' },
  { label: '未纳入监测', value: '未纳入监测' }
];

const sourceOptions: SelectOption[] = ['接口直采', '人工填报', '动态获取', '数据采集'].map(s => ({
  label: s,
  value: s
}));

const LEVEL_ORDER: Record<LampKey, number> = { warn: 0, watch: 1, normal: 2, good: 3, none: 4 };

const list = computed(() => {
  const rows = props.indicators.filter(i => {
    if (tab.value === 'fav') {
      if (!store.isFavorite(i.id)) return false;
    } else if (i.domain !== tab.value) {
      return false;
    }
    if (filterLevel.value && i.monitorStatus !== filterLevel.value) return false;
    if (filterSource.value && i.source !== filterSource.value) return false;
    return true;
  });
  const sorted = [...rows];
  if (sort.value === 'level') {
    sorted.sort((a, b) => LEVEL_ORDER[props.worst[a.id] ?? 'none'] - LEVEL_ORDER[props.worst[b.id] ?? 'none']);
  } else if (sort.value === 'source') {
    sorted.sort((a, b) => a.source.localeCompare(b.source, 'zh'));
  } else if (sort.value === 'name') {
    sorted.sort((a, b) => a.name.localeCompare(b.name, 'zh'));
  } else if (sort.value === 'yoy') {
    sorted.sort((a, b) => b.derive.yoy - a.derive.yoy);
  }
  return sorted;
});

const emptyText = computed(() =>
  tab.value === 'fav' ? '暂无关注指标，点击指标卡右上角 ☆ 添加关注' : '该分类下暂无指标'
);

function setTab(value: string | number) {
  tab.value = String(value);
}

function setSort(value: string) {
  sort.value = value;
}

function setFilterLevel(value: string | null) {
  filterLevel.value = value;
}

function setFilterSource(value: string | null) {
  filterSource.value = value;
}

function openDetail(id: string) {
  router.push(`/indicator/detail/${id}`);
}

function goMonitor() {
  router.push('/indicator/monitor');
}
</script>

<template>
  <NCard size="small" :bordered="false" class="im-key">
    <!-- 20261115-chenweihua：页签从内容区提到卡片头部，和「关键指标」标题同一行，减少纵向占用 -->
    <template #header>
      <div class="im-key__head">
        <span class="im-key__title">关键指标</span>
        <NTabs :value="tab" type="line" size="small" class="im-key__tabs" @update:value="setTab">
          <!-- 只借用页签条，内容在下方单独渲染；20261115-chenweihua：标签文字必须走 #tab 插槽，仅传 :tab 会渲染成空白 -->
          <NTabPane v-for="t in tabs" :key="t.key" :name="t.key">
            <template #tab>{{ t.label }}</template>
          </NTabPane>
        </NTabs>
      </div>
    </template>
    <!-- 20261115-chenweihua：筛选条从内容区移到标题行，排在「指标监测列表」按钮左侧，二者同高 -->
    <template #header-extra>
      <div class="im-key__actions">
        <div class="im-key__toolbar">
          <NSelect :value="sort" :options="sortOptions" size="small" class="im-key__select" @update:value="setSort" />
          <NSelect
            :value="filterLevel"
            :options="levelOptions"
            size="small"
            placeholder="监控状态：全部"
            clearable
            class="im-key__select"
            @update:value="setFilterLevel"
          />
          <NSelect
            :value="filterSource"
            :options="sourceOptions"
            size="small"
            placeholder="数据来源：全部"
            clearable
            class="im-key__select"
            @update:value="setFilterSource"
          />
        </div>
        <!-- size=small 与 NSelect 同为 28px 高，保证按钮与筛选条等高 -->
        <NButton size="small" @click="goMonitor">指标监测列表 →</NButton>
      </div>
    </template>

    <div class="im-key__grid">
      <ImIndicatorCard
        v-for="row in list"
        :key="row.id"
        :row="row"
        :level="worst[row.id] ?? 'none'"
        @open="openDetail"
      />
    </div>
    <NEmpty v-if="!list.length" :description="emptyText" class="im-key__empty" />
  </NCard>
</template>

<style scoped>
.im-key__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 16px;
  width: 100%;
}

.im-key__title {
  flex: none;
}

.im-key__tabs {
  flex: 1 1 auto;
  min-width: 0;
}

/* 20261115-chenweihua：非 animated 时页签面板是 .n-tabs 的直接子节点（.n-tab-pane，带 8px 上内边距），
   只隐藏 .n-tabs-pane-wrapper 无效，空面板会把页签文字顶高，这里直接隐藏面板本身 */
.im-key__tabs :deep(.n-tab-pane) {
  display: none;
}

/* 20261115-chenweihua：标题行右侧的筛选条 + 跳转按钮，同一行排列、垂直居中 */
.im-key__actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}

/* 按钮与筛选条是固定宽度，禁止被「标题 + 页签」挤压变形 */
.im-key :deep(.n-card-header__extra) {
  flex: none;
}

.im-key__toolbar {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.im-key__select {
  width: 140px;
}

.im-key__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 10px;
}

.im-key__empty {
  min-height: 180px;
  justify-content: center;
}
</style>
