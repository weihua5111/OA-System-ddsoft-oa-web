<script setup lang="ts">
// 20261115-chenweihua：配额管理的四个操作弹窗（占用 / 释放 / 调整上限 / 新建配额）。
// 为什么要抽：配额页要放 4 个表单弹窗，全部内联会让单页超过 500 行硬上限；
// 弹窗自持表单与校验，写操作一律走 demo/quota.ts 的动作函数，页面不自己算配额。
import { computed, reactive, ref } from 'vue';
import {
  QUOTA_PERIODS,
  type Quota,
  adjustQuota,
  createQuota,
  occupyQuota,
  partnerName,
  quotaOf,
  releaseQuota
} from '../demo/quota';
import { PRODUCT_LINES, REGIONS } from '../demo/authorization';
import { db } from '../demo/store';

defineOptions({ name: 'PvQuotaModals' });

// ---------------------------------------------------------------- 占用
const occupyShow = ref(false);
const occupyForm = reactive({ quotaId: '', amount: 0, orderNo: '' });
function openOccupy(q: Quota): void {
  Object.assign(occupyForm, { quotaId: q.id, amount: 0, orderNo: '' });
  occupyShow.value = true;
}
function submitOccupy(): void {
  // 校验失败由数据层 toast 原因并返回 false；失败时不关弹窗，方便改单重提
  if (!occupyQuota({ quotaId: occupyForm.quotaId, amount: occupyForm.amount, orderNo: occupyForm.orderNo })) return;
  occupyShow.value = false;
}

// ---------------------------------------------------------------- 释放
const releaseShow = ref(false);
const releaseForm = reactive({ quotaId: '', amount: 0, orderNo: '', reason: '' });
function openRelease(q: Quota): void {
  Object.assign(releaseForm, { quotaId: q.id, amount: q.usedAmount, orderNo: '', reason: '' });
  releaseShow.value = true;
}
function submitRelease(): void {
  const ok = releaseQuota({
    quotaId: releaseForm.quotaId,
    amount: releaseForm.amount,
    orderNo: releaseForm.orderNo,
    reason: releaseForm.reason
  });
  if (!ok) return;
  releaseShow.value = false;
}

// ---------------------------------------------------------------- 调整上限
const adjustShow = ref(false);
const adjustForm = reactive({ quotaId: '', limitAmount: 0 });
function openAdjust(q: Quota): void {
  Object.assign(adjustForm, { quotaId: q.id, limitAmount: q.limitAmount });
  adjustShow.value = true;
}
function submitAdjust(): void {
  if (!adjustQuota(adjustForm.quotaId, adjustForm.limitAmount)) return;
  adjustShow.value = false;
}

// ---------------------------------------------------------------- 新建配额
const createShow = ref(false);
const createForm = reactive({
  partnerId: '',
  region: '',
  line: '',
  period: QUOTA_PERIODS[1],
  limitAmount: 0,
  remark: ''
});
function openCreate(): void {
  Object.assign(createForm, {
    partnerId: '',
    region: '',
    line: '',
    period: QUOTA_PERIODS[1],
    limitAmount: 0,
    remark: ''
  });
  createShow.value = true;
}
function submitCreate(): void {
  const ok = createQuota({ ...createForm });
  if (!ok) return;
  createShow.value = false;
}

/**
 * 经销商候选：伙伴主档里带 dealer 角色的都算渠道对象。
 * 20261115-mavis：必须是 computed（审计 F5）——原实现在 setup 时取一次性快照，
 * 后台态伙伴主档异步回填后下拉永远是空的，新建配额选不到经销商。
 */
const dealerOptions = computed(() =>
  db.partners.filter(p => p.roles.some(r => r.type === 'dealer')).map(p => ({ label: p.shortName, value: p.id }))
);
const regionOptions = REGIONS.map(r => ({ label: r, value: r }));
const lineOptions = PRODUCT_LINES.map(l => ({ label: l, value: l }));
const periodOptions = QUOTA_PERIODS.map(p => ({ label: p, value: p }));

const modalStyle = { width: '520px' };

/** 弹窗标题里的伙伴名：quotaId 落到配额再取 partnerId，避免把单据号当伙伴号显示 */
function quotaPartnerName(quotaId: string): string {
  const q = quotaOf(quotaId);
  return q ? partnerName(q.partnerId) : '—';
}

defineExpose({ openOccupy, openRelease, openAdjust, openCreate });
</script>

<template>
  <div class="qmodals">
    <NModal
      :show="occupyShow"
      preset="card"
      title="占用提货配额"
      :style="modalStyle"
      @update:show="(v: boolean) => (occupyShow = v)"
    >
      <NForm label-placement="left" label-width="92" size="small">
        <NFormItem label="配额">
          <NInput :value="quotaPartnerName(occupyForm.quotaId)" disabled />
        </NFormItem>
        <NFormItem label="占用金额">
          <NInputNumber
            :value="occupyForm.amount"
            :min="0"
            class="w-full"
            @update:value="(v: unknown) => (occupyForm.amount = v as number)"
          />
        </NFormItem>
        <NFormItem label="提货单号">
          <NInput
            :value="occupyForm.orderNo"
            placeholder="如 DO-2026-1125"
            @update:value="(v: unknown) => (occupyForm.orderNo = v as string)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="occupyShow = false">取消</NButton>
          <NButton type="primary" @click="submitOccupy">确认占用</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="releaseShow"
      preset="card"
      title="释放提货配额"
      :style="modalStyle"
      @update:show="(v: boolean) => (releaseShow = v)"
    >
      <NForm label-placement="left" label-width="92" size="small">
        <NFormItem label="配额">
          <NInput :value="quotaPartnerName(releaseForm.quotaId)" disabled />
        </NFormItem>
        <NFormItem label="释放金额">
          <NInputNumber
            :value="releaseForm.amount"
            :min="0"
            class="w-full"
            @update:value="(v: unknown) => (releaseForm.amount = v as number)"
          />
        </NFormItem>
        <NFormItem label="关联单号">
          <NInput
            :value="releaseForm.orderNo"
            placeholder="如 RT-2026-1125"
            @update:value="(v: unknown) => (releaseForm.orderNo = v as string)"
          />
        </NFormItem>
        <NFormItem label="释放原因">
          <NInput
            :value="releaseForm.reason"
            type="textarea"
            :rows="2"
            placeholder="必填：如客户拒收、订单取消、期末核销"
            @update:value="(v: unknown) => (releaseForm.reason = v as string)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="releaseShow = false">取消</NButton>
          <NButton type="primary" @click="submitRelease">确认释放</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="adjustShow"
      preset="card"
      title="调整配额上限"
      :style="modalStyle"
      @update:show="(v: boolean) => (adjustShow = v)"
    >
      <NForm label-placement="left" label-width="92" size="small">
        <NFormItem label="新上限(万)">
          <NInputNumber
            :value="adjustForm.limitAmount"
            :min="0"
            class="w-full"
            @update:value="(v: unknown) => (adjustForm.limitAmount = v as number)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="adjustShow = false">取消</NButton>
          <NButton type="primary" @click="submitAdjust">确认调整</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="createShow"
      preset="card"
      title="新建提货配额"
      :style="modalStyle"
      @update:show="(v: boolean) => (createShow = v)"
    >
      <NForm label-placement="left" label-width="92" size="small">
        <NFormItem label="经销商">
          <NSelect
            :value="createForm.partnerId"
            :options="dealerOptions"
            @update:value="(v: unknown) => (createForm.partnerId = v as string)"
          />
        </NFormItem>
        <NFormItem label="提货区域">
          <NSelect
            :value="createForm.region"
            :options="regionOptions"
            @update:value="(v: unknown) => (createForm.region = v as string)"
          />
        </NFormItem>
        <NFormItem label="产品线">
          <NSelect
            :value="createForm.line"
            :options="lineOptions"
            @update:value="(v: unknown) => (createForm.line = v as string)"
          />
        </NFormItem>
        <NFormItem label="提货期间">
          <NSelect
            :value="createForm.period"
            :options="periodOptions"
            @update:value="(v: unknown) => (createForm.period = v as string)"
          />
        </NFormItem>
        <NFormItem label="配额上限(万)">
          <NInputNumber
            :value="createForm.limitAmount"
            :min="0"
            class="w-full"
            @update:value="(v: unknown) => (createForm.limitAmount = v as number)"
          />
        </NFormItem>
        <NFormItem label="备注">
          <NInput :value="createForm.remark" @update:value="(v: unknown) => (createForm.remark = v as string)" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="createShow = false">取消</NButton>
          <NButton type="primary" @click="submitCreate">创建</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
/* 20261115-chenweihua：金额输入铺满整格，避免数字框只占半行 */
.w-full {
  width: 100%;
}
</style>
