<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCollapseTransition,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NModal,
  NScrollbar,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTreeSelect,
  useMessage
} from 'naive-ui';
import formDesignApi from '@/service/api/formDesign';
import applicationApi from '@/service/api/system/config';
import userApi from '@/service/api/system/user';
// 20261015 迁移：旧版全局 UserSelectorModal（原靠 unplugin 自动解析、无显式 import）已删除，
// 人员选择改用 design 版 UserSelector：命令式 ref.show() 打开、@confirm 取结果、limit=1 即单选。
import UserSelector from '@/views/design/components/UserSelector/index.vue';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  formData: () => ({}),
  treeData: () => [],
  industryOptions: () => [],
  typesOptions: () => [],
  marketClassOptions: () => []
});

const emit = defineEmits(['update:visible', 'ok', 'success']);

defineOptions({ name: 'CreateTargetModal' });

interface Props {
  visible: boolean;
  formData?: any;
  treeData?: any[];
  industryOptions?: any[];
  typesOptions?: any[];
  marketClassOptions?: any[];
}

const visible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const message = useMessage();
const formRef = ref();
const confirmLoading = ref(false);
const showMore = ref(false);

// 表单数据
const formData = reactive({
  formId: null as number | null,
  formName: '',
  formGroup: undefined as string | undefined,
  description: '',
  marketGroup: undefined as string | undefined,
  industry: undefined as string | undefined,
  type: undefined as string | undefined,
  valueType: [] as string[],
  oneField: '',
  oneUnit: '',
  warningField: '',
  trend: '',
  dataPeriod: 'year',
  statPeriod: 'year',
  straight: '1',
  personalAnalysis: '',
  detailedDataFields: [] as string[],
  exportDetailedData: [] as string[],
  personResponsibleName: '',
  personResponsible: '',
  responsibleDepartmentName: '',
  responsibleDepartment: '',
  complianceValue: '',
  introduce: '',
  // 开关值
  startSwitch: '0',
  switchAll: 1,
  userEfficiencyAnalysis: '0',
  documentsAnalysis: '0',
  composeUnit: '0'
});

// 开关状态
const startSwitchValue = ref(false);
const switchAllValue = ref(true);
const userEfficiencyValue = ref(false);
const documentsAnalysisValue = ref(false);
const composeUnitValue = ref(false);

// 标签
const tags = ref<string[]>([]);
const inputVisible = ref(false);
const inputValue = ref('');
const inputRef = ref();

// 选择器
// 20261015：人员选择器改为 design 版命令式 ref（不再需要显隐状态）；selectorLimit 仍为两选择器共用
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const deptSelectorVisible = ref(false);
const selectorLimit = ref(1);

// 字段列表
const fieldsOptions = ref<any[]>([]);

// 字段列表映射
const fieldsList = ref<any[]>([]);

const title = computed(() => (formData.formId ? '编辑指标' : '新建指标'));

const rules = {
  formName: [{ required: true, message: '请输入指标名称', trigger: 'blur' }]
};

const periodOptions = [
  { label: '年', value: 'year' },
  { label: '季', value: 'season' },
  { label: '月', value: 'month' },
  { label: '周', value: 'week' },
  { label: '日', value: 'day' }
];

const straightOptions = [
  { label: '正', value: '1' },
  { label: '负', value: '2' },
  { label: '中性', value: '3' }
];

const valueTypeOptions = [
  { label: '当期值', value: '1' },
  { label: '累计值', value: '2' },
  { label: '平均值', value: '3' }
];

// 监听props.formData变化
watch(
  () => props.formData,
  newVal => {
    if (newVal && newVal.formId) {
      Object.assign(formData, newVal);
      // 解析JSON字段
      if (newVal.valueType) {
        try {
          formData.valueType = typeof newVal.valueType === 'string' ? JSON.parse(newVal.valueType) : newVal.valueType;
        } catch {
          formData.valueType = [];
        }
      }
      if (newVal.detailedDataFields) {
        try {
          formData.detailedDataFields =
            typeof newVal.detailedDataFields === 'string'
              ? JSON.parse(newVal.detailedDataFields)
              : newVal.detailedDataFields;
        } catch {
          formData.detailedDataFields = [];
        }
      }
      if (newVal.exportDetailedData) {
        try {
          formData.exportDetailedData =
            typeof newVal.exportDetailedData === 'string'
              ? JSON.parse(newVal.exportDetailedData)
              : newVal.exportDetailedData;
        } catch {
          formData.exportDetailedData = [];
        }
      }
      if (newVal.label) {
        try {
          tags.value = typeof newVal.label === 'string' ? JSON.parse(newVal.label) : newVal.label;
        } catch {
          tags.value = [];
        }
      }
      // 开关状态
      startSwitchValue.value = newVal.startSwitch === '1';
      switchAllValue.value = newVal.switchAll === 1;
      userEfficiencyValue.value = newVal.userEfficiencyAnalysis === '1';
      documentsAnalysisValue.value = newVal.documentsAnalysis === '1';
      composeUnitValue.value = newVal.composeUnit === '1';

      // 加载字段列表
      if (newVal.formId && newVal.formVersion) {
        loadFields(newVal.formId, newVal.formVersion);
      }
    } else {
      // 重置表单
      resetForm();
    }
  },
  { immediate: true }
);

// 监听开关变化
watch(startSwitchValue, val => {
  formData.startSwitch = val ? '1' : '0';
});
watch(switchAllValue, val => {
  formData.switchAll = val ? 1 : 0;
});
watch(userEfficiencyValue, val => {
  formData.userEfficiencyAnalysis = val ? '1' : '0';
});
watch(documentsAnalysisValue, val => {
  formData.documentsAnalysis = val ? '1' : '0';
});
watch(composeUnitValue, val => {
  formData.composeUnit = val ? '1' : '0';
});

async function loadFields(formId: string | number, version: string | number) {
  try {
    const res = await formDesignApi.getFormFields({ formId, version });
    if (res.code === 200) {
      fieldsList.value = res.data || [];
      fieldsOptions.value = (res.data || []).map((item: any) => ({
        label: item.fieldName,
        value: item.fieldId
      }));
    }
  } catch (error) {
    console.error('加载字段列表失败', error);
  }
}

function resetForm() {
  formData.formId = null;
  formData.formName = '';
  formData.formGroup = undefined;
  formData.description = '';
  formData.marketGroup = undefined;
  formData.industry = undefined;
  formData.type = undefined;
  formData.valueType = [];
  formData.oneField = '';
  formData.oneUnit = '';
  formData.warningField = '';
  formData.trend = '';
  formData.dataPeriod = 'year';
  formData.statPeriod = 'year';
  formData.straight = '1';
  formData.personalAnalysis = '';
  formData.detailedDataFields = [];
  formData.exportDetailedData = [];
  formData.personResponsibleName = '';
  formData.personResponsible = '';
  formData.responsibleDepartmentName = '';
  formData.responsibleDepartment = '';
  formData.complianceValue = '';
  formData.introduce = '';
  tags.value = [];
  fieldsOptions.value = [];
  fieldsList.value = [];
  startSwitchValue.value = false;
  switchAllValue.value = true;
  userEfficiencyValue.value = false;
  documentsAnalysisValue.value = false;
  composeUnitValue.value = false;
}

function handleCloseTag(tag: string) {
  tags.value = tags.value.filter(t => t !== tag);
}

function showInput() {
  inputVisible.value = true;
  nextTick(() => {
    inputRef.value?.focus();
  });
}

function handleInputConfirm() {
  const value = inputValue.value.trim();
  if (value && !tags.value.includes(value)) {
    tags.value.push(value);
  }
  inputVisible.value = false;
  inputValue.value = '';
}

function handleChangeUser(type: number) {
  selectorLimit.value = type;
  userSelectorRef.value?.show();
}

function handleUserSelect(users: any[]) {
  if (users && users.length > 0) {
    if (selectorLimit.value === 1) {
      formData.personResponsibleName = users.map(u => u.name).join('、');
      formData.personResponsible = users[0].id;
    }
  }
}

function handleChangeDept(type: number) {
  selectorLimit.value = type;
  deptSelectorVisible.value = true;
}

function handleDeptSelect(depts: any[]) {
  if (depts && depts.length > 0) {
    if (selectorLimit.value === 1) {
      formData.responsibleDepartmentName = depts[0].title;
      formData.responsibleDepartment = depts[0].key;
    }
  }
}

async function handleSubmit() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  confirmLoading.value = true;
  try {
    const submitData = {
      ...formData,
      valueType: JSON.stringify(formData.valueType),
      detailedDataFields: JSON.stringify(formData.detailedDataFields),
      exportDetailedData: JSON.stringify(formData.exportDetailedData),
      label: JSON.stringify(tags.value)
    };

    const res = await formDesignApi.saveFormDesignInfo(submitData);
    if (res.code === 200) {
      message.success(formData.formId ? '更新成功' : '创建成功');
      emit('success', submitData);
      emit('ok', submitData);
      emit('update:visible', false);
    } else {
      message.error(res.message || '操作失败');
    }
  } catch (error) {
    message.error('操作失败');
  } finally {
    confirmLoading.value = false;
  }
}

function handleCancel() {
  emit('update:visible', false);
}

// 暴露方法
defineExpose({
  open: (data?: any) => {
    if (data) {
      Object.assign(formData, data);
    } else {
      resetForm();
    }
  }
});
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="title"
    :style="{ width: '1200px', maxHeight: '80vh' }"
    :mask-closable="false"
    :closable="true"
    @close="handleCancel"
  >
    <NScrollbar style="max-height: 650px">
      <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top">
        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NFormItem label="指标名称" path="formName">
              <NInput v-model:value="formData.formName" placeholder="指标名称" clearable />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="指标分类" path="formGroup">
              <NTreeSelect
                v-model:value="formData.formGroup"
                :options="treeData"
                placeholder="选择指标分类"
                clearable
                show-path
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <NFormItem label="指标简介" path="description">
          <NInput v-model:value="formData.description" placeholder="指标简介" clearable />
        </NFormItem>

        <NGrid :cols="3" :x-gap="16">
          <NGi>
            <NFormItem label="市场分类" path="marketGroup">
              <NSelect v-model:value="formData.marketGroup" :options="marketClassOptions" placeholder="请选择" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="行业" path="industry">
              <NSelect v-model:value="formData.industry" :options="industryOptions" placeholder="选择行业" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="标签" path="type">
              <NSelect v-model:value="formData.type" :options="typesOptions" placeholder="选择标签" />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 更多配置 -->
        <NCollapseTransition :show="showMore">
          <div class="more-config">
            <NDivider>指标配置</NDivider>

            <NGrid :cols="4" :x-gap="16">
              <NGi>
                <NFormItem label="启动指标">
                  <NSwitch v-model:value="startSwitchValue" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="显示头部">
                  <NSwitch v-model:value="switchAllValue" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="数据周期">
                  <NSelect v-model:value="formData.dataPeriod" :options="periodOptions" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="正负向">
                  <NSelect v-model:value="formData.straight" :options="straightOptions" />
                </NFormItem>
              </NGi>
            </NGrid>

            <NGrid :cols="2" :x-gap="16">
              <NGi>
                <NFormItem label="值类型" path="valueType">
                  <NSelect
                    v-model:value="formData.valueType"
                    :options="valueTypeOptions"
                    multiple
                    placeholder="请选择"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="第一字段">
                  <NSelect v-model:value="formData.oneField" :options="fieldsOptions" placeholder="请选择" clearable />
                </NFormItem>
              </NGi>
            </NGrid>

            <NGrid :cols="3" :x-gap="16">
              <NGi>
                <NFormItem label="第一单位">
                  <NInput v-model:value="formData.oneUnit" placeholder="单位" clearable />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="预警字段">
                  <NSelect
                    v-model:value="formData.warningField"
                    :options="fieldsOptions"
                    placeholder="请选择"
                    clearable
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="变化趋势">
                  <NSelect v-model:value="formData.trend" :options="fieldsOptions" placeholder="请选择" clearable />
                </NFormItem>
              </NGi>
            </NGrid>

            <NGrid :cols="3" :x-gap="16">
              <NGi>
                <NFormItem label="责任人员">
                  <NInput
                    :value="formData.personResponsibleName"
                    placeholder="请选择"
                    readonly
                    @click="handleChangeUser(1)"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="责任部门">
                  <NInput
                    :value="formData.responsibleDepartmentName"
                    placeholder="选择部门"
                    readonly
                    @click="handleChangeDept(1)"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="达标值">
                  <NInput v-model:value="formData.complianceValue" placeholder="达标值" clearable />
                </NFormItem>
              </NGi>
            </NGrid>

            <NGrid :cols="2" :x-gap="16">
              <NGi>
                <NFormItem label="统计周期">
                  <NSelect v-model:value="formData.statPeriod" :options="periodOptions" clearable />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="个人分析">
                  <NSelect
                    v-model:value="formData.personalAnalysis"
                    :options="fieldsOptions"
                    placeholder="请选择"
                    clearable
                  />
                </NFormItem>
              </NGi>
            </NGrid>

            <!-- 标签 -->
            <NFormItem label="标签">
              <NSpace>
                <NTag v-for="tag in tags" :key="tag" closable @close="handleCloseTag(tag)">
                  {{ tag }}
                </NTag>
                <NInput
                  v-if="inputVisible"
                  ref="inputRef"
                  v-model:value="inputValue"
                  size="small"
                  style="width: 100px"
                  @blur="handleInputConfirm"
                  @keyup.enter="handleInputConfirm"
                />
                <NButton v-else size="small" @click="showInput">+ 新标签</NButton>
              </NSpace>
            </NFormItem>

            <NGrid :cols="2" :x-gap="16">
              <NGi>
                <NFormItem label="明细数据">
                  <NSelect
                    v-model:value="formData.detailedDataFields"
                    :options="fieldsOptions"
                    multiple
                    placeholder="请选择"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="导出明细">
                  <NSelect
                    v-model:value="formData.exportDetailedData"
                    :options="fieldsOptions"
                    multiple
                    placeholder="请选择"
                  />
                </NFormItem>
              </NGi>
            </NGrid>

            <NGrid :cols="3" :x-gap="16">
              <NGi>
                <NFormItem label="人员效率分析">
                  <NSwitch v-model:value="userEfficiencyValue" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="办件效率">
                  <NSwitch v-model:value="documentsAnalysisValue" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="单位分析">
                  <NSwitch v-model:value="composeUnitValue" />
                </NFormItem>
              </NGi>
            </NGrid>
          </div>
        </NCollapseTransition>

        <div style="text-align: center; margin-top: 8px">
          <NButton text type="primary" @click="showMore = !showMore">
            {{ showMore ? '收起' : '更多' }}
          </NButton>
        </div>

        <NFormItem label="说明介绍">
          <NInput v-model:value="formData.introduce" type="textarea" placeholder="说明介绍" :rows="4" clearable />
        </NFormItem>
      </NForm>
    </NScrollbar>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :loading="confirmLoading" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- 人员选择器（design 版 UserSelector，命令式打开） -->
  <UserSelector ref="userSelectorRef" :limit="selectorLimit" @confirm="handleUserSelect" />

  <!-- 部门选择器 -->
  <DeptSelectorModal v-model:visible="deptSelectorVisible" :limit="selectorLimit" @confirm="handleDeptSelect" />
</template>

<style lang="scss" scoped>
.more-config {
  background: #fafafa;
  padding: 16px;
  border-radius: 8px;
  margin-bottom: 16px;
}
</style>
