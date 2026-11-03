<script setup lang="ts">
/**
 * 客户详情 · 发起工单
 *
 * 20261029-chenweihua：原型的「发起工单」面板里有一段「移动考勤」——
 * 签到地址 / 签到范围 / 地址坐标 / 地址详情，还有一组地址候选（科兴科学园 A~D 栋）。
 *
 * <p>工单表没有这些字段，保留控件并如实提示；
 * 地址候选是原型的示例地址，写死在选项里（不是从地图服务拉的）。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { crmWorkOrderApi } from '@/service/api/crms';
import { CRM_PRIORITY_LABEL, CRM_WORK_ORDER_TYPE_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  show: boolean;
  /** 客户 id */
  customerId: string;
  /** 客户名称 */
  customerName?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  saved: [];
}>();

const message = useMessage();
const submitting = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);

const orderTypeOptions = buildCrmOptions(CRM_WORK_ORDER_TYPE_LABEL);
const priorityOptions = buildCrmOptions(CRM_PRIORITY_LABEL);

/** 弹窗标题：带上客户名，让人知道工单是给谁提的 */
const modalTitle = computed(() => (props.customerName ? `发起工单 · ${props.customerName}` : '发起工单'));

const form = reactive({
  title: '',
  content: '',
  orderType: 'normal' as string,
  priority: 'normal' as string,
  handlerId: null as string | null,
  notifyIds: [] as string[],
  /** 移动考勤 */
  attendance: false,
  address: '深圳市南山区科苑路15号',
  range: null as number | null,
  longitude: '113.943549',
  latitude: '22.548181',
  addressDetail: '科兴科学园A栋'
});

/** 原型的地址候选 */
const ADDRESS_OPTIONS = ['科兴科学园', '科兴科学园A栋', '科兴科学园B栋', '科兴科学园C栋', '科兴科学园D栋'];

/** 地址坐标文案 */
const coordinateText = computed(() => `${form.longitude},${form.latitude}`);

/** 签到范围提示 */
const rangeHint = computed(() => `${form.range}米内`);

async function handleSubmit(): Promise<void> {
  if (!form.title.trim()) {
    message.warning('请输入工单标题');
    return;
  }
  if (!form.content.trim()) {
    message.warning('请输入工单内容');
    return;
  }
  submitting.value = true;
  try {
    const handler = userOptions.value.find(item => item.value === form.handlerId);
    const remark = [
      form.attendance ? `移动考勤：${form.address}（${rangeHint.value}）` : '',
      form.attendance ? `地址坐标：${coordinateText.value}` : '',
      form.attendance ? `地址详情：${form.addressDetail}` : '',
      form.notifyIds.length ? `通知人员：${form.notifyIds.length} 人` : ''
    ]
      .filter(Boolean)
      .join(' · ');
    await crmWorkOrderApi.create({
      orderNo: `GD${Date.now()}`,
      title: form.title.trim(),
      content: form.content.trim(),
      orderType: form.orderType as 'normal',
      priority: form.priority as 'normal',
      customerId: props.customerId,
      handlerId: form.handlerId,
      handlerName: handler?.name ?? null,
      remark: remark || null
    });
    message.success('工单已发起');
    emit('saved');
    emit('update:show', false);
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    form.title = '';
    form.content = '';
    form.orderType = 'normal';
    form.priority = 'normal';
    form.handlerId = null;
    form.notifyIds = [];
    form.attendance = false;
    form.address = '深圳市南山区科苑路15号';
    form.range = 100;
    form.longitude = '113.943549';
    form.latitude = '22.548181';
    form.addressDetail = '科兴科学园A栋';
    fetchCrmUserOptions()
      .then(options => {
        userOptions.value = options;
      })
      .catch(() => {
        // 20261029-chenweihua：失败已冒泡。
      });
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    style="width: 1120px; max-height: 85vh"
    :title="modalTitle"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="110" size="small">
      <NFormItem label="工单标题：" required>
        <NInput :value="form.title" placeholder="填写标题" @update:value="v => (form.title = v)" />
      </NFormItem>
      <NFormItem label="工单内容：" required>
        <NInput
          :value="form.content"
          type="textarea"
          :rows="3"
          placeholder="请输入工单内容"
          @update:value="v => (form.content = v)"
        />
      </NFormItem>
      <NFormItem label="紧急状态：">
        <NSelect :value="form.priority" :options="priorityOptions" @update:value="v => (form.priority = v)" />
      </NFormItem>
      <NFormItem label="工单类型：">
        <NSelect :value="form.orderType" :options="orderTypeOptions" @update:value="v => (form.orderType = v)" />
      </NFormItem>
      <NFormItem label="处理人员：">
        <NSelect
          :value="form.handlerId"
          :options="userOptions"
          filterable
          clearable
          placeholder="选择人员"
          @update:value="v => (form.handlerId = v)"
        />
      </NFormItem>
      <NFormItem label="通知人员：">
        <NSelect
          :value="form.notifyIds"
          :options="userOptions"
          multiple
          filterable
          clearable
          placeholder="选择人员"
          @update:value="v => (form.notifyIds = v)"
        />
        <NText depth="3" class="crm-work-order-form__hint">注：处理完成后，将自动通知到所选人员。</NText>
      </NFormItem>
      <NFormItem label="移动考勤：">
        <NCheckbox :checked="form.attendance" @update:checked="v => (form.attendance = v)">移动考勤</NCheckbox>
      </NFormItem>

      <template v-if="form.attendance">
        <NFormItem label="签到地址：">
          <NSpace :size="8" align="center">
            <NInput :value="form.address" style="width: 300px" @update:value="v => (form.address = v)" />
            <NButton size="small">选择地址</NButton>
          </NSpace>
        </NFormItem>
        <NFormItem label="签到范围：">
          <NSpace :size="8" align="center">
            <NInputNumber
              :value="form.range"
              :show-button="false"
              style="width: 140px"
              @update:value="v => (form.range = v)"
            >
              <template #suffix>米</template>
            </NInputNumber>
            <NText depth="3">超出此范围签到将无效</NText>
            <NButton size="small">保存地址</NButton>
          </NSpace>
        </NFormItem>
        <NFormItem label="地址候选：">
          <NSpace :size="8">
            <NButton v-for="item in ADDRESS_OPTIONS" :key="item" size="small" @click="form.addressDetail = item">
              {{ item }}
            </NButton>
          </NSpace>
          <NText depth="3" class="crm-work-order-form__hint">执行人须到指定地点签到</NText>
        </NFormItem>
        <NFormItem label="地址坐标：">
          <NInput :value="coordinateText" readonly />
        </NFormItem>
        <NFormItem label="地址详情">
          <NInput :value="form.addressDetail" @update:value="v => (form.addressDetail = v)" />
        </NFormItem>
      </template>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">提交</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-work-order-form__hint {
  font-size: 12px;
}
</style>
