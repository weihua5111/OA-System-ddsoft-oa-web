<script setup lang="ts">
// 20261114-chenweihua：询价单的操作弹窗组（邀请供应商 / 录入报价 / 取消询价）。
// 被依赖：寻源比价页。约束：三个弹窗共用一个「当前操作」状态，页面只传 target 与要开的动作。
import { computed, ref } from 'vue';
import { NButton, NInput, NInputNumber, NSelect } from 'naive-ui';
import type { Rfq } from '../demo/sourcing';
import { cancelRfq, inviteSuppliers, submitQuote } from '../demo/sourcing';
import { db, pushToast } from '../demo/store';
// 20261226-chenweihua：弹窗内静态规则说明收成弹窗标题旁问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

const props = defineProps<{
  /** 当前操作的询价单 */
  target: Rfq | null;
  /** 要打开哪个弹窗 */
  action: 'invite' | 'quote' | 'cancel' | null;
}>();

const emit = defineEmits<{
  (e: 'update:action', value: 'invite' | 'quote' | 'cancel' | null): void;
}>();

const modalStyle = { width: '560px' };
const cancelModalStyle = { width: '480px' };

const inviteIds = ref<string[]>([]);
const quoteForm = ref({ partnerId: '', price: 0, taxRate: 0.13, leadDays: 15, paymentTerm: '月结60', note: '' });
const cancelReason = ref('');

// 20261115-mavis：computed 而非 setup 快照（审计 F5 同类）——后台态伙伴主档异步回填后下拉要能跟上
const supplierOptions = computed(() => db.partners.map(p => ({ label: `${p.shortName}（${p.name}）`, value: p.id })));

function isOpen(action: 'invite' | 'quote' | 'cancel'): boolean {
  return props.action === action && Boolean(props.target);
}

function close(): void {
  emit('update:action', null);
}

function resetAll(): void {
  inviteIds.value = [];
  quoteForm.value = { partnerId: '', price: 0, taxRate: 0.13, leadDays: 15, paymentTerm: '月结60', note: '' };
  cancelReason.value = '';
}

async function submitInvite(): Promise<void> {
  if (!props.target) return;
  if (!inviteIds.value.length) {
    pushToast('warning', '请至少选择一家供应商');
    return;
  }
  await inviteSuppliers(props.target.id, inviteIds.value);
  close();
}

async function doSubmitQuote(): Promise<void> {
  if (!props.target) return;
  if (!quoteForm.value.partnerId) {
    pushToast('warning', '请选择报价供应商');
    return;
  }
  if (quoteForm.value.price <= 0) {
    pushToast('warning', '报价单价必须大于 0');
    return;
  }
  if (quoteForm.value.leadDays <= 0) {
    pushToast('warning', '交期必须大于 0 天');
    return;
  }
  await submitQuote(props.target.id, {
    partnerId: quoteForm.value.partnerId,
    price: quoteForm.value.price,
    taxRate: quoteForm.value.taxRate,
    leadDays: quoteForm.value.leadDays,
    paymentTerm: quoteForm.value.paymentTerm,
    note: quoteForm.value.note
  });
  close();
}

async function submitCancel(): Promise<void> {
  if (!props.target) return;
  if (!cancelReason.value.trim()) {
    pushToast('warning', '请填写取消原因');
    return;
  }
  await cancelRfq(props.target.id, cancelReason.value);
  close();
}

/** 关闭时清掉临时表单，避免下次打开残留上一次输入 */
function onUpdateShow(value: boolean): void {
  if (!value) resetAll();
  emit('update:action', value ? props.action : null);
}
</script>

<template>
  <div>
    <!-- 邀请供应商 -->
    <NModal :show="isOpen('invite')" title="邀请供应商" preset="card" :style="modalStyle" @update:show="onUpdateShow">
      <!-- 20261226-chenweihua：静态规则收成弹窗标题旁问号悬停提示；当前询价单信息（动态）保留 -->
      <template #header-extra>
        <PvHelpTip>邀请后询价单进入「报价中」，响应率按邀请数计算。</PvHelpTip>
      </template>
      <p class="rq-hint">询价单：{{ props.target?.rfqNo }} {{ props.target?.title }}</p>
      <NSelect
        :value="inviteIds"
        multiple
        :options="supplierOptions"
        placeholder="选择要邀请的供应商"
        :max-tag-count="6"
        @update:value="(v: string[]) => (inviteIds = v)"
      />
      <template #footer>
        <div class="rq-foot">
          <NButton @click="close">取消</NButton>
          <NButton type="primary" @click="submitInvite">发出询价</NButton>
        </div>
      </template>
    </NModal>

    <!-- 录入报价 -->
    <NModal
      :show="isOpen('quote')"
      title="录入供应商报价"
      preset="card"
      :style="modalStyle"
      @update:show="onUpdateShow"
    >
      <!-- 20261226-chenweihua：静态规则收成弹窗标题旁问号悬停提示；当前询价单信息（动态）保留 -->
      <template #header-extra>
        <PvHelpTip>同一供应商在同一询价单只能有一条有效报价，重复录入覆盖原记录。</PvHelpTip>
      </template>
      <p class="rq-hint">询价单：{{ props.target?.rfqNo }} {{ props.target?.title }}</p>
      <div class="rq-form">
        <label class="rq-field">
          <span class="rq-label">报价供应商</span>
          <NSelect
            :value="quoteForm.partnerId"
            :options="supplierOptions"
            filterable
            @update:value="(v: string) => (quoteForm.partnerId = v)"
          />
        </label>
        <div class="rq-row">
          <label class="rq-field">
            <span class="rq-label">未税单价(元/件)</span>
            <NInputNumber
              :value="quoteForm.price"
              :min="0"
              :step="0.001"
              :show-button="false"
              placeholder="0.0000"
              @update:value="(v: number | null) => (quoteForm.price = v ?? 0)"
            />
          </label>
          <label class="rq-field">
            <span class="rq-label">税率</span>
            <NInputNumber
              :value="quoteForm.taxRate"
              :min="0"
              :max="1"
              :step="0.01"
              :show-button="false"
              @update:value="(v: number | null) => (quoteForm.taxRate = v ?? 0)"
            />
          </label>
        </div>
        <div class="rq-row">
          <label class="rq-field">
            <span class="rq-label">交期(天)</span>
            <NInputNumber
              :value="quoteForm.leadDays"
              :min="1"
              :show-button="false"
              @update:value="(v: number | null) => (quoteForm.leadDays = v ?? 0)"
            />
          </label>
          <label class="rq-field">
            <span class="rq-label">付款条件</span>
            <NInput
              :value="quoteForm.paymentTerm"
              placeholder="如：月结60 / 预付30"
              @update:value="(v: string) => (quoteForm.paymentTerm = v)"
            />
          </label>
        </div>
        <label class="rq-field">
          <span class="rq-label">报价说明</span>
          <NInput
            :value="quoteForm.note"
            type="textarea"
            :rows="2"
            @update:value="(v: string) => (quoteForm.note = v)"
          />
        </label>
      </div>
      <template #footer>
        <div class="rq-foot">
          <NButton @click="close">取消</NButton>
          <NButton type="primary" @click="doSubmitQuote">提交报价</NButton>
        </div>
      </template>
    </NModal>

    <!-- 取消询价 -->
    <NModal
      :show="isOpen('cancel')"
      title="取消询价单"
      preset="card"
      :style="cancelModalStyle"
      @update:show="onUpdateShow"
    >
      <!-- 20261226-chenweihua：静态规则收成弹窗标题旁问号悬停提示；当前询价单信息（动态）保留 -->
      <template #header-extra>
        <PvHelpTip>取消后不可再报价。</PvHelpTip>
      </template>
      <p class="rq-hint">询价单：{{ props.target?.rfqNo }} {{ props.target?.title }}</p>
      <NInput
        :value="cancelReason"
        type="textarea"
        :rows="3"
        placeholder="请填写取消原因（必填）"
        @update:value="(v: string) => (cancelReason = v)"
      />
      <template #footer>
        <div class="rq-foot">
          <NButton @click="close">返回</NButton>
          <NButton type="error" @click="submitCancel">确认取消</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.rq-hint {
  margin: 0 0 10px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.rq-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rq-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.rq-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.rq-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.rq-foot {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
</style>
