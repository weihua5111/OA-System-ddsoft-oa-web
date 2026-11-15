<script setup lang="ts">
// 20261115-mavis：对外报名与投标页（标段公开信息、报名、保证金缴纳、标书递交与撤回、澄清事项）。
// 依赖：demo/procurement-portal.ts（lotPublicInfo / supplierRegistrations / supplierDeposits / supplierBids）、
//       demo/procurement.ts（applyForLot / registerDeposit / submitBid / withdrawBid / 状态字典）、demo/identity.ts。
// 被依赖：路由 /procurement/apply/:id（id 为标段 id）。
// 约束：只展示本主体数据；预算只给区间提示，限价不外露；废标原因仅本人可见；状态推进只走数据层动作函数。
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  applyForLot,
  bidStatusLabel,
  depositMethodLabel,
  depositStatusLabel,
  registerDeposit,
  registrationStatusLabel,
  submitBid,
  withdrawBid
} from '../../demo/procurement';
import type { DepositMethod } from '../../demo/procurement';
import { lotPublicInfo, supplierBids, supplierDeposits, supplierRegistrations } from '../../demo/procurement-portal';
import { ROLE_LABEL, can, currentIdentity, identitiesOf } from '../../demo/identity';
import { pushToast } from '../../demo/store';
import PqSiteShell from '../components/PqSiteShell.vue';

defineOptions({ name: 'PqSiteApply' });

type TagType = 'default' | 'info' | 'success' | 'warning' | 'error';

const route = useRoute();
const router = useRouter();

const lotId = computed(() => String(route.params.id ?? ''));
const lotInfo = computed(() => lotPublicInfo(lotId.value));

const role = computed(() => currentIdentity.value);
const isGuest = computed(() => role.value === 'guest');
const allowed = computed(() => can(role.value, 'viewBid'));
const partyId = computed(() => identitiesOf(role.value)[0]?.partyId ?? '');

const registration = computed(() => supplierRegistrations(partyId.value).find(r => r.lotId === lotId.value));
const deposit = computed(() => supplierDeposits(partyId.value).find(d => d.lotId === lotId.value));
const bid = computed(() => supplierBids(partyId.value).find(b => b.lotId === lotId.value));

function fmtDate(value?: string): string {
  return value ? value.slice(0, 10) : '—';
}

function go(link: string): void {
  router.push(link);
}

function regTag(status: string): TagType {
  if (status === 'qualified') return 'success';
  if (status === 'rejected') return 'error';
  if (status === 'qualifying') return 'warning';
  return 'info';
}

function depTag(status: string): TagType {
  if (status === 'verified') return 'success';
  if (status === 'forfeited') return 'error';
  if (status === 'paid') return 'warning';
  if (status === 'refunded') return 'info';
  return 'default';
}

function bidTag(status: string): TagType {
  if (status === 'submitted' || status === 'opened') return 'success';
  if (status === 'disqualified' || status === 'rejected') return 'error';
  if (status === 'withdrawn') return 'warning';
  return 'info';
}

// ---------------------------------------------------------------- 报名
function doApply(): void {
  try {
    applyForLot(lotId.value, partyId.value);
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

// ---------------------------------------------------------------- 保证金
const methodOptions = Object.entries(depositMethodLabel).map(([value, label]) => ({ label, value }));
const depositForm = ref<{ method: DepositMethod; amount: number | null; paidAt: number | null }>({
  method: 'transfer',
  amount: null,
  paidAt: Date.now()
});

const canPayDeposit = computed(() => {
  const dep = deposit.value;
  return Boolean(dep && (dep.status === 'unpaid' || dep.status === 'paid'));
});

function doPayDeposit(): void {
  const reg = registration.value;
  if (!reg) return;
  const amount = depositForm.value.amount;
  if (!amount || amount <= 0) {
    pushToast('warning', '请填写缴纳金额');
    return;
  }
  const paidAt = depositForm.value.paidAt ? new Date(depositForm.value.paidAt).toISOString() : new Date().toISOString();
  try {
    registerDeposit(reg.registrationId, { method: depositForm.value.method, amount, paidAt });
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

// ---------------------------------------------------------------- 投标
const bidForm = ref({ techFile: '', bizFile: '', quoteAmount: null as number | null });

const canSubmitBid = computed(() => {
  const b = bid.value;
  if (!b) return false;
  return b.status === 'draft' || b.status === 'encrypted' || b.status === 'submitted';
});

const canWithdraw = computed(() => {
  const b = bid.value;
  return Boolean(b && b.status === 'submitted');
});

function doSubmitBid(): void {
  const b = bid.value;
  if (!b) return;
  if (!bidForm.value.techFile || !bidForm.value.bizFile) {
    pushToast('warning', '请填写技术标与商务标文件名');
    return;
  }
  const quote = bidForm.value.quoteAmount;
  if (!quote || quote <= 0) {
    pushToast('warning', '请填写投标报价');
    return;
  }
  try {
    submitBid(b.bidId, { techFile: bidForm.value.techFile, bizFile: bidForm.value.bizFile, quoteAmount: quote });
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

function doWithdraw(): void {
  const b = bid.value;
  if (!b) return;
  try {
    withdrawBid(b.bidId);
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <section v-if="!lotInfo" class="panel">
        <NEmpty description="标段不存在或已下线" class="empty">
          <template #extra>
            <NButton size="small" @click="go('/procurement/notices')">返回采购公告</NButton>
          </template>
        </NEmpty>
      </section>

      <template v-else>
        <header class="head">
          <h1>报名与投标</h1>
          <p>
            {{ lotInfo.lotNo }} · {{ lotInfo.title }} · 清单 {{ lotInfo.itemCount }} 项 · 预算区间
            {{ lotInfo.budgetHint }}
          </p>
          <p class="head-sub">
            报名截止 {{ fmtDate(lotInfo.registerDeadline) }} · 投标截止 {{ fmtDate(lotInfo.bidDeadline) }}
          </p>
        </header>

        <section v-if="isGuest" class="panel guest">
          <p class="desc">登录供应商身份后可报名、缴纳保证金并递交投标文件。</p>
          <div class="guest-actions">
            <NButton type="primary" @click="go('/procurement/login')">登录</NButton>
            <NButton @click="go('/procurement/register')">注册</NButton>
          </div>
        </section>

        <section v-else-if="!allowed" class="panel guest">
          <p class="desc">当前身份（{{ ROLE_LABEL[role] }}）不能参与投标，请切换到供应商身份。</p>
          <div class="guest-actions">
            <NButton type="primary" @click="go('/procurement/workbench')">返回工作台</NButton>
          </div>
        </section>

        <template v-else>
          <section class="panel">
            <div class="panel-head">
              <h2>报名状态</h2>
              <NTag v-if="registration" size="small" :bordered="false" :type="regTag(registration.status)">
                {{ registrationStatusLabel[registration.status as keyof typeof registrationStatusLabel] }}
              </NTag>
            </div>
            <template v-if="registration">
              <div class="kv">
                <span>报名时间：{{ fmtDate(registration.appliedAt) }}</span>
                <span>报名方式：{{ registration.channel }}</span>
              </div>
              <p v-if="registration.rejectReason" class="reject">资格未通过：{{ registration.rejectReason }}</p>
            </template>
            <template v-else>
              <p class="desc">尚未报名该标段。报名需满足品类准入要求，且未在风险黑名单内。</p>
              <NButton type="primary" @click="doApply">立即报名</NButton>
            </template>
          </section>

          <section v-if="registration && deposit" class="panel">
            <div class="panel-head">
              <h2>投标保证金</h2>
              <NTag size="small" :bordered="false" :type="depTag(deposit.status)">
                {{ depositStatusLabel[deposit.status as keyof typeof depositStatusLabel] }}
              </NTag>
            </div>
            <div class="kv">
              <span>金额：{{ deposit.amount.toFixed(2) }} 万元</span>
              <span>缴款方式：{{ depositMethodLabel[deposit.method as keyof typeof depositMethodLabel] }}</span>
              <span v-if="deposit.paidAt">缴纳时间：{{ fmtDate(deposit.paidAt) }}</span>
              <span v-if="deposit.refundDueAt">退还期限：{{ fmtDate(deposit.refundDueAt) }}</span>
            </div>
            <NForm v-if="canPayDeposit" label-placement="left" label-width="90" size="small" class="form">
              <NFormItem label="缴款方式">
                <NSelect
                  :value="depositForm.method"
                  :options="methodOptions"
                  @update:value="(v: DepositMethod) => (depositForm.method = v)"
                />
              </NFormItem>
              <NFormItem label="金额（万元）">
                <NInputNumber
                  :value="depositForm.amount"
                  :min="0"
                  placeholder="不得超过项目估算价的 2%"
                  @update:value="(v: number | null) => (depositForm.amount = v)"
                />
              </NFormItem>
              <NFormItem label="缴纳日期">
                <NDatePicker
                  :value="depositForm.paidAt"
                  type="date"
                  @update:value="(v: number | null) => (depositForm.paidAt = v)"
                />
              </NFormItem>
              <NButton type="primary" @click="doPayDeposit">确认缴纳</NButton>
            </NForm>
          </section>

          <section v-if="registration && registration.status === 'qualified'" class="panel">
            <div class="panel-head">
              <h2>投标文件递交</h2>
              <NTag v-if="bid" size="small" :bordered="false" :type="bidTag(bid.status)">
                {{ bidStatusLabel[bid.status as keyof typeof bidStatusLabel] }}
              </NTag>
            </div>
            <template v-if="bid">
              <div class="kv">
                <span>版本：v{{ bid.version }}</span>
                <span v-if="bid.submittedAt">递交时间：{{ fmtDate(bid.submittedAt) }}</span>
                <span v-if="bid.techFile">技术标：{{ bid.techFile }}</span>
                <span v-if="bid.bizFile">商务标：{{ bid.bizFile }}</span>
              </div>
              <p v-if="bid.rejectReason" class="reject">{{ bid.rejectReason }}</p>
              <NForm v-if="canSubmitBid" label-placement="left" label-width="110" size="small" class="form">
                <NFormItem label="技术标文件">
                  <NInput
                    :value="bidForm.techFile"
                    placeholder="技术标文件名，如 技术标_v2.pdf"
                    @update:value="(v: string) => (bidForm.techFile = v)"
                  />
                </NFormItem>
                <NFormItem label="商务标文件">
                  <NInput
                    :value="bidForm.bizFile"
                    placeholder="商务标文件名，如 商务标_v2.pdf"
                    @update:value="(v: string) => (bidForm.bizFile = v)"
                  />
                </NFormItem>
                <NFormItem label="报价（万元）">
                  <NInputNumber
                    :value="bidForm.quoteAmount"
                    :min="0"
                    placeholder="投标报价"
                    @update:value="(v: number | null) => (bidForm.quoteAmount = v)"
                  />
                </NFormItem>
                <div class="form-actions">
                  <NButton type="primary" @click="doSubmitBid">递交 / 重新递交</NButton>
                  <NButton v-if="canWithdraw" @click="doWithdraw">撤回投标</NButton>
                </div>
              </NForm>
            </template>
            <NEmpty v-else description="投标草稿尚未生成，请联系采购员" class="empty" />
          </section>

          <section v-if="bid && bid.clarifications.length" class="panel">
            <div class="panel-head">
              <h2>澄清事项</h2>
              <span class="count">{{ bid.clarifications.length }} 轮</span>
            </div>
            <div class="clar-list">
              <div v-for="c in bid.clarifications" :key="c.round" class="clar">
                <div class="clar-q">第 {{ c.round }} 轮：{{ c.question }}</div>
                <div v-if="c.answer" class="clar-a">答复：{{ c.answer }}</div>
                <div v-else class="clar-a pending">
                  尚未答复
                  <span v-if="c.deadline">· 截止 {{ fmtDate(c.deadline) }}</span>
                </div>
              </div>
            </div>
          </section>
        </template>
      </template>
    </div>
  </PqSiteShell>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 20261115-chenweihua：页头标题与说明改一行显示（基线对齐），窄屏放不下时整段换行 */
.head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.head p {
  margin: 0;
  font-size: 13px;
  color: var(--pv-muted);
}
.head-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 10px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.count {
  font-size: 12px;
  color: var(--pv-muted);
}
.desc {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.guest-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.kv {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 13px;
  color: var(--pv-text-2);
}
.reject {
  margin: 10px 0 0;
  padding: 8px 12px;
  font-size: 13px;
  color: var(--pv-error);
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.form {
  margin-top: 12px;
  max-width: 560px;
}
.form-actions {
  display: flex;
  gap: 8px;
}
.clar-list {
  display: flex;
  flex-direction: column;
}
.clar {
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.clar:last-child {
  border-bottom: 0;
}
.clar-q {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.clar-a {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.clar-a.pending {
  color: var(--pv-warning);
}
.empty {
  padding: 24px 0;
}
</style>
