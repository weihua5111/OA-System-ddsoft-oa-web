<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 服务广场 /reservation：门户主视觉（Hero）+ 快捷入口 + 场景分类 + 搜索 + 服务卡片墙。
 *
 * 20261228-chenweihua 重做：此前只是纯文字卡片列表、门户配置（heroTitle/heroSubtitle/
 * noticeText/quickEntries）完全没用上；现在按「五形态门户」展示，当前门户对应的服务排在最前，
 * 切换顶栏门户后主视觉与排序即时变化。
 *
 * 依赖：fetchServiceCatalog、usePortalConfig/usePortalText、ServiceCard/RsvEmpty/RsvIcon
 */
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInput, NSkeleton, type InputInst } from 'naive-ui';
import { fetchServiceCatalog } from '@/service/api/reservation';
import { usePortalConfig, usePortalText } from '@/hooks/reservation';
import ServiceCard from './components/ServiceCard.vue';
import RsvEmpty from './components/RsvEmpty.vue';
import RsvIcon from './components/RsvIcon.vue';
import { BIZ_FORM_LIST, sceneLabel } from './shared/meta';

const router = useRouter();
const { t } = usePortalText();
const { config, bizForm, siteName } = usePortalConfig();

const keyword = ref('');
const sceneId = ref('');
const services = ref<Api.Reservation.ServiceCatalogItem[]>([]);
const loading = ref(true);
const loadFailed = ref(false);

const heroTitle = computed(() => config.value?.heroTitle || siteName.value || '预约服务');

/** 快捷入口：优先门户配置，缺省回落到我的预约 / 报名 / 帮助 */
const quickEntries = computed(() => {
  const list = config.value?.quickEntries ?? [];
  if (list.length) return list;
  return [
    { title: '我的预约', icon: 'list', route: '/reservation/my' },
    { title: '活动报名', icon: 'ticket', route: '/reservation/registration' },
    { title: '帮助中心', icon: 'book', route: '/reservation/knowledge' }
  ];
});

/** 场景分类：从返回的服务按 sceneId 去重聚合（后端不单独给分类接口），名称缺失时用内置中文名兜底 */
const sceneTabs = computed(() => {
  const map = new Map<string, { id: string; name: string; count: number }>();
  for (const s of services.value) {
    // 20261228-chenweihua：缺场景归属的服务不参与分类聚合
    if (s.sceneId) {
      const hit = map.get(s.sceneId);
      if (hit) hit.count += 1;
      else map.set(s.sceneId, { id: s.sceneId, name: s.sceneName || sceneLabel(s.sceneId), count: 1 });
    }
  }
  return [...map.values()];
});

/** 当前门户形态的服务排前面，其余按原顺序；筛选后仍保持该排序 */
const sortedServices = computed(() => {
  const cur = bizForm.value;
  return [...services.value].sort((a, b) => Number(b.bizForm === cur) - Number(a.bizForm === cur));
});

// 关键字与目录接口搜索口径对齐（名称 + 摘要 + 说明 + 场景名），场景与关键字为 AND 关系
const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return sortedServices.value.filter(s => {
    if (sceneId.value && s.sceneId !== sceneId.value) return false;
    if (!kw) return true;
    return [s.name, s.summary, s.description, s.sceneName].some(v =>
      String(v ?? '')
        .toLowerCase()
        .includes(kw)
    );
  });
});

const hasFilter = computed(() => Boolean(keyword.value.trim() || sceneId.value));

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const res = await fetchServiceCatalog({ pageNum: 1, pageSize: 50 });
    services.value = res.data?.rows ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[reservation] load failed:', e);
    services.value = [];
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function openDetail(id: string) {
  router.push(`/reservation/detail?serviceId=${id}`);
}

function goBook(id: string) {
  router.push({ path: '/reservation/book', query: { serviceId: id } });
}

function goQuick(route: string) {
  if (!route) return;
  router.push(route).catch(() => undefined);
}

/** 门户快捷入口图标名 → RSV_ICONS 中的可用名称 */
function quickIcon(name: string): string {
  const alias: Record<string, string> = {
    calendar: 'calplus',
    list: 'list',
    plus: 'plus',
    ticket: 'ticket',
    book: 'book',
    user: 'user'
  };
  return alias[name] ?? name ?? 'grid';
}

function clearFilter() {
  keyword.value = '';
  sceneId.value = '';
}

// 20261228-chenweihua：搜索框默认收起为图标按钮，悬浮或点击展开
const searchOpen = ref(false);
const searchFocused = ref(false);
const searchInput = ref<InputInst | null>(null);

/** 点击搜索按钮：展开并聚焦输入框 */
function openSearch() {
  searchOpen.value = true;
  nextTick(() => searchInput.value?.focus());
}

/** 鼠标移出搜索区：无关键字且未聚焦时收起 */
function onSearchLeave() {
  if (!keyword.value && !searchFocused.value) searchOpen.value = false;
}

/** 输入框聚焦：保持展开 */
function onSearchFocus() {
  searchFocused.value = true;
  searchOpen.value = true;
}

/** 输入框失焦：无关键字时收起 */
function onSearchBlur() {
  searchFocused.value = false;
  if (!keyword.value) searchOpen.value = false;
}
</script>

<template>
  <div class="rsv-page rsv-plaza">
    <!-- 门户主视觉 -->
    <section class="plaza-hero">
      <!-- 20261228-chenweihua：标题、快捷入口、统计同一行展示 -->
      <div class="plaza-hero__content">
        <h1 class="plaza-hero__title">{{ heroTitle }}</h1>

        <div class="plaza-hero__actions">
          <button
            v-for="entry in quickEntries"
            :key="entry.route + entry.title"
            type="button"
            class="plaza-hero__quick"
            @click="goQuick(entry.route)"
          >
            <RsvIcon :name="quickIcon(entry.icon)" :size="15" />
            {{ entry.title }}
          </button>
        </div>

        <div class="plaza-hero__stats">
          <span>
            <strong>{{ services.length }}</strong>
            项在架服务
          </span>
          <i aria-hidden="true" />
          <span>
            <strong>{{ sceneTabs.length }}</strong>
            个业务场景
          </span>
          <i aria-hidden="true" />
          <span>
            <strong>{{ BIZ_FORM_LIST.length }}</strong>
            种业务形态
          </span>
        </div>
      </div>
      <div class="plaza-hero__decoy" aria-hidden="true">
        <RsvIcon name="calplus" :size="120" :stroke-width="1.1" />
      </div>
    </section>

    <!-- 筛选工具条 -->
    <section class="rsv-panel plaza-filter">
      <div class="plaza-filter__chips">
        <button type="button" class="scene-chip" :class="{ active: !sceneId }" @click="sceneId = ''">
          全部
          <em>{{ services.length }}</em>
        </button>
        <button
          v-for="c in sceneTabs"
          :key="c.id"
          type="button"
          class="scene-chip"
          :class="{ active: sceneId === c.id }"
          @click="sceneId = c.id"
        >
          {{ c.name }}
          <em>{{ c.count }}</em>
        </button>
      </div>

      <!-- 20261228-chenweihua：搜索收拢为图标按钮，悬浮或点击展开，替代原刷新按钮 -->
      <div class="rsv-toolbar plaza-filter__toolbar">
        <div
          class="plaza-search"
          :class="{ 'is-open': searchOpen }"
          @mouseenter="searchOpen = true"
          @mouseleave="onSearchLeave"
        >
          <NInput
            ref="searchInput"
            :value="keyword"
            clearable
            size="large"
            class="plaza-search__input"
            placeholder="搜索服务名称、简介或场景，例如：会议室、报修、体检"
            @update:value="(v: string) => (keyword = v)"
            @focus="onSearchFocus"
            @blur="onSearchBlur"
          >
            <template #prefix>
              <RsvIcon name="search" :size="16" />
            </template>
          </NInput>
          <button type="button" class="plaza-search__trigger" aria-label="搜索服务" @click="openSearch">
            <RsvIcon name="search" :size="16" />
          </button>
        </div>
      </div>
    </section>

    <!-- 服务卡片墙 -->
    <section v-if="loading && !services.length" class="rsv-grid" aria-busy="true">
      <div v-for="n in 6" :key="n" class="rsv-panel plaza-sk">
        <NSkeleton circle :width="42" :height="42" />
        <NSkeleton text width="62%" :height="18" />
        <NSkeleton text :repeat="2" />
        <NSkeleton text width="40%" />
      </div>
    </section>

    <section v-else-if="loadFailed && !services.length" class="rsv-panel">
      <RsvEmpty icon="warn" title="服务列表加载失败" description="请检查网络或稍后重试，已加载的数据不会受影响">
        <NButton type="primary" @click="load">重新加载</NButton>
      </RsvEmpty>
    </section>

    <section v-else-if="filtered.length" class="rsv-grid">
      <ServiceCard
        v-for="s in filtered"
        :key="s.id"
        :service="s"
        :current="s.bizForm === bizForm"
        @open="openDetail"
        @book="goBook"
      />
    </section>

    <section v-else class="rsv-panel">
      <RsvEmpty
        icon="search"
        :title="hasFilter ? '没有找到匹配的服务' : '暂无可预约服务'"
        :description="
          hasFilter ? '换个关键词或切换场景分类试试，也可以清空筛选查看全部服务。' : '运营人员上架服务后会显示在这里。'
        "
      >
        <NButton v-if="hasFilter" type="primary" secondary @click="clearFilter">清空筛选条件</NButton>
        <NButton v-else type="primary" @click="load">{{ t('action', 'confirm') }}</NButton>
      </RsvEmpty>
    </section>
  </div>
</template>

<style scoped>
.plaza-hero {
  position: relative;
  overflow: hidden;
  padding: 16px 28px;
  border-radius: calc(var(--pv-radius) + 8px);
  color: var(--pv-on-primary);
  background: linear-gradient(
    118deg,
    var(--rsv-primary, var(--pv-primary)) 0%,
    color-mix(in srgb, var(--rsv-primary, var(--pv-primary)) 72%, var(--rsv-accent, var(--pv-info))) 100%
  );
  box-shadow: var(--pv-shadow-md);
}
.plaza-hero::before,
.plaza-hero::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  background: radial-gradient(circle, rgb(255 255 255 / 0.18), transparent 68%);
  pointer-events: none;
}
.plaza-hero::before {
  width: 300px;
  height: 300px;
  top: -140px;
  right: 8%;
}
.plaza-hero::after {
  width: 220px;
  height: 220px;
  bottom: -150px;
  right: 32%;
}
/* 20261228-chenweihua：标题、快捷入口与统计同处一行，统计靠右对齐 */
.plaza-hero__content {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 16px;
}
.plaza-hero__title {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 0.01em;
}
.plaza-hero__actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 8px;
}
.plaza-hero__quick {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border: 1px solid rgb(255 255 255 / 0.28);
  border-radius: 999px;
  background: rgb(255 255 255 / 0.14);
  color: var(--pv-on-primary);
  font-size: 12.5px;
  cursor: pointer;
  transition:
    background 0.16s ease,
    transform 0.16s ease;
}
.plaza-hero__quick:hover {
  background: rgb(255 255 255 / 0.26);
  transform: translateY(-1px);
}
.plaza-hero__stats {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-left: auto;
  font-size: 12px;
  color: rgb(255 255 255 / 0.82);
}
.plaza-hero__stats strong {
  margin-right: 3px;
  font-size: 17px;
  color: var(--pv-on-primary);
  font-variant-numeric: tabular-nums;
}
.plaza-hero__stats i {
  width: 1px;
  height: 14px;
  background: rgb(255 255 255 / 0.28);
}
.plaza-hero__decoy {
  position: absolute;
  right: 36px;
  bottom: -22px;
  color: rgb(255 255 255 / 0.16);
  transform: rotate(-8deg);
  pointer-events: none;
}
/* 20261228-chenweihua：场景分类与搜索工具条同一行，分类居左、工具条居右 */
.plaza-filter {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
}
.plaza-filter__chips {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.plaza-filter__toolbar {
  flex: none;
  flex-wrap: nowrap;
}
/* 20261228-chenweihua：收起时仅显示搜索图标按钮，展开后显示输入框 */
.plaza-search {
  position: relative;
  width: 36px;
  height: 38px;
  transition: width 0.2s ease;
}
.plaza-search.is-open {
  width: 240px;
}
.plaza-search__input {
  width: 100%;
  transition: opacity 0.16s ease;
}
.plaza-search:not(.is-open) .plaza-search__input {
  opacity: 0;
  pointer-events: none;
}
.plaza-search__trigger {
  position: absolute;
  inset: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid var(--pv-border);
  border-radius: 6px;
  background: var(--pv-surface);
  color: var(--pv-text-2);
  cursor: pointer;
  transition:
    opacity 0.16s ease,
    color 0.15s ease,
    border-color 0.15s ease;
}
.plaza-search__trigger:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.plaza-search.is-open .plaza-search__trigger {
  opacity: 0;
  pointer-events: none;
}
.scene-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border: 1px solid var(--pv-border);
  border-radius: 999px;
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.scene-chip em {
  font-style: normal;
  font-size: 11px;
  opacity: 0.72;
  font-variant-numeric: tabular-nums;
}
.scene-chip:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.scene-chip.active {
  border-color: transparent;
  color: var(--pv-on-primary);
  background: var(--pv-primary);
}
.plaza-sk {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
}
@media (max-width: 720px) {
  .plaza-hero {
    padding: 20px 18px;
  }
  .plaza-hero__content {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }
  .plaza-hero__stats {
    margin-left: 0;
  }
  .plaza-hero__title {
    font-size: 21px;
  }
  .plaza-hero__decoy {
    display: none;
  }
  .plaza-filter {
    flex-direction: column;
    align-items: stretch;
  }
  .plaza-filter__toolbar {
    flex-wrap: wrap;
  }
  .plaza-search.is-open {
    width: 240px;
    max-width: 100%;
  }
}
</style>
