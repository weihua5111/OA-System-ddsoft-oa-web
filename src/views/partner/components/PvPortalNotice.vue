<script setup lang="ts">
// 20261114-chenweihua：门户公告与消息中心——公告置顶优先，消息按伙伴过滤，未读可单条/全部标记已读。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { type PortalMessage, markAllRead, markRead, messagesOf, ptdb, unreadCount } from '../demo/portal';
import { useFitPageSize } from './useFitPageSize';
import PvHelpTip from './PvHelpTip.vue';

const pid = computed(() => ptdb.partnerId);

// 公告
const noticeTagType: Record<string, 'default' | 'info' | 'success' | 'warning'> = {
  政策: 'warning',
  产品: 'info',
  活动: 'success',
  系统: 'default'
};
const noticesSorted = computed(() =>
  [...ptdb.notices].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.publishedAt.localeCompare(a.publishedAt);
  })
);

// 消息中心
// 20261226-chenweihua：公告与消息改为两个页签，默认展示平台公告
const tab = ref('notice');
const onlyUnread = ref(false);
const filteredMessages = computed(() => {
  const list = messagesOf(pid.value);
  return onlyUnread.value ? list.filter(m => !m.read) : list;
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({
  fallback: 8,
  count: () => filteredMessages.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};
const typeTagType: Record<PortalMessage['type'], 'default' | 'info' | 'success' | 'warning'> = {
  订单: 'info',
  询价: 'success',
  资质: 'warning',
  返利: 'default',
  培训: 'info',
  系统: 'default'
};

const columns: DataTableColumns<PortalMessage> = [
  {
    title: '类型',
    key: 'type',
    width: 80,
    render: m => h(NTag, { size: 'small', type: typeTagType[m.type], bordered: false }, () => m.type)
  },
  {
    title: '标题',
    key: 'title',
    minWidth: 190,
    render: m => h('div', { class: 'p-name' }, [h('div', m.title), h('div', { class: 'p-sub' }, m.createdAt)])
  },
  {
    title: '内容',
    key: 'body',
    minWidth: 260,
    ellipsis: { tooltip: true },
    render: m => h('span', { class: 'muted', title: m.body }, m.body)
  },
  {
    title: '状态',
    key: 'read',
    width: 80,
    render: m =>
      m.read
        ? h(NTag, { size: 'small', bordered: false }, () => '已读')
        : h(NTag, { size: 'small', type: 'warning', bordered: false }, () => '未读')
  },
  {
    title: '操作',
    key: 'op',
    width: 90,
    render: m =>
      m.read
        ? h('span', { class: 'muted' }, '—')
        : h(
            NButton,
            { size: 'tiny', type: 'primary', quaternary: true, onClick: () => markRead(m.id) },
            { default: () => '标记已读' }
          )
  }
];

function focusUnread(): void {
  // 外部「未读消息」入口：切到消息页签并只看未读
  tab.value = 'message';
  onlyUnread.value = true;
}
defineExpose({ focusUnread });
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收进标题后的问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">公告与消息中心</h3>
      <PvHelpTip>
        平台公告置顶优先、按发布时间倒序；消息按当前伙伴身份过滤，未读 {{ unreadCount(pid) }} 条。
        询价报价、发货、返利确认等关键节点都会推送到这里。
      </PvHelpTip>
    </div>
    <!-- 20261226-chenweihua：平台公告与我的消息拆成两个页签，同屏不再上下堆叠 -->
    <NTabs :value="tab" type="line" size="small" class="msg-tabs" @update:value="(v: string) => (tab = v)">
      <NTabPane name="notice" :tab="`平台公告（${noticesSorted.length} 条）`">
        <div class="notice-list">
          <div v-for="n in noticesSorted" :key="n.id" class="notice-card">
            <div class="notice-top">
              <NTag size="small" :type="noticeTagType[n.category]" :bordered="false">{{ n.category }}</NTag>
              <NTag v-if="n.pinned" size="small" type="error" :bordered="false">置顶</NTag>
              <span class="notice-title">{{ n.title }}</span>
              <span class="notice-date">{{ n.publishedAt }}</span>
            </div>
            <p class="notice-body">{{ n.body }}</p>
          </div>
        </div>
      </NTabPane>
      <NTabPane name="message" :tab="`我的消息（${filteredMessages.length} / ${messagesOf(pid).length} 条）`">
        <div class="msg-bar">
          <NButton size="tiny" quaternary :type="onlyUnread ? 'primary' : 'default'" @click="onlyUnread = !onlyUnread">
            {{ onlyUnread ? '显示全部' : '只看未读' }}
          </NButton>
          <NButton size="tiny" quaternary type="primary" @click="markAllRead(pid)">全部标记已读</NButton>
        </div>
        <NDataTable
          :ref="setTable"
          size="small"
          :bordered="false"
          striped
          :columns="columns"
          :data="filteredMessages"
          :row-key="(m: PortalMessage) => m.id"
          :pagination="pagination"
          :scroll-x="700"
          :max-height="360"
        />
      </NTabPane>
    </NTabs>
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
/* 20261226-chenweihua：页签与消息工具栏样式 */
.msg-tabs :deep(.n-tabs-nav) {
  margin-bottom: 10px;
}
.msg-bar {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
  margin-bottom: 8px;
}
.notice-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.notice-card {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.notice-top {
  display: flex;
  gap: 6px;
  align-items: center;
}
.notice-title {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.notice-date {
  font-size: 12px;
  color: var(--pv-faint);
  font-variant-numeric: tabular-nums;
}
.notice-body {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
:deep(.p-name) {
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.p-sub) {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
:deep(.muted) {
  color: var(--pv-faint);
}
</style>
