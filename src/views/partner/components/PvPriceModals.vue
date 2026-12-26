<script setup lang="ts">
// 20261114-chenweihua：价盘三类弹窗（新建价盘 / 申请变更 / 绑定政策），页面通过 expose 打开。
// 依赖：demo/pricebook（动作函数与字典）。被依赖：pricebook.vue。
// 约束：校验全部在数据层动作里，弹窗只在成功时关闭；促销价变更必须带促销起止。
import { computed, reactive, ref } from 'vue';
import { type PriceItem, applyPriceChange, bindPolicy, changeFieldLabel, createPrice, pdb } from '../demo/pricebook';
// 20261226-chenweihua：弹窗内规则说明收成弹窗标题旁问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

type Mode = 'create' | 'change' | 'bind';

const show = ref(false);
const mode = ref<Mode>('create');
const form = reactive<Record<string, string | number>>({});
const changeTarget = ref<PriceItem | null>(null);

const titles: Record<Mode, string> = {
  create: '新建价盘',
  change: '申请价格变更',
  bind: '绑定返利政策'
};

const policyOptions = computed(() =>
  pdb.policies.filter(p => p.status === 'active').map(p => ({ label: p.name, value: p.id }))
);
const fieldOptions = Object.entries(changeFieldLabel).map(([value, label]) => ({ label, value }));

function resetForm(): void {
  Object.keys(form).forEach(k => Reflect.deleteProperty(form, k));
}

function openCreate(): void {
  mode.value = 'create';
  resetForm();
  Object.assign(form, {
    sku: '',
    product: '',
    category: '',
    standardPrice: 0,
    channelPrice: 0,
    authPrice: 0,
    effectiveFrom: '',
    effectiveTo: '',
    policyId: ''
  });
  show.value = true;
}

function openChange(p: PriceItem): void {
  mode.value = 'change';
  changeTarget.value = p;
  resetForm();
  Object.assign(form, {
    field: 'channelPrice',
    newValue: p.channelPrice,
    reason: '',
    promoStart: p.promoStart ?? '',
    promoEnd: p.promoEnd ?? ''
  });
  show.value = true;
}

function openBind(p: PriceItem): void {
  mode.value = 'bind';
  changeTarget.value = p;
  resetForm();
  form.policyId = p.policyId ?? '';
  show.value = true;
}

// 20261114-chenweihua：三类提交各拆一个函数，合在一个 submit 里分支复杂度超 lint 上限
async function submitCreate(): Promise<boolean> {
  return createPrice({
    sku: String(form.sku ?? ''),
    product: String(form.product ?? ''),
    category: String(form.category ?? ''),
    standardPrice: Number(form.standardPrice ?? 0),
    channelPrice: Number(form.channelPrice ?? 0),
    authPrice: Number(form.authPrice ?? 0),
    effectiveFrom: String(form.effectiveFrom ?? ''),
    effectiveTo: String(form.effectiveTo ?? ''),
    policyId: form.policyId ? String(form.policyId) : null
  });
}

async function submitChange(): Promise<boolean> {
  if (!changeTarget.value) return false;
  return applyPriceChange({
    priceId: changeTarget.value.id,
    field: String(form.field) as 'channelPrice' | 'authPrice' | 'promoPrice',
    newValue: Number(form.newValue ?? 0),
    reason: String(form.reason ?? ''),
    promoStart: String(form.promoStart ?? ''),
    promoEnd: String(form.promoEnd ?? '')
  });
}

async function submitBind(): Promise<boolean> {
  if (!changeTarget.value) return false;
  return bindPolicy(changeTarget.value.id, String(form.policyId ?? ''));
}

async function submit(): Promise<void> {
  const handlers: Record<Mode, () => Promise<boolean>> = {
    create: submitCreate,
    change: submitChange,
    bind: submitBind
  };
  if (await handlers[mode.value]()) show.value = false;
}

function onDate(key: string, v: number | string | null): void {
  form[key] = v === null ? '' : String(v);
}

const modalStyle = { width: '620px' };

defineExpose({ openCreate, openChange, openBind });
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="titles[mode]"
    :style="modalStyle"
    :mask-closable="false"
    @update:show="(v: boolean) => (show = v)"
  >
    <!-- 20261226-chenweihua：规则说明由弹窗底部整块文字收成弹窗标题旁问号悬停提示，不再占版面 -->
    <template #header-extra>
      <PvHelpTip v-if="mode === 'change'">提交后进入待审批；层级倒挂、促销越界会在提交时被拦下。</PvHelpTip>
      <PvHelpTip v-else-if="mode === 'bind' && changeTarget">
        授权价必须绑定政策，否则结算时无法计提返利 / SPIF / Ship&amp;Debit。
      </PvHelpTip>
    </template>
    <NForm label-placement="left" label-width="92" size="small">
      <template v-if="mode === 'create'">
        <NFormItem label="SKU">
          <NInput
            :value="String(form.sku ?? '')"
            placeholder="如 JX-6205"
            @update:value="(v: string) => (form.sku = v)"
          />
        </NFormItem>
        <NFormItem label="产品名称">
          <NInput
            :value="String(form.product ?? '')"
            placeholder="如 精密轴承 6205"
            @update:value="(v: string) => (form.product = v)"
          />
        </NFormItem>
        <NFormItem label="品类">
          <NInput
            :value="String(form.category ?? '')"
            placeholder="机械件 / 电气件 / 电子…"
            @update:value="(v: string) => (form.category = v)"
          />
        </NFormItem>
        <NFormItem label="标准价(元)">
          <NInputNumber
            :value="Number(form.standardPrice ?? 0)"
            :min="0"
            class="pv-num"
            @update:value="(v: number | null) => (form.standardPrice = v ?? 0)"
          />
        </NFormItem>
        <NFormItem label="渠道价(元)">
          <NInputNumber
            :value="Number(form.channelPrice ?? 0)"
            :min="0"
            class="pv-num"
            @update:value="(v: number | null) => (form.channelPrice = v ?? 0)"
          />
        </NFormItem>
        <NFormItem label="授权价(元)">
          <NInputNumber
            :value="Number(form.authPrice ?? 0)"
            :min="0"
            class="pv-num"
            @update:value="(v: number | null) => (form.authPrice = v ?? 0)"
          />
        </NFormItem>
        <NFormItem label="生效日">
          <NDatePicker
            class="pv-num"
            type="date"
            value-format="yyyy-MM-dd"
            :formatted-value="String(form.effectiveFrom ?? '') || null"
            @update:formatted-value="(v: number | string | null) => onDate('effectiveFrom', v)"
          />
        </NFormItem>
        <NFormItem label="失效日">
          <NDatePicker
            class="pv-num"
            type="date"
            value-format="yyyy-MM-dd"
            :formatted-value="String(form.effectiveTo ?? '') || null"
            @update:formatted-value="(v: number | string | null) => onDate('effectiveTo', v)"
          />
        </NFormItem>
        <NFormItem label="绑定政策">
          <NSelect
            :value="String(form.policyId ?? '') || null"
            :options="policyOptions"
            clearable
            placeholder="可草稿期后补，启用前必须绑定"
            @update:value="(v: string | null) => (form.policyId = v ?? '')"
          />
        </NFormItem>
      </template>

      <template v-else-if="mode === 'change' && changeTarget">
        <NFormItem label="价盘">
          <span class="pv-static">{{ changeTarget.sku }} {{ changeTarget.product }}</span>
        </NFormItem>
        <NFormItem label="变更字段">
          <NSelect
            :value="String(form.field ?? 'channelPrice')"
            :options="fieldOptions"
            @update:value="(v: string) => (form.field = v)"
          />
        </NFormItem>
        <NFormItem label="新价格(元)">
          <NInputNumber
            :value="Number(form.newValue ?? 0)"
            :min="0"
            class="pv-num"
            @update:value="(v: number | null) => (form.newValue = v ?? 0)"
          />
        </NFormItem>
        <template v-if="form.field === 'promoPrice'">
          <NFormItem label="促销起">
            <NDatePicker
              class="pv-num"
              type="date"
              value-format="yyyy-MM-dd"
              :formatted-value="String(form.promoStart ?? '') || null"
              @update:formatted-value="(v: number | string | null) => onDate('promoStart', v)"
            />
          </NFormItem>
          <NFormItem label="促销止">
            <NDatePicker
              class="pv-num"
              type="date"
              value-format="yyyy-MM-dd"
              :formatted-value="String(form.promoEnd ?? '') || null"
              @update:formatted-value="(v: number | string | null) => onDate('promoEnd', v)"
            />
          </NFormItem>
        </template>
        <NFormItem label="变更原因">
          <NInput
            :value="String(form.reason ?? '')"
            type="textarea"
            :rows="2"
            placeholder="审批依据，必填"
            @update:value="(v: string) => (form.reason = v)"
          />
        </NFormItem>
      </template>

      <template v-else-if="mode === 'bind' && changeTarget">
        <NFormItem label="价盘">
          <span class="pv-static">{{ changeTarget.sku }} {{ changeTarget.product }}</span>
        </NFormItem>
        <NFormItem label="返利政策">
          <NSelect
            :value="String(form.policyId ?? '') || null"
            :options="policyOptions"
            placeholder="选择生效中的政策"
            @update:value="(v: string | null) => (form.policyId = v ?? '')"
          />
        </NFormItem>
      </template>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" @click="submit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.pv-num {
  width: 100%;
}
.pv-static {
  font-size: 13px;
  color: var(--pv-text);
}
</style>
