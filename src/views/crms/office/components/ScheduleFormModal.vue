<script setup lang="ts">
/**
 * 日程新增 / 编辑弹窗
 *
 * 20261030-chenweihua：字段顺序与名称照原型《日程管理》/《列表模式》的日程表单逐项对齐 ——
 * 日程标题：/ 开始时间：/ 日程提醒：/ 日程标记：/ 提醒方式：/ 结束时间：/ 日程描述：/
 * 关联业务：/ 日程状态：（过期自动结束）/ 紧要程度：，
 * 后面接后端另外给的几项（日程类型 / 地点 / 负责人员 / 备注）。
 *
 * <p>20261030-chenweihua：后端 `fe_crm_schedule` 缺的字段一律**保留控件 + 如实说明**，
 * 不给点了没反应的死控件：
 * - 日程标记 / 提醒方式 / 关联业务 / 紧要程度 / 过期自动结束 —— 表里有、后端没有列（BP 包）；
 * - 日程状态 —— 后端有 status 列，但状态只能由「取消 / 结束」动作推进，
 *   表单里只读展示当前状态，不让用户在这里直接改。
 */
import { computed, reactive, watch } from 'vue';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmSchedule, CrmScheduleCmd } from '@/types/api/crms';
import { CRM_SCHEDULE_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';

interface Props {
  /** 编辑时的原始日程；为 null 表示新增 */
  schedule: CrmSchedule | null;
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 提交表单 */
  submit: [payload: CrmScheduleCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

/** 原型《业务组件》的「日程提醒」下拉选项 */
const REMIND_OPTIONS = ['准时提醒', '提前5分钟', '提前15分钟', '提前30分钟', '提前1小时', '提前2小时', '提前1天'].map(
  item => ({ label: item, value: item })
);

/** 原型《业务组件》的「提醒方式」复选项（系统消息默认选中不可取消） */
const NOTIFY_OPTIONS = ['系统消息', '邮件通知', '短信通知'];

/** 原型《日程管理》的「日程状态」选项 */
const STATUS_OPTIONS = [
  { label: '执行中', value: 'doing' },
  { label: '已结束', value: 'finished' },
  { label: '已取消', value: 'cancelled' }
];

/** 原型《日程管理》的「紧要程度」选项 */
const PRIORITY_OPTIONS = ['重要', '紧急', '普通', '重要且紧急'].map(item => ({ label: item, value: item }));

/** 日程类型（普通任务 / 跟进任务 / 自定义日程） */
const TYPE_OPTIONS = ['普通任务', '跟进任务', '自定义日程'].map(item => ({ label: item, value: item }));

/** 关联业务类型（后端日程表没有关联业务列，只留控件） */
const BIZ_TYPE_OPTIONS = ['客户', '联系人', '商机', '订单', '回款', '退款', '费用'].map(item => ({
  label: item,
  value: item
}));

const form = reactive({
  title: '',
  startTime: null as string | null,
  endTime: null as string | null,
  remindType: '',
  content: '',
  scheduleType: '',
  location: '',
  ownerId: null as string | null,
  remark: '',
  /** 后端无列，仅在表单里展示，不提交 */
  notifyChannels: ['系统消息'] as string[],
  mark: '',
  bizType: null as string | null,
  priority: null as string | null,
  autoEnd: false
});

const isEdit = computed(() => props.schedule !== null);

/** 只读展示的当前状态 */
const statusText = computed(() => crmLabel(CRM_SCHEDULE_STATUS_LABEL, props.schedule?.status));

/** 日程描述的字数统计（原型写「已输入0/300」） */
const contentCounter = computed(() => `已输入${form.content.length}/300`);

watch(
  () => [show.value, props.schedule] as const,
  () => {
    if (!show.value) return;
    const source = props.schedule;
    form.title = source?.title ?? '';
    form.startTime = source?.startTime ?? null;
    form.endTime = source?.endTime ?? null;
    form.remindType = source?.remindType ?? '';
    form.content = source?.content ?? '';
    form.scheduleType = source?.scheduleType ?? '';
    form.location = source?.location ?? '';
    form.ownerId = source?.ownerId ?? null;
    form.remark = source?.remark ?? '';
    form.notifyChannels = ['系统消息'];
    form.mark = '';
    form.bizType = null;
    form.priority = null;
    form.autoEnd = false;
  },
  { immediate: true }
);

function ownerNameOf(ownerId: string | null): string | undefined {
  if (!ownerId) return undefined;
  const hit = props.userOptions.find(item => item.value === ownerId);
  if (hit) return hit.name ?? hit.label;
  return props.schedule?.ownerId === ownerId ? (props.schedule.ownerName ?? undefined) : undefined;
}

function handleSubmit(): void {
  if (!form.title.trim() || form.startTime === null) return;
  const payload: CrmScheduleCmd = {
    title: form.title.trim(),
    startTime: form.startTime ?? undefined,
    endTime: form.endTime,
    remindType: form.remindType || undefined,
    content: form.content.trim() || undefined,
    scheduleType: form.scheduleType.trim() || undefined,
    location: form.location.trim() || undefined,
    ownerId: form.ownerId ?? undefined,
    ownerName: ownerNameOf(form.ownerId),
    remark: form.remark.trim() || undefined
  };
  if (props.schedule) payload.id = props.schedule.id;
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1120px', maxHeight: '85vh' }"
    class="office-schedule-form"
    :title="isEdit ? '编辑日程' : '新增日程'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="104" size="small">
      <NFormItem label="日程标题：" required>
        <NInput :value="form.title" placeholder="请输入日程标题" @update:value="v => (form.title = v)" />
      </NFormItem>
      <NFormItem label="开始时间：" required>
        <NDatePicker
          :formatted-value="form.startTime"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          placeholder="选择时间"
          class="office-schedule-form__field"
          @update:formatted-value="v => (form.startTime = v)"
        />
      </NFormItem>
      <NFormItem label="日程提醒：">
        <NSelect
          :value="form.remindType"
          :options="REMIND_OPTIONS"
          clearable
          placeholder="准时"
          @update:value="v => (form.remindType = v ?? '')"
        />
      </NFormItem>
      <NFormItem label="日程标记：">
        <NInput :value="form.mark" placeholder="图标标记（后端暂无该字段，BP 包）" disabled />
      </NFormItem>
      <NFormItem label="提醒方式：">
        <NCheckboxGroup :value="form.notifyChannels" @update:value="v => (form.notifyChannels = v.map(String))">
          <NSpace :size="12">
            <NCheckbox v-for="item in NOTIFY_OPTIONS" :key="item" :value="item" :disabled="item === '系统消息'">
              {{ item }}
            </NCheckbox>
          </NSpace>
        </NCheckboxGroup>
      </NFormItem>
      <NFormItem label="结束时间：">
        <NDatePicker
          :formatted-value="form.endTime"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          placeholder="选择时间"
          class="office-schedule-form__field"
          @update:formatted-value="v => (form.endTime = v)"
        />
      </NFormItem>
      <NFormItem label="日程描述：">
        <div class="office-schedule-form__desc">
          <NInput
            :value="form.content"
            type="textarea"
            :rows="4"
            :maxlength="300"
            show-count
            placeholder="请输入描述信息"
            @update:value="v => (form.content = v)"
          />
          <span class="office-schedule-form__counter">{{ contentCounter }}</span>
        </div>
      </NFormItem>
      <NFormItem label="关联业务：">
        <NSpace :size="8" align="center">
          <NSelect
            :value="form.bizType"
            :options="BIZ_TYPE_OPTIONS"
            clearable
            placeholder="选择业务类型"
            class="office-schedule-form__biz"
            @update:value="v => (form.bizType = v)"
          />
          <NButton disabled>选择</NButton>
        </NSpace>
      </NFormItem>
      <NFormItem label="日程状态：">
        <NSpace :size="12" align="center">
          <NSelect :value="statusText" :options="STATUS_OPTIONS" disabled class="office-schedule-form__biz" />
          <NCheckbox :checked="form.autoEnd" disabled @update:checked="v => (form.autoEnd = v)">过期自动结束</NCheckbox>
        </NSpace>
      </NFormItem>
      <NFormItem label="紧要程度：">
        <NSelect
          :value="form.priority"
          :options="PRIORITY_OPTIONS"
          clearable
          placeholder="重要"
          class="office-schedule-form__biz"
          @update:value="v => (form.priority = v)"
        />
      </NFormItem>
      <NFormItem label="日程类型：">
        <NSelect
          :value="form.scheduleType"
          :options="TYPE_OPTIONS"
          clearable
          placeholder="自定义日程"
          @update:value="v => (form.scheduleType = v ?? '')"
        />
      </NFormItem>
      <NFormItem label="地点：">
        <NInput
          :value="form.location"
          placeholder="如 3 号会议室 / 客户现场"
          @update:value="v => (form.location = v)"
        />
      </NFormItem>
      <NFormItem label="负责人员：">
        <NSelect
          :value="form.ownerId"
          :options="userOptions"
          filterable
          clearable
          placeholder="选择负责人"
          @update:value="v => (form.ownerId = v)"
        />
      </NFormItem>
      <NFormItem label="备注：">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="3"
          placeholder="选填"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>
    </NForm>
    <NAlert type="info" :bordered="false" size="small" class="office-schedule-form__tip">
      日程标记 / 提醒方式 / 关联业务 / 紧要程度 / 过期自动结束这五项后端暂未提供字段（BP 包），
      控件保留但提交不上来；日程状态只能由「取消 / 结束」动作推进，这里只读展示。
    </NAlert>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.office-schedule-form__field {
  width: 100%;
}

.office-schedule-form__biz {
  width: 220px;
}

.office-schedule-form__desc {
  width: 100%;
}

.office-schedule-form__counter {
  font-size: 12px;
  opacity: 0.6;
}

.office-schedule-form__tip {
  margin-top: 8px;
}
</style>
