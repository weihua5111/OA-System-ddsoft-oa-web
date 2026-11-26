<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 服务执行页 /reservation/execute?orderId=xxx：
 * 服务表单（form-create 渲染 serviceForm）+ 打卡签到 + 结果录入 + 附件上传。
 * 执行页只渲染后端返回的 ExecuteVO 结构，是否需要签到/结果由 need* 数据侧表达。
 *
 * 依赖：execute 接口、DynamicForm、runtime hook（checkinMode）
 * 约束：分区标题走文案链；不判断业务环节，schema 有则渲染。
 */
import { onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { checkin, fetchExecuteDetail, fetchServiceRuntimeConfig, submitExecute } from '@/service/api/reservation';
import { request } from '@/service/request';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import { usePortalText } from '@/hooks/reservation';
import DynamicForm from '../components/DynamicForm.vue';
import StatusTag from '../components/StatusTag.vue';

const route = useRoute();
const router = useRouter();
const { t } = usePortalText();

const orderId = String(route.query.orderId ?? '');
const detail = ref<Api.Reservation.OrderDetail | null>(null);
const submitting = ref(false);
const checkinDone = ref(false);
const attachments = ref<string[]>([]);
const serviceFormRef = ref<InstanceType<typeof DynamicForm> | null>(null);
const resultFormRef = ref<InstanceType<typeof DynamicForm> | null>(null);

// 20261007-chenweihua: checkinMode 必须等 detail 返回后按 serviceId 取配置；旧写法对空值静态求值恒为 manual
const checkinMode = ref<string>('manual');
watch(
  () => (detail.value as { serviceId?: string } | null)?.serviceId,
  async sid => {
    if (!sid) return;
    try {
      const res = await fetchServiceRuntimeConfig(sid);
      checkinMode.value = res.data?.checkinMode ?? 'manual';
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
  try {
    const res = await fetchExecuteDetail(orderId);
    detail.value = res.data ?? null;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[execute] load failed:', e);
  }
}

/** 打卡签到：mode 由运行时配置决定，前端不写死 */
async function doCheckin() {
  if (!orderId || checkinDone.value) return;
  try {
    const res = await checkin({ orderId, mode: checkinMode.value });
    if (!res.error) checkinDone.value = true;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[execute] checkin failed:', e);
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
  try {
    const res = await request<{ url: string }>({
      url: '/file/upload',
      method: 'post',
      data: fd,
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    if (res.data?.url) attachments.value.push(res.data.url);
  } catch (err) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // 20261009-audit：原名 e 遮蔽同函数 onUpload(e: Event) 的形参
    // eslint-disable-next-line no-console
    console.error('[execute] upload failed:', err);
  }
}

async function submit() {
  if (submitting.value || !orderId) return;
  submitting.value = true;
  try {
    const formData = (await serviceFormRef.value?.getFormData()) ?? {};
    const resultData = (await resultFormRef.value?.getFormData()) ?? {};
    const res = await submitExecute({ orderId, formData, resultData, attachments: attachments.value });
    if (!res.error) {
      router.push(`/reservation/order-detail?id=${orderId}`);
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[execute] submit failed:', e);
  } finally {
    submitting.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="rsv-exe">
    <NCard v-if="detail" size="small" class="rsv-exe__head">
      <div class="rsv-exe__head-inner">
        <strong>{{ detail.serviceName }}</strong>
        <NText depth="3" class="rsv-exe__no">{{ detail.orderNo }}</NText>
        <StatusTag :status="detail.status" />
      </div>
    </NCard>

    <!-- 打卡签到区：按 checkinMode 渲染说明，签到动作一次 -->
    <NCard size="small" class="rsv-exe__block" :title="t('action', 'checkin')">
      <div class="rsv-exe__checkin">
        <NTag size="small" :bordered="false">{{ checkinMode }}</NTag>
        <NButton type="primary" size="small" :disabled="checkinDone" @click="doCheckin">
          {{ checkinDone ? '✓' : t('action', 'checkin') }}
        </NButton>
      </div>
    </NCard>

    <!-- 服务表单：serviceForm schema 存在才渲染 -->
    <NCard
      v-if="detail?.serviceFormSnapshot?.rules?.length"
      size="small"
      class="rsv-exe__block"
      :title="t('nav', 'service_form')"
    >
      <DynamicForm
        ref="serviceFormRef"
        :rules="detail.serviceFormSnapshot.rules"
        :initial-values="detail.serviceFormSnapshot.values"
      />
    </NCard>

    <!-- 结果录入：与申请单形态一致，由后端下发 -->
    <NCard
      v-if="detail?.applyFormSnapshot?.rules?.length"
      size="small"
      class="rsv-exe__block"
      :title="t('nav', 'result_form')"
    >
      <DynamicForm
        ref="resultFormRef"
        :rules="detail.applyFormSnapshot.rules"
        :initial-values="detail.applyFormSnapshot.values"
      />
    </NCard>

    <!-- 附件（拍照上传） -->
    <NCard size="small" class="rsv-exe__block" :title="t('nav', 'attachments')">
      <input type="file" accept="image/*" capture="environment" @change="onUpload" />
      <NSpace v-if="attachments.length" size="small" class="rsv-exe__files">
        <NTag v-for="(u, i) in attachments" :key="i" size="small" :bordered="false">{{ u.split('/').pop() }}</NTag>
      </NSpace>
    </NCard>

    <div class="rsv-exe__footer">
      <NButton type="primary" size="large" :disabled="submitting" @click="submit">
        {{ t('action', 'execute_submit') }}
      </NButton>
    </div>
  </div>
</template>

<style scoped>
.rsv-exe {
  max-width: 720px;
}
.rsv-exe__head {
  margin-bottom: 14px;
  font-size: 15px;
}
.rsv-exe__head-inner {
  display: flex;
  align-items: center;
  gap: 12px;
}
.rsv-exe__no {
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
  margin-right: auto;
}
.rsv-exe__block {
  margin-bottom: 14px;
}
.rsv-exe__checkin {
  display: flex;
  align-items: center;
  gap: 12px;
}
.rsv-exe__mode {
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.rsv-exe__files {
  display: flex;
  gap: 8px;
  margin-top: 8px;
  flex-wrap: wrap;
}
.rsv-exe__files span {
  font-size: 12px;
  color: var(--text-3);
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 4px;
  padding: 2px 8px;
}
.rsv-exe__footer {
  display: flex;
  justify-content: flex-end;
}
</style>
