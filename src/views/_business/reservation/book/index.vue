<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 预约向导 /reservation/book?serviceId=：选资源 → 选时段 → 填表单 → 确认（needPay 追加支付步）。
 * 步骤按 ServiceRuntimeConfig 裁剪：quota 模式跳过时段步，needPay=1 时追加支付步。
 *
 * 20261228-chenweihua 重做界面：拆分步骤条/资源/时段/确认/结果子组件控制单文件行数，
 * 补充日期切换取时段、提交成功结果态、错误明确提示与无 serviceId 服务选择。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NSelect } from 'naive-ui';
import { fetchResources, fetchServiceCatalog, fetchSlots, joinWaiting, submitOrder } from '@/service/api/reservation';
import { addDays, localDateStr, usePortalText, useServiceRuntime } from '@/hooks/reservation';
import RsvPageHead from '../components/RsvPageHead.vue';
import RsvEmpty from '../components/RsvEmpty.vue';
import RsvIcon from '../components/RsvIcon.vue';
import DynamicForm from '../components/DynamicForm.vue';
import BookSteps from './BookSteps.vue';
import BookResourceStep from './BookResourceStep.vue';
import BookSlotStep from './BookSlotStep.vue';
import BookSummaryStep from './BookSummaryStep.vue';
import BookResult from './BookResult.vue';

const route = useRoute();
const router = useRouter();
const { t } = usePortalText();

const DAY_SPAN = 7;

/** 日期切换文案：今天/明天特殊标注，其余显示 MM-DD */
function dateChipLabel(value: string, index: number) {
  if (index === 0) return '今天';
  if (index === 1) return '明天';
  return value.slice(5);
}

/** 日期切换 chips：一律本地时区（避免 UTC 口径在早上 8 点前错一天） */
function buildDates() {
  return Array.from({ length: DAY_SPAN }, (_, i) => {
    const value = localDateStr(addDays(new Date(), i));
    return { value, label: dateChipLabel(value, i) };
  });
}

const dateOptions = buildDates();
const serviceId = (route.query.serviceId as string) ?? '';
const runtime = useServiceRuntime(serviceId);

const resources = ref<Api.Reservation.Resource[]>([]);
const slots = ref<Api.Reservation.Slot[]>([]);
const resourceId = ref('');
const slotId = ref<string | null>(null);
const activeDate = ref(localDateStr());
const slotsLoading = ref(false);
const formRef = ref<InstanceType<typeof DynamicForm> | null>(null);
/** 离开「填表单」步时快照：confirm/pay 步会卸载 DynamicForm，提交时再从表单取值恒为 {} */
const formSnapshot = ref<Record<string, unknown>>({});
const submitting = ref(false);
const submitError = ref('');
/** 提交成功后的订单 id：非 null 即进入结果态 */
const submittedId = ref<string | null>(null);
const waiting = ref<Api.Reservation.Waiting | null>(null);
const waitingLoading = ref(false);

/** 时段选择器的渲染模式：config 未加载时按 interval 兜底 */
const slotMode = computed<Api.Reservation.SlotMode>(() => runtime.config.value?.slotMode ?? 'interval');

/** 步骤键序列：quota 模式无时段步，needPay 追加支付步 */
const visibleSteps = computed(() => {
  const keys = ['resource'];
  if (runtime.config.value && slotMode.value !== 'quota') keys.push('slot');
  keys.push('form', 'confirm');
  if (runtime.config.value?.needPay) keys.push('pay');
  return keys;
});
const current = ref(0);

/** 侧栏直达未带 serviceId 时，页头提供服务选择器（选定后带 query 重进本页） */
const serviceOptions = ref<Array<{ label: string; value: string }>>([]);
const loadingServices = ref(false);

async function loadServiceOptions() {
  loadingServices.value = true;
  try {
    const res = await fetchServiceCatalog({ pageNum: 1, pageSize: 100 });
    serviceOptions.value = (res?.data?.rows ?? []).map(s => ({ label: s.name, value: String(s.id) }));
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[book] load service options failed:', e);
    serviceOptions.value = [];
  } finally {
    loadingServices.value = false;
  }
}

function pickService(id: string | null | undefined) {
  if (!id) return;
  router.push({ path: '/reservation/book', query: { serviceId: id } });
}

/** 20261228-chenweihua：按当前选中资源拉取指定日期时段，避免多资源同一时刻重复展示 */
async function loadSlots(day: string) {
  slotsLoading.value = true;
  try {
    const res = await fetchSlots({
      serviceId,
      resourceId: resourceId.value || undefined,
      dateFrom: day,
      dateTo: day
    });
    slots.value = res.data ?? [];
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[book] load slots failed:', e);
    slots.value = [];
  } finally {
    slotsLoading.value = false;
  }
}

async function loadBase() {
  try {
    const r = await fetchResources({ pageNum: 1, pageSize: 50, serviceId });
    resources.value = r.data?.rows ?? [];
    // 支持从详情页带入选中的资源/时段；未带入时默认选中首个资源
    const queryResource = route.query.resourceId as string | undefined;
    resourceId.value =
      queryResource && resources.value.some(item => item.id === queryResource)
        ? queryResource
        : (resources.value[0]?.id ?? '');
    if (route.query.slotId) slotId.value = route.query.slotId as string;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[book] load failed:', e);
    return;
  }
  await loadSlots(localDateStr());
  // 带入的时段若不属于当前资源则清掉选中，避免确认页展示失效时段
  if (slotId.value && !slots.value.some(s => s.id === slotId.value)) slotId.value = null;
}

onMounted(async () => {
  if (!serviceId) loadServiceOptions();
  await loadBase();
});

/** 切换资源：清空已选时段并按当前资源重拉当日时段 */
async function selectResource(id: string) {
  if (id === resourceId.value) return;
  resourceId.value = id;
  slotId.value = null;
  waiting.value = null;
  await loadSlots(activeDate.value);
}

/** 切换日期后按 dateFrom/dateTo 重新拉当日时段，并清掉旧日期的选中项 */
async function selectDate(day: string) {
  if (day === activeDate.value || slotsLoading.value) return;
  activeDate.value = day;
  slotId.value = null;
  waiting.value = null;
  await loadSlots(day);
}

function next() {
  // 离开表单步前先把表单值快照下来（confirm/pay 步会卸载 DynamicForm）
  if (visibleSteps.value[current.value] === 'form') {
    formSnapshot.value = formRef.value?.getFormData() ?? {};
  }
  if (current.value < visibleSteps.value.length - 1) current.value += 1;
}

function prev() {
  if (current.value > 0) current.value -= 1;
}

/** 提交结果归一：接口可能回订单 id 字符串或含 id 的对象 */
function toOrderId(data: unknown) {
  if (typeof data === 'string') return data;
  return data ? String(data) : '';
}

async function submit() {
  if (submitting.value) return;
  submitting.value = true;
  submitError.value = '';
  try {
    const res = await submitOrder({
      serviceId,
      resourceId: resourceId.value || undefined,
      slotId: slotId.value ?? undefined,
      formData: formSnapshot.value
    });
    // 20261228-chenweihua：业务失败（时段约满/服务不存在）返回 { error } 而非抛异常
    if (res?.error) {
      const msg = (res.error as Error).message || '提交预约失败';
      submitError.value = msg;
      window.$message?.error(msg);
      return;
    }
    submittedId.value = toOrderId(res?.data);
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[book] submit failed:', e);
    const msg = String((e as { message?: string } | undefined)?.message ?? '') || '提交预约失败';
    submitError.value = msg;
    window.$message?.error(msg);
  } finally {
    submitting.value = false;
  }
}

const selectedResource = computed(() => resources.value.find(r => r.id === resourceId.value));
const selectedSlot = computed(() => slots.value.find(s => s.id === slotId.value));

/** 确认页展示表单快照：对象类值序列化，空值回落空串 */
const formEntries = computed(() =>
  Object.entries(formSnapshot.value).map(([key, value]) => ({
    key,
    value: value !== null && typeof value === 'object' ? JSON.stringify(value) : String(value ?? '')
  }))
);

/** 加入候补：时段满时申请候补，返回位次 */
async function applyWaiting(slot: Api.Reservation.Slot) {
  if (waitingLoading.value) return;
  waitingLoading.value = true;
  try {
    const res = await joinWaiting({
      slotId: slot.id,
      resourceId: resourceId.value || undefined
    });
    if (res.error) {
      waiting.value = null;
      window.$message?.warning((res.error as Error).message || '加入候补失败');
      return;
    }
    waiting.value = res.data ?? null;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[book] join waiting failed:', e);
  } finally {
    waitingLoading.value = false;
  }
}

function goOrder() {
  if (!submittedId.value) return;
  router.push({ path: '/reservation/order-detail', query: { id: submittedId.value } });
}

function goPlaza() {
  router.push('/reservation');
}

/** 继续预约：保留服务与已选资源，重置时段/表单/结果态回到首步 */
function goAgain() {
  submittedId.value = null;
  submitError.value = '';
  current.value = 0;
  slotId.value = null;
  formSnapshot.value = {};
}
</script>

<template>
  <div class="rsv-page book">
    <RsvPageHead
      title="预约下单"
      :subtitle="serviceId ? `服务编号 ${serviceId}` : '请选择要预约的服务后开始下单'"
      eyebrow="预约向导"
      icon="calplus"
    >
      <template #actions>
        <NButton secondary @click="goPlaza">
          <template #icon>
            <RsvIcon name="grid" :size="15" />
          </template>
          返回广场
        </NButton>
      </template>
    </RsvPageHead>

    <!-- 无 serviceId：服务选择器 -->
    <section v-if="!serviceId" class="rsv-panel svc-pick">
      <div class="rsv-panel__head">
        <span class="rsv-panel__title">
          <RsvIcon name="search" :size="16" />
          选择预约服务
        </span>
      </div>
      <div class="rsv-panel__body">
        <NSelect
          :options="serviceOptions"
          :loading="loadingServices"
          filterable
          placeholder="请选择要预约的服务"
          @update:value="pickService"
        />
        <p class="svc-pick__hint">选择服务后将自动带入预约向导；也可以返回服务广场按场景浏览全部服务。</p>
      </div>
    </section>

    <!-- 提交成功结果态 -->
    <BookResult
      v-if="submittedId !== null"
      :order-id="submittedId"
      @order="goOrder"
      @plaza="goPlaza"
      @again="goAgain"
    />

    <template v-else>
      <BookSteps :steps="visibleSteps" :current="current" />

      <!-- 选资源 -->
      <BookResourceStep
        v-if="visibleSteps[current] === 'resource'"
        :resources="resources"
        :selected-id="resourceId"
        @update:selected-id="selectResource"
      />

      <!-- 选时段 -->
      <BookSlotStep
        v-else-if="visibleSteps[current] === 'slot'"
        :slots="slots"
        :slot-mode="slotMode"
        :model-value="slotId"
        :date-options="dateOptions"
        :active-date="activeDate"
        :loading="slotsLoading"
        :waiting="waiting"
        :waiting-loading="waitingLoading"
        @update:model-value="slotId = $event"
        @select-date="selectDate"
        @join-waiting="applyWaiting"
      />

      <!-- 填表单 -->
      <section v-else-if="visibleSteps[current] === 'form'" class="rsv-panel">
        <div class="rsv-panel__head">
          <span class="rsv-panel__title">
            <RsvIcon name="file" :size="16" />
            填写申请信息
          </span>
          <span class="step-hint">表单内容来自服务运行时配置</span>
        </div>
        <div class="rsv-panel__body">
          <DynamicForm
            v-if="runtime.config.value?.applyForm?.length"
            ref="formRef"
            :rules="runtime.config.value.applyForm"
            :form-id="`rsv-apply-${serviceId}`"
          />
          <RsvEmpty v-else icon="file" title="本服务无需填写申请表单" description="点击下一步继续确认预约信息" />
        </div>
      </section>

      <!-- 确认 -->
      <BookSummaryStep
        v-else-if="visibleSteps[current] === 'confirm'"
        :service-id="serviceId"
        :resource-name="selectedResource?.name ?? ''"
        :slot-info="selectedSlot ?? null"
        :form-entries="formEntries"
        :error-tip="submitError"
      />

      <!-- 支付步（needPay=1）：本期为线下收款确认，收款动作在订单详情页 -->
      <section v-else-if="visibleSteps[current] === 'pay'" class="rsv-panel">
        <div class="rsv-panel__head">
          <span class="rsv-panel__title">
            <RsvIcon name="wallet" :size="16" />
            支付
          </span>
        </div>
        <div class="rsv-panel__body">
          <NEmpty :description="t('action', 'pay_step_tip')" class="pay" />
        </div>
      </section>

      <footer class="book-footer">
        <NButton secondary :disabled="current === 0" @click="prev">←</NButton>
        <NButton v-if="current < visibleSteps.length - 1" type="primary" @click="next">→</NButton>
        <NButton v-else type="primary" :loading="submitting" :disabled="submitting" @click="submit">
          {{ t('action', 'submit') }}
        </NButton>
      </footer>
    </template>
  </div>
</template>

<style scoped>
/* 20261228-chenweihua：选择服务面板标题、下拉、提示改为同一行展示 */
.svc-pick {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
  padding: 12px 18px;
}
.svc-pick .rsv-panel__head {
  flex: none;
  padding: 0;
  border-bottom: none;
}
.svc-pick .rsv-panel__body {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  min-width: 0;
  padding: 0;
}
.svc-pick :deep(.n-select) {
  width: 320px;
  max-width: 100%;
}
.svc-pick__hint {
  margin: 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.step-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.pay {
  padding: 30px 0;
}
.book-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
