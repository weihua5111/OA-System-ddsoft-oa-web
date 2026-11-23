<script setup lang="ts">
/**
 * 产品新增 / 编辑弹窗
 *
 * 20261123-chenweihua：字段与后端 `ProductCmd` 一一对应（9 项），不多不少 ——
 * 表单里没有后端不认识字段，否则用户填了也落不了库。
 *
 * <p><b>只有产品名称是必填</b>：后端 `ProductApplicationService.validate` 只校验名称非空，
 * 编号的唯一性由库侧 `uk_crm_product_no` 兜底。前端不自己再编一套「编号必填 + 唯一」规则，
 * 两套规则迟早分叉；编号不填时后端按空值入库（同一租户只能有一条无编号产品，这是库约束决定的，
 * 因此这里用「提示」告知用户编号建议填」而不是直接拦提交）。
 *
 * <p><b>价格默认 0</b>：后端 `toEntity` 把 null 补贴成 `BigDecimal.ZERO`，
 * 前端留空就等于 0，所以两个价格的空态提示写「0.00」。
 */
import { reactive, watch } from 'vue';
import {
  NButton,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NTreeSelect
} from 'naive-ui';
import type { TreeSelectOption } from 'naive-ui';
import type { CrmProduct, CrmProductCategoryTreeVO, CrmProductCmd } from '@/types/api/crms';

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 编辑对象；为空表示新增 */
  product?: CrmProduct | null;
  /** 提交中 */
  submitting?: boolean;
  /** 分类树（由页面一次取好传进来，弹窗不再发请求） */
  categoryTree: CrmProductCategoryTreeVO[];
}

const props = withDefaults(defineProps<Props>(), { product: null, submitting: false });

const emit = defineEmits<{
  'update:show': [value: boolean];
  submit: [cmd: CrmProductCmd];
}>();

/** 状态选项 */
const STATUS_OPTIONS = [
  { label: '启用', value: 'active' },
  { label: '停用', value: 'inactive' }
];

/** 表单态：字符串字段一律用空串，避免 NInput 在 null 与 undefined 之间反复切换 */
const form = reactive({
  productNo: '',
  productName: '',
  categoryId: '' as string,
  spec: '',
  unit: '',
  standardPrice: null as number | null,
  costPrice: null as number | null,
  status: 'active',
  remark: ''
});

/** 分类树 → NTreeSelect 选项（用 naive 的 TreeSelectOption，属性名与组件 prop 严格同源） */
function toSelectOptions(nodes: CrmProductCategoryTreeVO[]): TreeSelectOption[] {
  return nodes.map(node => ({
    key: node.id,
    label: node.categoryName,
    children: node.children?.length ? toSelectOptions(node.children) : undefined
  }));
}

/** 回填：打开时按编辑对象重置，新增时清空 */
watch(
  () => [props.show, props.product] as const,
  ([show, product]) => {
    if (!show) return;
    form.productNo = product?.productNo ?? '';
    form.productName = product?.productName ?? '';
    form.categoryId = product?.categoryId ?? '';
    form.spec = product?.spec ?? '';
    form.unit = product?.unit ?? '';
    form.standardPrice = product?.standardPrice ?? null;
    form.costPrice = product?.costPrice ?? null;
    form.status = product?.status ?? 'active';
    form.remark = product?.remark ?? '';
  },
  { immediate: true }
);

/** 提交：字符串统一 trim，空串按「清空」语义传给后端（后端 update 用 != null 判断，空串即清空） */
function handleSubmit() {
  if (!form.productName.trim()) return;
  emit('submit', {
    productNo: form.productNo.trim(),
    productName: form.productName.trim(),
    // 分类是可选项：清空时传 null，避免把空串当 id 发给后端
    categoryId: form.categoryId || null,
    spec: form.spec.trim(),
    unit: form.unit.trim(),
    standardPrice: form.standardPrice,
    costPrice: form.costPrice,
    status: form.status,
    remark: form.remark.trim()
  });
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '720px', maxHeight: '85vh' }"
    :title="props.product ? '编辑产品' : '新增产品'"
    :mask-closable="false"
    @update:show="value => emit('update:show', value)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small" :show-feedback="false">
      <NGrid :cols="2" :x-gap="16">
        <NGridItem>
          <NFormItem label="产品名称：" required>
            <NInput v-model:value="form.productName" maxlength="100" placeholder="必填，如「标准版年度授权」" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="产品编号：">
            <NInput v-model:value="form.productNo" maxlength="64" placeholder="建议填写，用于对账与导出引用" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="所属分类：">
            <NTreeSelect
              v-model:value="form.categoryId"
              clearable
              :options="toSelectOptions(props.categoryTree)"
              placeholder="不选则归入「未分类」"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="规格：">
            <NInput v-model:value="form.spec" maxlength="100" placeholder="如 10 用户 / 50GB" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="单位：">
            <NInput v-model:value="form.unit" maxlength="20" placeholder="套 / 年 / 人月" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="状态：">
            <NSelect v-model:value="form.status" :options="STATUS_OPTIONS" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="标准单价：">
            <NInputNumber
              v-model:value="form.standardPrice"
              :min="0"
              :precision="2"
              clearable
              placeholder="0.00"
              style="width: 100%"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="成本单价：">
            <NInputNumber
              v-model:value="form.costPrice"
              :min="0"
              :precision="2"
              clearable
              placeholder="0.00"
              style="width: 100%"
            />
          </NFormItem>
        </NGridItem>
      </NGrid>
      <NFormItem label="备注：">
        <NInput
          v-model:value="form.remark"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-count
          placeholder="补充说明，如适用客户范围、折扣规则"
        />
      </NFormItem>
    </NForm>

    <template #footer>
      <div class="crm-product-form__footer">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="props.submitting" :disabled="!form.productName.trim()" @click="handleSubmit">
          保存
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.crm-product-form__footer {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}
</style>
