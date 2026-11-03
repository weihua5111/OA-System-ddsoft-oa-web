<script setup lang="ts">
/**
 * 文档「上传文件」面板
 *
 * 20261030-chenweihua：原型的工具栏「上传文件」点开就是这个面板 ——
 * 上传到：<目录> → 拖拽区 → 待传文件列表（每行带「暂停 取消」/「重传 取消」）→ 底部「保存 / 取消」。
 * 原来这里是「选完文件立刻上传」，没有上传目标目录、没有失败重传、没有取消，
 * 与原型的操作链差了一整段，所以单独做成面板。
 *
 * <p>20261030-chenweihua：**后端只有整文件上传接口**（fe/file-manager/upload 收 FormData），
 * 没有分片 / 断点续传 / 进度回调 ⇒
 * - 「暂停」保留按钮但禁用，并写明缺的是哪一块（BP-05），不给点了没反应的死按钮；
 * - 进度用真实状态（正在上传 / 上传成功 / 上传失败 / 上传完成）表示，不画假的百分比；
 * - 「重传」是能做的：拿同一个文件再调一次上传接口；
 * - 「取消」只从待传清单里移除该行（文件还没传，后端什么也没发生）。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { UploadSettledFileInfo } from 'naive-ui';
import { fileUpload } from '@/service/api/filemanager';
import { formatFileSize } from '@/views/crms/office/document/documentColumns';
import type { FolderItem } from '@/types/api/filemanager';

interface Props {
  /** 弹窗开关 */
  show: boolean;
  /** 当前所在目录（进入子目录后上传的默认落点） */
  parentId?: number;
  /** 目标目录候选（后端只能给当前用户可见的文件夹） */
  folders: FolderItem[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  /** 上传完成 */
  uploaded: [];
}>();

/** 一个待传文件的状态 */
type UploadStatus = 'pending' | 'uploading' | 'success' | 'failed';

/** 待传文件 */
interface UploadTask {
  /** 行 key */
  key: string;
  /** 原生文件对象 */
  file: File;
  /** 文件名（带后缀，原型上传列表里就是这么写的） */
  name: string;
  /** 字节数 */
  size: number;
  /** 当前状态 */
  status: UploadStatus;
}

/**
 * 原型上传列表里的行内动作。
 *
 * 20261030-chenweihua：原型里「暂停」「取消」是并排的两个链接，
 * 这里按原型把同一行的动作记成一串文案，渲染时再拆开 ——
 * 这样「上传中」与「上传失败」两行的动作不会各写一遍、慢慢写出两套口径。
 */
const ROW_ACTION_TEXT: Record<UploadStatus, string> = {
  pending: '取消',
  uploading: '暂停 取消',
  success: '',
  failed: '重传 取消'
};

/** 行内动作 → 处理器 */
const ROW_ACTION_KEY: Record<string, 'pause' | 'cancel' | 'retry'> = {
  暂停: 'pause',
  取消: 'cancel',
  重传: 'retry'
};

/** 上传状态的中文写法（原型《文档管理》上传面板上的状态词） */
const STATUS_TEXT: Record<UploadStatus, string> = {
  pending: '待上传',
  uploading: '正在上传',
  success: '上传成功',
  failed: '上传失败'
};

const message = useMessage();

const tasks = ref<UploadTask[]>([]);
const submitting = ref(false);
/** 目标目录；0 = 我的文档（根目录） */
const targetId = ref(0);

/** 目标目录选项 */
const targetOptions = computed(() => {
  const options: { label: string; value: number }[] = [{ label: '我的文档', value: 0 }];
  // 20261030-chenweihua：正处在子目录时，当前目录要能选回去（后端只给平铺的文件夹列表）
  if (props.parentId !== undefined && !options.some(item => item.value === props.parentId)) {
    options.push({ label: '当前目录', value: props.parentId });
  }
  props.folders.forEach(folder => {
    options.push({ label: folder.fileName, value: folder.id });
  });
  return options;
});

/** 清单汇总：「选中3个文件，共300KB」 */
const summaryText = computed(() => {
  const total = tasks.value.reduce((sum, task) => sum + task.size, 0);
  return `选中${tasks.value.length}个文件，共${formatFileSize(total)}`;
});

/** 某一行的动作 */
function rowActionsOf(status: UploadStatus): { key: 'pause' | 'cancel' | 'retry'; label: string }[] {
  const text = ROW_ACTION_TEXT[status];
  if (!text) return [];
  return text.split(' ').map(label => ({ key: ROW_ACTION_KEY[label] ?? 'cancel', label }));
}

/** 状态文案 */
function statusTextOf(status: UploadStatus): string {
  return STATUS_TEXT[status];
}

/** NUpload 选中文件 */
function handleChange(options: { file: UploadSettledFileInfo; fileList: UploadSettledFileInfo[] }): void {
  const raw = options.file?.file;
  if (!raw) return;
  const task: UploadTask = {
    key: `${raw.name}-${raw.size}-${tasks.value.length}`,
    file: raw,
    name: raw.name,
    size: raw.size,
    status: 'pending'
  };
  tasks.value = [...tasks.value, task];
}

/** 移除一行（只影响本地清单，后端还没收到这个文件） */
function removeTask(key: string): void {
  tasks.value = tasks.value.filter(task => task.key !== key);
}

/** 单个文件上传 */
async function uploadTask(task: UploadTask): Promise<boolean> {
  task.status = 'uploading';
  const formData = new FormData();
  formData.append('file', task.file);
  if (targetId.value) formData.append('parentId', String(targetId.value));
  try {
    await fileUpload(formData);
    task.status = 'success';
    return true;
  } catch {
    task.status = 'failed';
    return false;
  }
}

/** 行内动作 */
function runAction(action: 'pause' | 'cancel' | 'retry', task: UploadTask): void {
  if (action === 'cancel') {
    removeTask(task.key);
    return;
  }
  if (action === 'pause') {
    message.warning('后端暂未提供分片 / 断点续传接口，暂停不了（BP-05）。');
    return;
  }
  uploadTask(task).catch(() => undefined);
}

/** 保存：把待传与失败的文件都传一遍 */
async function handleSave(): Promise<void> {
  const pending = tasks.value.filter(task => task.status === 'pending' || task.status === 'failed');
  if (!pending.length) {
    message.warning('没有待上传的文件');
    return;
  }
  submitting.value = true;
  const results = await Promise.allSettled(pending.map(task => uploadTask(task)));
  submitting.value = false;
  const failed = results.filter(result => result.status === 'rejected').length;
  if (failed) {
    message.warning(`上传失败 ${failed} 个（原因见全局提示），可在列表里重传。`);
    return;
  }
  const stillFailed = tasks.value.filter(task => task.status === 'failed').length;
  if (stillFailed) {
    message.warning(`上传失败 ${stillFailed} 个（原因见全局提示），可在列表里重传。`);
    return;
  }
  emit('uploaded');
  emit('update:show', false);
}

watch(
  () => props.show,
  value => {
    if (!value) return;
    tasks.value = [];
    targetId.value = props.parentId ?? 0;
  }
);
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="crm-document-upload"
    title="文件上传"
    :bordered="false"
    @update:show="v => emit('update:show', v)"
  >
    <NSpace vertical :size="12">
      <NForm class="crm-form-grid" label-placement="left" label-width="72" size="small">
        <NFormItem label="上传到：">
          <NSelect
            :value="targetId"
            :options="targetOptions"
            :disabled="submitting"
            placeholder="我的文档"
            @update:value="v => (targetId = v)"
          />
        </NFormItem>
      </NForm>

      <NUpload :default-upload="false" :show-file-list="false" multiple @change="handleChange">
        <NUploadDragger>
          <div class="crm-document-upload__drop">点击或拖动文件上传</div>
          <div class="crm-document-upload__tip">
            支持单个或批量上传，支持格式：.rar .zip .doc .docx .pdf 单个文件最大不超过30M
          </div>
        </NUploadDragger>
      </NUpload>

      <div v-if="tasks.length" class="crm-document-upload__list">
        <div v-for="task in tasks" :key="task.key" class="crm-document-upload__row">
          <span class="crm-document-upload__name">{{ task.name }}</span>
          <span class="crm-document-upload__size">{{ formatFileSize(task.size) }}</span>
          <NTag
            size="tiny"
            :bordered="false"
            :type="task.status === 'failed' ? 'error' : task.status === 'success' ? 'success' : 'default'"
          >
            {{ statusTextOf(task.status) }}
          </NTag>
          <span class="crm-document-upload__actions">
            <a
              v-for="action in rowActionsOf(task.status)"
              :key="action.key"
              class="crm-document-upload__action"
              :class="{ 'crm-document-upload__action--off': action.key === 'pause' }"
              @click="runAction(action.key, task)"
            >
              {{ action.label }}
            </a>
          </span>
        </div>
      </div>

      <NText depth="3" class="crm-document-upload__summary">{{ summaryText }}</NText>
    </NSpace>

    <NAlert type="info" :bordered="false" size="small" class="crm-document-upload__tip">
      后端只提供整文件上传（fe/file-manager/upload），没有分片 / 断点续传 / 进度回调，
      所以「暂停」暂时停不了（BP-05）；上传失败的文件可以在列表里「重传」。
    </NAlert>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSave">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-document-upload {
  width: 760px;
}

.crm-document-upload__drop {
  font-size: 15px;
  padding: 18px 0 6px;
}

.crm-document-upload__tip {
  font-size: 12px;
  opacity: 0.6;
  padding-bottom: 14px;
}

.crm-document-upload__list {
  border: 1px solid rgb(var(--n-border-color));
  border-radius: 3px;
  max-height: 240px;
  overflow: auto;
}

.crm-document-upload__row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border-bottom: 1px solid rgb(var(--n-border-color));
  font-size: 13px;
}

.crm-document-upload__row:last-child {
  border-bottom: none;
}

.crm-document-upload__name {
  flex: 1;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.crm-document-upload__size {
  font-size: 12px;
  opacity: 0.65;
}

.crm-document-upload__actions {
  display: inline-flex;
  gap: 10px;
}

.crm-document-upload__action {
  cursor: pointer;
  color: #2080f0;
}

.crm-document-upload__action--off {
  cursor: not-allowed;
  opacity: 0.5;
}

.crm-document-upload__summary {
  font-size: 12px;
}

.crm-document-upload__tip {
  margin-top: 10px;
}
</style>
