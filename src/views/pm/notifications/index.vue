<script setup lang="ts">
// 20261127-chenweihua：通知中心 —— 未读/全部筛选 + 单条已读/全部已读 + 按 targetType 跳转。
// 跳转口径：task → 项目详情 tasks tab；worklog → 我的工作审批 tab；其余落项目详情对应 tab。
import { computed, onActivated, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { pmNotificationApi } from '@/service/api/pm';
import type { PmNotification } from '@/types/api/pm';
import PvPage from '@/views/partner/components/PvPage.vue';
import { fmtTime, notificationRoute, notificationTargetLabel } from '@/views/pm/index/components/pmData';
import '@/views/pm/index/components/pmPage.css';

defineOptions({ name: 'PmNotifications' });

const router = useRouter();
const message = useMessage();

type FilterKey = 'unread' | 'all';

const filter = ref<FilterKey>('unread');
const loading = ref(false);
const failed = ref(false);
const rows = ref<PmNotification[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const unread = ref(0);
const readingId = ref('');
const readAllLoading = ref(false);

const emptyText = computed(() => (filter.value === 'unread' ? '没有未读通知' : '暂无通知'));

async function loadUnread() {
  try {
    // 后端 R<Long> 会被序列化成字符串（防 JS 精度丢失），这里统一转数字
    const n = Number(await pmNotificationApi.unreadCount());
    if (Number.isFinite(n)) unread.value = n;
  } catch {
    // 角标失败不阻塞列表
  }
}

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const data = await pmNotificationApi.page({
      isRead: filter.value === 'unread' ? '0' : undefined,
      pageNum: page.value,
      pageSize
    });
    if (!data) {
      failed.value = true;
      return;
    }
    rows.value = data.rows || [];
    total.value = Number(data.total ?? 0);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

function onFilterChange(v: string | number) {
  filter.value = v === 'all' ? 'all' : 'unread';
  page.value = 1;
  load();
}

function onPageChange(p: number) {
  page.value = p;
  load();
}

/** 标已读：本地同步 isRead 与未读数，避免整页重拉闪烁 */
async function markRead(n: PmNotification): Promise<boolean> {
  if (n.isRead !== '0') return true;
  readingId.value = String(n.id);
  try {
    await pmNotificationApi.read(String(n.id));
    n.isRead = '1';
    unread.value = Math.max(0, unread.value - 1);
    return true;
  } catch {
    return false;
  } finally {
    readingId.value = '';
  }
}

async function onMarkClick(n: PmNotification) {
  const ok = await markRead(n);
  if (ok && filter.value === 'unread') await load();
}

async function onRowClick(n: PmNotification) {
  await markRead(n);
  const path = notificationRoute(n);
  if (path) {
    router.push(path);
  } else if (filter.value === 'unread') {
    await load();
  }
}

async function readAll() {
  readAllLoading.value = true;
  try {
    await pmNotificationApi.readAll();
    message.success('全部通知已标为已读');
    unread.value = 0;
    page.value = 1;
    await load();
  } catch {
    // 全局已提示
  } finally {
    readAllLoading.value = false;
  }
}

onMounted(() => {
  load();
  loadUnread();
});

// keepAlive 页：从事项页返回时刷新已读状态；首次激活紧跟 mounted，跳过避免双拉
let firstActivate = true;
onActivated(() => {
  if (firstActivate) {
    firstActivate = false;
    return;
  }
  load();
  loadUnread();
});
</script>

<template>
  <div class="pm-page">
    <PvPage title="通知中心" :desc="`未读 ${unread} 条，点击通知直达对应事项`">
      <template #actions>
        <NButton size="small" :loading="readAllLoading" :disabled="unread === 0" @click="readAll">全部已读</NButton>
      </template>

      <div class="pv-panel">
        <div class="pv-panel-head">
          <NRadioGroup :value="filter" size="small" @update:value="onFilterChange">
            <NRadioButton value="unread">未读</NRadioButton>
            <NRadioButton value="all">全部</NRadioButton>
          </NRadioGroup>
          <span class="pv-panel-extra">共 {{ total }} 条</span>
        </div>

        <NAlert v-if="failed" type="error" title="通知加载失败">
          <button type="button" class="pv-link" @click="load">重试</button>
        </NAlert>
        <NSpin v-else :show="loading" size="small">
          <NEmpty v-if="!loading && !rows.length" :description="emptyText">
            <template #extra>
              <NButton v-if="filter === 'unread'" size="small" @click="onFilterChange('all')">查看全部通知</NButton>
            </template>
          </NEmpty>
          <div v-else class="notice-list">
            <div v-for="n in rows" :key="n.id" class="notice-item">
              <button type="button" class="pv-row notice-row" @click="onRowClick(n)">
                <span class="notice-dot" :class="{ unread: n.isRead === '0' }" />
                <span class="pv-row-main">
                  <strong :class="{ 'is-unread': n.isRead === '0' }">
                    {{ n.title || notificationTargetLabel(n.targetType) }}
                  </strong>
                  <span>{{ n.content || '—' }}</span>
                </span>
                <span class="notice-meta">
                  <span class="notice-target">{{ notificationTargetLabel(n.targetType) }}</span>
                  <span class="notice-time">{{ fmtTime(n.createTime) }}</span>
                </span>
              </button>
              <button
                v-if="n.isRead === '0'"
                type="button"
                class="pv-link mark-btn"
                :disabled="readingId === String(n.id)"
                @click="onMarkClick(n)"
              >
                标为已读
              </button>
            </div>
          </div>
          <div v-if="total > pageSize" class="notice-pager">
            <NPagination :page="page" :page-size="pageSize" :item-count="total" @update:page="onPageChange" />
          </div>
        </NSpin>
      </div>
    </PvPage>
  </div>
</template>

<style scoped>
.notice-list {
  display: flex;
  flex-direction: column;
}
.notice-item {
  display: flex;
  align-items: center;
  gap: 12px;
}
.notice-item + .notice-item {
  border-top: 1px solid var(--pv-border-soft);
}
.notice-row {
  flex: 1 1 auto;
  min-width: 0;
}
.notice-dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--pv-border);
}
.notice-dot.unread {
  background: var(--pv-primary);
}
.pv-row-main {
  flex: 1 1 auto;
}
.is-unread {
  font-weight: 600;
}
.notice-meta {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}
.notice-target {
  font-size: 12px;
  color: var(--pv-text-2);
}
.notice-time {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.mark-btn {
  flex: 0 0 auto;
}
.notice-pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
</style>
