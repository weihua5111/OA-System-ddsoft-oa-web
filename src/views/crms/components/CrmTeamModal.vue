<script setup lang="ts">
/**
 * 协作人弹窗（通用）
 *
 * 20261029-chenweihua：协作人存在业务主单的 team（jsonb）里，后端没有独立的协作人接口，
 * 只能整体回写；这里提交的是「原有协作人 + 本次勾选」，避免把已有的人覆盖掉。
 *
 * <p>从商机域的 OpportunityTeamModal 抽出来共用 ——
 * 客户、商机、订单的协作人字段形状完全一样（CrmTeamMember），
 * 各写一份只会让「加了协作人对方看不到」这类问题重复出现。
 */
import { ref, watch } from 'vue';
import type { CrmTeamMember } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 已有协作人 */
  team: CrmTeamMember[];
  /** 提交中 */
  submitting: boolean;
  /** 弹窗标题 */
  title?: string;
}

const props = withDefaults(defineProps<Props>(), { title: '添加协作人' });

const emit = defineEmits<{
  /** 提交协作人 */
  submit: [team: CrmTeamMember[]];
}>();

const show = defineModel<boolean>('show', { required: true });

const selected = ref<string[]>([]);

watch(show, () => {
  if (show.value) selected.value = props.team.map(item => item.userId);
});

function handleSubmit(): void {
  const merged = new Map<string, CrmTeamMember>();
  props.team.forEach(item => merged.set(item.userId, item));
  selected.value.forEach(userId => {
    if (merged.has(userId)) return;
    const option = props.userOptions.find(item => item.value === userId);
    merged.set(userId, { userId, name: option?.name ?? option?.label ?? '' });
  });
  emit('submit', Array.from(merged.values()));
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="crm-team"
    :title="props.title"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="80" size="small">
      <NFormItem label="协作人">
        <NSelect
          :value="selected"
          :options="props.userOptions"
          multiple
          filterable
          placeholder="选择协作人"
          @update:value="v => (selected = v)"
        />
      </NFormItem>
    </NForm>
    <NText depth="3" class="crm-team__hint">协作人只影响「我协作的」分类与详情页里的协作人展示。</NText>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="props.submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-team__hint {
  display: block;
  font-size: 12px;
}
</style>
