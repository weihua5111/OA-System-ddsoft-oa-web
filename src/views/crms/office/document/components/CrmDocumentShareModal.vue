<script setup lang="ts">
/**
 * 文档「共享文件」分享给用户弹窗
 *
 * 20261027-chenweihua：原型的工具栏上「共享文件⌄」是一个下拉，
 * 下拉里选「共享给用户」后弹这个框：挑人 + 选权限 → 逐个文件调
 * `/fe/file/share/to-user`。批量共享是逐个文件调接口（该接口一次只收一个 fileId），
 * 所以用 allSettled 并发，失败条数单独提示。
 *
 * <p>20261030-chenweihua：原型的这个框先问「共享给：」——**所有人员** / **指定人员**，
 * 选「指定人员」才展开人员选择器。这里照抄这个结构。
 *
 * <p>20261030-chenweihua：**后端的分享给用户接口只收具体人员 id**，
 * 没有「共享给所有人」的入参 ⇒「所有人员」保留但如实说明它现在发不出去（BP-05），
 * 而不是偷偷退化成「只共享给目录里第一个人」。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { fetchShareFileToUser } from '@/service/api/file';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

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

/** 共享范围 */
type ShareRange = 'all' | 'specified';

const message = useMessage();
const loading = ref(false);
const submitting = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);
const selectedUsers = ref<string[]>([]);
/** 共享范围：所有人员 / 指定人员 */
const range = ref<ShareRange>('specified');
/** 权限：1 = 可读可下载，2 = 可编辑（与后端 permission 取值一致） */
const permission = ref(1);

const permissionOptions = [
  { label: '可读可下载', value: 1 },
  { label: '可编辑', value: 2 }
];

const rangeOptions = [
  { label: '所有人员', value: 'all' },
  { label: '指定人员', value: 'specified' }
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
  if (range.value === 'all') {
    message.warning(
      '后端的「共享给用户」接口只收具体人员 id，没有「共享给所有人」的入参（BP-05），请改用「指定人员」。'
    );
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
    range.value = 'specified';
    permission.value = 1;
    loadUsers().catch(() => undefined);
  }
);
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="crm-document-share"
    title="共享文件"
    :bordered="false"
    @update:show="v => emit('update:show', v)"
  >
    <NSpace vertical :size="12">
      <NText depth="3">已选择 {{ props.fileIds.length }} 个文件</NText>
      <NForm class="crm-form-grid" label-placement="left" label-width="72" size="small">
        <NFormItem label="共享给：">
          <NRadioGroup :value="range" @update:value="v => (range = v as ShareRange)">
            <NSpace :size="16">
              <NRadio v-for="item in rangeOptions" :key="item.value" :value="item.value">
                {{ item.label }}
              </NRadio>
            </NSpace>
          </NRadioGroup>
        </NFormItem>
        <NFormItem v-if="range === 'specified'" label="指定人员：">
          <NSelect
            :value="selectedUsers"
            multiple
            filterable
            :options="userSelectOptions"
            :loading="loading"
            placeholder="选择共享给的人员"
            @update:value="v => (selectedUsers = v)"
          />
        </NFormItem>
      </NForm>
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
  width: 760px;
}
</style>
