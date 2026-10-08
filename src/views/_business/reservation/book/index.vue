<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 预约向导 /reservation/book?serviceId=：选资源 → 选时段 → 填表单 → 确认。
 * 步骤按 ServiceRuntimeConfig 裁剪：quota 模式跳过时段步，needPay=1 时追加支付步。
 *
 * 依赖：SlotCalendar / DynamicForm 组件、订单接口
 * 约束：表单用 form-create 渲染 applyForm；页面零业务文案。
 * UI：NaiveUI（NSteps/NButton/NCard/NDescriptions/NEmpty）
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { fetchResources, fetchSlots, submitOrder } from '@/service/api/reservation';
import { localDateStr, usePortalText, useServiceRuntime } from '@/hooks/reservation';
import SlotCalendar from '../components/SlotCalendar.vue';
import DynamicForm from '../components/DynamicForm.vue';

const route = useRoute();
const router = useRouter();
const { t } = usePortalText();

const serviceId = (route.query.serviceId as string) ?? '';
const runtime = useServiceRuntime(serviceId);

const resources = ref<Api.Reservation.Resource[]>([]);
const slots = ref<Api.Reservation.Slot[]>([]);
const resourceId = ref('');
const slotId = ref<string | null>(null);
const formRef = ref<InstanceType<typeof DynamicForm> | null>(null);
const submitting = ref(false);

/** 步骤键序列：quota 模式无时段步，needPay 追加支付步 */
const visibleSteps = computed(() => {
  const keys = ['resource'];
  if (runtime.config.value && runtime.config.value.slotMode !== 'quota') keys.push('slot');
  keys.push('form', 'confirm');
  if (runtime.config.value?.needPay) keys.push('pay');
  return keys;
});
const current = ref(0);

onMounted(async () => {
  try {
    const [r, s] = await Promise.all([
      fetchResources({ pageNum: 1, pageSize: 50, serviceId }),
      fetchSlots({
        serviceId,
        dateFrom: localDateStr(),
        dateTo: localDateStr()
      })
    ]);
    resources.value = r.data?.rows ?? [];
    slots.value = s.data ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[book] load failed:', e);
  }
  // 支持从详情页带入选中的资源/时段
  if (route.query.resourceId) resourceId.value = route.query.resourceId as string;
  if (route.query.slotId) slotId.value = route.query.slotId as string;
});

function next() {
  if (current.value < visibleSteps.value.length - 1) current.value += 1;
}

function prev() {
  if (current.value > 0) current.value -= 1;
}

async function submit() {
  if (submitting.value) return;
  submitting.value = true;
  try {
    const formData = formRef.value?.getFormData() ?? {};
    await submitOrder({
      serviceId,
      resourceId: resourceId.value || undefined,
      slotId: slotId.value ?? undefined,
      formData
    });
    router.push('/reservation/my');
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[book] submit failed:', e);
  } finally {
    submitting.value = false;
  }
}

const selectedResource = computed(() => resources.value.find(r => r.id === resourceId.value));
const selectedSlot = computed(() => slots.value.find(s => s.id === slotId.value));
</script>

<template>
  <div class="rsv-book">
    <NSteps :current="current + 1" size="small" class="rsv-book__steps">
      <!--
 20261007-chenweihua（P4 审计修复）：原 `:title="k"` 直接把内部步骤键
           （resource/slot/form/confirm/pay）当步骤名渲染，改为经文案表取。 
-->
      <NStep v-for="k in visibleSteps" :key="k" :title="t('nav', `step_${k}`)" status="process" />
    </NSteps>

    <!-- 选资源 -->
    <NCard v-if="visibleSteps[current] === 'resource'" size="small" class="rsv-book__body">
      <div class="rsv-book__grid">
        <NButton
          v-for="r in resources"
          :key="r.id"
          block
          size="large"
          :type="resourceId === r.id ? 'primary' : 'default'"
          :secondary="resourceId !== r.id"
          class="rsv-book__pick"
          @click="resourceId = r.id"
        >
          <span class="rsv-book__pick-inner">
            <strong>{{ r.name }}</strong>
            <NText depth="3" class="rsv-book__pick-summary">{{ r.summary }}</NText>
          </span>
        </NButton>
      </div>
    </NCard>

    <!-- 选时段 -->
    <NCard v-else-if="visibleSteps[current] === 'slot'" size="small" class="rsv-book__body">
      <SlotCalendar v-model="slotId" :slots="slots" :slot-mode="runtime.config.value?.slotMode ?? 'interval'" />
    </NCard>

    <!-- 填表单 -->
    <NCard v-else-if="visibleSteps[current] === 'form'" size="small" class="rsv-book__body">
      <DynamicForm
        v-if="runtime.config.value?.applyForm?.length"
        ref="formRef"
        :rules="runtime.config.value.applyForm"
        :form-id="`rsv-apply-${serviceId}`"
      />
    </NCard>

    <!-- 确认 -->
    <NCard v-else-if="visibleSteps[current] === 'confirm'" size="small" class="rsv-book__body">
      <NDescriptions bordered :column="1" size="small">
        <NDescriptionsItem :label="t('nav', 'f_service_id')">{{ serviceId }}</NDescriptionsItem>
        <NDescriptionsItem :label="t('nav', 'f_resource')">{{ selectedResource?.name ?? '--' }}</NDescriptionsItem>
        <NDescriptionsItem v-if="selectedSlot" :label="t('nav', 'f_slot')">
          {{ selectedSlot.slotTime }} ~ {{ selectedSlot.endTime }}
        </NDescriptionsItem>
      </NDescriptions>
    </NCard>

    <!-- 支付步（needPay=1）：本期为线下收款确认，收款动作在订单详情页（P3-8 支付闭环） -->
    <NCard v-else-if="visibleSteps[current] === 'pay'" size="small" class="rsv-book__body">
      <NEmpty :description="t('action', 'pay_step_tip')" class="rsv-book__pay" />
    </NCard>

    <footer class="rsv-book__footer">
      <NButton secondary :disabled="current === 0" @click="prev">←</NButton>
      <NButton v-if="current < visibleSteps.length - 1" type="primary" @click="next">→</NButton>
      <NButton v-else type="primary" :disabled="submitting" @click="submit">
        {{ t('action', 'submit') }}
      </NButton>
    </footer>
  </div>
</template>

<style scoped>
.rsv-book__steps {
  margin-bottom: 20px;
}
.rsv-book__body {
  min-height: 240px;
}
.rsv-book__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 10px;
}
.rsv-book__pick {
  height: auto;
  padding: 4px;
}
.rsv-book__pick-inner {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
.rsv-book__pick-summary {
  font-size: 12px;
  white-space: normal;
  text-align: left;
}
.rsv-book__pay {
  padding: 40px 0;
}
.rsv-book__footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 16px;
}
</style>
