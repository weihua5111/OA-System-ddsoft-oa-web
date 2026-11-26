<script setup lang="ts">
// 20261127-chenweihua：基线 tab——列表 + 冻结/重设（重设必挂已批准变更单）+ 偏差对比 + 删除
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import { LockClosedOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmBaselineApi, pmChangeApi } from '@/service/api/pm';
import type { PmBaseline, PmChange, PmPageResult } from '@/types/api/pm';
import { pmCall } from '../components/f7Request';
import BaselineFreezeModal from '../components/baseline/BaselineFreezeModal.vue';
import BaselineResetModal from '../components/baseline/BaselineResetModal.vue';
import BaselineComparePanel from '../components/baseline/BaselineComparePanel.vue';

const props = defineProps<{ projectId: string }>();
const message = useMessage();

const loading = ref(false);
const loadError = ref(false);
const baselines = ref<PmBaseline[]>([]);
const changeMap = ref<Record<string, PmChange>>({});
const busyId = ref('');
const compareId = ref<string | null>(null);
const freezeShow = ref(false);
const resetShow = ref(false);

const compareBaseline = computed(() => baselines.value.find(b => String(b.id) === String(compareId.value)) || null);

async function load() {
  loading.value = true;
  loadError.value = false;
  try {
    baselines.value = (await pmCall<PmBaseline[]>(pmBaselineApi.list(props.projectId))) || [];
    if (compareId.value && !baselines.value.some(b => String(b.id) === String(compareId.value))) {
      compareId.value = null;
    }
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
  loadChangeMap();
}

/** 关联变更展示用：变更单 id → 编号/标题；失败不阻塞主列表 */
async function loadChangeMap() {
  try {
    const res = await pmCall<PmPageResult<PmChange>>(
      pmChangeApi.page({ projectId: props.projectId, pageNum: 1, pageSize: 200 })
    );
    const map: Record<string, PmChange> = {};
    for (const c of res?.rows || []) map[String(c.id)] = c;
    changeMap.value = map;
  } catch {
    changeMap.value = {};
  }
}

watch(() => props.projectId, load, { immediate: true });

function changeText(b: PmBaseline): string {
  if (!b.changeId) return '—';
  const c = changeMap.value[String(b.changeId)];
  if (!c) return `变更单 ${b.changeId}`;
  return c.changeCode ? `${c.changeCode} · ${c.title}` : c.title;
}

function fmtTime(t?: string): string {
  return t ? dayjs(t).format('YYYY-MM-DD HH:mm') : '—';
}

async function remove(b: PmBaseline) {
  busyId.value = String(b.id);
  try {
    await pmCall(pmBaselineApi.remove(b.id));
    message.success('基线已删除');
    if (String(compareId.value) === String(b.id)) compareId.value = null;
    await load();
  } catch {
    // 全局已提示
  } finally {
    busyId.value = '';
  }
}

async function onDone() {
  await load();
}
</script>

<template>
  <div class="baselines-tab">
    <div class="bl-toolbar">
      <div class="bl-tools-left">
        <NButton type="primary" size="small" @click="freezeShow = true">
          <template #icon>
            <NIcon><LockClosedOutline /></NIcon>
          </template>
          冻结基线
        </NButton>
        <NButton size="small" @click="resetShow = true">重设</NButton>
      </div>
      <NButton size="small" quaternary :loading="loading" @click="load">
        <template #icon>
          <NIcon><RefreshOutline /></NIcon>
        </template>
        刷新
      </NButton>
    </div>

    <NSpin v-if="loading" class="tab-spin" />
    <NResult v-else-if="loadError" status="error" title="基线加载失败" description="后端服务异常或无权限">
      <template #footer>
        <NButton @click="load">重试</NButton>
      </template>
    </NResult>
    <NEmpty v-else-if="!baselines.length" description="暂无基线，冻结后可跟踪计划偏差" class="tab-empty">
      <template #extra>
        <NButton size="small" type="primary" @click="freezeShow = true">冻结基线</NButton>
      </template>
    </NEmpty>

    <template v-else>
      <div class="pv-panel bl-table-panel">
        <NTable :single-line="false" size="small" class="bl-table">
          <thead>
            <tr>
              <th>版本号</th>
              <th>名称</th>
              <th>冻结人</th>
              <th>冻结时间</th>
              <th>关联变更</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="b in baselines" :key="b.id">
              <td class="bl-version">V{{ b.versionNo }}</td>
              <td class="bl-name-cell">{{ b.name || `基线 V${b.versionNo}` }}</td>
              <td>{{ b.frozenName || '—' }}</td>
              <td>{{ fmtTime(b.frozenAt) }}</td>
              <td class="bl-change-cell">{{ changeText(b) }}</td>
              <td>
                <div class="row-actions">
                  <NButton size="tiny" quaternary type="primary" @click="compareId = String(b.id)">偏差对比</NButton>
                  <NPopconfirm @positive-click="remove(b)">
                    <template #trigger>
                      <NButton size="tiny" quaternary type="error" :loading="busyId === String(b.id)">删除</NButton>
                    </template>
                    删除基线及其快照明细，确认删除 V{{ b.versionNo }}？
                  </NPopconfirm>
                </div>
              </td>
            </tr>
          </tbody>
        </NTable>
      </div>

      <BaselineComparePanel v-if="compareBaseline" :baseline="compareBaseline" @close="compareId = null" />
    </template>

    <BaselineFreezeModal v-model:show="freezeShow" :project-id="projectId" @done="onDone" />
    <BaselineResetModal v-model:show="resetShow" :project-id="projectId" @done="onDone" />
  </div>
</template>

<style scoped>
.baselines-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.bl-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}
.bl-tools-left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.tab-spin {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}
.tab-empty {
  padding: 48px 0;
}
/* 20261127-chenweihua：兜底面板外观——.pv-panel 全局样式作用域在 .pm-page/.pv-app 下，详情外壳未必带该祖先 */
.baselines-tab .pv-panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: 6px;
  min-width: 0;
}
.bl-table-panel {
  padding: 8px 16px 12px;
}
.bl-table th {
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
}
.bl-table td {
  font-size: 13px;
  color: var(--text-1);
  padding-top: 10px;
  padding-bottom: 10px;
}
.bl-version {
  font-weight: 600;
  white-space: nowrap;
}
.bl-name-cell {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bl-change-cell {
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-2);
}
.row-actions {
  display: flex;
  gap: 2px;
  white-space: nowrap;
}
</style>
