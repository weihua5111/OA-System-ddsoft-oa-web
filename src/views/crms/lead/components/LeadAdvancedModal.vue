<script setup lang="ts">
/**
 * 销售线索的高级搜索面板（结构级 1:1 对齐原型《销售线索》隐藏面板）
 *
 * 20261030-chenweihua：原型的「高级搜索」是一块 14 行面板，行序照抄：
 * 输入搜索关键词 / 线索来源 / 归属人员 / 最后联系 / 创建人员 / 创建时间 / 修改时间 /
 * 最后跟进 / 线索状态 / 下次跟进 / 线索分类 / 尊称 / 所属部门 / 角色。
 * 公共线索那份面板少一行（没有「线索分类」），所以销售线索单独一个面板。
 *
 * 20261030-chenweihua：后端 `LeadQuery` 只认其中一半，有入参的用真控件，
 * 没有入参的行保留控件但禁用，并在 tooltip 里写明缺什么 ——
 * 面板上标灰比悄悄少一行更容易让人知道当前能筛什么。
 *
 * 20261102-chenweihua（BP-12）：「尊称 / 角色」两行解禁 ——
 * 迁移 V20261102_01 给 fe_crm_lead 补了 honorific / role 两列，
 * 后端 LeadQuery 也认这两个入参了（原先禁用就是因为表里没有这两列）。
 */
import { NDatePicker, NInput, NSelect } from 'naive-ui';
import {
  CRM_CUSTOMER_SOURCE_LABEL,
  CRM_HONORIFIC_LABEL,
  CRM_LEAD_ROLE_LABEL,
  CRM_LEAD_STATUS_LABEL
} from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmCustomerSource, CrmLeadStatus } from '@/types/api/crms';
import type { LeadAdvancedValue } from './leadAdvancedFilters';

interface Props {
  /** 弹窗开关 */
  show: boolean;
  /** 面板筛选态 */
  value: LeadAdvancedValue;
  /** 人员选项（归属人员 / 创建人员） */
  userOptions: CrmPickerOption[];
  /** 部门选项（所属部门） */
  deptOptions?: { label: string; value: string }[];
}

const props = withDefaults(defineProps<Props>(), { userOptions: () => [], deptOptions: () => [] });

const emit = defineEmits<{
  'update:show': [value: boolean];
  'update:value': [value: LeadAdvancedValue];
  search: [];
}>();

const sourceOptions = buildCrmOptions(CRM_CUSTOMER_SOURCE_LABEL);
const statusOptions = buildCrmOptions(CRM_LEAD_STATUS_LABEL);

/** 尊称选项（BP-12：线索表已有 honorific 列） */
const HONORIFIC_OPTIONS = buildCrmOptions(CRM_HONORIFIC_LABEL);

/** 角色选项（BP-12：线索表已有 role 列） */
const ROLE_OPTIONS = buildCrmOptions(CRM_LEAD_ROLE_LABEL);

/** 暂无入参的行统一提示 */
const NO_PARAM_TIP = '后端线索查询还没有这个入参，控件先标灰';

/** 线索分类另给一句说明：库里连这一列都没有，所以连可选值都取不到 */
const CATEGORY_TIP = '线索表没有线索分类列，后端也取不到可选值（进度总表 BP-12）';

function patch(partial: Partial<LeadAdvancedValue>): void {
  emit('update:value', { ...props.value, ...partial });
}

/** 毫秒时间戳 → yyyy-MM-dd */
function toText(range: [number, number]): [string, string] {
  const pad = (value: number): string => String(value).padStart(2, '0');
  const text = (timestamp: number): string => {
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  };
  return [text(range[0]), text(range[1])];
}

/** yyyy-MM-dd → 毫秒时间戳（回显用） */
function toRange(value: [string, string] | null): [number, number] | null {
  if (!value) return null;
  const start = new Date(`${value[0]}T00:00:00`).getTime();
  const end = new Date(`${value[1]}T00:00:00`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return [start, end];
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '560px', maxHeight: '85vh' }"
    class="crm-lead__advanced"
    title="高级搜索"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="emit('update:show', $event)"
  >
    <div class="crm-lead__advanced-grid">
      <label class="crm-lead__advanced-label">输入搜索关键词：</label>
      <NInput
        :value="props.value.keyword"
        placeholder="请输入关键词"
        @update:value="(v: string | null) => patch({ keyword: v ?? '' })"
      />

      <label class="crm-lead__advanced-label">线索来源：</label>
      <NSelect
        :value="props.value.source"
        :options="sourceOptions"
        clearable
        placeholder="请选择线索来源"
        @update:value="(v: CrmCustomerSource | null) => patch({ source: v })"
      />

      <label class="crm-lead__advanced-label">归属人员：</label>
      <NTooltip>
        <template #trigger>
          <NSelect
            :value="props.value.ownerId"
            :options="props.userOptions"
            filterable
            clearable
            placeholder="请选择归属人员"
            @update:value="(v: string | null) => patch({ ownerId: v })"
          />
        </template>
        后端归属人入参只收一个人，这里是单选
      </NTooltip>

      <label class="crm-lead__advanced-label">最后联系：</label>
      <NTooltip>
        <template #trigger>
          <NDatePicker
            type="daterange"
            clearable
            disabled
            :value="toRange(props.value.lastContactRange)"
            placeholder="最后联系"
            @update:value="(v: [number, number] | null) => patch({ lastContactRange: v ? toText(v) : null })"
          />
        </template>
        {{ NO_PARAM_TIP }}
      </NTooltip>

      <label class="crm-lead__advanced-label">创建人员：</label>
      <NTooltip>
        <template #trigger>
          <NSelect
            :value="props.value.creatorId"
            :options="props.userOptions"
            filterable
            clearable
            disabled
            placeholder="创建人员"
            @update:value="(v: string | null) => patch({ creatorId: v })"
          />
        </template>
        {{ NO_PARAM_TIP }}
      </NTooltip>

      <label class="crm-lead__advanced-label">创建时间：</label>
      <NDatePicker
        type="daterange"
        clearable
        :value="toRange(props.value.createTimeRange)"
        placeholder="创建时间"
        @update:value="(v: [number, number] | null) => patch({ createTimeRange: v ? toText(v) : null })"
      />

      <label class="crm-lead__advanced-label">修改时间：</label>
      <NTooltip>
        <template #trigger>
          <NDatePicker
            type="daterange"
            clearable
            disabled
            :value="toRange(props.value.updateTimeRange)"
            placeholder="修改时间"
            @update:value="(v: [number, number] | null) => patch({ updateTimeRange: v ? toText(v) : null })"
          />
        </template>
        {{ NO_PARAM_TIP }}
      </NTooltip>

      <label class="crm-lead__advanced-label">最后跟进：</label>
      <NDatePicker
        type="daterange"
        clearable
        :value="toRange(props.value.lastFollowupRange)"
        placeholder="最后跟进"
        @update:value="(v: [number, number] | null) => patch({ lastFollowupRange: v ? toText(v) : null })"
      />

      <label class="crm-lead__advanced-label">线索状态：</label>
      <NSelect
        :value="props.value.status"
        :options="statusOptions"
        clearable
        filterable
        placeholder="请选择线索状态"
        @update:value="(v: CrmLeadStatus | null) => patch({ status: v })"
      />

      <label class="crm-lead__advanced-label">下次跟进：</label>
      <NTooltip>
        <template #trigger>
          <NDatePicker
            type="daterange"
            clearable
            disabled
            :value="toRange(props.value.nextFollowupRange)"
            placeholder="下次跟进"
            @update:value="(v: [number, number] | null) => patch({ nextFollowupRange: v ? toText(v) : null })"
          />
        </template>
        {{ NO_PARAM_TIP }}
      </NTooltip>

      <label class="crm-lead__advanced-label">线索分类：</label>
      <NTooltip>
        <template #trigger>
          <NSelect
            :value="props.value.category"
            clearable
            disabled
            placeholder="请选择线索分类"
            @update:value="(v: string | null) => patch({ category: v })"
          />
        </template>
        {{ CATEGORY_TIP }}
      </NTooltip>

      <label class="crm-lead__advanced-label">尊称：</label>
      <NSelect
        :value="props.value.honorific"
        :options="HONORIFIC_OPTIONS"
        clearable
        placeholder="请选择尊称"
        @update:value="(v: string | null) => patch({ honorific: v })"
      />

      <label class="crm-lead__advanced-label">所属部门：</label>
      <NSelect
        :value="props.value.deptId"
        :options="props.deptOptions"
        filterable
        clearable
        placeholder="请选择所属部门"
        @update:value="(v: string | null) => patch({ deptId: v })"
      />

      <label class="crm-lead__advanced-label">角色：</label>
      <NSelect
        :value="props.value.role"
        :options="ROLE_OPTIONS"
        clearable
        placeholder="请选择角色"
        @update:value="(v: string | null) => patch({ role: v })"
      />
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" @click="emit('search')">搜索</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-lead__advanced-grid {
  display: grid;
  grid-template-columns: 140px 1fr;
  gap: 12px;
  align-items: center;
}

.crm-lead__advanced-label {
  text-align: right;
}
</style>
