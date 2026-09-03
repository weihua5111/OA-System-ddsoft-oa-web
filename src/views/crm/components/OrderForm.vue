<script setup lang="ts">
/**
 * 订单表单组件（可复用）
 * @author chenweihua
 * @date 2026-04-24
 */
import { ref, watch } from 'vue';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}
import {
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NDatePicker,
  NDivider,
  NButton,
  NInputNumber,
  NGrid,
  NGridItem,
  NSpace,
  useMessage
} from 'naive-ui';
import { getLocale } from '@/utils/format';

// 订单表单数据类型
export interface OrderFormData {
  id?: string;
  customerId: string;
  customerName?: string;
  orderDate: number;
  deliveryDate: number | null;
  totalAmount: number;
  status: string;
  paymentStatus: string;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  remark: string;
  items: Array<{
    productName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }>;
}

defineOptions({ name: 'OrderForm' });

const props = defineProps<{
  initialData?: Partial<OrderFormData>;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  submit: [data: OrderFormData];
  cancel: [];
}>();

const message = useMessage();

// 表单数据
const formData = ref<OrderFormData>({
  customerId: '',
  orderDate: Date.now(),
  deliveryDate: null,
  totalAmount: 0,
  status: 'pending',
  paymentStatus: 'unpaid',
  receiverName: '',
  receiverPhone: '',
  receiverAddress: '',
  remark: '',
  items: []
});

// 商品行
const newItem = ref({ productName: '', quantity: 1, unitPrice: 0, subtotal: 0 });

// 监听 initialData 变化
watch(() => props.initialData, (val) => {
  if (!val) return;
  Object.keys(val).forEach(key => {
    (formData.value as any)[key] = (val as any)[key];
  });
}, { deep: true });

// 客户选项（模拟数据）
const customerOptions = [
  { label: '深圳市腾讯科技有限公司', value: 'cust_1' },
  { label: '广州市阿里巴巴网络技术有限公司', value: 'cust_2' },
  { label: '北京市字节跳动科技有限公司', value: 'cust_3' },
  { label: '杭州市华为技术有限公司', value: 'cust_4' },
  { label: '上海市小米科技有限公司', value: 'cust_5' }
];

// 订单状态选项
const orderStatusOptions = [
  { label: '待处理', value: 'pending' },
  { label: '已付款', value: 'paid' },
  { label: '已发货', value: 'shipped' },
  { label: '已收货', value: 'delivered' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' },
  { label: '已退款', value: 'refunded' }
];

// 支付状态选项
const paymentStatusOptions = [
  { label: '待付款', value: 'unpaid' },
  { label: '已付款', value: 'paid' },
  { label: '退款中', value: 'refunding' },
  { label: '已退款', value: 'refunded' }
];

// 添加商品行
function addItem() {
  if (!newItem.value.productName) {
    message.warning('请输入商品名称');
    return;
  }
  if (newItem.value.quantity <= 0) {
    message.warning('请输入有效的商品数量');
    return;
  }
  if (newItem.value.unitPrice <= 0) {
    message.warning('请输入有效的商品单价');
    return;
  }
  const subtotal = newItem.value.quantity * newItem.value.unitPrice;
  formData.value.items.push({
    productName: newItem.value.productName,
    quantity: newItem.value.quantity,
    unitPrice: newItem.value.unitPrice,
    subtotal
  });
  recalcTotal();
  newItem.value = { productName: '', quantity: 1, unitPrice: 0, subtotal: 0 };
}

// 删除商品行
function deleteItem(index: number) {
  formData.value.items.splice(index, 1);
  recalcTotal();
}

// 重新计算总价
function recalcTotal() {
  formData.value.totalAmount = formData.value.items.reduce((sum, item) => sum + item.subtotal, 0);
}

function handleSubmit() {
  if (!formData.value.customerId) {
    message.warning('请选择客户');
    return;
  }
  if (!formData.value.receiverName) {
    message.warning('请输入收货人');
    return;
  }
  if (!formData.value.receiverPhone) {
    message.warning('请输入联系电话');
    return;
  }
  if (!formData.value.receiverAddress) {
    message.warning('请输入收货地址');
    return;
  }
  if (formData.value.items.length === 0) {
    message.warning('请至少添加一个商品');
    return;
  }
  emit('submit', { ...formData.value });
}

function handleCancel() {
  emit('cancel');
}

defineExpose({
  getFormData: () => formData.value,
  resetForm: () => {
    formData.value = {
      customerId: '',
      orderDate: Date.now(),
      deliveryDate: null,
      totalAmount: 0,
      status: 'pending',
      paymentStatus: 'unpaid',
      receiverName: '',
      receiverPhone: '',
      receiverAddress: '',
      remark: '',
      items: []
    };
  }
});
</script>

<template>
  <div class="p-4">
    <NForm :model="formData" label-placement="top">
      <!-- 客户和订单日期 -->
      <div class="grid grid-cols-2 gap-4 mb-4">
        <NFormItem label="客户" required>
          <NSelect
            v-model:value="formData.customerId"
            :options="customerOptions"
            placeholder="请选择客户"
            :disabled="readonly"
            filterable
          />
        </NFormItem>

        <NFormItem label="下单日期" required>
          <NDatePicker
            v-model:value="formData.orderDate"
            type="date"
            style="width: 100%;"
            placeholder="选择日期"
            :disabled="readonly"
          />
        </NFormItem>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <NFormItem label="预计发货日期">
          <NDatePicker
            v-model:value="formData.deliveryDate"
            type="date"
            style="width: 100%;"
            placeholder="选择日期"
            clearable
            :disabled="readonly"
          />
        </NFormItem>

        <NFormItem label="订单状态">
          <NSelect
            v-model:value="formData.status"
            :options="orderStatusOptions"
            placeholder="请选择"
            :disabled="readonly"
          />
        </NFormItem>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <NFormItem label="支付状态">
          <NSelect
            v-model:value="formData.paymentStatus"
            :options="paymentStatusOptions"
            placeholder="请选择"
            :disabled="readonly"
          />
        </NFormItem>

        <NFormItem label="订单总金额">
          <NInputNumber
            v-model:value="formData.totalAmount"
            :min="0"
            :precision="2"
            placeholder="自动计算或手动输入"
            style="width: 100%;"
            :disabled="readonly"
          >
            <template #suffix>元</template>
          </NInputNumber>
        </NFormItem>
      </div>

      <NDivider>收货信息</NDivider>

      <div class="grid grid-cols-2 gap-4">
        <NFormItem label="收货人" required>
          <NInput
            v-model:value="formData.receiverName"
            placeholder="请输入收货人姓名"
            :disabled="readonly"
          />
        </NFormItem>

        <NFormItem label="联系电话" required>
          <NInput
            v-model:value="formData.receiverPhone"
            placeholder="请输入联系电话"
            :disabled="readonly"
          />
        </NFormItem>
      </div>

      <NFormItem label="收货地址" required>
        <NInput
          v-model:value="formData.receiverAddress"
          placeholder="请输入详细收货地址"
          :disabled="readonly"
        />
      </NFormItem>

      <NDivider>商品明细</NDivider>

      <!-- 商品列表 -->
      <div v-if="formData.items.length > 0" class="mb-4">
        <div
          v-for="(item, index) in formData.items"
          :key="index"
          class="flex items-center gap-3 mb-2 p-3 bg-gray-50 rounded-lg"
        >
          <span class="flex-1 text-sm">{{ item.productName }}</span>
          <span class="w-20 text-sm text-center">x{{ item.quantity }}</span>
          <span class="w-28 text-sm text-right text-orange-500">¥{{ formatNumber(item.subtotal) }}</span>
          <NButton
            v-if="!readonly"
            size="small"
            type="error"
            ghost
            @click="deleteItem(index)"
          >
            删除
          </NButton>
        </div>
      </div>

      <!-- 添加商品 -->
      <div v-if="!readonly" class="mb-4 p-4 border border-dashed border-gray-300 rounded-lg">
        <p class="text-sm text-gray-500 mb-3">添加商品</p>
        <div class="flex items-center gap-3">
          <NInput
            v-model:value="newItem.productName"
            placeholder="商品名称"
            style="flex: 2;"
          />
          <NInputNumber
            v-model:value="newItem.quantity"
            :min="1"
            placeholder="数量"
            style="width: 100px;"
          />
          <NInputNumber
            v-model:value="newItem.unitPrice"
            :min="0"
            :precision="2"
            placeholder="单价"
            style="width: 140px;"
          >
            <template #suffix>元</template>
          </NInputNumber>
          <NButton type="primary" @click="addItem">添加</NButton>
        </div>
      </div>

      <NFormItem label="订单备注">
        <NInput
          v-model:value="formData.remark"
          type="textarea"
          placeholder="其他备注信息..."
          :rows="2"
          maxlength="500"
          show-count
          :disabled="readonly"
        />
      </NFormItem>
    </NForm>

    <div class="flex justify-end gap-3 mt-4">
      <NButton @click="handleCancel">{{ readonly ? '关闭' : '取消' }}</NButton>
      <NButton v-if="!readonly" type="primary" @click="handleSubmit">保存</NButton>
    </div>
  </div>
</template>
