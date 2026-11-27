<script setup lang="ts">
// 20261127-chenweihua：资源负载——跨项目热力表 + 容量/请假管理 + 浮动内平衡（FR-14）
import { computed, onMounted, ref } from 'vue';
import dayjs from 'dayjs';
import { pmMetaApi, pmResourceApi } from '@/service/api/pm';
import PvPage from '@/views/partner/components/PvPage.vue';
import type { PmUserOption, PmWorkloadUser } from '@/types/api/pm';
import PmUserPicker from '@/views/pm/components/PmUserPicker.vue';
import WorkloadHeatmap from './components/WorkloadHeatmap.vue';
import CapacityDrawer from './components/CapacityDrawer.vue';
import LeaveDrawer from './components/LeaveDrawer.vue';
import LevelModal from './components/LevelModal.vue';

/** 默认本周（周一~周日），与周报/后端负载口径一致 */
function mondayOf(d: dayjs.Dayjs): dayjs.Dayjs {
  return d.startOf('day').subtract((d.day() + 6) % 7, 'day');
}

const range = ref<[number, number] | null>([mondayOf(dayjs()).valueOf(), mondayOf(dayjs()).add(6, 'day').valueOf()]);
const selectedUsers = ref<string[]>([]);
const users = ref<PmUserOption[]>([]);

const dateFrom = computed(() => (range.value ? dayjs(range.value[0]).format('YYYY-MM-DD') : ''));
const dateTo = computed(() => (range.value ? dayjs(range.value[1]).format('YYYY-MM-DD') : ''));

const loading = ref(false);
const loadError = ref(false);
const rows = ref<PmWorkloadUser[]>([]);
const rangeInvalid = ref(false);

async function loadUsers() {
  try {
    const data = await pmMetaApi.users();
    users.value = data || [];
  } catch {
    // 人员选项加载失败不阻塞热力主数据（默认全员视角），全局提示已弹出
  }
}

async function load() {
  if (!range.value) {
    rangeInvalid.value = true;
    return;
  }
  rangeInvalid.value = false;
  loading.value = true;
  loadError.value = false;
  try {
    const data = await pmResourceApi.workload({
      userIds: selectedUsers.value.length ? selectedUsers.value : undefined,
      dateFrom: dateFrom.value,
      dateTo: dateTo.value
    });
    rows.value = data || [];
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadUsers();
  load();
});

/* 容量 / 请假 / 平衡 */
const showCapacity = ref(false);
const showLeave = ref(false);
const showLevel = ref(false);
const levelTarget = ref<PmWorkloadUser | null>(null);

function openLevel(user: PmWorkloadUser) {
  levelTarget.value = user;
  showLevel.value = true;
}

const redCount = computed(() => rows.value.filter(u => (u.days || []).some(d => d.level === 'red')).length);
</script>

<template>
  <PvPage title="资源负载" desc="跨项目视角：负载=Σ任务剩余工时按计划区间日均摊布，利用率=期间已分配/容量">
    <!-- 20261127-chenweihua：检索条与页头同排（nav 插槽），省掉正文最上面一行 -->
    <template #nav>
      <div class="toolbar">
        <NDatePicker v-model:value="range" type="daterange" size="small" :clearable="false" class="range-picker" />
        <!-- 20261127-chenweihua：成员筛选改用人员选择器（UserSelector 弹窗），不再用人员下拉 -->
        <PmUserPicker
          v-model:model-values="selectedUsers"
          multiple
          placeholder="全部成员"
          size="small"
          class="user-picker"
        />
        <NButton size="small" type="primary" :loading="loading" @click="load">查询</NButton>
        <span v-if="rows.length" class="toolbar-sum">
          {{ rows.length }} 人 · 过载
          <b :class="{ 'has-red': redCount > 0 }">{{ redCount }}</b>
          人
        </span>
      </div>
    </template>
    <template #actions>
      <NButton size="small" @click="showCapacity = true">容量管理</NButton>
      <NButton size="small" @click="showLeave = true">请假管理</NButton>
    </template>

    <NAlert v-if="rangeInvalid" type="warning" title="请选择日期区间" closable @close="rangeInvalid = false" />

    <NSpin :show="loading" class="heatmap-spin">
      <NResult v-if="loadError" status="error" title="负载数据加载失败" description="无权限或后端服务异常">
        <template #footer>
          <NButton size="small" @click="load">重试</NButton>
        </template>
      </NResult>
      <section v-else-if="rows.length" class="pv-panel">
        <WorkloadHeatmap :rows="rows" :date-from="dateFrom" :date-to="dateTo" @level="openLevel" />
      </section>
      <NEmpty
        v-else-if="!loading"
        class="page-empty"
        description="区间内无负载数据：成员未排期或无剩余工时，可先调整任务计划或筛选条件"
      />
    </NSpin>

    <CapacityDrawer v-model:show="showCapacity" :users="users" @saved="load" />
    <LeaveDrawer v-model:show="showLeave" :users="users" @changed="load" />
    <LevelModal
      v-model:show="showLevel"
      :user-id="levelTarget?.userId || ''"
      :user-name="levelTarget?.userName"
      :date-from="dateFrom"
      :date-to="dateTo"
      @applied="load"
    />
  </PvPage>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}
/*
  20261127-chenweihua：热力面板高度铺到页底。
  NSpin 是面板的包裹层，会把 .pv-body 直系面板规则挡住，这里把 spin 容器与内容层
  一起变成可伸展的纵向 flex，面板才吃得到剩余高度。
*/
.heatmap-spin {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}
.heatmap-spin :deep(.n-spin-content) {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}
.heatmap-spin :deep(.n-spin-content) > .pv-panel {
  flex: 1 1 auto;
}
.range-picker {
  width: 260px;
}
.user-picker {
  width: 300px;
}
.toolbar-sum {
  font-size: 12px;
  color: var(--text-2);
}
.toolbar-sum b {
  color: var(--text-1);
}
.toolbar-sum b.has-red {
  color: rgb(var(--error-color));
}
.pv-panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: var(--app-radius);
  padding: 16px;
}
.page-empty {
  padding: 48px 0;
}
</style>
