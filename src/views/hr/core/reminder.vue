<script setup lang="ts">
// 20261115-chenweihua：提醒中心（FR-CORE-27，TC-CORE-18/25/31）。聚合生日/周年/转正/
// 合同/证照提醒：buildReminders 现算 + hdb.reminders 已处理状态按 id 合并去重（简报口径），
// 预警提前天数 30/60/90 可配置并持久化 localStorage（T14 承接项）。
// 依赖：demo/store、demo/source、demo/logic、demo/mode、core/perms、共享组件。被依赖：/hr/core/reminder 路由。
// 约束：R31 markHandled 写入口独立复核 hrCan（P0 无提醒专属码，复用 CHANGELOG_VIEW——
// 提醒处理与台账同属 HR 管理可见域，deptManager 可用、employee 不可写）；
// 后台态写走 backendWrite/update，本地不静默改（失败提示由全局请求层弹出）；
// R44：写成功后 reloadDataset 会用后台原始行整体替换 hdb.reminders，须重投影恢复合并去重。
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
// NTag 仅供脚本 render 使用故手动 import；模板 N* 走构建期按需导入不手动 import（R6，org.vue 先例）。
import { NTag } from 'naive-ui';
import { hrCreate, hrList, hrUpdate } from '@/service/api/hr';
import type { HrReminder } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, localTimestamp, pushToast } from '../demo/store';
import { reloadDataset } from '../demo/source';
import { buildReminders, mergeHandledReminders, reminderMergeKey } from '../demo/logic';
import { demoMode } from '../demo/mode';
import { HR_PERMS, hrCan } from './perms';

const router = useRouter();
const canHandle = computed(() => hrCan(HR_PERMS.CHANGELOG_VIEW));

const AHEAD_KEY = 'hr-reminder-ahead';
const aheadOptions = [
  { label: '提前 30 天', value: 30 },
  { label: '提前 60 天', value: 60 },
  { label: '提前 90 天', value: 90 }
];
// 20261115-chenweihua：localStorage 可能被手改成非法值，回读须落在可选集内，否则回落默认 30。
function readAhead(): number {
  const saved = Number(localStorage.getItem(AHEAD_KEY));
  return aheadOptions.some(o => o.value === saved) ? saved : 30;
}
const aheadDays = ref(readAhead());

function refreshReminders(): void {
  // R16：提醒窗口按用户本地日历日计算，与合同页 today 同口径（UTC 会在东八区凌晨偏一天）。
  const today = localTimestamp().slice(0, 10);
  const fresh = buildReminders({
    employees: hdb.employees,
    contracts: hdb.contracts,
    certificates: hdb.certificates,
    now: today,
    aheadDays: aheadDays.value
  });
  // B4-T2：已处理状态按 kind+userId+dueDate 业务键合并（mergeHandledReminders）——
  // 后台台账主键是雪花 Long，现算预警 id 是确定性键（R18），两域按 id 不命中致 handled 事实丢失；
  // 业务键合并后重算不丢事实，投影→投影/台账→投影均幂等（handled 事实随合并投影传递）。
  hdb.reminders = mergeHandledReminders(fresh, hdb.reminders);
}
function setAhead(v: number): void {
  aheadDays.value = v;
  localStorage.setItem(AHEAD_KEY, String(v));
  refreshReminders();
}
onMounted(refreshReminders);
// 20261115-chenweihua：后台态首挂载时数据尚未拉回，onMounted 现算得到空集；
// 监听三个源数组整体替换（reloadHrData/切换演示开关）后重算，提醒随数据就绪自愈。
// 不监听 reminders 自身——refreshReminders 会替换它，监听即死循环。
watch(
  () => [hdb.employees, hdb.contracts, hdb.certificates],
  () => refreshReminders()
);

// R44：后台写是异步的，in-flight 期间连点同一行不得重复发 update 请求（写成功后 row.handled
// 置位会自然早退，此守卫专防回填前的窗口期连点）。
const handlingIds = new Set<string>();

function markHandled(id: string): void {
  // R31：写入口独立复核权限，不信任按钮可见性与角色切换后的残留页面。
  if (!canHandle.value) {
    pushToast('error', '无提醒处理权限');
    return;
  }
  const row = hdb.reminders.find(r => r.id === id);
  if (!row || row.handled) return;
  if (!demoMode.value) {
    if (handlingIds.has(id)) return;
    handlingIds.add(id);
    // B4-T2：现算投影 id 是确定性键（contract-C1），后台台账主键是雪花 Long——直接 update
    // 投影 id 会被后端 HrIds.parse 拒。写路径改按业务键定位台账真源行：先拉台账，
    // kind+userId+dueDate 命中既有行则 update 其雪花 id，未命中则 create 落 handled 事实；
    // 成功后回填 + 重投影（合并键保证事实不丢）。写失败由全局请求层原样冒后端 msg，
    // 行保持待处理、按钮仍在可重试，杜绝写失败后本地静默置位（R44 复审口径）。
    (async () => {
      try {
        const ledger = await hrList('reminder');
        const key = reminderMergeKey(row);
        const existing = ledger.find(r => reminderMergeKey(r) === key);
        if (existing) await hrUpdate('reminder', { ...existing, handled: true });
        else
          await hrCreate('reminder', {
            kind: row.kind,
            userId: row.userId,
            userName: row.userName,
            dueDate: row.dueDate,
            text: row.text,
            handled: true
          });
        // 本次人工事实先落投影（回填失败也不丢本地事实），再回填台账真源 + 重投影去重
        const current = hdb.reminders.find(r => reminderMergeKey(r) === key);
        if (current) current.handled = true;
        await reloadDataset('reminder');
        refreshReminders();
        pushToast('success', '已标记处理');
      } catch {
        // 失败提示由全局请求层原样弹出后端 msg；零本地置位
      } finally {
        handlingIds.delete(id);
      }
    })();
    return;
  }
  row.handled = true;
  pushToast('success', '已标记处理');
}
function openProfile(row: HrReminder): void {
  router.push(`/hr/core/profile/${row.userId}`);
}

interface KindMeta {
  label: string;
  type: 'success' | 'info' | 'primary' | 'warning' | 'error' | 'default';
}
const KIND_META: Record<HrReminder['kind'], KindMeta> = {
  birthday: { label: '生日', type: 'success' },
  anniversary: { label: '入职周年', type: 'info' },
  regular: { label: '转正', type: 'primary' },
  contract: { label: '合同到期', type: 'warning' },
  certificate: { label: '证照到期', type: 'error' },
  retire: { label: '退休', type: 'default' }
};
const kindOptions = Object.entries(KIND_META).map(([value, m]) => ({ label: m.label, value }));
const kindFilter = ref<string | null>(null);
const pendingOnly = ref(false);
const filtered = computed(() =>
  hdb.reminders.filter(r => (!kindFilter.value || r.kind === kindFilter.value) && (!pendingOnly.value || !r.handled))
);
// 20261115-chenweihua：计数/待处理数统一消费引擎 filtered（含关键字过滤），与分页条同源（R23）。
const tableRef = ref<InstanceType<typeof HrCrudTable>>();
const visibleRows = computed(() => tableRef.value?.filtered ?? filtered.value);
const pendingCount = computed(() => visibleRows.value.filter((r: HrReminder) => !r.handled).length);

const columns = [
  {
    key: 'kind',
    title: '类型',
    width: 100,
    render: (r: HrReminder) => {
      const m = KIND_META[r.kind];
      return h(NTag, { size: 'small', type: m.type, bordered: false }, () => m.label);
    }
  },
  { key: 'userName', title: '员工', width: 100 },
  { key: 'text', title: '事项' },
  { key: 'dueDate', title: '到期日', width: 110 },
  {
    key: 'handled',
    title: '状态',
    width: 90,
    render: (r: HrReminder) =>
      h(NTag, { size: 'small', type: r.handled ? 'success' : 'warning', bordered: false }, () =>
        r.handled ? '已处理' : '待处理'
      )
  }
];

defineExpose({ aheadDays, kindFilter, pendingOnly, setAhead, refreshReminders, markHandled, openProfile });
</script>

<template>
  <HrPage title="提醒中心">
    <template #toolbar>
      <NButton size="small" @click="refreshReminders">刷新</NButton>
    </template>
    <div class="hr-reminder__filters">
      <span class="hr-reminder__ahead-label">合同/证照预警</span>
      <NSelect
        :value="aheadDays"
        :options="aheadOptions"
        size="small"
        class="hr-reminder__ahead"
        @update:value="setAhead"
      />
      <NSelect
        :value="kindFilter"
        :options="kindOptions"
        placeholder="提醒类型"
        clearable
        size="small"
        class="hr-reminder__kind"
        @update:value="(v: string | null) => (kindFilter = v)"
      />
      <NCheckbox :checked="pendingOnly" @update:checked="(v: boolean) => (pendingOnly = v)">仅看待处理</NCheckbox>
      <span class="hr-reminder__total">
        共 {{ visibleRows.length }} 条 ·
        <span class="hr-reminder__pending">待处理 {{ pendingCount }} 条</span>
      </span>
    </div>
    <HrCrudTable ref="tableRef" :rows="filtered" :columns="columns" :search-keys="['userName', 'text', 'dueDate']">
      <template #actions="{ row }">
        <NButton v-if="canHandle && !row.handled" text size="small" type="primary" @click="markHandled(row.id)">
          标记已处理
        </NButton>
        <NButton text size="small" @click="openProfile(row)">员工档案</NButton>
      </template>
    </HrCrudTable>
  </HrPage>
</template>

<style scoped>
.hr-reminder__filters {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.hr-reminder__ahead-label {
  font-size: 12px;
  opacity: 0.75;
}
.hr-reminder__ahead {
  width: 130px;
}
.hr-reminder__kind {
  width: 140px;
}
.hr-reminder__total {
  font-size: 12px;
  opacity: 0.7;
}
.hr-reminder__pending {
  color: rgb(var(--primary-color));
}
</style>
