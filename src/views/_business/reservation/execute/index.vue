<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 服务执行页 /reservation/execute?orderId=xxx：待执行订单选择 + 任务头 + 步骤条 +
 * 签到 / 服务表单 / 结果录入 / 附件 / 提交。无 orderId 时所有执行动作静默早退。
 * 依赖：execute 接口、DynamicForm、runtime hook（checkinMode）、beforeUploadGuard。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAlert, NButton, NCard, NSpace, NStep, NSteps, NTag, NText } from 'naive-ui';
import {
  checkin,
  fetchExecuteDetail,
  fetchServiceRuntimeConfig,
  fetchWorkbenchPending,
  submitExecute
} from '@/service/api/reservation';
import { request } from '@/service/request';
import { usePortalText } from '@/hooks/reservation';
import { beforeUploadGuard } from '@/utils/upload-guard';
import DynamicForm from '../components/DynamicForm.vue';
import StatusTag from '../components/StatusTag.vue';
import RsvIcon from '../components/RsvIcon.vue';
import { shortTime } from '../shared/meta';
import ExecutePendingOrders from './ExecutePendingOrders.vue';

const route = useRoute();
const router = useRouter();
const { t } = usePortalText();

const orderId = String(route.query.orderId ?? '');
const detail = ref<Api.Reservation.OrderDetail | null>(null);
const loading = ref(false);
const loadFailed = ref(false);
const submitting = ref(false);
const checkinDone = ref(false);
const checkinLoading = ref(false);
const uploading = ref(false);
const attachments = ref<string[]>([]);
const submitError = ref('');
const pendingOrders = ref<Api.Reservation.Order[]>([]);
const pendingLoading = ref(false);
const serviceFormRef = ref<InstanceType<typeof DynamicForm> | null>(null);
const resultFormRef = ref<InstanceType<typeof DynamicForm> | null>(null);

/** 分区步骤：签到 → 服务记录 → 结果录入 → 提交；这里只依据已签与表单快照渲染位置 */
const stepCurrent = computed(() => {
  if (!orderId) return 0;
  if (!checkinDone.value) return 0;
  const hasService = Boolean(detail.value?.serviceFormSnapshot?.rules?.length);
  const hasResult = Boolean(detail.value?.applyFormSnapshot?.rules?.length);
  if (hasService) return 1;
  if (hasResult) return 2;
  return 3;
});
const hasServiceForm = computed(() => Boolean(detail.value?.serviceFormSnapshot?.rules?.length));
const hasResultForm = computed(() => Boolean(detail.value?.applyFormSnapshot?.rules?.length));

// 20261007-chenweihua: checkinMode 必须等 detail 返回后按 serviceId 取配置
const checkinMode = ref<string>('manual');
watch(
  () => (detail.value as { serviceId?: string } | null)?.serviceId,
  async sid => {
    if (!sid) return;
    try {
      const res = await fetchServiceRuntimeConfig(sid);
      checkinMode.value = res?.data?.checkinMode ?? 'manual';
    } catch (e) {
      // 20261008-审计修复：补 catch 防 Uncaught (in promise)
      // eslint-disable-next-line no-console
      console.error('[execute] load runtime config failed:', e);
    }
  },
  { immediate: true }
);

async function load() {
  if (!orderId) return;
  loading.value = true;
  loadFailed.value = false;
  try {
    const res = await fetchExecuteDetail(orderId);
    detail.value = res?.data ?? null;
    if (!detail.value) loadFailed.value = true;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[execute] load failed:', e);
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

/** 无 orderId 时给出真实可执行单（待服务 + 服务中），不臆造入口 */
async function loadPendingOrders() {
  if (orderId) return;
  pendingLoading.value = true;
  try {
    const results = await Promise.allSettled([
      fetchWorkbenchPending({ pageNum: 1, pageSize: 20, tab: 'pending_service' }),
      fetchWorkbenchPending({ pageNum: 1, pageSize: 20, tab: 'serving' })
    ]);
    const list = results.flatMap(r => (r.status === 'fulfilled' ? (r.value?.data?.rows ?? []) : []));
    const seen = new Set<string>();
    pendingOrders.value = list.filter(o => (seen.has(o.id) ? false : (seen.add(o.id), true)));
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[execute] load pending failed:', e);
    pendingOrders.value = [];
  } finally {
    pendingLoading.value = false;
  }
}

function pickOrder(id: string) {
  router.push({ path: '/reservation/execute', query: { orderId: id } });
}

/** 打卡签到：mode 由运行时配置决定，前端不写死 */
async function doCheckin() {
  if (!orderId || checkinDone.value || checkinLoading.value) return;
  checkinLoading.value = true;
  try {
    const res = await checkin({ orderId, mode: checkinMode.value });
    if (res?.error) {
      window.$message?.error((res.error as Error).message || '签到失败');
      return;
    }
    checkinDone.value = true;
    window.$message?.success('签到成功');
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[execute] checkin failed:', e);
    window.$message?.error('签到失败，请重试');
  } finally {
    checkinLoading.value = false;
  }
}

/** 附件上传：走统一请求封装（带鉴权头与统一错误处理），成功后收集 url */
async function onUpload(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  // 20261126-chenweihua：拦截可执行文件
  if (!beforeUploadGuard(file)) return;
  const fd = new FormData();
  fd.append('file', file);
  uploading.value = true;
  try {
    const res = await request<{ url: string }>({
      url: '/file/upload',
      method: 'post',
      data: fd,
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    if (res.data?.url) attachments.value.push(res.data.url);
  } catch (err) {
    // 20261009-audit：原名 e 遮蔽同函数 onUpload(e: Event) 的形参
    // eslint-disable-next-line no-console
    console.error('[execute] upload failed:', err);
    window.$message?.error('附件上传失败，请重试');
  } finally {
    uploading.value = false;
    input.value = '';
  }
}

async function submit() {
  if (submitting.value || !orderId) return;
  submitting.value = true;
  submitError.value = '';
  try {
    const formData = (await serviceFormRef.value?.getFormData()) ?? {};
    const resultData = (await resultFormRef.value?.getFormData()) ?? {};
    const res = await submitExecute({ orderId, formData, resultData, attachments: attachments.value });
    if (res?.error) {
      submitError.value = (res.error as Error).message || '提交失败，请检查表单后重试';
      window.$message?.error(submitError.value);
      return;
    }
    window.$message?.success('服务已提交');
    router.push(`/reservation/order-detail?id=${orderId}`);
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[execute] submit failed:', e);
    submitError.value = '提交失败，请稍后重试';
    window.$message?.error(submitError.value);
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  load();
  loadPendingOrders();
});
</script>

<template>
  <div class="rsv-page rsv-exe">
    <ExecutePendingOrders v-if="!orderId" :loading="pendingLoading" :orders="pendingOrders" @pick="pickOrder" />

    <NCard v-if="detail" size="small" class="rsv-exe__head">
      <div class="rsv-exe__head-inner">
        <span class="rsv-exe__head-ico"><RsvIcon name="play" :size="20" /></span>
        <div class="rsv-exe__head-main">
          <div class="rsv-exe__head-title">
            <strong>{{ detail.serviceName }}</strong>
            <StatusTag :status="detail.status || ''" />
          </div>
          <NText depth="3" class="rsv-exe__no">
            {{ detail.orderNo }} · 申请人 {{ detail.applicantName || '--' }} · 时段 {{ shortTime(detail.slotTime) }}
          </NText>
        </div>
      </div>
    </NCard>
    <NAlert v-if="loadFailed && !detail" type="error" title="执行详情加载失败" class="rsv-exe__alert">
      请检查网络或确认订单是否存在后重试。
    </NAlert>

    <div v-if="orderId" class="rsv-exe__steps">
      <NSteps :current="stepCurrent" size="small">
        <NStep title="签到" description="到达现场签到" />
        <NStep title="服务记录" description="填写服务表单" />
        <NStep title="结果录入" description="填写处理结果" />
        <NStep title="提交" description="提交结果与附件" />
      </NSteps>
    </div>

    <NCard size="small" class="rsv-exe__block">
      <template #header>
        <span class="rsv-exe__block-title">
          <RsvIcon name="pin" :size="16" />
          {{ t('action', 'checkin') }}
        </span>
      </template>
      <div class="rsv-exe__checkin">
        <div class="rsv-exe__checkin-info">
          <NTag size="small" :bordered="false" class="rsv-exe__mode">{{ checkinMode }}</NTag>
          <span>按当前签到方式完成到达确认后，再填写服务记录与结果。</span>
        </div>
        <NButton type="primary" size="small" :disabled="checkinDone" :loading="checkinLoading" @click="doCheckin">
          {{ checkinDone ? '✓' : t('action', 'checkin') }}
        </NButton>
      </div>
    </NCard>

    <NCard v-if="hasServiceForm" size="small" class="rsv-exe__block">
      <template #header>
        <span class="rsv-exe__block-title">
          <RsvIcon name="file" :size="16" />
          {{ t('nav', 'service_form') }}
        </span>
      </template>
      <DynamicForm
        ref="serviceFormRef"
        :rules="detail?.serviceFormSnapshot?.rules ?? []"
        :initial-values="detail?.serviceFormSnapshot?.values"
      />
    </NCard>

    <NCard v-if="hasResultForm" size="small" class="rsv-exe__block">
      <template #header>
        <span class="rsv-exe__block-title">
          <RsvIcon name="check" :size="16" />
          {{ t('nav', 'result_form') }}
        </span>
      </template>
      <DynamicForm
        ref="resultFormRef"
        :rules="detail?.applyFormSnapshot?.rules ?? []"
        :initial-values="detail?.applyFormSnapshot?.values"
      />
    </NCard>

    <NCard size="small" class="rsv-exe__block">
      <template #header>
        <span class="rsv-exe__block-title">
          <RsvIcon name="download" :size="16" />
          {{ t('nav', 'attachments') }}
        </span>
      </template>
      <div class="rsv-exe__upload-row">
        <label class="rsv-exe__upload">
          <input type="file" accept="image/*" capture="environment" class="rsv-exe__file-input" @change="onUpload" />
          <RsvIcon name="plus" :size="14" />
          {{ uploading ? '上传中...' : '拍照 / 选择附件' }}
        </label>
        <span class="rsv-exe__upload-tip">支持现场照片等图片文件，单个上传后自动记录</span>
      </div>
      <NSpace v-if="attachments.length" size="small" class="rsv-exe__files">
        <NTag v-for="(u, i) in attachments" :key="i" size="small" :bordered="false">{{ u.split('/').pop() }}</NTag>
      </NSpace>
    </NCard>

    <NAlert v-if="submitError" type="error" class="rsv-exe__alert">{{ submitError }}</NAlert>

    <div class="rsv-exe__footer">
      <NText depth="3" class="rsv-exe__footer-tip">提交后订单将进入结果确认环节</NText>
      <NButton type="primary" size="large" :disabled="submitting" :loading="submitting" @click="submit">
        {{ t('action', 'execute_submit') }}
      </NButton>
    </div>
  </div>
</template>

<style scoped>
/* 20261228-chenweihua：执行页铺满内容区宽度 */
.rsv-exe {
  width: 100%;
  max-width: none;
  padding-bottom: 8px;
}
.rsv-exe__head {
  margin-bottom: 12px;
  border-radius: calc(var(--pv-radius) + 4px);
}
.rsv-exe__head-inner {
  display: flex;
  align-items: center;
  gap: 12px;
}
.rsv-exe__head-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  flex: none;
  border-radius: calc(var(--pv-radius) + 2px);
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.rsv-exe__head-main {
  min-width: 0;
  flex: 1;
}
.rsv-exe__head-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 3px;
}
.rsv-exe__head-title strong {
  font-size: 15px;
  color: var(--pv-text);
}
.rsv-exe__no {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.rsv-exe__alert {
  margin-bottom: 12px;
}
.rsv-exe__steps {
  padding: 12px 16px;
  margin-bottom: 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 4px);
  background: var(--pv-surface);
  overflow-x: auto;
}
.rsv-exe__block {
  margin-bottom: 12px;
}
.rsv-exe__block-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.rsv-exe__checkin {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.rsv-exe__checkin-info {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.rsv-exe__mode {
  font-variant-numeric: tabular-nums;
}
.rsv-exe__upload-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.rsv-exe__upload {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 13px;
  border: 1px dashed var(--pv-primary);
  border-radius: var(--pv-radius);
  color: var(--pv-primary);
  background: var(--pv-primary-softer);
  font-size: 12.5px;
  cursor: pointer;
}
.rsv-exe__upload:hover {
  background: var(--pv-primary-soft);
}
.rsv-exe__file-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.rsv-exe__upload-tip {
  font-size: 12px;
  color: var(--pv-faint);
}
.rsv-exe__files {
  display: flex;
  gap: 8px;
  margin-top: 10px;
  flex-wrap: wrap;
}
.rsv-exe__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding: 4px 0 12px;
}
.rsv-exe__footer-tip {
  font-size: 12px;
}
@media (max-width: 640px) {
  .rsv-exe__footer {
    flex-direction: column;
    align-items: stretch;
  }
  .rsv-exe__footer-tip {
    text-align: right;
  }
}
</style>
