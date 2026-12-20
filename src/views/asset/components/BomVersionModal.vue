<script setup lang="ts">
// M2：新建 BOM 版本弹框（变更原因 / 生效日期 / 组件明细行）。
// 依赖：@/types/api/asset。被依赖：AssetBomPanel.vue。
// 约束：明细至少一行；零件号/名称/用量前端先校验；只发 DTO，不决定后台/演示分支。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { BomItemSaveDTO, BomSaveDTO } from '@/types/api/asset';

const props = defineProps<{ show: boolean; assetId: string }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'save', payload: BomSaveDTO): void;
}>();

const modalStyle = { width: '900px' };
const message = useMessage();
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

interface DraftItem {
  level: number;
  partNo: string;
  partName: string;
  qtyPerParent: number;
  unit: string;
  makeBuy: 'MAKE' | 'BUY';
  isCritical: boolean;
  criticality: 'A' | 'B' | 'C';
  supplier: string;
  leadTimeDays: number;
  substitute: string;
  remark: string;
}
const form = reactive({ changeReason: '', effectiveDate: '', items: [] as DraftItem[] });

function emptyItem(): DraftItem {
  return {
    level: 1,
    partNo: '',
    partName: '',
    qtyPerParent: 1,
    unit: '个',
    makeBuy: 'BUY',
    isCritical: false,
    criticality: 'C',
    supplier: '',
    leadTimeDays: 0,
    substitute: '',
    remark: ''
  };
}

watch(
  () => props.show,
  v => {
    if (v) {
      Object.assign(form, { changeReason: '', effectiveDate: '', items: [emptyItem()] });
    }
  },
  { immediate: true }
);

function addItem(): void {
  form.items.push(emptyItem());
}

function removeItem(index: number): void {
  if (form.items.length === 1) {
    message.warning('BOM 至少保留一行明细');
    return;
  }
  form.items.splice(index, 1);
}

function validate(): string | null {
  if (!form.changeReason.trim() || !form.effectiveDate) return '变更原因与生效日期为必填项';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.effectiveDate)) return '生效日期需为 YYYY-MM-DD';
  for (const item of form.items) {
    if (!item.partNo.trim() || !item.partName.trim()) return '每行明细的零件号与名称为必填项';
    if (item.qtyPerParent <= 0) return '每父级用量必须大于 0';
  }
  return null;
}

function submit(): void {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  emit('save', {
    assetId: props.assetId,
    changeReason: form.changeReason.trim(),
    effectiveDate: form.effectiveDate,
    items: form.items.map((item, index): BomItemSaveDTO => ({
      level: item.level,
      partNo: item.partNo.trim(),
      partName: item.partName.trim(),
      qtyPerParent: item.qtyPerParent,
      unit: item.unit,
      makeBuy: item.makeBuy,
      isCritical: item.isCritical ? '1' : '0',
      criticality: item.criticality,
      supplier: item.supplier.trim() || undefined,
      leadTimeDays: item.leadTimeDays,
      substitute: item.substitute.trim() || undefined,
      remark: item.remark.trim() || undefined,
      sortOrder: index
    }))
  });
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="新建 BOM 版本" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="88" size="small">
      <div class="form-row">
        <NFormItem label="变更原因" class="form-col">
          <NInput v-model:value="form.changeReason" placeholder="如：电源模块升级" />
        </NFormItem>
        <NFormItem label="生效日期" class="form-col">
          <NInput v-model:value="form.effectiveDate" placeholder="YYYY-MM-DD" />
        </NFormItem>
      </div>
    </NForm>
    <div class="items-head">
      <strong>组件明细</strong>
      <span>层级 0 为总成，下级按每父级用量展开</span>
      <NButton size="tiny" @click="addItem">＋ 增加一行</NButton>
    </div>
    <div class="items-wrap">
      <table class="items-table">
        <thead>
          <tr>
            <th>层级</th>
            <th>零件号</th>
            <th>名称</th>
            <th>用量</th>
            <th>单位</th>
            <th>自制/采购</th>
            <th>关键性</th>
            <th>供应商</th>
            <th>提前期</th>
            <th>替代件</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, index) in form.items" :key="index">
            <td><NInputNumber v-model:value="item.level" size="small" :min="0" /></td>
            <td><NInput v-model:value="item.partNo" size="small" /></td>
            <td><NInput v-model:value="item.partName" size="small" /></td>
            <td><NInputNumber v-model:value="item.qtyPerParent" size="small" :min="1" /></td>
            <td><NInput v-model:value="item.unit" size="small" /></td>
            <td>
              <NSelect
                v-model:value="item.makeBuy"
                size="small"
                :options="[
                  { label: '自制', value: 'MAKE' },
                  { label: '采购', value: 'BUY' }
                ]"
              />
            </td>
            <td>
              <NSelect
                v-model:value="item.criticality"
                size="small"
                :options="[
                  { label: 'A', value: 'A' },
                  { label: 'B', value: 'B' },
                  { label: 'C', value: 'C' }
                ]"
              />
            </td>
            <td><NInput v-model:value="item.supplier" size="small" /></td>
            <td><NInputNumber v-model:value="item.leadTimeDays" size="small" :min="0" /></td>
            <td><NInput v-model:value="item.substitute" size="small" /></td>
            <td><NButton size="tiny" text type="error" @click="removeItem(index)">删除</NButton></td>
          </tr>
        </tbody>
      </table>
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="emit('update:show', false)">取消</NButton>
        <NButton size="small" type="primary" @click="submit">保存版本</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.form-row {
  display: flex;
  gap: 12px;
}

.form-col {
  flex: 1 1 0;
  min-width: 0;
}

.items-head {
  display: flex;
  gap: 12px;
  align-items: center;
  margin: 12px 0 8px;
}

.items-head strong {
  font-size: 13px;
  color: var(--text-1);
}

.items-head span {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
}

.items-wrap {
  max-height: 360px;
  overflow: auto;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.items-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

.items-table th {
  padding: 6px 4px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  text-align: left;
  background: var(--fill-2);
}

.items-table td {
  padding: 4px;
  border-top: 1px solid var(--line-color);
}

.items-table th:nth-child(2),
.items-table th:nth-child(3),
.items-table th:nth-child(8) {
  width: 11%;
}

.items-table th:nth-child(11) {
  width: 5%;
}
</style>
