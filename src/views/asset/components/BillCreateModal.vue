<script setup lang="ts">
// M2：新建单据弹框（主表字段 + 可增删的明细行）。
// 依赖：demo/index（资产选项）、@/types/api/asset。被依赖：bill.vue。
// 约束：明细至少一行且资产必选；变动前/后按 EAM 语义分开填；保存只发 DTO，不在这里决定后台/演示分支。
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { BillSaveDTO } from '@/types/api/asset';
import { billTypeLabel, db } from '../demo';
import type { BillType } from '../demo/types';

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'save', payload: BillSaveDTO): void;
}>();

// 明细行多，弹框比普通表单宽；宽度走常量绑定，避免内联 style 触发 eslint 警告
const billModalStyle = { width: '880px' };
const message = useMessage();

interface DraftItem {
  assetNo: string;
  assetName: string;
  quantity: number;
  unitPrice: number;
  beforeValue: string;
  afterValue: string;
}

const form = reactive({
  type: 'RECV' as BillType,
  title: '',
  applicant: '吴磊',
  dept: '研发部',
  reason: '',
  expectedDate: ''
});
const items = ref<DraftItem[]>([]);

const typeOptions = (Object.keys(billTypeLabel) as BillType[]).map(t => ({ label: billTypeLabel[t], value: t }));
const assetOptions = computed(() =>
  db.assets
    .filter(a => a.status === 'IDLE' || a.status === 'INUSE')
    .map(a => ({ label: `${a.name}（${a.assetNo}）`, value: a.assetNo }))
);

function emptyItem(): DraftItem {
  return { assetNo: '', assetName: '', quantity: 1, unitPrice: 0, beforeValue: '', afterValue: '' };
}

function reset(): void {
  Object.assign(form, {
    type: 'RECV' as BillType,
    title: '',
    applicant: '吴磊',
    dept: '研发部',
    reason: '',
    expectedDate: ''
  });
  items.value = [emptyItem()];
}

// 切换弹框即重置，避免上一次未保存的明细串到新单据
watch(
  () => props.show,
  v => {
    if (v) reset();
  },
  { immediate: true }
);

/** 选中资产时带出资产名称与变更前状态，仍需用户确认「变更后」 */
function onAssetChange(item: DraftItem, assetNo: string): void {
  item.assetNo = assetNo;
  const asset = db.assets.find(a => a.assetNo === assetNo);
  item.assetName = asset?.name ?? '';
  item.beforeValue = asset ? `状态=${asset.status}·位置=${asset.locationPath}` : '';
}

function addItem(): void {
  items.value.push(emptyItem());
}

function removeItem(index: number): void {
  if (items.value.length === 1) {
    message.warning('单据至少保留一行明细');
    return;
  }
  items.value.splice(index, 1);
}

function validate(): string | null {
  if (!form.title.trim() || !form.reason.trim()) return '单据标题与申请原因为必填项';
  if (form.expectedDate && !/^\d{4}-\d{2}-\d{2}$/.test(form.expectedDate)) return '期望完成日期需为 YYYY-MM-DD';
  const seen = new Set<string>();
  for (const item of items.value) {
    if (!item.assetNo) return '每行明细都必须选择资产';
    if (seen.has(item.assetNo)) return `资产 ${item.assetNo} 在明细中重复`;
    seen.add(item.assetNo);
    if (item.quantity <= 0) return '明细数量必须大于 0';
    if (!item.afterValue.trim()) return '请填写每行明细的「变更后」';
  }
  return null;
}

function submit(): void {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  const payload: BillSaveDTO = {
    billType: form.type,
    title: form.title.trim(),
    applicantName: form.applicant.trim(),
    deptName: form.dept.trim(),
    reason: form.reason.trim(),
    expectedDate: form.expectedDate || undefined,
    items: items.value.map((item, index) => {
      const asset = db.assets.find(a => a.assetNo === item.assetNo);
      return {
        assetId: asset?.id,
        assetNo: item.assetNo,
        assetName: item.assetName,
        quantity: item.quantity,
        unit: asset?.unit,
        unitPrice: item.unitPrice,
        beforeValue: item.beforeValue,
        afterValue: item.afterValue.trim(),
        sortOrder: index
      };
    })
  };
  emit('save', payload);
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    title="新建单据"
    :style="billModalStyle"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <NForm label-placement="left" label-width="88" size="small">
      <div class="form-row">
        <NFormItem label="单据类型" class="form-col">
          <NSelect v-model:value="form.type" :options="typeOptions" />
        </NFormItem>
        <NFormItem label="标题" class="form-col">
          <NInput v-model:value="form.title" placeholder="如：研发部领用台式机 2 台" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="申请人" class="form-col"><NInput v-model:value="form.applicant" /></NFormItem>
        <NFormItem label="部门" class="form-col"><NInput v-model:value="form.dept" /></NFormItem>
      </div>
      <NFormItem label="期望完成">
        <NInput v-model:value="form.expectedDate" placeholder="YYYY-MM-DD，可留空" />
      </NFormItem>
      <NFormItem label="申请原因"><NInput v-model:value="form.reason" type="textarea" :rows="2" /></NFormItem>
    </NForm>

    <div class="items-head">
      <strong>单据明细</strong>
      <span>同一资产同一类型只能有一张在途单据，保存时后端会校验</span>
      <NButton size="tiny" @click="addItem">＋ 增加一行</NButton>
    </div>
    <div class="items-wrap">
      <table class="items-table">
        <thead>
          <tr>
            <th>资产</th>
            <th>数量</th>
            <th>单价</th>
            <th>变动前</th>
            <th>变动后</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, index) in items" :key="index">
            <td>
              <NSelect
                :value="item.assetNo"
                :options="assetOptions"
                size="small"
                filterable
                placeholder="选择资产"
                @update:value="onAssetChange(item, $event)"
              />
            </td>
            <td><NInputNumber v-model:value="item.quantity" size="small" :min="1" /></td>
            <td><NInputNumber v-model:value="item.unitPrice" size="small" :min="0" :precision="2" /></td>
            <td><NInput v-model:value="item.beforeValue" size="small" readonly placeholder="选择资产后带出" /></td>
            <td><NInput v-model:value="item.afterValue" size="small" placeholder="如：状态=在用" /></td>
            <td><NButton size="tiny" text type="error" @click="removeItem(index)">删除</NButton></td>
          </tr>
        </tbody>
      </table>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="emit('update:show', false)">取消</NButton>
        <NButton size="small" type="primary" @click="submit">保存草稿</NButton>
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
  margin-bottom: 8px;
}

.items-head strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.items-head span {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
}

.items-wrap {
  max-height: 320px;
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
  padding: 8px 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  text-align: left;
  background: var(--fill-2);
}

.items-table td {
  padding: 6px;
  border-top: 1px solid var(--line-color);
}

.items-table th:nth-child(1) {
  width: 30%;
}

.items-table th:nth-child(2),
.items-table th:nth-child(3) {
  width: 9%;
}

.items-table th:nth-child(6) {
  width: 7%;
}
</style>
