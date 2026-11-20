<script setup lang="ts">
/**
 * 我的任务（20261116 T0-09，ct 重构第一入口）
 * 跨项目个人待办聚合：逾期/今天/最近/无期限分组，数据来自 /oa/ct/task/page（involvedUserId）。
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NEmpty, NTag, useMessage } from 'naive-ui';
import { fetchCtTaskPage } from '@/service/api/ct';
import { useAuthStore } from '@/store/modules/auth';
import type { CtTask } from '@/types/api/ct';
import { CT_STATUS_COLOR, CT_STATUS_LABEL } from '@/types/api/ct';

const router = useRouter();
const message = useMessage();
const authStore = useAuthStore();
const loading = ref(false);
const tasks = ref<CtTask[]>([]);

const userId = computed(() => String(authStore.userInfo.user?.userId ?? ''));

async function load() {
  if (!userId.value) return;
  loading.value = true;
  try {
    const page = await fetchCtTaskPage({
      involvedUserId: userId.value,
      pageSize: 200,
      orderBy: 'due_date',
      orderAsc: true
    });
    tasks.value = page.rows.filter(
      t => t.statusCode !== 'DONE' && t.statusCode !== 'CANCELLED' && t.statusCode !== 'VOID'
    );
  } catch (e) {
    message.error(e instanceof Error ? e.message : '加载失败');
  } finally {
    loading.value = false;
  }
}

function dayStr(iso: string): string {
  return iso ? iso.slice(0, 10) : '';
}

const today = new Date().toISOString().slice(0, 10);

const groups = computed(() => {
  const overdue: CtTask[] = [];
  const todayList: CtTask[] = [];
  const upcoming: CtTask[] = [];
  const noDue: CtTask[] = [];
  for (const t of tasks.value) {
    const due = dayStr(t.dueDate);
    if (!due) noDue.push(t);
    else if (due < today) overdue.push(t);
    else if (due === today) todayList.push(t);
    else upcoming.push(t);
  }
  return [
    { key: 'overdue', title: '逾期', items: overdue, type: 'error' as const },
    { key: 'today', title: '今天', items: todayList, type: 'warning' as const },
    { key: 'upcoming', title: '最近', items: upcoming, type: 'info' as const },
    { key: 'noDue', title: '无期限', items: noDue, type: 'default' as const }
  ];
});

function openDetail(t: CtTask) {
  router.push(`/collab-task/task/detail/${t.id}`);
}

onMounted(load);
</script>

<template>
  <div class="min-h-500px flex-col gap-12px p-16px">
    <div class="flex items-center justify-between">
      <h2 class="m-0 text-18px font-600">我的任务</h2>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </div>
    <NEmpty v-if="!loading && tasks.length === 0" description="暂无待办任务" />
    <NCard v-for="g in groups" :key="g.key" size="small" :title="`${g.title}（${g.items.length}）`">
      <template #header-extra>
        <NTag size="small" :type="g.type" :bordered="false">{{ g.items.length }}</NTag>
      </template>
      <NEmpty v-if="g.items.length === 0" size="small" description="无" />
      <div
        v-for="t in g.items"
        :key="t.id"
        class="flex cursor-pointer items-center justify-between border-b border-gray-100 py-8px last:border-b-0"
        @click="openDetail(t)"
      >
        <div class="flex items-center gap-8px">
          <NTag
            size="small"
            :bordered="false"
            :color="{ color: CT_STATUS_COLOR[t.statusCode] + '22', textColor: CT_STATUS_COLOR[t.statusCode] }"
          >
            {{ CT_STATUS_LABEL[t.statusCode] }}
          </NTag>
          <span class="text-14px">{{ t.title }}</span>
          <NTag v-if="t.blockReason" size="small" type="warning" :bordered="false">阻塞</NTag>
        </div>
        <span class="text-12px text-gray-400">{{ t.dueDate ? t.dueDate.slice(0, 10) : '—' }}</span>
      </div>
    </NCard>
  </div>
</template>
