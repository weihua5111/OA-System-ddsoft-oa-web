<script setup lang="ts">
import { h, ref, watch } from 'vue';
import { NButton, NDataTable, NModal, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchNoteRecords } from '@/service/api/notes';
import type { NoteRecord } from '@/types/api/note';
const props = defineProps<{
  visible: boolean;
  noteId: number | null;
}>();

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void;
}>();

const message = useMessage();

const loading = ref(false);
const records = ref<NoteRecord[]>([]);

const operateTypeMap: Record<string, { label: string; type: string }> = {
  create: { label: '创建', type: 'success' },
  update: { label: '更新', type: 'warning' },
  delete: { label: '删除', type: 'error' },
  restore: { label: '恢复', type: 'info' },
  share: { label: '分享', type: 'primary' },
  like: { label: '点赞', type: 'warning' },
  comment: { label: '评论', type: 'info' }
};

const columns: DataTableColumns<NoteRecord> = [
  {
    title: '操作类型',
    key: 'operateType',
    width: 100,
    render: row => {
      const type = operateTypeMap[row.operateType || row.recordType || ''] || { label: '未知', type: 'default' };
      return h(NTag, { type: type.type as any }, { default: () => type.label });
    }
  },
  {
    title: '操作描述',
    key: 'operateDesc',
    ellipsis: { tooltip: true },
    render: row => row.operateDesc || row.recordInfo || '-'
  },
  {
    title: '操作人',
    key: 'operateName',
    width: 120,
    render: row => row.operateName || row.operateBy || row.userId || '-'
  },
  {
    title: 'IP地址',
    key: 'operateIp',
    width: 130,
    render: row => row.operateIp || row.accIp || '-'
  },
  {
    title: '操作时间',
    key: 'createTime',
    width: 180,
    render: row => row.createTime || row.operationTime || '-'
  }
];

watch(
  () => props.visible,
  async val => {
    if (val && props.noteId) {
      await loadRecords();
    }
  }
);

async function loadRecords() {
  if (!props.noteId) return;
  loading.value = true;
  try {
    records.value = await fetchNoteRecords(props.noteId, 50);
  } catch {
    message.error('加载操作记录失败');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="操作日志"
    style="width: 800px; max-height: 80vh"
    @update:show="val => emit('update:visible', val)"
  >
    <NDataTable
      :columns="columns"
      :data="records"
      :loading="loading"
      :row-key="(row: NoteRecord) => row.id ?? ''"
      :pagination="{ pageSize: 10 }"
    />

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:visible', false)">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
