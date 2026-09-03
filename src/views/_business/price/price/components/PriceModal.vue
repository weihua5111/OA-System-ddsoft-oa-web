<template>
  <n-modal
    v-model:show="showModal"
    :mask-closable="false"
    preset="card"
    :title="isEdit ? '编辑商品' : '新建商品'"
    style="width: 900px; max-width: 95vw"
    :segmented="{ content: true, footer: true }"
  >
    <n-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="top"
      require-mark-placement="right-hanging"
    >
      <n-grid :cols="2" :x-gap="24">
        <n-gi>
          <n-form-item label="商品名称" path="name">
            <n-input v-model:value="formData.name" placeholder="请输入商品名称" maxlength="100" show-count />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="关联产品" path="selectedProductId">
            <n-select
              v-model:value="formData.selectedProductId"
              :options="productOptions"
              placeholder="请选择关联产品"
              label-field="productName"
              value-field="id"
              filterable
              clearable
              @update:value="handleProductChange"
            />
          </n-form-item>
        </n-gi>
      </n-grid>

      <n-grid :cols="2" :x-gap="24">
        <n-gi>
          <n-form-item label="关联版本" path="selectedVersionId">
            <n-select
              v-model:value="formData.selectedVersionId"
              :options="versionOptions"
              placeholder="请先选择产品"
              label-field="versionName"
              value-field="id"
              clearable
            />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="退款天数" path="refundDays">
            <n-input-number v-model:value="formData.refundDays" :min="0" :max="365" placeholder="支持天数内可退款" style="width: 100%" />
          </n-form-item>
        </n-gi>
      </n-grid>

      <!-- 用户价格等级 -->
      <n-divider title-placement="left">用户价格等级配置</n-divider>
      <n-form-item label="用户价格等级" path="userCoefficient">
        <n-space vertical>
          <n-space v-for="(level, idx) in formData.userCoefficient" :key="idx">
            <n-input v-model:value="level.userStarLevel" placeholder="等级名称" style="width: 120px" />
            <n-input-number v-model:value="level.userLevelPrice" :min="0" placeholder="单价" />
            <n-button quaternary circle type="error" @click="removeLevel(idx)">
              <template #icon><n-icon aria-hidden="true"><remove-icon /></n-icon></template>
            </n-button>
          </n-space>
          <n-button type="primary" text @click="addLevel">
            <template #icon><n-icon aria-hidden="true"><add-circle-icon /></n-icon></template>
            添加等级
          </n-button>
        </n-space>
      </n-form-item>

      <!-- 规格参数 -->
      <n-divider title-placement="left">规格参数</n-divider>
      <n-form-item label="规格配置" path="params">
        <n-space vertical>
          <n-text depth="3" style="font-size: 12px">设置商品的可选规格，如颜色、尺寸等，不同规格可设置不同单价</n-text>
          <n-space v-for="(spec, idx) in formData.params" :key="idx">
            <n-input v-model:value="spec.paramName" placeholder="规格名称" style="width: 120px" />
            <n-input-number v-model:value="spec.paramPrice" :min="0" placeholder="单价" />
            <n-input v-model:value="spec.paramUnit" placeholder="单位" style="width: 80px" />
            <n-button quaternary circle type="error" @click="removeSpec(idx)">
              <template #icon><n-icon aria-hidden="true"><remove-icon /></n-icon></template>
            </n-button>
          </n-space>
          <n-button type="primary" text @click="addSpec">
            <template #icon><n-icon aria-hidden="true"><add-circle-icon /></n-icon></template>
            添加规格
          </n-button>
        </n-space>
      </n-form-item>

      <!-- 购买开关 -->
      <n-grid :cols="3" :x-gap="24">
        <n-gi>
          <n-form-item label="允许加入购物车" path="shoppingCart">
            <n-switch v-model:value="formData.shoppingCart" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="允许立即购买" path="buyNow">
            <n-switch v-model:value="formData.buyNow" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="独立图片" path="independentImage">
            <n-switch v-model:value="formData.independentImage" />
          </n-form-item>
        </n-gi>
      </n-grid>

      <!-- 通知邮箱 -->
      <n-form-item label="支付通知邮箱" path="paymentNotificationEmail">
        <n-input v-model:value="formData.paymentNotificationEmail" placeholder="支付成功后将通知发送到此邮箱" />
      </n-form-item>

      <!-- 文案 -->
      <n-divider title-placement="left">商品文案</n-divider>
      <n-grid :cols="1">
        <n-gi>
          <n-form-item label="文案标题" path="copywriting.title">
            <n-input v-model:value="formData.copywriting!.title" placeholder="商品宣传标题" />
          </n-form-item>
        </n-gi>
      </n-grid>
      <n-form-item label="文案内容" path="copywriting.content">
        <n-input
          v-model:value="formData.copywriting!.content"
          type="textarea"
          placeholder="商品详细介绍，支持HTML格式"
          :autosize="{ minRows: 4, maxRows: 10 }"
        />
      </n-form-item>
    </n-form>

    <template #footer>
      <div class="modal-footer">
        <n-button @click="handleClose">取消</n-button>
        <n-button type="primary" :loading="submitting" @click="handleSubmit">确定</n-button>
      </div>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import {
  NModal, NForm, NFormItem, NInput, NGrid, NGi, NSpace,
  NSwitch, NInputNumber, NButton, NIcon, NSelect, NText,
  NDivider, useMessage
} from 'naive-ui';
;
import { savePrice, fetchPriceDetail } from '@/service/api/modules/product';
import type { PriceItem, PriceSaveParams, ProductItem, UserPriceLevel, ProductSpec } from '@/types/api/product';

interface Props {
  visible: boolean;
  priceData?: PriceItem | null;
  productList?: ProductItem[];
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'refresh'): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();
const message = useMessage();

// 使用 computed 双向绑定 visible prop
const showModal = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
});

const isEdit = computed(() => !!props.priceData?.priceId);
const submitting = ref(false);
const formRef = ref();

const defaultCopywriting = () => ({ title: '', content: '', images: [] as string[] });

const formData = reactive<any>({
  priceId: undefined,
  name: '',
  selectedProductId: null,
  selectedVersionId: null,
  userCoefficient: [] as UserPriceLevel[],
  shoppingCart: true,
  buyNow: true,
  independentImage: false,
  refundDays: 7,
  paymentNotificationEmail: '',
  copywriting: defaultCopywriting(),
  params: [] as ProductSpec[]
});

const rules = {
  name: { required: true, message: '请输入商品名称', trigger: 'blur' },
  selectedProductId: { required: true, message: '请选择关联产品', trigger: 'change', type: 'number' }
};

// 产品选项
const productOptions = computed(() => props.productList || []);

// 版本选项（根据选中产品加载）
const versionOptions = ref<any[]>([]);

const handleProductChange = (productId: number) => {
  formData.selectedVersionId = null;
  versionOptions.value = [];
  if (!productId) return;
  // 实际应从后端获取该产品的版本列表
  // 这里仅做占位，待后端接口完善后实现
};

// 添加用户价格等级
const addLevel = () => {
  formData.userCoefficient.push({ userStarLevel: '', userLevelPrice: 0 });
};

// 移除用户价格等级
const removeLevel = (idx: number) => {
  formData.userCoefficient.splice(idx, 1);
};

// 添加规格
const addSpec = () => {
  formData.params.push({ paramName: '', paramImage: '', paramUnit: '', paramPrice: 0 });
};

// 移除规格
const removeSpec = (idx: number) => {
  formData.params.splice(idx, 1);
};

// 监听 visible 变化，加载数据
watch(() => props.visible, async (val) => {
  if (val) {
    if (props.priceData?.priceId) {
      await loadDetail(props.priceData.priceId);
    } else {
      resetForm();
    }
  }
});

const loadDetail = async (priceId: string) => {
  try {
    const res = await fetchPriceDetail(priceId);
    if (res) {
      Object.assign(formData, res);
      if (!formData.copywriting) {
        formData.copywriting = defaultCopywriting();
      }
    }
  } catch {
    message.error('加载商品详情失败');
  }
};

const resetForm = () => {
  Object.assign(formData, {
    priceId: undefined,
    name: '',
    selectedProductId: null,
    selectedVersionId: null,
    userCoefficient: [],
    shoppingCart: true,
    buyNow: true,
    independentImage: false,
    refundDays: 7,
    paymentNotificationEmail: '',
    copywriting: defaultCopywriting(),
    params: []
  });
  versionOptions.value = [];
};

const handleClose = () => {
  emit('update:visible', false);
};

const handleSubmit = async () => {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  submitting.value = true;
  try {
    await savePrice(formData);
    message.success(isEdit.value ? '更新成功' : '创建成功');
    emit('update:visible', false);
    emit('refresh');
  } catch {
    message.error(isEdit.value ? '更新失败' : '创建失败');
  } finally {
    submitting.value = false;
  }
};
</script>

<style scoped>
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
