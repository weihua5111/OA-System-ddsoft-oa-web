<script setup lang="ts">
/**
 * 只读详情弹窗（通用）
 *
 * 20261027-chenweihua：原型里好几个列表页的行内都有「详情」（营销活动 / 竞争对手 /
 * 群发任务 / 客户关怀），但这些模块都还没有详情页。
 * 与其给一个点了跳到 404 的链接，不如用只读弹窗把字段摆出来；
 * 等后端补了详情页再换成路由跳转。
 */
import { NDescriptions, NDescriptionsItem, NModal } from 'naive-ui';

/** 详情字段 */
export interface CrmDetailField {
  label: string;
  value: string | number | null | undefined;
  /** 占满整行（长文本用） */
  span?: boolean;
}

interface Props {
  show: boolean;
  title: string;
  fields: CrmDetailField[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
}>();
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :title="props.title"
    style="width: 640px; max-height: 85vh"
    @update:show="v => emit('update:show', v)"
  >
    <NDescriptions label-placement="left" :column="2" size="small" bordered>
      <NDescriptionsItem
        v-for="field in props.fields"
        :key="field.label"
        :label="field.label"
        :span="field.span ? 2 : 1"
      >
        {{ field.value === null || field.value === undefined || field.value === '' ? '—' : field.value }}
      </NDescriptionsItem>
    </NDescriptions>
  </NModal>
</template>
