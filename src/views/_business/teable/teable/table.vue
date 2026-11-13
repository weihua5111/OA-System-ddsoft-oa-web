<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NCheckbox,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  buildTeableShareUrl,
  createTeableField,
  createTeableRecords,
  deleteTeableField,
  deleteTeableRecord,
  disableTeableShare,
  enableTeableShare,
  fetchTeableFields,
  fetchTeableRecords,
  fetchTeableViews,
  refreshTeableShareId,
  updateTeableRecord
} from '@/service/api/teable';
import type { TeableField, TeableFieldType, TeableRecord, TeableView } from '@/service/api/teable';
import { useAuth } from '@/hooks/business/auth';
import { TEABLE_PERMS } from '../perms';

defineOptions({ name: 'TeableTable' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();
const tableId = String(route.params.tableId || '');
const teableOrigin = import.meta.env.VITE_TEABLE_URL || '';

const loading = ref(false);
const fields = ref<TeableField[]>([]);
const views = ref<TeableView[]>([]);
const records = ref<TeableRecord[]>([]);
const currentViewId = ref<string | null>(null);
const page = ref(1);
const pageSize = ref(50);
const total = ref(0);
const search = ref('');

const FIELD_TYPES: { label: string; value: TeableFieldType }[] = [
  { label: '单行文本', value: 'singleLineText' },
  { label: '多行文本', value: 'longText' },
  { label: '数字', value: 'number' },
  { label: '日期', value: 'date' },
  { label: '复选框', value: 'checkbox' },
  { label: '单选', value: 'singleSelect' },
  { label: '多选', value: 'multipleSelect' },
  { label: '评分', value: 'rating' }
];

function cellText(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (Array.isArray(val)) {
    return val
      .map(v =>
        typeof v === 'object' && v !== null
          ? ((v as Record<string, unknown>).title ?? (v as Record<string, unknown>).name ?? JSON.stringify(v))
          : String(v)
      )
      .join(', ');
  }
  if (typeof val === 'object')
    return String(
      (val as Record<string, unknown>).title ?? (val as Record<string, unknown>).name ?? JSON.stringify(val)
    );
  return String(val);
}

const columns = computed<DataTableColumns<TeableRecord>>(() => {
  const cols: DataTableColumns<TeableRecord> = fields.value.map(f => ({
    title: f.name,
    key: f.id,
    minWidth: 140,
    ellipsis: { tooltip: true },
    render: row => cellText(row.fields[f.name] ?? row.fields[f.id])
  }));
  if (hasAuth(TEABLE_PERMS.recordEdit.code) || hasAuth(TEABLE_PERMS.recordRemove.code)) {
    cols.push({
      title: '操作',
      key: '__actions',
      width: 130,
      fixed: 'right',
      render: row =>
        h(NSpace, { size: 4 }, () => [
          hasAuth(TEABLE_PERMS.recordEdit.code)
            ? h(NButton, { size: 'tiny', quaternary: true, onClick: () => openEdit(row) }, () => '编辑')
            : null,
          hasAuth(TEABLE_PERMS.recordRemove.code)
            ? h(
                NPopconfirm,
                { onPositiveClick: () => removeRecord(row) },
                {
                  trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
                  default: () => '确认删除该记录？'
                }
              )
            : null
        ])
    });
  }
  return cols;
});

async function loadMeta() {
  const [f, v] = await Promise.all([fetchTeableFields(tableId), fetchTeableViews(tableId)]);
  fields.value = Array.isArray(f.data) ? f.data : [];
  views.value = Array.isArray(v.data) ? v.data : [];
  if (views.value.length && !currentViewId.value) currentViewId.value = views.value[0].id;
}
async function loadRecords() {
  loading.value = true;
  try {
    const { data, error } = await fetchTeableRecords(tableId, {
      viewId: currentViewId.value || undefined,
      skip: (page.value - 1) * pageSize.value,
      take: pageSize.value,
      search: search.value || undefined,
      fieldKeyType: 'name'
    });
    if (error) {
      message.error(error.message || '加载记录失败');
      records.value = [];
      total.value = 0;
      return;
    }
    records.value = data?.records ?? [];
    total.value = data?.total ?? records.value.length;
  } finally {
    loading.value = false;
  }
}
function onPageChange(p: number) {
  page.value = p;
  loadRecords();
}
function onViewChange(v: string) {
  currentViewId.value = v;
  page.value = 1;
  loadRecords();
}
function onSearch() {
  page.value = 1;
  loadRecords();
}

const showRecord = ref(false);
const savingRecord = ref(false);
const editingId = ref<string | null>(null);
const recordForm = ref<Record<string, unknown>>({});
function openCreate() {
  editingId.value = null;
  recordForm.value = Object.fromEntries(fields.value.map(f => [f.name, f.type === 'checkbox' ? false : '']));
  showRecord.value = true;
}
function openEdit(row: TeableRecord) {
  editingId.value = row.id;
  recordForm.value = Object.fromEntries(
    fields.value.map(f => [f.name, row.fields[f.name] ?? (f.type === 'checkbox' ? false : '')])
  );
  showRecord.value = true;
}
async function saveRecord() {
  savingRecord.value = true;
  try {
    const payload: Record<string, unknown> = {};
    for (const f of fields.value) {
      const v = recordForm.value[f.name];
      if (f.type === 'number') payload[f.name] = v === '' || v === null ? null : Number(v);
      else if (f.type === 'checkbox') payload[f.name] = Boolean(v);
      else payload[f.name] = v === '' ? null : v;
    }
    const { error } = editingId.value
      ? await updateTeableRecord(tableId, editingId.value, payload)
      : await createTeableRecords(tableId, [{ fields: payload }]);
    if (error) {
      message.error(error.message || '保存失败');
      return;
    }
    message.success('已保存');
    showRecord.value = false;
    await loadRecords();
  } finally {
    savingRecord.value = false;
  }
}
async function removeRecord(row: TeableRecord) {
  const { error } = await deleteTeableRecord(tableId, row.id);
  if (error) {
    message.error(error.message || '删除失败');
    return;
  }
  message.success('已删除');
  await loadRecords();
}

const showFields = ref(false);
const newField = ref<{ name: string; type: TeableFieldType }>({ name: '', type: 'singleLineText' });
async function addField() {
  if (!newField.value.name.trim()) {
    message.warning('请输入字段名');
    return;
  }
  const { error } = await createTeableField(tableId, { name: newField.value.name.trim(), type: newField.value.type });
  if (error) {
    message.error(error.message || '添加失败');
    return;
  }
  message.success('字段已添加');
  newField.value = { name: '', type: 'singleLineText' };
  await loadMeta();
}
async function removeField(f: TeableField) {
  const { error } = await deleteTeableField(tableId, f.id);
  if (error) {
    message.error(error.message || '删除失败');
    return;
  }
  message.success('字段已删除');
  await loadMeta();
  await loadRecords();
}

const showShare = ref(false);
const shareView = computed(() => views.value.find(v => v.id === currentViewId.value) || views.value[0]);
const shareUrl = computed(() =>
  shareView.value?.shareId ? buildTeableShareUrl(teableOrigin, shareView.value.shareId) : ''
);
const embedRoute = computed(() =>
  shareView.value?.shareId ? `${window.location.origin}/teable/share/${shareView.value.shareId}` : ''
);
async function toggleShare(enable: boolean) {
  if (!shareView.value) return;
  const { error } = enable
    ? await enableTeableShare(tableId, shareView.value.id)
    : await disableTeableShare(tableId, shareView.value.id);
  if (error) {
    message.error(error.message || '操作失败');
    return;
  }
  message.success(enable ? '已开启分享' : '已关闭分享');
  await loadMeta();
}
async function refreshShare() {
  if (!shareView.value) return;
  const { error } = await refreshTeableShareId(tableId, shareView.value.id);
  if (error) {
    message.error(error.message || '刷新失败');
    return;
  }
  message.success('分享链接已刷新（旧链接失效）');
  await loadMeta();
}
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    message.success('已复制');
  } catch {
    message.warning('复制失败，请手动复制');
  }
}

onMounted(async () => {
  await loadMeta();
  await loadRecords();
});
</script>

<template>
  <div class="teable-table">
    <div class="tt-toolbar">
      <NSpace align="center">
        <NButton quaternary size="small" @click="router.back()">← 返回</NButton>
        <NSelect
          v-if="views.length"
          :value="currentViewId"
          :options="views.map(v => ({ label: v.name, value: v.id }))"
          size="small"
          style="width: 160px"
          @update:value="onViewChange"
        />
        <NInput
          v-model:value="search"
          placeholder="搜索记录"
          size="small"
          clearable
          style="width: 200px"
          @keyup.enter="onSearch"
          @clear="onSearch"
        />
      </NSpace>
      <NSpace>
        <NButton v-if="hasAuth(TEABLE_PERMS.tableEdit.code)" size="small" @click="showFields = true">字段管理</NButton>
        <NButton v-if="hasAuth(TEABLE_PERMS.shareEdit.code)" size="small" @click="showShare = true">分享</NButton>
        <NButton v-if="hasAuth(TEABLE_PERMS.recordAdd.code)" type="primary" size="small" @click="openCreate">
          新增记录
        </NButton>
      </NSpace>
    </div>
    <NSpin :show="loading">
      <NDataTable
        :columns="columns"
        :data="records"
        :row-key="(r: TeableRecord) => r.id"
        :scroll-x="1200"
        size="small"
        :bordered="false"
      />
    </NSpin>
    <div class="tt-pagination">
      <span class="tt-total">共 {{ total }} 条</span>
      <NButton size="tiny" :disabled="page <= 1" @click="onPageChange(page - 1)">上一页</NButton>
      <span class="tt-page">{{ page }}</span>
      <NButton size="tiny" :disabled="page * pageSize >= total" @click="onPageChange(page + 1)">下一页</NButton>
    </div>

    <NModal
      v-model:show="showRecord"
      preset="card"
      :title="editingId ? '编辑记录' : '新增记录'"
      class="tt-modal"
      :mask-closable="false"
    >
      <NForm label-placement="top">
        <NFormItem v-for="f in fields" :key="f.id" :label="f.name">
          <NCheckbox v-if="f.type === 'checkbox'" v-model:checked="recordForm[f.name] as boolean" />
          <NInputNumber v-else-if="f.type === 'number'" v-model:value="recordForm[f.name] as number" class="tt-full" />
          <NInput
            v-else
            v-model:value="recordForm[f.name] as string"
            :type="f.type === 'longText' ? 'textarea' : 'text'"
            :placeholder="f.type === 'date' ? 'YYYY-MM-DD' : ''"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showRecord = false">取消</NButton>
          <NButton type="primary" :loading="savingRecord" @click="saveRecord">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <NDrawer v-model:show="showFields" :width="380">
      <NDrawerContent title="字段管理">
        <NSpace vertical>
          <NCard v-for="f in fields" :key="f.id" size="small" :bordered="true">
            <NSpace justify="space-between" align="center">
              <span>
                {{ f.name }}
                <NTag size="tiny" :bordered="false">{{ f.type }}</NTag>
              </span>
              <NPopconfirm v-if="!f.isPrimary && hasAuth(TEABLE_PERMS.tableEdit.code)" @positive-click="removeField(f)">
                <template #trigger><NButton size="tiny" quaternary type="error">删除</NButton></template>
                删除字段「{{ f.name }}」？该列数据将被清除。
              </NPopconfirm>
            </NSpace>
          </NCard>
        </NSpace>
        <template #footer>
          <NSpace vertical class="tt-full">
            <NInput v-model:value="newField.name" placeholder="新字段名" size="small" />
            <NSelect v-model:value="newField.type" :options="FIELD_TYPES" size="small" />
            <NButton type="primary" size="small" block @click="addField">添加字段</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="showShare" preset="card" title="分享视图" class="tt-modal">
      <NSpace vertical>
        <NSpace align="center">
          <span>当前视图：{{ shareView?.name }}</span>
          <NTag :type="shareView?.enableShare ? 'success' : 'default'" size="small">
            {{ shareView?.enableShare ? '已分享' : '未分享' }}
          </NTag>
        </NSpace>
        <NSpace>
          <NButton v-if="!shareView?.enableShare" type="primary" size="small" @click="toggleShare(true)">
            开启分享
          </NButton>
          <template v-else>
            <NButton size="small" @click="toggleShare(false)">关闭分享</NButton>
            <NButton size="small" @click="refreshShare">刷新链接</NButton>
          </template>
        </NSpace>
        <template v-if="shareUrl">
          <NFormItem label="分享链接（Teable 视图）">
            <NSpace class="tt-full">
              <NInput :value="shareUrl" readonly size="small" />
              <NButton size="small" @click="copyText(shareUrl)">复制</NButton>
            </NSpace>
          </NFormItem>
          <NFormItem label="OA 内嵌链接">
            <NSpace class="tt-full">
              <NInput :value="embedRoute" readonly size="small" />
              <NButton size="small" @click="copyText(embedRoute)">复制</NButton>
            </NSpace>
          </NFormItem>
        </template>
      </NSpace>
    </NModal>
  </div>
</template>

<style scoped>
.teable-table {
  padding: 16px;
}
.tt-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  gap: 12px;
  flex-wrap: wrap;
}
.tt-pagination {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}
.tt-total {
  font-size: 13px;
  color: var(--n-text-color-3, #999);
  margin-right: 8px;
}
.tt-page {
  font-size: 13px;
  min-width: 24px;
  text-align: center;
}
.tt-modal {
  width: 520px;
}
.tt-full {
  width: 100%;
}
</style>
