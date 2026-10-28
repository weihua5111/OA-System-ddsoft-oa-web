<script setup lang="ts">
/**
 * 自动祝福设置 —— 节假日设置表格
 *
 * 20261028-chenweihua：原型《节假日自动祝福功能设置》的第三段是
 * 「新增节假日」+ 表格（节日名称 / 日期 / 短信祝福 / 邮件祝福 / 操作）+ 分页，
 * 这段只有节假日档有，所以单独一个组件。
 *
 * <p>节假日记录还没有后端表（进度总表 BP-12），这里保持空表并如实提示 ——
 * 不拿原型里的示例节日冒充用户已配置的记录。
 */
import { h } from 'vue';
import { NButton, NCheckbox, NSpace, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { CareHolidayRow } from '../careSetting';

interface Props {
  /** 节假日记录 */
  rows: CareHolidayRow[];
  /** 总条数 */
  total: number;
  /** 页码 */
  page: number;
  /** 每页条数 */
  pageSize: number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:page': [value: number];
  'update:pageSize': [value: number];
}>();

const message = useMessage();

function onAdd(): void {
  message.warning('节假日设置还没有后端表（进度总表 BP-12），暂时不能新增节假日');
}

function onEdit(row: CareHolidayRow): void {
  message.warning(`节假日设置还没有后端表（进度总表 BP-12），暂时不能编辑「${row.name}」`);
}

function onRemove(row: CareHolidayRow): void {
  message.warning(`节假日设置还没有后端表（进度总表 BP-12），暂时不能删除「${row.name}」`);
}

/** 表格列 */
const columns: DataTableColumns<CareHolidayRow> = [
  { title: '节日名称', key: 'name', width: 160 },
  { title: '日期', key: 'dateText', width: 200 },
  {
    title: '短信祝福',
    key: 'smsEnabled',
    width: 100,
    render: (row: CareHolidayRow) => h(NCheckbox, { checked: row.smsEnabled, disabled: true })
  },
  {
    title: '邮件祝福',
    key: 'emailEnabled',
    width: 100,
    render: (row: CareHolidayRow) => h(NCheckbox, { checked: row.emailEnabled, disabled: true })
  },
  {
    title: '操作',
    key: 'action',
    width: 140,
    render: (row: CareHolidayRow) =>
      h(
        NSpace,
        { size: 4, wrap: false },
        {
          default: () => [
            h(
              NButton,
              { size: 'small', text: true, type: 'primary', onClick: () => onEdit(row) },
              { default: () => '编辑' }
            ),
            h(NButton, { size: 'small', text: true, onClick: () => onRemove(row) }, { default: () => '删除' })
          ]
        }
      )
  }
];

/** 行 key */
const rowKey = (row: CareHolidayRow): string => row.id;
</script>

<template>
  <div class="crm-care-setting__section">
    <div class="crm-care-setting__row">
      <label class="crm-care-setting__label">
        <span class="crm-care-setting__required">*</span>
        节假日设置：
      </label>
      <NButton type="primary" @click="onAdd">新增节假日</NButton>
    </div>

    <NDataTable
      size="small"
      :bordered="false"
      :columns="columns"
      :data="props.rows"
      :pagination="false"
      :row-key="rowKey"
    >
      <template #empty>
        <NEmpty description="暂无节假日设置" size="small" />
      </template>
    </NDataTable>

    <div class="crm-care-setting__pager">
      <NText depth="3">已设置节假日记录 {{ props.total }}条</NText>
      <NPagination
        :page="props.page"
        :page-size="props.pageSize"
        :page-count="Math.max(1, Math.ceil(props.total / props.pageSize))"
        :page-slot="5"
        size="small"
        @update:page="(v: number) => emit('update:page', v)"
        @update:page-size="(v: number) => emit('update:pageSize', v)"
      />
    </div>
  </div>
</template>

<style scoped>
.crm-care-setting__section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.crm-care-setting__row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.crm-care-setting__label {
  width: 104px;
  text-align: right;
  flex-shrink: 0;
}

.crm-care-setting__required {
  color: var(--n-color-error, #d03050);
  margin-right: 2px;
}

.crm-care-setting__pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}
</style>
