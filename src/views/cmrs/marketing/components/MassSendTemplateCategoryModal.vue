<script setup lang="ts">
/**
 * 模板分类管理弹窗
 *
 * 20261028-chenweihua：原型《短信模板》《邮件模板》的工具栏上有「分类管理」按钮，
 * 但没有画出分类管理界面 —— 这里按 Axure 注释里给出的分类清单列出，
 * 增删改需要后端分类表（BP-12），在接口就绪前只做展示，不提供假操作。
 */
import { NAlert, NList, NListItem, NModal } from 'naive-ui';
import { MASS_SEND_TEMPLATE_CATEGORY_OPTIONS } from './massSendTemplate';

interface Props {
  /** 弹窗开关 */
  show: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
}>();

/** 分类清单（去掉筛选项「全部」） */
const categories = MASS_SEND_TEMPLATE_CATEGORY_OPTIONS.filter(item => item.value !== 'all');
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    class="crm-template-category"
    title="分类管理"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="emit('update:show', $event)"
  >
    <NAlert type="info" :bordered="false" size="small" class="crm-template-category__tip">
      模板分类的增删改需要后端分类表支撑（进度总表 BP-12），接口就绪前这里只展示原型给出的分类清单。
    </NAlert>
    <NList>
      <NListItem v-for="item in categories" :key="item.value">{{ item.label }}</NListItem>
    </NList>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
