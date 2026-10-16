<script setup lang="ts">
/**
 * 合同内容预览组件
 * FlowEngine - 合同管理模块
 * 功能：展示合同内容，支持富文本和附件预览
 */
import { defineOptions } from 'vue';
import { computed, onMounted, ref, watch } from 'vue';
import { h } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NIcon,
  NImage,
  NModal,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { DownloadOutline } from '@vicons/ionicons5';
import { getContractFilePreviewUrl } from '@/service/api/modules/personnel';
import { type ContractPO } from '@/types/api/personnel';

// 使用 h 函数
import { openFilePreview } from '@/components/file-viewer';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
const props = defineProps<{
  visible: boolean;
  contract?: ContractPO | null;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
}>();

defineOptions({ name: 'ContractContentPreview' });

const message = useMessage();

// 加载状态
const loading = ref(false);

// 附件表格列
const attachmentColumns: DataTableColumns<any> = [
  {
    title: '文件名',
    key: 'fileName',
    ellipsis: { tooltip: true }
  },
  {
    title: '文件大小',
    key: 'fileSize',
    width: 100,
    render: row => {
      if (!row.fileSize) return '-';
      return formatFileSize(row.fileSize);
    }
  },
  {
    title: '类型',
    key: 'fileType',
    width: 80,
    render: row => {
      const ext = row.fileName?.split('.').pop()?.toLowerCase() || '';
      return ext.toUpperCase();
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render: row =>
      h(
        NSpace,
        { size: 12 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                text: true,
                onClick: () => handlePreview(row)
              },
              { default: () => '预览' }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'info',
                text: true,
                onClick: () => handleDownload(row)
              },
              { default: () => '下载' }
            )
          ]
        }
      )
  }
];

// 计算文件列表
const fileList = computed(() => {
  if (!props.contract?.dataFileList) return [];
  return props.contract.dataFileList;
});

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
}

// 格式化文件大小
function formatFileSize(bytes: number): string {
  if (!bytes) return '-';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Number.parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
}

// 判断文件类型
function getFileType(fileName: string): 'image' | 'pdf' | 'word' | 'excel' | 'other' {
  const ext = fileName?.split('.').pop()?.toLowerCase() || '';
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext)) return 'image';
  if (ext === 'pdf') return 'pdf';
  if (['doc', 'docx'].includes(ext)) return 'word';
  if (['xls', 'xlsx'].includes(ext)) return 'excel';
  return 'other';
}

// 获取文件图标
function getFileIcon(fileType: 'image' | 'pdf' | 'word' | 'excel' | 'other') {
  const iconMap = {
    image: 'i-ant-design-picture-outlined',
    pdf: 'i-ant-design-file-pdf-outlined',
    word: 'i-ant-design-file-word-outlined',
    excel: 'i-ant-design-file-excel-outlined',
    other: 'i-ant-design-file-outlined'
  };
  return iconMap[fileType] || iconMap.other;
}

// 预览文件
function handlePreview(file: any) {
  if (!file?.filePath) {
    message.warning('文件路径不存在');
    return;
  }
  openFilePreview({
    fileName: file.fileName || '文件',
    fileHref: file.filePath,
    fileSize: file.fileSize ?? file.size ?? null
  });
}

// 下载文件
function handleDownload(file: any) {
  if (!file?.filePath) {
    message.warning('文件路径不存在');
    return;
  }

  const link = document.createElement('a');
  link.href = `/api${file.filePath}`;
  link.download = file.fileName || '下载文件';
  link.click();
  message.success('下载开始');
}

// 批量下载
function handleBatchDownload() {
  if (fileList.value.length === 0) {
    message.warning('没有可下载的文件');
    return;
  }

  fileList.value.forEach((file, index) => {
    setTimeout(() => {
      handleDownload(file);
    }, index * 500); // 间隔500ms避免浏览器拦截
  });
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="`合同内容预览 - ${contract?.title || ''}`"
    style="width: 900px; max-height: 90vh"
    :mask-closable="false"
    :segmented="{ content: true, footer: true }"
    @update:show="handleClose"
  >
    <div class="preview-container">
      <!-- 合同基本信息 -->
      <NCard title="合同信息" size="small" class="info-card">
        <NDescriptions :column="3" label-placement="left" size="small">
          <NDescriptionsItem label="合同类型">
            <NTag v-if="contract?.type" size="small" :type="contract.type === 'formal' ? 'success' : 'info'">
              {{
                contract.type === 'formal'
                  ? '正式合同'
                  : contract.type === 'temp'
                    ? '临时合同'
                    : contract.type === 'intern'
                      ? '实习协议'
                      : '劳务合同'
              }}
            </NTag>
            <span v-else>-</span>
          </NDescriptionsItem>
          <NDescriptionsItem label="签订员工">
            {{ contract?.name || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="签订部门">
            {{ contract?.departmentName || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="开始时间">
            {{ contract?.startTime || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="结束时间">
            {{ contract?.endTime || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="合同年限">
            {{ contract?.numberOfYears ? `${contract.numberOfYears}年` : '-' }}
          </NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <!-- 合同内容 -->
      <NCard title="合同正文" size="small" class="content-card">
        <div v-if="contract?.content" class="content-html" v-html="sanitizeRichTextHtml(contract.content)"></div>
        <NEmpty v-else description="暂无合同内容" />
      </NCard>

      <!-- 合同附件 -->
      <NCard title="合同附件" size="small" class="attachment-card">
        <template v-if="fileList.length > 0">
          <div class="batch-actions">
            <NButton size="small" @click="handleBatchDownload">
              <template #icon>
                <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
              </template>
              批量下载
            </NButton>
          </div>
          <NDataTable
            :columns="attachmentColumns"
            :data="fileList"
            :bordered="true"
            size="small"
            :pagination="false"
            class="mt-8"
          />
        </template>
        <NEmpty v-else description="暂无附件" />
      </NCard>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.preview-container {
  min-height: 400px;
}

.info-card {
  margin-bottom: 16px;
}

.content-card {
  margin-bottom: 16px;
}

.content-html {
  padding: 16px;
  background: #f9f9f9;
  border-radius: 6px;
  line-height: 1.8;
  max-height: 400px;
  overflow-y: auto;
}

.content-html :deep(p) {
  margin-bottom: 12px;
}

.content-html :deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin: 12px 0;
}

.content-html :deep(td),
.content-html :deep(th) {
  border: 1px solid #ddd;
  padding: 8px;
}

.attachment-card {
  margin-bottom: 16px;
}

.mt-8 {
  margin-top: 8px;
}

.batch-actions {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}
</style>
