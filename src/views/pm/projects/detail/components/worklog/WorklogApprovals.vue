<script setup lang="ts">
// 20261127-chenweihua：工时审批队列——只取 submitted；通过即计入 AC，
// 驳回必须带理由（记录回草稿）；支持勾选批量通过/驳回。
import { h, reactive, ref } from 'vue';
import { NButton, NSpace, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { RefreshOutline } from '@vicons/ionicons5';
import { pmWorklogApi } from '@/service/api/pm';
import { requestErrorText } from '@/utils/info';
import type { PmTask, PmWorklog } from '@/types/api/pm';
import { pmSettle } from '../../../components/pm-data';
import { taskNameOf, workTypeName } from './worklogShared';

const props = defineProps<{ projectId: string; tasks: PmTask[] }>();
const emit = defineEmits<{ (e: 'changed'): void }>();

const message = useMessage();
const loading = ref(false);
const loadFailed = ref(false);
const rows = ref<PmWorklog[]>([]);
const checkedIds = ref<string[]>([]);
const busy = ref(false);
const rejectShow = ref(false);
const rejectIds = ref<string[]>([]);
const rejectReason = ref('');

const pagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: (info: { itemCount?: number }) => `共 ${info.itemCount ?? 0} 条`
});

async function load() {
  loading.value = true;
  loadFailed.value = false;
  const res = await pmSettle(() =>
    pmWorklogApi.page({
      projectId: props.projectId,
      status: 'submitted',
      pageNum: pagination.page,
      pageSize: pagination.pageSize
    })
  );
  loading.value = false;
  if (!res.ok) {
    loadFailed.value = true;
    return;
  }
  rows.value = res.data?.rows ?? [];
  pagination.itemCount = Number(res.data?.total ?? 0);
  checkedIds.value = [];
}

function onPageChange(page: number) {
  pagination.page = page;
  load();
}

function onPageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  load();
}

function onCheck(keys: Array<string | number>) {
  checkedIds.value = keys.map(String);
}

async function approve(ids: string[]) {
  if (!ids.length) return;
  busy.value = true;
  const res = await pmSettle(() => pmWorklogApi.approve(ids, true));
  busy.value = false;
  if (!res.ok) {
    message.error(requestErrorText(res.error, '审批失败'));
    return;
  }
  message.success('已通过，工时成本计入项目实际成本');
  emit('changed');
  await load();
}

function openReject(ids: string[]) {
  if (!ids.length) return;
  rejectIds.value = ids;
  rejectReason.value = '';
  rejectShow.value = true;
}

async function confirmReject() {
  const reason = rejectReason.value.trim();
  if (!reason) {
    message.warning('驳回必须填写理由');
    return;
  }
  busy.value = true;
  const res = await pmSettle(() => pmWorklogApi.approve(rejectIds.value, false, reason));
  busy.value = false;
  if (!res.ok) {
    message.error(requestErrorText(res.error, '驳回失败'));
    return;
  }
  message.success('已驳回，记录退回草稿');
  rejectShow.value = false;
  emit('changed');
  await load();
}

// 渲染函数里 N 组件必须显式 import（unplugin 只解析模板）
const columns: DataTableColumns<PmWorklog> = [
  { type: 'selection' },
  { title: '日期', key: 'workDate', width: 108 },
  {
    title: '任务',
    key: 'taskId',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: row => taskNameOf(props.tasks, row.taskId)
  },
  { title: '人员', key: 'userName', width: 90, render: row => row.userName || '—' },
  {
    title: '小时',
    key: 'hours',
    width: 76,
    render: row =>
      h(
        'span',
        { style: Number(row.hours) < 0 ? 'color: rgb(var(--error-color)); font-weight: 500' : 'font-weight: 500' },
        String(Number(row.hours ?? 0))
      )
  },
  { title: '类型', key: 'workType', width: 76, render: row => workTypeName(row.workType) },
  { title: '备注', key: 'remark', minWidth: 160, ellipsis: { tooltip: true }, render: row => row.remark || '—' },
  {
    title: '操作',
    key: 'actions',
    width: 132,
    render: row =>
      h(NSpace, { size: 4, wrap: false }, () => [
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            type: 'success',
            disabled: busy.value,
            onClick: () => approve([String(row.id)])
          },
          () => '通过'
        ),
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            type: 'error',
            disabled: busy.value,
            onClick: () => openReject([String(row.id)])
          },
          () => '驳回'
        )
      ])
  }
];

defineExpose({ load });
load();
</script>

<template>
  <div class="wl-approvals">
    <div class="toolbar">
      <NButton size="small" type="primary" :disabled="!checkedIds.length" :loading="busy" @click="approve(checkedIds)">
        批量通过{{ checkedIds.length ? `（${checkedIds.length}）` : '' }}
      </NButton>
      <NButton size="small" type="error" quaternary :disabled="!checkedIds.length" @click="openReject(checkedIds)">
        批量驳回
      </NButton>
      <span class="toolbar-hint">审批人：项目负责人或管理员；通过后计入实际成本，驳回退回草稿</span>
      <NButton size="small" quaternary :loading="loading" @click="load">
        <template #icon>
          <NIcon><RefreshOutline /></NIcon>
        </template>
        刷新
      </NButton>
    </div>

    <NSpin :show="loading">
      <div class="table-body">
        <NResult v-if="loadFailed" status="error" title="审批队列加载失败" description="网络或服务异常，请重试">
          <template #footer>
            <NButton @click="load">重试</NButton>
          </template>
        </NResult>
        <NEmpty v-else-if="!loading && rows.length === 0" description="暂无待审批工时" />
        <NDataTable
          v-else
          remote
          :columns="columns"
          :data="rows"
          :pagination="pagination"
          :bordered="false"
          :scroll-x="960"
          size="small"
          :row-key="(r: PmWorklog) => String(r.id)"
          :checked-row-keys="checkedIds"
          @update:checked-row-keys="onCheck"
          @update:page="onPageChange"
          @update:page-size="onPageSizeChange"
        />
      </div>
    </NSpin>

    <NModal
      v-model:show="rejectShow"
      preset="card"
      title="驳回工时"
      class="worklog-approvals-modal"
      :mask-closable="false"
    >
      <p class="reject-hint">将驳回 {{ rejectIds.length }} 条工时记录，记录退回草稿由本人修改后重新提交。</p>
      <NInput v-model:value="rejectReason" type="textarea" :rows="3" maxlength="300" placeholder="驳回理由（必填）" />
      <template #footer>
        <div class="modal-footer">
          <NButton @click="rejectShow = false">取消</NButton>
          <NButton type="error" :loading="busy" @click="confirmReject">确认驳回</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.worklog-approvals-modal {
  width: 480px;
  max-width: calc(100vw - 32px);
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.toolbar-hint {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
  text-align: right;
}
.table-body {
  min-height: 200px;
}
.reject-hint {
  margin: 0 0 12px;
  font-size: 12px;
  color: var(--text-2);
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
