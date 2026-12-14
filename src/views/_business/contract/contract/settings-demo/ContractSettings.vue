<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NForm,
  NFormItem,
  NInputNumber,
  NSelect,
  NSwitch,
  NTag,
  NTimePicker,
  useMessage
} from 'naive-ui';
import dayjs from 'dayjs';
import { DEFAULT_SETTINGS, getSettings, resetSettings, saveSettings } from '../demo/api/settings';
import { STAFF_POOL } from '../demo/constants';
import PageHeader from '../demo/components/page-header.vue';

const message = useMessage();
const loading = ref(false);
const form = reactive({ ...DEFAULT_SETTINGS });

/** 'HH:mm' → 时间戳（NTimePicker 只接受时间戳，直接交给 dayjs 解析会得到 Invalid Date） */
function hhmmToTs(hhmm: string): number {
  const [h, m] = (hhmm || '09:00').split(':').map(Number);
  return dayjs()
    .hour(Number.isFinite(h) ? h : 9)
    .minute(Number.isFinite(m) ? m : 0)
    .second(0)
    .millisecond(0)
    .valueOf();
}
const reminderTime = ref<number>(hhmmToTs(DEFAULT_SETTINGS.dailyReminderTime));

onMounted(async () => {
  const s = await getSettings();
  Object.assign(form, s);
  reminderTime.value = hhmmToTs(s.dailyReminderTime);
});

async function save(patch?: Partial<typeof form>) {
  loading.value = true;
  try {
    const next = await saveSettings({
      ...(patch ?? { ...form }),
      dailyReminderTime: dayjs(reminderTime.value).format('HH:mm')
    });
    Object.assign(form, next);
    message.success('设置已保存');
  } finally {
    loading.value = false;
  }
}

async function reset() {
  const next = await resetSettings();
  Object.assign(form, next);
  reminderTime.value = hhmmToTs(next.dailyReminderTime);
  message.success('已恢复默认设置');
}

const dictBlocks = [
  { title: '合同类型', items: ['采购合同', '销售合同', '服务合同', '租赁合同', '框架协议', '补充协议'] },
  { title: '合同状态', items: ['草稿', '待签订', '执行中', '已到期', '已终止', '已作废'] },
  { title: '风险等级', items: ['低风险', '中等风险', '高风险'] },
  { title: '收付款方向', items: ['收款（销项）', '付款（进项）'] },
  { title: '发票类型', items: ['增值税专用发票', '增值税普通发票', '电子发票', '其他'] },
  { title: '附件类型', items: ['扫描件', '电子版', '用印件', '发票影像', '其他'] }
];
</script>

<template>
  <div class="ct-demo-page">
    <PageHeader kicker="SETTINGS" title="系统设置" subtitle="提醒规则、默认参数与基础字典配置（演示环境本地持久化）" />

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <!-- 提醒与默认参数 -->
      <NCard :bordered="false" class="h-full !shadow-sm" title="提醒与默认参数">
        <NForm label-placement="left" :label-width="110">
          <NFormItem label="到期提醒提前">
            <div class="w-56 flex items-center gap-2">
              <NInputNumber v-model:value="form.expiryAheadDays" :min="1" :max="180" class="flex-1" />
              <span class="text-13px text-gray-500">天</span>
            </div>
          </NFormItem>
          <NFormItem label="收付款提醒提前">
            <div class="w-56 flex items-center gap-2">
              <NInputNumber v-model:value="form.paymentAheadDays" :min="1" :max="30" class="flex-1" />
              <span class="text-13px text-gray-500">天</span>
            </div>
          </NFormItem>
          <NFormItem label="每日提醒时间">
            <NTimePicker v-model:value="reminderTime" format="HH:mm" class="!w-56" />
          </NFormItem>
          <NFormItem label="默认负责人">
            <NSelect
              v-model:value="form.defaultOwner"
              :options="STAFF_POOL.map(s => ({ label: s, value: s }))"
              class="!w-56"
              filterable
            />
          </NFormItem>
          <NFormItem label="默认风险等级">
            <NSelect
              v-model:value="form.defaultRiskLevel"
              :options="[
                { label: '低风险', value: 'low' },
                { label: '中等风险', value: 'medium' },
                { label: '高风险', value: 'high' }
              ]"
              class="!w-56"
            />
          </NFormItem>
          <NFormItem label="数据脱敏">
            <NSwitch v-model:value="form.maskSensitive" />
            <span class="ml-2 text-13px text-gray-500">账号、电话显示掩码</span>
          </NFormItem>
          <NFormItem label="自动编号">
            <NSwitch v-model:value="form.autoNumbering" />
            <span class="ml-2 text-13px text-gray-500">合同号按 HT-YYYY-XXXX 自动生成</span>
          </NFormItem>
          <NFormItem label="提醒接收人">
            <NSelect
              v-model:value="form.reminderReceivers"
              :options="STAFF_POOL.map(s => ({ label: s, value: s }))"
              class="!w-56"
              multiple
              filterable
            />
          </NFormItem>
          <div class="flex justify-end gap-2 border-t pt-2">
            <NButton quaternary @click="reset">恢复默认</NButton>
            <NButton type="primary" :loading="loading" @click="save()">保存设置</NButton>
          </div>
        </NForm>
      </NCard>

      <!-- 基础字典 -->
      <NCard :bordered="false" class="h-full lg:col-span-2 !shadow-sm" title="基础字典">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <NCard v-for="b in dictBlocks" :key="b.title" size="small" :title="b.title" :bordered="true">
            <div class="flex flex-wrap gap-1.5">
              <NTag v-for="i in b.items" :key="i" size="small" :bordered="false" type="default">{{ i }}</NTag>
            </div>
          </NCard>
        </div>
        <NAlert type="info" :show-icon="false" class="mt-4">
          <span class="text-13px text-gray-500">
            字典项在演示环境中由内置数据驱动；接入真实后端后由服务端字典接口下发。
          </span>
        </NAlert>
      </NCard>
    </div>
  </div>
</template>
