<script setup lang="ts">
/**
 * 文件协作（§6.4.3）
 * 附件版本管理（历史版本回溯）/ 在线预览（演示占位）/ 文件权限（可下载/仅预览）
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NInput, NModal, NSelect, NSpace, NTag, NText, useMessage } from 'naive-ui';
import { fetchTaskPage } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Task } from '@/types/api/collab-task';

defineOptions({ name: 'CollabTaskCollabFiles' });

const store = useCollabTaskStore();
const message = useMessage();
const tasks = ref<Task[]>([]);

/** 演示文件版本数据（Mock） */
const demoFiles = computed(() => {
  const list: {
    id: string;
    taskId: string;
    taskName: string;
    name: string;
    versions: number;
    size: string;
    updatedBy: string;
    updatedAt: string;
    perm: 'DOWNLOAD' | 'PREVIEW';
  }[] = [];
  tasks.value.slice(0, 12).forEach((t, i) => {
    list.push({
      id: `f${i}`,
      taskId: t.id,
      taskName: t.title,
      name: `${t.code}-交付文档.docx`,
      versions: 1 + (i % 3),
      size: `${(128 + i * 37) % 1024}KB`,
      updatedBy: t.assigneeName || '张伟',
      updatedAt: t.updateTime || t.createTime,
      perm: i % 3 === 0 ? 'PREVIEW' : 'DOWNLOAD'
    });
  });
  return list;
});

const showHistory = ref(false);
const currentFile = ref<(typeof demoFiles.value)[number] | null>(null);
const history = ref<{ v: number; by: string; at: string; note: string }[]>([]);

async function load() {
  tasks.value = (await fetchTaskPage({ pageSize: 100 })).data.list;
}
onMounted(load);
watch(() => store.version, load);

function openHistory(row: (typeof demoFiles.value)[number]) {
  currentFile.value = row;
  history.value = Array.from({ length: row.versions }, (_, i) => ({
    v: i + 1,
    by: row.updatedBy,
    at: row.updatedAt,
    note: i === row.versions - 1 ? '当前版本' : '历史版本'
  })).reverse();
  showHistory.value = true;
}

function preview(row: (typeof demoFiles.value)[number]) {
  message.info(`演示环境不提供真实预览；对接后接入 file-library 在线预览（${row.name}）`);
}

const columns = computed(() => [
  { title: '文件名', key: 'name', ellipsis: { tooltip: true } },
  { title: '所属任务', key: 'taskName', ellipsis: { tooltip: true } },
  { title: '版本数', key: 'versions', width: 90, render: (r: (typeof demoFiles.value)[number]) => `${r.versions} 版` },
  { title: '大小', key: 'size', width: 90 },
  { title: '更新人', key: 'updatedBy', width: 90 },
  { title: '更新时间', key: 'updatedAt', width: 140 },
  {
    title: '权限',
    key: 'perm',
    width: 100,
    render: (r: (typeof demoFiles.value)[number]) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: r.perm === 'DOWNLOAD' ? 'success' : 'info' },
        { default: () => (r.perm === 'DOWNLOAD' ? '可下载' : '仅预览') }
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right' as const,
    render: (r: (typeof demoFiles.value)[number]) =>
      h(
        NSpace,
        { size: 4, wrap: false },
        {
          default: () => [
            h(
              NButton,
              { size: 'tiny', type: 'primary', secondary: true, onClick: () => openHistory(r) },
              { default: () => '版本' }
            ),
            h(NButton, { size: 'tiny', text: true, onClick: () => preview(r) }, { default: () => '预览' })
          ]
        }
      )
  }
]);
</script>

<template>
  <NCard size="small" :bordered="true">
    <template #header>
      <NSpace align="center" justify="space-between" style="width: 100%">
        <span>文件协作（版本管理 / 在线预览 / 权限控制）</span>
        <NButton size="small" secondary disabled>上传文件（演示）</NButton>
      </NSpace>
    </template>
    <NDataTable :columns="columns" :data="demoFiles" :row-key="r => r.id" :pagination="{ pageSize: 10 }" size="small" />
  </NCard>

  <!-- 版本历史 -->
  <NModal v-model:show="showHistory" preset="card" :title="`版本历史：${currentFile?.name}`" style="width: 480px">
    <NEmpty v-if="!history.length" description="暂无版本" />
    <div
      v-for="v in history"
      :key="v.v"
      style="
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 0;
        border-bottom: 1px dashed var(--line-color, #f0f0f0);
        font-size: 13px;
      "
    >
      <NTag size="small" :bordered="false" :color="{ color: '#e8f3ff', textColor: '#2080f0' }">V{{ v.v }}</NTag>
      <span>{{ v.note }}</span>
      <NText depth="3" style="margin-left: auto; font-size: 12px">{{ v.by }} {{ v.at }}</NText>
      <NButton v-if="v.v > 1" size="tiny" text type="primary">回溯</NButton>
    </div>
  </NModal>
</template>
