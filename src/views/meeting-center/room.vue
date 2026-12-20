<script setup lang="ts">
// 20261218-chenweihua：会议室管理（列表/卡片双视图 + 筛选 + 增删改查 + 详情）。
// 依赖：demo/store、demo/theme、McPage。被依赖：路由 meeting-center_room。
// 约束：写操作全走 store（自带 toast/undo）；视图样式与「会议管理」保持同一套（view-switch / card-grid / mc-table）。
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInput, NSelect, NTag } from 'naive-ui';
import McIcon from './components/McIcon.vue';
import McPage from './components/McPage.vue';
import McRoomForm from './components/McRoomForm.vue';
import { SERVICE_CATALOG, TODAY } from './demo/data';
import { db, removeRoom } from './demo/source';
import { roomStatusLabel } from './demo/theme';
import type { MeetingRoom, TagType } from './demo/types';

defineOptions({ name: 'MeetingCenterRoom' });

const router = useRouter();
const view = ref<'list' | 'card'>('list');
const keyword = ref('');
const building = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const serviceFilter = ref<string | null>(null);
// 首屏只挂载前 30 条，真实数据上千条时避免一次渲染整表；筛选或视图变化回到起点。
const visibleCount = ref(30);
const editing = ref<MeetingRoom | null>(null);
const showForm = ref(false);

const statusType: Record<string, TagType> = {
  enabled: 'success',
  disabled: 'default',
  maintenance: 'warning'
};

const buildingOptions = computed(() => {
  const set = new Set(db.rooms.map(r => r.building));
  return [...set].map(v => ({ label: v, value: v }));
});

const statusOptions = [
  { label: '可用', value: 'enabled' },
  { label: '停用', value: 'disabled' },
  { label: '维护中', value: 'maintenance' }
];
const serviceOptions = SERVICE_CATALOG.map(s => ({ label: s, value: s }));

const filtered = computed(() =>
  db.rooms
    .filter(r => {
      if (
        keyword.value &&
        !`${r.name}${r.building}${r.floor}${r.devices.join('')}${r.services.join('')}`
          .toLowerCase()
          .includes(keyword.value.toLowerCase())
      )
        return false;
      if (building.value && r.building !== building.value) return false;
      if (statusFilter.value && r.status !== statusFilter.value) return false;
      if (serviceFilter.value && !r.services.includes(serviceFilter.value)) return false;
      return true;
    })
    .sort((a, b) => a.sort - b.sort)
);

// 筛选关键字、楼栋、状态、服务或视图切换后重置可见条数，避免新结果承接旧的加载位置。
watch([keyword, building, statusFilter, serviceFilter, view], () => {
  visibleCount.value = 30;
});

function todayBookings(roomId: string): number {
  return db.reservations.filter(
    v => v.roomId === roomId && v.date === TODAY && v.status !== 'cancelled' && v.status !== 'released'
  ).length;
}

function openAdd(): void {
  editing.value = null;
  showForm.value = true;
}

function openEdit(room: MeetingRoom): void {
  editing.value = room;
  showForm.value = true;
}

function openDetail(room: MeetingRoom): void {
  router.push(`/meeting-center/room/${room.id}`);
}
</script>

<template>
  <McPage title="会议室管理" desc="会议室台账、开放日与可用时段；卡片显示今日占用热度，停用/维护中不可预定">
    <template #nav>
      <div class="view-switch">
        <button :class="{ on: view === 'list' }" @click="view = 'list'">列表</button>
        <button :class="{ on: view === 'card' }" @click="view = 'card'">卡片</button>
      </div>
    </template>
    <template #actions>
      <NButton size="small" type="primary" @click="openAdd">新增会议室</NButton>
    </template>

    <section class="mc-panel">
      <div class="filter-bar">
        <NInput v-model:value="keyword" class="f-key" size="small" placeholder="搜索名称 / 楼层 / 设备" clearable />
        <NSelect
          v-model:value="building"
          class="f-building"
          size="small"
          placeholder="全部楼栋"
          clearable
          :options="buildingOptions"
        />
        <NSelect
          v-model:value="statusFilter"
          class="f-status"
          size="small"
          placeholder="全部状态"
          clearable
          :options="statusOptions"
        />
        <NSelect
          v-model:value="serviceFilter"
          class="f-service"
          size="small"
          placeholder="全部服务"
          clearable
          :options="serviceOptions"
        />
        <span class="mc-faint filter-count">共 {{ filtered.length }} 间</span>
      </div>

      <div v-if="view === 'list'" class="view-body">
        <table class="mc-table">
          <thead>
            <tr>
              <th>会议室</th>
              <th>位置</th>
              <th>容量</th>
              <th>设备 / 服务</th>
              <th>开放时段</th>
              <th>今日占用</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in filtered.slice(0, visibleCount)" :key="r.id">
              <td>
                <span class="mc-link" @click="openDetail(r)">{{ r.name }}</span>
              </td>
              <td>{{ r.building }} · {{ r.floor }}</td>
              <td>{{ r.capacity }} 人</td>
              <td>
                <div class="mc-muted">{{ r.devices.join('、') || '—' }}</div>
                <div class="mc-faint svc-cell">{{ r.services.join('、') || '无服务配置' }}</div>
              </td>
              <td class="mc-mono">{{ r.openBegin }}-{{ r.openEnd }}</td>
              <td>{{ todayBookings(r.id) }} 场</td>
              <td>
                <NTag size="small" :type="statusType[r.status]" :bordered="false">{{ roomStatusLabel[r.status] }}</NTag>
              </td>
              <td class="actions">
                <NButton size="tiny" quaternary @click="openDetail(r)">详情</NButton>
                <NButton
                  size="tiny"
                  quaternary
                  type="primary"
                  @click="router.push(`/meeting-center/room/${r.id}?tour=1`)"
                >
                  3D 看房
                </NButton>
                <NButton size="tiny" quaternary type="primary" @click="openEdit(r)">编辑</NButton>
                <NButton size="tiny" quaternary type="error" @click="removeRoom(r.id)">删除</NButton>
              </td>
            </tr>
            <tr v-if="!filtered.length"><td colspan="8" class="empty">无匹配会议室</td></tr>
          </tbody>
        </table>
      </div>

      <div v-else class="card-grid view-body">
        <div v-for="r in filtered.slice(0, visibleCount)" :key="r.id" class="room-card" @click="openDetail(r)">
          <div class="card-head">
            <NTag size="small" :bordered="false" :type="statusType[r.status]">
              {{ roomStatusLabel[r.status] }}
            </NTag>
            <NTag size="small" :bordered="false">{{ r.capacity }} 人</NTag>
          </div>
          <h4>{{ r.name }}</h4>
          <div class="card-meta">
            <div>
              <McIcon name="pin" :size="16" />
              {{ r.building }} · {{ r.floor }}
            </div>
            <div>
              <McIcon name="clock" :size="16" />
              {{ r.openBegin }}-{{ r.openEnd }} · 今日 {{ todayBookings(r.id) }} 场
            </div>
            <div>
              <McIcon name="monitor" :size="16" />
              {{ r.devices.join(' · ') || '无设备配置' }}
            </div>
          </div>
          <div class="card-actions" @click.stop>
            <NButton size="tiny" quaternary type="primary" @click="router.push(`/meeting-center/room/${r.id}?tour=1`)">
              3D 看房
            </NButton>
            <NButton size="tiny" quaternary type="primary" @click="openEdit(r)">编辑</NButton>
            <NButton size="tiny" quaternary type="error" @click="removeRoom(r.id)">删除</NButton>
          </div>
        </div>
        <div v-if="!filtered.length" class="empty">无匹配会议室</div>
      </div>

      <button v-if="visibleCount < filtered.length" class="mc-load-more" @click="visibleCount += 30">
        加载更多（还有 {{ filtered.length - visibleCount }} 条）
      </button>
    </section>

    <McRoomForm v-model:show="showForm" :room="editing" />
  </McPage>
</template>

<style scoped>
/* 视图切换、卡片、表格样式与「会议管理」保持一致 */
.view-switch {
  display: flex;
  gap: 2px;
  padding: 3px;
  border-radius: 6px;
  background-color: transparent;
}
.view-switch button {
  padding: 4px 14px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--mc-muted);
  font-size: 12px;
  cursor: pointer;
}
.view-switch button.on {
  background: var(--mc-surface);
  color: var(--mc-primary);
  font-weight: 500;
}
.filter-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px;
}
.filter-count {
  margin-left: auto;
  font-size: 12px;
}
.f-key {
  width: 220px;
}
.f-building {
  width: 150px;
}
.f-status {
  width: 130px;
}
.f-service {
  width: 140px;
}
.view-body {
  padding: 0 16px 16px;
}
.actions {
  white-space: nowrap;
}
.actions :deep(.n-button) {
  margin-right: 4px;
}
.empty {
  padding: 24px;
  text-align: center;
  color: var(--mc-faint);
  font-size: 12px;
}
.mc-load-more {
  display: block;
  margin: 0 auto 16px;
  padding: 6px 14px;
  border: 1px solid var(--mc-border);
  border-radius: 6px;
  background: var(--mc-surface);
  color: var(--mc-muted);
  font-size: 12px;
  cursor: pointer;
}
.mc-load-more:hover {
  border-color: var(--mc-primary);
  color: var(--mc-primary);
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
.room-card {
  display: flex;
  flex-direction: column;
  padding: 14px;
  border: 1px solid var(--mc-border-soft);
  border-radius: 8px;
  cursor: pointer;
  transition: border-color 0.15s;
}
.room-card:hover {
  border-color: var(--mc-primary);
}
.card-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.room-card h4 {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
}
.card-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--mc-muted);
}
.card-meta > div {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 2px;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--mc-border-soft);
}
.card-actions :deep(.n-button) {
  margin-right: 2px;
}
.svc-cell {
  margin-top: 3px;
  font-size: 10px;
}
</style>
