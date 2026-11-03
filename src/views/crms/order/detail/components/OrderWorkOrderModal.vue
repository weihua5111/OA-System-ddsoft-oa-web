<script setup lang="ts">
/**
 * 订单详情 · 发起工单弹窗
 *
 * 20261029-chenweihua：原型的「发起工单」里除了常规字段，还画了一块**移动考勤** ——
 * 「移动考勤：」勾上之后才出现「执行人须到指定地点签到 / 签到地址： / 签到范围： /
 * 地址坐标： / 地址详情」，还有一个「选择地址」的地址库（科兴科学园 A~D 栋）。
 * 这块内容没法用通用表单表达，所以单独一个组件，表单部分仍走 OrderFieldModal。
 *
 * 20261029-chenweihua：地址库里的地点与坐标是**原型给的示例**，
 * 后端没有地图 / 地点库接口，这里原样保留原型文案并在下方注明。
 */
import { ref } from 'vue';
import { NButton, NCheckbox, NFormItem, NInput, NInputNumber, NSpace } from 'naive-ui';
import type { OrderModalSpec, OrderModalValues } from '../detailTypes';
import OrderFieldModal from './OrderFieldModal.vue';

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 表单定义 */
  spec: OrderModalSpec | null;
  /** 提交中 */
  submitting?: boolean;
}

const props = withDefaults(defineProps<Props>(), { submitting: false });

const emit = defineEmits<{
  'update:show': [value: boolean];
  submit: [values: OrderModalValues];
}>();

/** 是否启用移动考勤 */
const mobileCheckin = ref(false);

/** 签到地址（原型给的示例地址） */
const checkinAddress = ref('深圳市南山区科苑路15号');

/** 签到范围（米） */
const checkinRadius = ref(100);

/** 地址坐标（原型给的示例坐标） */
const addressCoordinate = ref('113.943549,22.548181');

/** 选中的地点（原型地址库的候选项） */
const nearbyPlaces = ['科兴科学园', '科兴科学园A栋', '科兴科学园B栋', '科兴科学园C栋', '科兴科学园D栋'];
const selectedPlaces = ref<string[]>(['科兴科学园A栋']);

/** 勾选地点 */
function togglePlace(place: string): void {
  selectedPlaces.value = selectedPlaces.value.includes(place)
    ? selectedPlaces.value.filter(item => item !== place)
    : [...selectedPlaces.value, place];
}
</script>

<template>
  <OrderFieldModal
    :show="props.show"
    :spec="props.spec"
    :submitting="props.submitting"
    @update:show="v => emit('update:show', v)"
    @submit="values => emit('submit', values)"
  >
    <template #extra>
      <div class="order-work-order__checkin">
        <NCheckbox :checked="mobileCheckin" @update:checked="v => (mobileCheckin = v)">移动考勤：</NCheckbox>
        <p v-if="mobileCheckin" class="order-work-order__checkin-tip">执行人须到指定地点签到</p>

        <template v-if="mobileCheckin">
          <NFormItem label="签到地址：" label-placement="left" label-width="96" size="small">
            <NSpace align="center">
              <NInput :value="checkinAddress" @update:value="v => (checkinAddress = v)" />
              <!-- 原型「任务详情」里地址后面跟的就是这个范围写法（100米内） -->
              <span class="order-work-order__range">{{ checkinRadius }}米内</span>
              <NButton size="small">选择地址</NButton>
            </NSpace>
          </NFormItem>

          <NFormItem label="地址坐标：" label-placement="left" label-width="96" size="small">
            <span class="order-work-order__coordinate">{{ addressCoordinate }}</span>
          </NFormItem>

          <NFormItem label="地址详情" label-placement="left" label-width="96" size="small">
            <div class="order-work-order__places">
              <NCheckbox
                v-for="place in nearbyPlaces"
                :key="place"
                :checked="selectedPlaces.includes(place)"
                @update:checked="() => togglePlace(place)"
              >
                {{ place }}
              </NCheckbox>
            </div>
          </NFormItem>

          <NFormItem label="签到范围：" label-placement="left" label-width="96" size="small">
            <NSpace align="center" vertical>
              <NSpace align="center">
                <NInputNumber
                  :value="checkinRadius"
                  :show-button="false"
                  @update:value="v => (checkinRadius = v ?? 0)"
                />
                <span>米</span>
              </NSpace>
              <span class="order-work-order__checkin-tip">超出此范围签到将无效</span>
            </NSpace>
          </NFormItem>

          <NSpace justify="end">
            <NButton size="small">保存地址</NButton>
          </NSpace>
        </template>
      </div>
    </template>
  </OrderFieldModal>
</template>

<style scoped>
.order-work-order__checkin {
  margin-top: 4px;
  padding-top: 12px;
  border-top: 1px solid rgb(var(--n-border-color));
}

.order-work-order__checkin-tip {
  margin: 4px 0 12px;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}

.order-work-order__places {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.order-work-order__coordinate {
  font-size: 13px;
  color: rgb(var(--n-text-color-2));
}

.order-work-order__range {
  font-size: 13px;
  color: rgb(var(--n-text-color-2));
  white-space: nowrap;
}
</style>
