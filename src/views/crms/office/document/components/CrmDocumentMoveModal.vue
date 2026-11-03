<script setup lang="ts">
/**
 * 文档「移动文件」目标目录选择弹窗
 *
 * 20261027-chenweihua：原型的「移动文件」要选目标目录，
 * 后端 `/fe/file-manager/folders` 能拿到当前用户可见的全部文件夹，
 * `/fe/file-manager/move` 负责移动 —— 这里只做「选目录 + 提交」，
 * 目录树那一层不做（原型是平铺列表）。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { fileFolders, moveFile } from '@/service/api/filemanager';
import type { FolderItem } from '@/types/api/filemanager';

interface Props {
  /** 弹窗开关 */
  show: boolean;
  /** 待移动的文件 id */
  fileIds: number[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  /** 移动完成 */
  moved: [];
}>();

const message = useMessage();
const loading = ref(false);
const submitting = ref(false);
const folders = ref<FolderItem[]>([]);
/** 选中的目标目录 id；0 = 根目录 */
const targetId = ref(0);

/** 目录选项：根目录 + 各级文件夹（根目录用 0 表示，后端不传即为根） */
const folderOptions = computed(() => {
  const options: { label: string; value: number }[] = [{ label: '根目录', value: 0 }];
  folders.value.forEach(folder => {
    options.push({ label: folder.fileName, value: folder.id });
  });
  return options;
});

async function loadFolders(): Promise<void> {
  loading.value = true;
  try {
    const res = await fileFolders();
    folders.value = res.data ?? [];
  } catch {
    // 20261027-chenweihua：请求层已冒泡。
  } finally {
    loading.value = false;
  }
}

async function handleSubmit(): Promise<void> {
  if (!props.fileIds.length) {
    message.warning('至少需选择 1 条数据');
    return;
  }
  submitting.value = true;
  try {
    const target = targetId.value === 0 ? undefined : targetId.value;
    const results = await Promise.allSettled(props.fileIds.map(fileId => moveFile(fileId, target)));
    const failed = results.filter(result => result.status === 'rejected').length;
    if (failed) {
      message.warning(`已移动 ${props.fileIds.length - failed} 个，${failed} 个失败（原因见全局提示）`);
    } else {
      message.success(`已移动 ${props.fileIds.length} 个文件`);
    }
    emit('moved');
    emit('update:show', false);
  } catch {
    // 20261027-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

watch(
  () => props.show,
  value => {
    if (!value) return;
    targetId.value = 0;
    loadFolders().catch(() => undefined);
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="crm-document-move"
    title="移动文件"
    :bordered="false"
    @update:show="v => emit('update:show', v)"
  >
    <NSpace vertical :size="12">
      <NText depth="3">已选择 {{ props.fileIds.length }} 个文件</NText>
      <NForm class="crm-form-grid" label-placement="left" label-width="72" size="small">
        <NFormItem label="移动到：">
          <NSelect
            :value="targetId"
            :options="folderOptions"
            :loading="loading"
            placeholder="选择目标目录"
            @update:value="v => (targetId = v)"
          />
        </NFormItem>
      </NForm>
    </NSpace>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-document-move {
  width: 760px;
}
</style>
