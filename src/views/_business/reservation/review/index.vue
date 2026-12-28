<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 服务评价 /reservation/review?orderId=：
 * 页头 + 评价对象（带 orderId 时拉详情容错展示）+ 评分大卡 + 快捷标签 + 匿名/文字评价 +
 * 提交反馈态；未带 orderId 时拉取可评价订单（result_confirmed / completed）供选择。
 *
 * 入参契约：submitReview({ orderId, score, tags, content, anonymous })。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NInput, NRate, NSelect, NSkeleton, NSwitch, NTag } from 'naive-ui';
import { fetchOrderDetail, fetchOrderPage, submitReview } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import StatusTag from '../components/StatusTag.vue';
import RsvPageHead from '../components/RsvPageHead.vue';
import RsvIcon from '../components/RsvIcon.vue';
import { shortTime } from '../shared/meta';

const route = useRoute();
const router = useRouter();
const { t } = usePortalText();

const orderId = (route.query.orderId as string) ?? '';

/**
 * 20261228-chenweihua：从侧栏直达（未带 orderId）时，列出已完成订单供选择，
 * 选定后带 query 重进本页。带 orderId 进入（订单详情「去评价」）不触发该请求。
 */
const orderOptions = ref<Array<{ label: string; value: string }>>([]);
const loadingOrders = ref(false);
const ordersFailed = ref(false);

async function loadReviewableOrders() {
  loadingOrders.value = true;
  ordersFailed.value = false;
  try {
    // 20261228-chenweihua：确认结果后待评价状态是 result_confirmed，completed 是已完成的；
    // 原先只查 completed，刚确认完结果的订单在下拉里找不到
    const [pendingRes, doneRes] = await Promise.all([
      fetchOrderPage({ pageNum: 1, pageSize: 50, status: 'result_confirmed' }),
      fetchOrderPage({ pageNum: 1, pageSize: 50, status: 'completed' })
    ]);
    const byId = new Map<string, { label: string; value: string }>();
    for (const o of [...(pendingRes?.data?.rows ?? []), ...(doneRes?.data?.rows ?? [])]) {
      byId.set(String(o.id), {
        label: `${o.orderNo ?? o.id} · ${o.serviceName ?? ''}`.trim(),
        value: String(o.id)
      });
    }
    orderOptions.value = [...byId.values()];
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[review] load orders failed:', e);
    orderOptions.value = [];
    ordersFailed.value = true;
  } finally {
    loadingOrders.value = false;
  }
}

/** 带 orderId 时取服务名/单号展示；失败只丢展示信息，不阻塞评价提交 */
const orderInfo = ref<Api.Reservation.OrderDetail | null>(null);
const loadingOrderInfo = ref(false);

async function loadOrderInfo(id: string) {
  loadingOrderInfo.value = true;
  try {
    const res = await fetchOrderDetail(id);
    orderInfo.value = res?.data ?? null;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[review] load order failed:', e);
    orderInfo.value = null;
  } finally {
    loadingOrderInfo.value = false;
  }
}

function pickOrder(id: string) {
  if (!id) return;
  router.push({ path: '/reservation/review', query: { orderId: id } });
}

onMounted(() => {
  if (orderId) loadOrderInfo(orderId);
  else loadReviewableOrders();
});

const score = ref(5);
const tags = ref<string[]>([]);
const content = ref('');
const anonymous = ref(false);
const submitting = ref(false);
const submitted = ref(false);
const submitError = ref('');

/** 评分分档评语：按四舍五入后的整数分档 */
const SCORE_TEXT: Record<number, string> = { 1: '非常不满意', 2: '不满意', 3: '一般', 4: '满意', 5: '非常满意' };
const scoreLabel = computed(() => SCORE_TEXT[Math.round(score.value)] ?? '请评分');

/** 快捷标签：5 个通用服务体验维度，便于快速点选 */
const tagOptions = ['服务专业', '响应及时', '环境整洁', '流程便捷', '态度热情'];

function toggleTag(tag: string) {
  if (tags.value.includes(tag)) {
    tags.value = tags.value.filter(item => item !== tag);
  } else {
    tags.value = [...tags.value, tag];
  }
}

function onContentInput(value: string) {
  content.value = String(value ?? '').slice(0, 500);
}

async function submit() {
  if (submitting.value) return;
  submitting.value = true;
  submitError.value = '';
  try {
    const res = await submitReview({
      orderId,
      score: score.value,
      tags: tags.value,
      content: content.value,
      anonymous: anonymous.value
    });
    // 20261228-chenweihua：业务错误不再静默按成功处理，保留表单让用户重试
    if (res?.error) {
      const message = (res.error as Error).message || '评价提交失败';
      submitError.value = message;
      window.$message?.error(message);
      return;
    }
    submitted.value = true;
    window.$message?.success('评价提交成功');
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[review] submit failed:', e);
    submitError.value = (e as Error)?.message || '评价提交失败，请稍后重试';
  } finally {
    submitting.value = false;
  }
}

function resetForm() {
  score.value = 5;
  tags.value = [];
  content.value = '';
  anonymous.value = false;
  submitError.value = '';
  submitted.value = false;
}

function goOrder() {
  if (orderId) router.push(`/reservation/order-detail?id=${orderId}`);
  else router.back();
}
</script>

<template>
  <div class="rsv-page rsv-review">
    <RsvPageHead
      eyebrow="服务评价"
      title="服务评价"
      :subtitle="orderId ? `正在评价订单 ${orderId}` : '选择一笔已完成的订单，分享您的服务体验'"
      icon="star"
    />

    <!-- 提交成功反馈态 -->
    <section v-if="submitted" class="rsv-panel rsv-review__done">
      <span class="rsv-review__done-ico" aria-hidden="true">
        <RsvIcon name="check" :size="30" />
      </span>
      <h2>评价已提交</h2>
      <p class="rsv-review__done-desc">
        感谢您的反馈，本次评分
        <strong>{{ score }}</strong>
        分（{{ scoreLabel }}），我们会持续跟进服务质量。
      </p>
      <div class="rsv-review__done-actions">
        <NButton type="primary" @click="goOrder">{{ orderId ? '返回订单详情' : '返回上一页' }}</NButton>
        <NButton secondary @click="resetForm">再评一条</NButton>
      </div>
    </section>

    <template v-else>
      <!-- 未带 orderId：拉取可评价订单（待评价 / 已完成）供选择 -->
      <section v-if="!orderId" class="rsv-panel">
        <header class="rsv-panel__head">
          <span class="rsv-panel__title">
            <RsvIcon name="list" :size="15" />
            选择要评价的订单
          </span>
        </header>
        <div class="rsv-panel__body rsv-review__pick">
          <NSelect
            :options="orderOptions"
            :loading="loadingOrders"
            filterable
            placeholder="请选择要评价的已完成订单"
            @update:value="(v: string) => pickOrder(v)"
          />
          <p v-if="!loadingOrders && !orderOptions.length && ordersFailed" class="rsv-review__pick-state">
            可评价订单加载失败，请稍后重试。
            <button type="button" class="rsv-review__linkbtn" @click="loadReviewableOrders">重新加载</button>
          </p>
          <p v-else-if="!loadingOrders && !orderOptions.length" class="rsv-review__pick-state">
            暂无可评价订单，完成服务并确认结果后可在这里评价。
          </p>
          <p v-else-if="!loadingOrders" class="rsv-review__pick-state">仅展示状态为「待评价」或「已完成」的订单。</p>
        </div>
      </section>

      <!-- 带 orderId：展示评价对象信息（详情拉取失败不阻塞评价） -->
      <section v-if="orderId" class="rsv-panel">
        <header class="rsv-panel__head">
          <span class="rsv-panel__title">
            <RsvIcon name="file" :size="15" />
            评价对象
          </span>
          <StatusTag v-if="orderInfo" :status="orderInfo.status" small />
        </header>
        <div class="rsv-panel__body">
          <div v-if="loadingOrderInfo" class="rsv-review__order-sk">
            <NSkeleton text width="38%" :height="18" />
            <NSkeleton text width="60%" />
          </div>
          <div v-else-if="orderInfo" class="rsv-review__order-info">
            <strong class="rsv-review__order-name">{{ orderInfo.serviceName }}</strong>
            <span class="rsv-review__order-no">{{ orderInfo.orderNo }}</span>
            <span v-if="orderInfo.slotTime" class="rsv-review__order-time">
              服务时段 {{ shortTime(orderInfo.slotTime) }}
            </span>
          </div>
          <p v-else class="rsv-review__pick-state">未获取到订单信息（订单 {{ orderId }}），仍可直接提交评价。</p>
        </div>
      </section>

      <!-- 评分大卡 -->
      <section class="rsv-panel rsv-review__score-card">
        <div class="rsv-review__score-head">
          <div class="rsv-review__score-num">{{ Number(score).toFixed(1) }}</div>
          <div class="rsv-review__score-meta">
            <span class="rsv-review__score-tip">整体满意度</span>
            <strong class="rsv-review__score-text">{{ scoreLabel }}</strong>
          </div>
        </div>
        <div class="rsv-review__rate">
          <NRate :value="score" allow-half size="large" @update:value="(v: any) => (score = v)" />
        </div>
        <p class="rsv-review__score-hint">点击星星评分（满分 5 分），评分将用于服务质量统计与改进。</p>
      </section>

      <!-- 快捷标签 -->
      <section class="rsv-panel">
        <header class="rsv-panel__head">
          <span class="rsv-panel__title">
            <RsvIcon name="zap" :size="15" />
            快捷标签
          </span>
          <span class="rsv-review__sub">可多选</span>
        </header>
        <div class="rsv-panel__body">
          <div class="rsv-review__tags">
            <NTag
              v-for="tag in tagOptions"
              :key="tag"
              checkable
              size="small"
              round
              :checked="tags.includes(tag)"
              @update:checked="() => toggleTag(tag)"
            >
              {{ tag }}
            </NTag>
          </div>
        </div>
      </section>

      <!-- 文字评价 + 匿名开关 -->
      <section class="rsv-panel">
        <header class="rsv-panel__head">
          <span class="rsv-panel__title">
            <RsvIcon name="text" :size="15" />
            文字评价
          </span>
          <span class="rsv-review__counter">{{ content.length }}/500</span>
        </header>
        <div class="rsv-panel__body">
          <NInput
            :value="content"
            type="textarea"
            :rows="5"
            :maxlength="500"
            placeholder="说说本次服务的体验、建议或需要改进的地方"
            @update:value="onContentInput"
          />
          <div class="rsv-review__anon">
            <NSwitch :value="anonymous" size="small" @update:value="(v: any) => (anonymous = v)" />
            <span class="rsv-review__anon-label">{{ t('action', 'anonymous') }}</span>
            <span class="rsv-review__anon-hint">开启后评价不展示您的姓名</span>
          </div>
        </div>
      </section>

      <div v-if="submitError" class="rsv-review__error">{{ submitError }}</div>

      <div class="rsv-review__footer">
        <span v-if="!orderId" class="rsv-review__foot-hint">未选择订单时提交无法关联到具体服务</span>
        <NButton class="rsv-review__submit" type="primary" :loading="submitting" :disabled="submitting" @click="submit">
          {{ t('action', 'review') }}
        </NButton>
      </div>
    </template>
  </div>
</template>

<style scoped>
.rsv-review {
  max-width: 720px;
  margin: 0 auto;
}
.rsv-review__pick {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-review__pick-state {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.rsv-review__linkbtn {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-primary);
  font-size: 12px;
  cursor: pointer;
}
.rsv-review__order-sk {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-review__order-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12.5px;
  color: var(--pv-muted);
}
.rsv-review__order-name {
  font-size: 15px;
  font-weight: 650;
  color: var(--pv-text);
}
.rsv-review__order-no,
.rsv-review__order-time {
  font-variant-numeric: tabular-nums;
}
.rsv-review__score-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 22px 20px;
  background: linear-gradient(135deg, var(--pv-primary-soft), var(--pv-surface) 70%);
}
.rsv-review__score-head {
  display: flex;
  align-items: center;
  gap: 14px;
}
.rsv-review__score-num {
  font-size: 44px;
  font-weight: 700;
  line-height: 1;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
}
.rsv-review__score-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rsv-review__score-tip {
  font-size: 12px;
  color: var(--pv-muted);
}
.rsv-review__score-text {
  font-size: 17px;
  font-weight: 650;
  color: var(--pv-text);
}
.rsv-review__rate {
  transform: scale(1.15);
  transform-origin: center;
}
.rsv-review__score-hint {
  margin: 0;
  font-size: 12px;
  color: var(--pv-muted);
  text-align: center;
}
.rsv-review__sub,
.rsv-review__counter {
  font-size: 12px;
  color: var(--pv-faint);
  font-variant-numeric: tabular-nums;
}
.rsv-review__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.rsv-review__anon {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
}
.rsv-review__anon-label {
  font-size: 12.5px;
  color: var(--pv-text-2);
}
.rsv-review__anon-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.rsv-review__error {
  padding: 8px 12px;
  border-radius: var(--pv-radius);
  font-size: 12.5px;
  color: var(--pv-error);
  background: var(--pv-error-soft);
}
.rsv-review__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}
.rsv-review__foot-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.rsv-review__done {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 34px 20px;
  text-align: center;
}
.rsv-review__done-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 62px;
  height: 62px;
  border-radius: 50%;
  color: var(--pv-success);
  background: var(--pv-success-soft);
}
.rsv-review__done h2 {
  margin: 0;
  font-size: 18px;
  color: var(--pv-text);
}
.rsv-review__done-desc {
  margin: 0;
  max-width: 440px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.rsv-review__done-desc strong {
  color: var(--pv-primary);
}
.rsv-review__done-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 6px;
}
</style>
