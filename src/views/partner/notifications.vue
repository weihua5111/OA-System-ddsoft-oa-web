<script setup lang="ts">
// 20261115-chenweihua：通知与消息中心页（§12.2 D 域）。
// 依赖：demo/notify（消息、到期提醒聚合、订阅规则）。被依赖：侧边栏入口 /partner/notifications。
// 约束：写操作走数据层动作函数；比率由数据层返回 0–1，页面 ×100。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { type DataTableColumns, NButton, NTag } from 'naive-ui';
import {
  type ExpiryItem,
  type Message,
  type MessageCategory,
  type SubscriptionRule,
  expiryItems,
  markAllRead,
  markRead,
  messageCategoryLabel,
  messageCategoryTagType,
  messageLevelLabel,
  messageLevelTagType,
  messagesOf,
  notifyMetrics,
  partnerName,
  subscriptionList,
  subscriptionScopeLabel,
  toggleSubscription
} from './demo/notify';
import PvPage from './components/PvPage.vue';
import PvHelpTip from './components/PvHelpTip.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PartnerNotifications' });

const keyword = ref('');
const categoryFilter = ref<MessageCategory | null>(null);
const onlyUnread = ref(false);

const categoryOptions = (Object.keys(messageCategoryLabel) as MessageCategory[]).map(k => ({
  label: messageCategoryLabel[k],
  value: k
}));
const filterDefs = [{ key: 'category', label: '消息分类', options: categoryOptions }];
const filterValues = computed(() => ({ category: categoryFilter.value }));
function onFilterChange(key: string, value: string | null): void {
  if (key === 'category') categoryFilter.value = value as MessageCategory | null;
}
function resetAll(): void {
  keyword.value = '';
  categoryFilter.value = null;
  onlyUnread.value = false;
}

const metrics = computed(() => notifyMetrics());
const rows = computed(() =>
  messagesOf({ category: categoryFilter.value, keyword: keyword.value, onlyUnread: onlyUnread.value })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => rows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};
const expiries = computed(() => expiryItems());
const rules = computed(() => subscriptionList());

const statCards = computed(() => [
  {
    key: 'all',
    label: '全部消息',
    value: metrics.value.total,
    icon: 'mdi:message-text-outline',
    tone: 'primary' as const
  },
  {
    key: 'unread',
    label: '未读',
    value: metrics.value.unread,
    icon: 'mdi:message-badge-outline',
    tone: 'warning' as const
  },
  {
    key: 'urgent',
    label: '紧急未读',
    value: metrics.value.urgent,
    icon: 'mdi:alert-octagon-outline',
    tone: 'danger' as const
  },
  {
    key: 'expiry',
    label: '到期提醒',
    value: metrics.value.expiryAlerts,
    icon: 'mdi:calendar-clock-outline',
    tone: 'warning' as const
  },
  {
    key: 'expired',
    label: '已过期项',
    value: metrics.value.expired,
    icon: 'mdi:calendar-remove-outline',
    tone: 'danger' as const
  },
  {
    key: 'rate',
    label: '已读率',
    value: `${(metrics.value.readRate * 100).toFixed(0)}%`,
    icon: 'mdi:email-open-outline',
    tone: 'success' as const
  }
]);

function clickStat(key: string): void {
  if (key === 'unread') {
    onlyUnread.value = true;
    categoryFilter.value = null;
    return;
  }
  if (key === 'all') {
    onlyUnread.value = false;
    categoryFilter.value = null;
  }
}

/** 到期项的紧急度：已过期 / 30 天内 / 其他 */
function expiryClass(e: ExpiryItem): string {
  if (e.daysLeft < 0) return 'ex-expired';
  if (e.daysLeft <= 30) return 'ex-soon';
  return 'ex-normal';
}
function expiryText(e: ExpiryItem): string {
  if (e.daysLeft < 0) return `已过期 ${Math.abs(e.daysLeft)} 天`;
  return `剩 ${e.daysLeft} 天`;
}

const columns: DataTableColumns<Message> = [
  {
    title: '标题',
    key: 'title',
    minWidth: 220,
    render: m => h('span', { class: m.read ? 'msg-title' : 'msg-title unread' }, m.title)
  },
  {
    title: '分类',
    key: 'category',
    width: 100,
    render: m =>
      h(
        NTag,
        { size: 'small', type: messageCategoryTagType[m.category], bordered: false },
        () => messageCategoryLabel[m.category]
      )
  },
  {
    title: '级别',
    key: 'level',
    width: 90,
    render: m =>
      h(NTag, { size: 'small', type: messageLevelTagType[m.level], bordered: false }, () => messageLevelLabel[m.level])
  },
  {
    title: '伙伴',
    key: 'partnerId',
    width: 110,
    render: m => h('span', { class: 'cell-name' }, partnerName(m.partnerId))
  },
  { title: '时间', key: 'createdAt', width: 110 },
  {
    title: '状态',
    key: 'read',
    width: 80,
    render: m => h('span', { class: m.read ? 'cell-muted' : 'cell-unread' }, m.read ? '已读' : '未读')
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render: m =>
      h('div', { class: 'row-actions' }, [
        h(NButton, { size: 'tiny', type: m.read ? 'default' : 'primary', onClick: () => markRead(m.id) }, () =>
          m.read ? '查看' : '标为已读'
        ),
        m.route
          ? h(
              'a',
              {
                class: 'link-name',
                href: m.route,
                onClick: (e: MouseEvent) => {
                  e.preventDefault();
                  markRead(m.id);
                  window.location.hash = m.route!;
                }
              },
              '前往处理'
            )
          : null
      ])
  }
];

/** 订阅规则表格列 */
const ruleColumns: DataTableColumns<SubscriptionRule> = [
  { title: '提醒类型', key: 'scope', width: 120, render: r => subscriptionScopeLabel[r.scope] },
  { title: '提前天数', key: 'aheadDays', width: 100, render: r => `${r.aheadDays} 天` },
  { title: '接收人', key: 'receiver', width: 140 },
  {
    title: '状态',
    key: 'enabled',
    width: 90,
    render: r =>
      h(NTag, { size: 'small', type: r.enabled ? 'success' : 'default', bordered: false }, () =>
        r.enabled ? '已开启' : '已关闭'
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: r =>
      h(NButton, { size: 'tiny', onClick: () => toggleSubscription(r.id) }, () => (r.enabled ? '关闭' : '开启'))
  }
];
</script>

<template>
  <PvPage
    title="通知与消息中心"
    desc="站内信 · 订阅规则 · 到期提醒（证书/资质/合同/复审）· 已读状态。到期提醒从既有业务域聚合，订阅规则决定是否提醒。"
  >
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索标题 / 内容 / 伙伴"
        :filters="filterDefs"
        :values="filterValues"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilterChange"
        @reset="resetAll"
      >
        <template #actions>
          <div class="bar-actions">
            <NCheckbox :checked="onlyUnread" @update:checked="(v: boolean) => (onlyUnread = v)">仅看未读</NCheckbox>
            <NButton size="tiny" @click="markAllRead">全部标为已读</NButton>
          </div>
        </template>
      </PvSearchBar>
    </template>
    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="c.key === 'unread' ? onlyUnread : false"
          @click="clickStat(c.key)"
        />
      </NGi>
    </NGrid>

    <section class="panel expiry-panel">
      <!-- 20261226-chenweihua：口径说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">到期提醒清单</h3>
        <PvHelpTip>从资质证照与合同的有效期聚合，按订阅规则命中；负数天数为已过期项。</PvHelpTip>
      </div>
      <NDataTable
        :columns="[
          { title: '事项', key: 'title', minWidth: 220 },
          { title: '伙伴', key: 'partnerId', width: 110, render: (e: ExpiryItem) => partnerName(e.partnerId) },
          { title: '到期日', key: 'expireDate', width: 110 },
          {
            title: '剩余',
            key: 'daysLeft',
            width: 110,
            sorter: (a: ExpiryItem, b: ExpiryItem) => a.daysLeft - b.daysLeft,
            render: (e: ExpiryItem) => h('span', { class: expiryClass(e) }, expiryText(e))
          },
          {
            title: '订阅命中',
            key: 'rule',
            width: 160,
            render: (e: ExpiryItem) =>
              e.matchedRule
                ? h(
                    'span',
                    { class: 'cell-name' },
                    `${subscriptionScopeLabel[e.matchedRule.scope]} · 提前 ${e.matchedRule.aheadDays} 天`
                  )
                : h('span', { class: 'cell-muted' }, '未命中规则')
          }
        ]"
        :data="expiries.slice(0, 12)"
        :row-key="(r: ExpiryItem) => r.id"
        :bordered="false"
        size="small"
      />
    </section>

    <NDataTable
      :ref="setTable"
      remote
      :columns="columns"
      :data="rows"
      :row-key="(r: Message) => r.id"
      :bordered="false"
      size="small"
      :pagination="pagination"
      :scroll-x="1100"
    />

    <section class="panel rule-panel">
      <!-- 20261226-chenweihua：口径说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">订阅规则</h3>
        <PvHelpTip>决定各类到期事项是否生成提醒与提前天数；关闭后对应事项不再进入提醒清单。</PvHelpTip>
      </div>
      <NDataTable
        :columns="ruleColumns"
        :data="rules"
        :row-key="(r: SubscriptionRule) => r.id"
        :bordered="false"
        size="small"
      />
    </section>
  </PvPage>
</template>

<style scoped>
.bar-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.expiry-panel,
.rule-panel {
  margin-bottom: 12px;
}
:deep(.msg-title) {
  font-size: 13px;
  color: var(--pv-text-2);
}
:deep(.msg-title.unread) {
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.cell-name) {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.cell-muted) {
  font-size: 12px;
  color: var(--pv-faint);
}
:deep(.cell-unread) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-warning);
}
:deep(.ex-expired) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-error);
}
:deep(.ex-soon) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-warning);
}
:deep(.ex-normal) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.link-name) {
  margin-left: 8px;
  font-size: 12px;
  color: var(--pv-primary);
  cursor: pointer;
}
:deep(.row-actions) {
  display: flex;
  align-items: center;
}
</style>
