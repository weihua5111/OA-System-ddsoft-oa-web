<script setup lang="ts">
/**
 * 文档「共享文件」分享给用户弹窗
 *
 * 20261027-chenweihua：原型的工具栏上「共享文件⌄」是一个下拉，
 * 下拉里选「共享给用户」后弹这个框：挑人 + 选权限 → 逐个文件调
 * `/fe/file/share/to-user`。批量共享是逐个文件调接口（该接口一次只收一个 fileId），
 * 所以用 allSettled 并发，失败条数单独提示。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { fetchShareFileToUser } from '@/service/api/file';
import { fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';

interface Props {
  /** 弹窗开关 */
  show: boolean;
  /** 待共享的文件 id */
  fileIds: number[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  /** 共享完成 */
  shared: [];
}>();

const message = useMessage();
const loading = ref(false);
const submitting = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);
const selectedUsers = ref<string[]>([]);
/** 权限：1 = 可读可下载，2 = 可编辑（与后端 permission 取值一致） */
const permission = ref(1);

const permissionOptions = [
  { label: '可读可下载', value: 1 },
  { label: '可编辑', value: 2 }
];

const userSelectOptions = computed(() => userOptions.value);

async function loadUsers(): Promise<void> {
  loading.value = true;
  try {
    userOptions.value = await fetchCrmUserOptions();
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
  if (!selectedUsers.value.length) {
    message.warning('请选择要共享给的人员');
    return;
  }
  submitting.value = true;
  try {
    const results = await Promise.allSettled(
      props.fileIds.flatMap(fileId =>
        selectedUsers.value.map(userId =>
          fetchShareFileToUser({ fileId, userIds: [userId], permission: permission.value })
        )
      )
    );
    const failed = results.filter(result => result.status === 'rejected').length;
    if (failed) {
      message.warning(`共享 ${results.length - failed} 次成功，${failed} 次失败（原因见全局提示）`);
    } else {
      message.success('共享完成');
    }
    emit('shared');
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
    selectedUsers.value = [];
    permission.value = 1;
    loadUsers().catch(() => undefined);
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="crm-document-share"
    title="共享文件"
    :bordered="false"
    @update:show="v => emit('update:show', v)"
  >
    <NSpace vertical :size="12">
      <NText depth="3">已选择 {{ props.fileIds.length }} 个文件</NText>
      <NSelect
        :value="selectedUsers"
        multiple
        filterable
        :options="userSelectOptions"
        :loading="loading"
        placeholder="选择共享给的人员"
        @update:value="v => (selectedUsers = v)"
      />
      <NRadioGroup :value="permission" @update:value="v => (permission = v)">
        <NRadio v-for="item in permissionOptions" :key="item.value" :value="item.value">
          {{ item.label }}
        </NRadio>
      </NRadioGroup>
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
.crm-document-share {
  width: 520px;
}
</style>
