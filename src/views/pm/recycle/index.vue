<script setup lang="ts">
// 20261127-chenweihua：回收站——软删对象保留 30 天；恢复级联关联对象，彻底删除立即物理清理
import { computed, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import { RefreshOutline } from '@vicons/ionicons5';
import { pmProjectApi, pmRecycleApi } from '@/service/api/pm';
import PvPage from '@/views/partner/components/PvPage.vue';
import type { PmPageResult, PmRecycle } from '@/types/api/pm';

const message = useMessage();
const dialog = useDialog();

const rows = ref<PmRecycle[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const loading = ref(false);
const loadError = ref(false);
const projectFilter = ref<string | null>(null);
const acting = ref('');

const TYPE_LABEL: Record<string, string> = {
  project: '项目',
  task: '任务',
  risk: '风险',
  issue: '问题',
  change: '变更',
  worklog: '工时',
  document: '文档',
  milestone: '里程碑',
  iteration: '迭代',
  stage: '阶段',
  baseline: '基线',
  attachment: '附件',
  comment: '评论'
};

const projects = ref<{ id: string; name: string }[]>([]);
const projectOptions = computed(() => projects.value.map(p => ({ label: p.name, value: p.id })));
const projectName = (id: string): string => projects.value.find(p => String(p.id) === String(id))?.name || '—';

async function loadProjects(): Promise<void> {
  try {
    const data = await pmProjectApi.page({ pageNum: 1, pageSize: 200 });
    projects.value = (data?.rows ?? []).map(p => ({ id: p.id, name: p.name }));
  } catch {
    // 项目下拉加载失败不阻塞回收站主表，筛选仍可按全部查询
  }
}

async function load(): Promise<void> {
  loading.value = true;
  loadError.value = false;
  try {
    const data = await pmRecycleApi.page({
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      projectId: projectFilter.value ?? undefined
    });
    // 20261127-chenweihua：后端 PmRecycleController 目前直返 IPage（records），契约 PmPageResult 是 rows；
    // 两种口径都认，避免后端未包 TableDataInfo 时表空白（缺口已报告）
    const page = data as (PmPageResult<PmRecycle> & { records?: PmRecycle[] }) | null;
    rows.value = page?.rows ?? page?.records ?? [];
    total.value = page?.total ?? 0;
  } catch {
    // 业务错误全局已提示，这里只落错误态
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}
loadProjects();
load();

function onFilterChange(): void {
  pageNum.value = 1;
  load();
}

function onPageChange(page: number): void {
  pageNum.value = page;
  load();
}

/** 剩余天数 = 30 − 已删天数；到期由后端定时任务物理清理 */
function remainDays(row: PmRecycle): number | null {
  if (!row.deletedAt) return null;
  return 30 - dayjs().diff(dayjs(row.deletedAt), 'day');
}

/** ≤3 天红、≤7 天黄，其余常规色（拆函数避开嵌套三元） */
function remainClass(row: PmRecycle): string {
  const d = remainDays(row);
  if (d === null || d <= 0) return '';
  if (d <= 3) return 'remain-danger';
  if (d <= 7) return 'remain-warn';
  return '';
}

function restore(row: PmRecycle): void {
  dialog.warning({
    title: '恢复对象',
    content: `将恢复「${row.targetName || TYPE_LABEL[row.targetType] || row.targetType}」，并级联恢复关联对象（评论 / 工时 / 依赖 / 附件）。确认恢复？`,
    positiveText: '恢复',
    negativeText: '取消',
    onPositiveClick: async () => {
      acting.value = row.id;
      try {
        await pmRecycleApi.restore(row.id);
        message.success('已恢复，关联对象一并还原');
        afterMutation();
      } catch {
        // 业务错误全局已提示
      } finally {
        acting.value = '';
      }
    }
  });
}

async function purge(row: PmRecycle): Promise<void> {
  acting.value = row.id;
  try {
    await pmRecycleApi.purge(row.id);
    message.success('已彻底删除');
    afterMutation();
  } catch {
    // 业务错误全局已提示
  } finally {
    acting.value = '';
  }
}

/** 当前页删空且非首页时回退一页，避免停在空页 */
function afterMutation(): void {
  if (rows.value.length <= 1 && pageNum.value > 1) pageNum.value -= 1;
  load();
}
</script>

<template>
  <PvPage title="回收站" desc="软删对象保留 30 天，到期由定时任务物理清理；恢复会级联还原关联对象">
    <template #actions>
      <NButton size="small" @click="load">
        <template #icon>
          <NIcon :size="14"><RefreshOutline /></NIcon>
        </template>
        刷新
      </NButton>
    </template>

    <div class="pv-panel">
      <!-- 20261127-chenweihua：标题与筛选条同排，省掉正文最上面一行 -->
      <div class="panel-head">
        <h3 class="panel-title">已删除对象</h3>
        <span class="panel-extra">共 {{ total }} 条</span>
        <div class="toolbar">
          <span class="filter-label">项目</span>
          <NSelect
            v-model:value="projectFilter"
            size="small"
            clearable
            filterable
            placeholder="全部项目"
            :options="projectOptions"
            class="project-select"
            @update:value="onFilterChange"
          />
        </div>
      </div>

      <NSpin :show="loading">
        <NResult v-if="loadError" status="error" title="加载回收站失败" description="请检查网络或稍后重试" size="small">
          <template #footer>
            <NButton size="small" @click="load">重试</NButton>
          </template>
        </NResult>
        <NEmpty v-else-if="!rows.length && !loading" description="回收站为空" />
        <template v-else>
          <div class="table-wrap">
            <table class="pm-table">
              <thead>
                <tr>
                  <th class="c-type">对象类型</th>
                  <th class="c-name">名称</th>
                  <th class="c-project">项目</th>
                  <th class="c-user">删除人</th>
                  <th class="c-time">删除时间</th>
                  <th class="c-remain">剩余天数</th>
                  <th class="c-ops">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in rows" :key="row.id">
                  <td class="c-type">
                    <NTag size="small" :bordered="false">{{ TYPE_LABEL[row.targetType] || row.targetType }}</NTag>
                  </td>
                  <td class="c-name">
                    <span class="name-main">{{ row.targetName || '—' }}</span>
                  </td>
                  <td class="c-project">
                    <span class="name-sub">{{ projectName(row.projectId) }}</span>
                  </td>
                  <td class="c-user">{{ row.deletedName || '—' }}</td>
                  <td class="c-time">{{ row.deletedAt ? dayjs(row.deletedAt).format('YYYY-MM-DD HH:mm') : '—' }}</td>
                  <td class="c-remain">
                    <span v-if="remainDays(row) === null">—</span>
                    <NTag v-else-if="(remainDays(row) ?? 0) <= 0" size="small" :bordered="false" type="error">
                      已到期
                    </NTag>
                    <span v-else :class="remainClass(row)">{{ remainDays(row) }} 天</span>
                  </td>
                  <td class="c-ops">
                    <NButton size="tiny" text type="primary" :loading="acting === row.id" @click="restore(row)">
                      恢复
                    </NButton>
                    <NPopconfirm @positive-click="purge(row)">
                      <template #trigger>
                        <NButton size="tiny" text type="error">彻底删除</NButton>
                      </template>
                      <span class="purge-warn">
                        彻底删除后不可恢复，关联对象一并物理清理。确认删除「{{ row.targetName || '该对象' }}」？
                      </span>
                    </NPopconfirm>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="pager">
            <NPagination
              :page="pageNum"
              :page-size="pageSize"
              :item-count="total"
              size="small"
              @update:page="onPageChange"
            />
          </div>
        </template>
      </NSpin>
    </div>
  </PvPage>
</template>

<style scoped>
/* 20261127-chenweihua：.pv-panel 全局类仅在 partner-shell 的 .pv-app 下生效，
   PM 外壳只提供 --pv-* 令牌、不提供该类样式，这里按同一口径就地兜底（与类型配置页一致） */
.pv-panel {
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
  padding: 16px 20px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}
.panel-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  white-space: nowrap;
}
.panel-extra {
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}
.filter-label {
  font-size: 12px;
  color: var(--text-2);
}
.project-select {
  width: 260px;
}
/* 20261127-chenweihua：固定列宽会吃满容器，名称列没有宽度会被压成一字一行；
   给表格最小宽 + 横向滚动，窄屏下滚动而不是挤压 */
.table-wrap {
  overflow-x: auto;
}
.pm-table {
  width: 100%;
  min-width: 900px;
  border-collapse: collapse;
}
.pm-table th {
  padding: 0 12px;
  height: 36px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  text-align: left;
  background: var(--fill-2);
  border-bottom: 1px solid var(--line-color);
}
.pm-table td {
  padding: 0 12px;
  height: 46px;
  font-size: 13px;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
  white-space: nowrap;
}
.pm-table tbody tr:hover {
  background: var(--hover-bg-color);
}
.c-type {
  width: 90px;
}
.c-name {
  min-width: 160px;
}
.c-project {
  width: 180px;
}
.c-user {
  width: 100px;
}
.c-time {
  width: 150px;
}
.c-remain {
  width: 90px;
}
.c-ops {
  width: 140px;
}
.c-ops .n-button + .n-button {
  margin-left: 10px;
}
.name-main {
  font-weight: 500;
}
.name-sub {
  font-size: 12px;
  color: var(--text-2);
}
.remain-warn {
  color: rgb(var(--warning-color));
}
.remain-danger {
  color: rgb(var(--error-color));
}
.purge-warn {
  color: rgb(var(--error-color));
}
.pager {
  display: flex;
  justify-content: flex-end;
  padding-top: 12px;
}
</style>
