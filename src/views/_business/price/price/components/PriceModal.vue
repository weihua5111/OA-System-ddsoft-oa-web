<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NSwitch,
  NText,
  useMessage
} from 'naive-ui';
import type { FormRules, SelectOption } from 'naive-ui';
import { fetchPriceDetail, savePrice } from '@/service/api/modules/product';
import type { PriceItem, PriceSaveParams, ProductItem, ProductSpec, UserPriceLevel } from '@/types/api/product';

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
  set: val => emit('update:visible', val)
});

const isEdit = computed(() => Boolean(props.priceData?.priceId));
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

const rules: FormRules = {
  name: { required: true, message: '请输入商品名称', trigger: 'blur' },
  selectedProductId: { required: true, message: '请选择关联产品', trigger: 'change', type: 'number' }
};

// 产品选项：NSelect 通过 label-field/value-field 映射 productName/id，这里仅做选项类型边界收敛
const productOptions = computed<SelectOption[]>(
  () => (props.productList || []) as unknown as SelectOption[]
);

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

// 移除用户价格等级（v-for 遍历 any 数组时索引类型为 string|number，运行时数组索引恒为 number）
const removeLevel = (idx: number | string) => {
  formData.userCoefficient.splice(Number(idx), 1);
};

// 添加规格
const addSpec = () => {
  formData.params.push({ paramName: '', paramImage: '', paramUnit: '', paramPrice: 0 });
};

// 移除规格（同上，兼容模板 v-for 的 string|number 索引类型）
const removeSpec = (idx: number | string) => {
  formData.params.splice(Number(idx), 1);
};

// 监听 visible 变化，加载数据
watch(
  () => props.visible,
  async val => {
    if (val) {
      if (props.priceData?.priceId) {
        await loadDetail(props.priceData.priceId);
      } else {
        resetForm();
      }
    }
  }
);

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

<template>
  <NModal
    v-model:show="showModal"
    :mask-closable="false"
    preset="card"
    :title="isEdit ? '编辑商品' : '新建商品'"
    style="width: 900px; max-width: 95vw"
    :segmented="{ content: true, footer: true }"
  >
    <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top" require-mark-placement="right-hanging">
      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="商品名称" path="name">
            <NInput v-model:value="formData.name" placeholder="请输入商品名称" maxlength="100" show-count />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="关联产品" path="selectedProductId">
            <NSelect
              v-model:value="formData.selectedProductId"
              :options="productOptions"
              placeholder="请选择关联产品"
              label-field="productName"
              value-field="id"
              filterable
              clearable
              @update:value="handleProductChange"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="关联版本" path="selectedVersionId">
            <NSelect
              v-model:value="formData.selectedVersionId"
              :options="versionOptions"
              placeholder="请先选择产品"
              label-field="versionName"
              value-field="id"
              clearable
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="退款天数" path="refundDays">
            <NInputNumber
              v-model:value="formData.refundDays"
              :min="0"
              :max="365"
              placeholder="支持天数内可退款"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 用户价格等级 -->
      <NDivider title-placement="left">用户价格等级配置</NDivider>
      <NFormItem label="用户价格等级" path="userCoefficient">
        <NSpace vertical>
          <NSpace v-for="(level, idx) in formData.userCoefficient" :key="idx">
            <NInput v-model:value="level.userStarLevel" placeholder="等级名称" style="width: 120px" />
            <NInputNumber v-model:value="level.userLevelPrice" :min="0" placeholder="单价" />
            <NButton quaternary circle type="error" @click="removeLevel(idx)">
              <template #icon>
                <NIcon aria-hidden="true"><RemoveIcon /></NIcon>
              </template>
            </NButton>
          </NSpace>
          <NButton type="primary" text @click="addLevel">
            <template #icon>
              <NIcon aria-hidden="true"><AddCircleIcon /></NIcon>
            </template>
            添加等级
          </NButton>
        </NSpace>
      </NFormItem>

      <!-- 规格参数 -->
      <NDivider title-placement="left">规格参数</NDivider>
      <NFormItem label="规格配置" path="params">
        <NSpace vertical>
          <NText depth="3" style="font-size: 12px">设置商品的可选规格，如颜色、尺寸等，不同规格可设置不同单价</NText>
          <NSpace v-for="(spec, idx) in formData.params" :key="idx">
            <NInput v-model:value="spec.paramName" placeholder="规格名称" style="width: 120px" />
            <NInputNumber v-model:value="spec.paramPrice" :min="0" placeholder="单价" />
            <NInput v-model:value="spec.paramUnit" placeholder="单位" style="width: 80px" />
            <NButton quaternary circle type="error" @click="removeSpec(idx)">
              <template #icon>
                <NIcon aria-hidden="true"><RemoveIcon /></NIcon>
              </template>
            </NButton>
          </NSpace>
          <NButton type="primary" text @click="addSpec">
            <template #icon>
              <NIcon aria-hidden="true"><AddCircleIcon /></NIcon>
            </template>
            添加规格
          </NButton>
        </NSpace>
      </NFormItem>

      <!-- 购买开关 -->
      <NGrid :cols="3" :x-gap="24">
        <NGi>
          <NFormItem label="允许加入购物车" path="shoppingCart">
            <NSwitch v-model:value="formData.shoppingCart" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="允许立即购买" path="buyNow">
            <NSwitch v-model:value="formData.buyNow" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="独立图片" path="independentImage">
            <NSwitch v-model:value="formData.independentImage" />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 通知邮箱 -->
      <NFormItem label="支付通知邮箱" path="paymentNotificationEmail">
        <NInput v-model:value="formData.paymentNotificationEmail" placeholder="支付成功后将通知发送到此邮箱" />
      </NFormItem>

      <!-- 文案 -->
      <NDivider title-placement="left">商品文案</NDivider>
      <NGrid :cols="1">
        <NGi>
          <NFormItem label="文案标题" path="copywriting.title">
            <NInput v-model:value="formData.copywriting!.title" placeholder="商品宣传标题" />
          </NFormItem>
        </NGi>
      </NGrid>
      <NFormItem label="文案内容" path="copywriting.content">
        <NInput
          v-model:value="formData.copywriting!.content"
          type="textarea"
          placeholder="商品详细介绍，支持HTML格式"
          :autosize="{ minRows: 4, maxRows: 10 }"
        />
      </NFormItem>
    </NForm>

    <template #footer>
      <div class="modal-footer">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确定</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
