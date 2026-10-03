<script setup lang="ts">
/**
 * 创建目标弹窗 - Vue3版本
 *
 * 从j前端(旧tr)迁移并适配到Vue3 + Naive UI
 * 功能：创建和编辑指标表单
 *
 * @迁移日期 2026-05-28
 * @适配说明 已从Ant Design Vue + Options API迁移到Naive UI + Composition API
 */
import { nextTick, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTreeSelect,
  NUpload,
  useMessage,
  useMessage as useNaiveMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { getFormDesignList, getFormFields, saveFormDesignInfo } from '@/service/api/formDesign/formDesign';
import { getToken as getAccessToken } from '@/store/modules/auth/shared';

const props = defineProps({
  treeData: {
    type: Array as () => any[],
    default: () => []
  },
  industryOptions: {
    type: Array as () => any[],
    default: () => []
  },
  typesOptions: {
    type: Array as () => any[],
    default: () => []
  },
  marketClassOptions: {
    type: Array as () => any[],
    default: () => []
  }
});

const emit = defineEmits(['ok']);

defineOptions({ name: 'CreateTargetNew' });

const message = useNaiveMessage();

// 上传配置
const fileAction = '/api/admin/FileUploadServer/uploadFile';
const imageUrl = '/api';
const userAccessToken = getAccessToken() || '';

// 弹窗状态
const visible = ref(false);
const title = ref('新建指标');
const showMore = ref(false);
const showFlag = ref(false);
const confirmLoading = ref(false);

// 图片
const coverloading = ref(false);
const coverImg = ref('');
const viewloading = ref(false);
const viewloading2 = ref(false);
const viewloading3 = ref(false);
const viewImg = ref('');
const viewImg2 = ref('');
const viewImg3 = ref('');

// 预览
const previewVisible = ref(false);
const previewImage = ref('');

// 表单数据
const form = ref<any>({
  formId: null,
  formName: '',
  formGroup: null,
  marketGroup: null,
  pricingTime: '0',
  pricing: '',
  industry: null,
  cover: '',
  preview: '',
  type: null,
  canTry: '',
  introduce: '',
  shelvesMarket: '0',
  recommend: '0',
  boutique: '0',
  selected: '0',
  useMost: '0',
  justIn: '0',
  formVersion: 1,
  description: '',
  dataPeriod: 'year',
  valueType: [],
  straight: '1',
  oneField: '',
  oneUnit: '',
  warningField: '',
  trend: '',
  statPeriod: 'year',
  composeUnit: '0',
  personalAnalysis: '',
  deptAnalysis: '',
  detailedDataFields: [],
  exportDetailedData: [],
  relatedProcess: '',
  userEfficiencyAnalysis: '0',
  startSwitch: '0',
  switchAll: 1,
  documentsAnalysis: '0',
  firstPrompt: '',
  warningPrompt: '',
  relatedPrompt: '',
  personPrompt: '',
  unitPrompt: '',
  trendPrompt: '',
  documentsPrompt: '',
  menuTypeId: '',
  menuId: ''
});

// 表单验证规则
const rules = {
  formName: { required: true, message: '请输入指标名称', trigger: 'blur' }
};

// 开关状态
const startSwitchChecked = ref(false);
const switchAllChecked = ref(true);
const userEfficiencyAnalysisChecked = ref(false);
const documentsAnalysisChecked = ref(false);
const composeUnitChecked = ref(false);

// 监听开关变化
watch(
  () => form.value.startSwitch,
  val => {
    startSwitchChecked.value = val === '1';
  }
);

watch(startSwitchChecked, val => {
  form.value.startSwitch = val ? '1' : '0';
});

watch(
  () => form.value.switchAll,
  val => {
    switchAllChecked.value = val === 1;
  }
);

watch(switchAllChecked, val => {
  form.value.switchAll = val ? 1 : 0;
});

// 选项列表
const periodList = [
  { key: 'year', label: '年' },
  { key: 'season', label: '季' },
  { key: 'month', label: '月' },
  { key: 'week', label: '周' },
  { key: 'day', label: '日' }
];

const valueTypeOptions = [
  { label: '当期值', value: '1' },
  { label: '累计值', value: '2' },
  { label: '平均值', value: '3' }
];

const straightOptions = [
  { label: '正', value: '1' },
  { label: '负', value: '2' },
  { label: '中性', value: '3' }
];

const chartTypeOptions = [
  { label: '饼图', value: '1' },
  { label: '环图', value: '2' },
  { label: '柱状图', value: '3' },
  { label: '折线图', value: '4' }
];

const composeTypeOptions = [
  { label: '全部数据', value: '0' },
  { label: '指定数据', value: '1' }
];

// 字段列表
const fieldsList = ref<any[]>([]);

// 标签
const tags = ref<string[]>([]);
const inputVisible = ref(false);
const inputValue = ref('');
const inputRef = ref<any>(null);

// 表单列表
const flowFormList = ref<any[]>([]);

// 组成分析
const compose = ref<any[]>([{ field: '', unit: '', type: '1', composeType: '0', specifyData: '' }]);

// 关联指标
const relevance = ref<any[]>([{ formId: '', field: '', fieldsList: [] }]);

// 亮灯预警
const showVisible = ref(false);
const lightWarningSetting = ref<any[]>([{}]);

// 流程选择
const flowSelect = ref<any[]>([]);

// 部门选择
const selectDeptList = ref<any[]>([]);
const exportUserList = ref<any[]>([]);

// 选择器
const selectType = ref('');
const limit = ref(0);

// 菜单
const menuTypeList = ref<any[]>([]);
const menuList = ref<any[]>([]);

// 初始化
function init() {
  getFormList();
}

// 打开弹窗
function add(data?: any) {
  visible.value = true;
  showFlag.value = false;
  showMore.value = false;

  if (data) {
    showFlag.value = true;
    title.value = '编辑指标';
    getFormFields(data.formId, data.formVersion);

    // 解析数据
    if (data.switchAll !== undefined) {
      form.value.switchAll = data.switchAll;
    } else {
      form.value.switchAll = 1;
    }

    Object.assign(form.value, data);

    // 关联指标
    if (data.relevance) {
      try {
        relevance.value = JSON.parse(data.relevance);
      } catch {
        relevance.value = [{ formId: '', field: '', fieldsList: [] }];
      }
    }

    // 组成分析
    if (data.compose) {
      try {
        compose.value = JSON.parse(data.compose);
      } catch {
        compose.value = [{ field: '', unit: '', type: '1', composeType: '0', specifyData: '' }];
      }
    }

    // 值类型
    if (data.valueType) {
      try {
        form.value.valueType = JSON.parse(data.valueType);
      } catch {
        form.value.valueType = [];
      }
    }

    // 标签
    if (data.label) {
      try {
        tags.value = JSON.parse(data.label);
      } catch {
        tags.value = [];
      }
    }

    // 亮灯预警
    if (data.lightWarningSetting) {
      try {
        lightWarningSetting.value = JSON.parse(data.lightWarningSetting);
      } catch {
        lightWarningSetting.value = [{}];
      }
    }

    // 图片
    if (data.cover) {
      coverImg.value = imageUrl + data.cover;
    }
    if (data.preview) {
      const imgArr = data.preview.split(',');
      viewImg.value = imgArr[0] || '';
      viewImg2.value = imgArr[1] || '';
      viewImg3.value = imgArr[2] || '';
    }

    // 开关
    startSwitchChecked.value = form.value.startSwitch === '1';
    switchAllChecked.value = form.value.switchAll === 1;
  } else {
    title.value = '新建指标';
    resetForm();
  }
}

// 重置表单
function resetForm() {
  form.value = {
    formId: null,
    formName: '',
    formGroup: null,
    marketGroup: null,
    industry: null,
    type: null,
    cover: '',
    preview: '',
    introduce: '',
    description: '',
    formVersion: 1,
    dataPeriod: 'year',
    valueType: [],
    straight: '1',
    oneField: '',
    oneUnit: '',
    warningField: '',
    trend: '',
    statPeriod: 'year',
    composeUnit: '0',
    personalAnalysis: '',
    deptAnalysis: '',
    detailedDataFields: [],
    exportDetailedData: [],
    relatedProcess: '',
    userEfficiencyAnalysis: '0',
    startSwitch: '0',
    switchAll: 1,
    documentsAnalysis: '0'
  };
  tags.value = [];
  compose.value = [{ field: '', unit: '', type: '1', composeType: '0', specifyData: '' }];
  relevance.value = [{ formId: '', field: '', fieldsList: [] }];
  lightWarningSetting.value = [{}];
  coverImg.value = '';
  viewImg.value = '';
  viewImg2.value = '';
  viewImg3.value = '';
  startSwitchChecked.value = false;
  switchAllChecked.value = true;
}

// 提交
async function handleSubmit() {
  confirmLoading.value = true;

  try {
    form.value.relevance = JSON.stringify(relevance.value);
    form.value.valueType = JSON.stringify(form.value.valueType);
    form.value.compose = JSON.stringify(compose.value);
    form.value.label = JSON.stringify(tags.value);
    form.value.lightWarningSetting = JSON.stringify(lightWarningSetting.value);
    form.value.detailedDataFields = JSON.stringify(form.value.detailedDataFields);
    form.value.exportDetailedData = JSON.stringify(form.value.exportDetailedData);
    form.value.selectDeptList = JSON.stringify(selectDeptList.value);
    form.value.exportUserList = JSON.stringify(exportUserList.value);

    const viewImgArr: string[] = [];
    if (viewImg.value) viewImgArr.push(viewImg.value);
    if (viewImg2.value) viewImgArr.push(viewImg2.value);
    if (viewImg3.value) viewImgArr.push(viewImg3.value);
    form.value.preview = viewImgArr.toString();

    const res: any = await saveFormDesignInfo(form.value);
    if (res.code === 200 || res.code === '0') {
      message.success('指标保存成功');
      visible.value = false;
      emit('ok', form.value);
      resetForm();
    } else {
      message.error(res.message || '保存失败');
    }
  } catch (error) {
    message.error('保存失败');
  } finally {
    confirmLoading.value = false;
  }
}

// 取消
function handleCancel() {
  visible.value = false;
  resetForm();
}

// 上传前验证
function beforeUpload(file: File) {
  const isPicture = ['image/jpeg', 'image/png', 'image/bmp'].includes(file.type);
  if (!isPicture) {
    message.error('只能上传图片文件');
    return false;
  }
  return true;
}

// 上传封面
function handleChangeCoverIcon(options: { file: UploadFileInfo }) {
  const res = options.file.response;
  if (res && (res.code === 200 || res.code === '0')) {
    coverImg.value = imageUrl + res.data.url;
    form.value.cover = res.data.relativeUrl;
  }
}

// 上传预览图
function handleChangeViewIcon(options: { file: UploadFileInfo }, idx: number) {
  const res = options.file.response;
  if (res && (res.code === 200 || res.code === '0')) {
    if (idx === 0) viewImg.value = res.data.relativeUrl;
    if (idx === 1) viewImg2.value = res.data.relativeUrl;
    if (idx === 2) viewImg3.value = res.data.relativeUrl;
  }
}

// 删除封面
function deleteCoverImg() {
  form.value.cover = '';
  coverImg.value = '';
}

// 删除预览图
function deleteViewImg(idx: number) {
  if (idx === 0) viewImg.value = '';
  if (idx === 1) viewImg2.value = '';
  if (idx === 2) viewImg3.value = '';
}

// 获取字段列表
function getFormFields(formId: string, version?: string) {
  getFormFields({ formId, version }).then((res: any) => {
    if (res.code === 200 || res.code === 0) {
      fieldsList.value = res.data || [];
    }
  });
}

// 获取表单列表
function getFormList() {
  getFormDesignList({}).then((res: any) => {
    if (res.code === 200 || res.code === '0') {
      const data = res.data || [];
      flowFormList.value = data.map((item: any) => ({
        label: item.formName,
        value: item.formId
      }));
    }
  });
}

// 关联表单变更
function handleChangeForm(formId: string, index: number) {
  getFormFields(formId).then((res: any) => {
    if (res.code === 200 || res.code === 0) {
      relevance.value[index].fieldsList = res.data || [];
    }
  });
}

// 复制列表项
function copyList(type: string) {
  if (type === 'relevance') {
    relevance.value.push({ formId: '', field: '', fieldsList: [] });
  } else if (type === 'compose') {
    compose.value.push({ field: '', unit: '', type: '1', composeType: '0', specifyData: '' });
  }
}

// 删除列表项
function deleteList(index: number, type: string) {
  if (type === 'compose') {
    compose.value.splice(index, 1);
  } else if (type === 'relevance') {
    relevance.value.splice(index, 1);
  }
}

// 标签操作
function handleCloseTag(removedTag: string) {
  tags.value = tags.value.filter(tag => tag !== removedTag);
}

function showInput() {
  inputVisible.value = true;
  nextTick(() => {
    inputRef.value?.focus();
  });
}

function handleInputConfirm() {
  if (inputValue.value && !tags.value.includes(inputValue.value)) {
    tags.value.push(inputValue.value);
  }
  inputVisible.value = false;
  inputValue.value = '';
}

// 选择人员
function changeUser(type: number) {
  limit.value = type;
  selectType.value = String(type);
  const userSelector = document.querySelector('[data-user-selector]');
  if (userSelector) {
    (userSelector as any).show?.();
  }
}

// 人员选择回调
function userSelectorFun(data: any[]) {
  if (data.length > 0) {
    const userArr: string[] = [];
    let userNameStr = '';
    data.forEach((item: any) => {
      if (userNameStr) userNameStr += '、';
      userNameStr += item.name;
      userArr.push(item.id);
    });

    if (selectType.value === '1') {
      form.value.personResponsibleName = userNameStr;
      form.value.personResponsible = userArr[0];
    } else {
      form.value.exportUserName = userNameStr;
      exportUserList.value = userArr;
    }
  } else if (selectType.value === '1') {
    form.value.personResponsibleName = '';
    form.value.personResponsible = '';
  } else {
    form.value.exportUserName = '';
    exportUserList.value = [];
  }
}

// 选择部门
function changeDept(type: number) {
  selectType.value = String(type);
  const deptSelector = document.querySelector('[data-dept-selector]');
  if (deptSelector) {
    (deptSelector as any).show?.();
  }
}

// 部门选择回调
function setSelectDept(deptsList: any[]) {
  if (deptsList.length > 0) {
    const title: string[] = [];
    const id: string[] = [];
    deptsList.forEach((item: any) => {
      title.push(item.title);
      id.push(item.key);
    });

    if (selectType.value === '1') {
      form.value.responsibleDepartment = id[0];
      form.value.responsibleDepartmentName = title[0];
    } else {
      form.value.deptName = title.join(',');
      selectDeptList.value = deptsList;
    }
  } else if (selectType.value === '1') {
    form.value.responsibleDepartment = '';
    form.value.responsibleDepartmentName = '';
  } else {
    form.value.deptName = '';
    selectDeptList.value = [];
  }
}

// 亮灯预警
function showLightUp() {
  if (!lightWarningSetting.value || lightWarningSetting.value.length === 0) {
    lightWarningSetting.value = [{}];
  }
  showVisible.value = true;
}

function closeLight(data: any[]) {
  lightWarningSetting.value = data;
  showVisible.value = false;
}

// 获取菜单
function getMenu(type: string, clear: boolean) {
  menuList.value = [];
  if (clear) {
    form.value.menuId = '';
  }
  if (type) {
    // TODO: 调用菜单API
  }
}

// 暴露方法
defineExpose({
  add
});

// 初始化
init();
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="title"
    :style="{ width: '1200px' }"
    :mask-closable="false"
    :bordered="false"
    :positive-button-props="{ type: 'primary', loading: confirmLoading }"
    positive-text="确定"
    negative-text="取消"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="left" label-width="100">
      <NGrid :cols="2" :x-gap="24">
        <!-- 指标名称 -->
        <NGi>
          <NFormItem label="指标名称" path="formName">
            <NInput v-model:value="form.formName" placeholder="指标名称" clearable style="width: 430px" />
          </NFormItem>
        </NGi>

        <!-- 指标分类 -->
        <NGi>
          <NFormItem label="指标分类" path="formGroup">
            <NTreeSelect
              v-model:value="form.formGroup"
              :options="treeData"
              placeholder="选择指标分类"
              clearable
              show-path
              style="width: 430px"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 指标简介 -->
      <NFormItem label="指标简介" path="description">
        <NInput v-model:value="form.description" placeholder="指标简介" clearable style="width: 960px" />
      </NFormItem>

      <NGrid :cols="3" :x-gap="24">
        <!-- 市场分类 -->
        <NGi>
          <NFormItem label="市场分类" path="marketGroup">
            <NSelect
              v-model:value="form.marketGroup"
              :options="marketClassOptions"
              placeholder="请选择"
              clearable
              style="width: 200px"
              label-field="name"
              value-field="value"
            />
          </NFormItem>
        </NGi>

        <!-- 行业 -->
        <NGi>
          <NFormItem label="行业" path="industry">
            <NSelect
              v-model:value="form.industry"
              :options="industryOptions"
              placeholder="选择行业"
              clearable
              style="width: 200px"
              label-field="name"
              value-field="value"
            />
          </NFormItem>
        </NGi>

        <!-- 标签 -->
        <NGi>
          <NFormItem label="标签" path="type">
            <NSelect
              v-model:value="form.type"
              :options="typesOptions"
              placeholder="选择标签"
              clearable
              style="width: 200px"
              label-field="name"
              value-field="value"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 封面图片 -->
      <NFormItem label="封面图片">
        <NUpload
          action="/api/admin/FileUploadServer/uploadFile"
          :headers="{ userAccessToken: userAccessToken }"
          :data="{ direName: 'task' }"
          :show-file-list="false"
          @before-upload="beforeUpload"
          @finish="handleChangeCoverIcon"
        >
          <NButton v-if="!coverImg" size="small">
            <template #icon>
              <NIcon aria-hidden="true"><AddIcon /></NIcon>
            </template>
            上传封面
          </NButton>
          <div v-else class="picture-box">
            <img :src="coverImg" alt="picture" style="width: 100%; height: 100%" />
            <div class="picture-mask">
              <NIcon size="20" aria-hidden="true" @click.stop="deleteCoverImg"><DeleteIcon /></NIcon>
            </div>
          </div>
        </NUpload>
      </NFormItem>

      <!-- 预览图 -->
      <NFormItem label="预览图">
        <NSpace>
          <NUpload
            v-for="(viewImg, idx) in [viewImg, viewImg2, viewImg3]"
            :key="idx"
            :action="fileAction"
            :headers="{ userAccessToken: userAccessToken }"
            :data="{ direName: 'task' }"
            :show-file-list="false"
            @before-upload="beforeUpload"
            @finish="options => handleChangeViewIcon(options, idx)"
          >
            <div v-if="viewImg" class="picture-box">
              <img :src="imageUrl + viewImg" alt="picture" style="width: 100%; height: 100%" />
              <div class="picture-mask">
                <NIcon size="20" aria-hidden="true" @click.stop="deleteViewImg(idx)"><DeleteIcon /></NIcon>
              </div>
            </div>
            <NButton v-else size="small">
              <template #icon>
                <NIcon aria-hidden="true"><AddIcon /></NIcon>
              </template>
              上传
            </NButton>
          </NUpload>
        </NSpace>
      </NFormItem>

      <!-- 高级选项 -->
      <template v-if="showMore && showFlag">
        <NDivider title-placement="left">高级设置</NDivider>

        <NGrid :cols="3" :x-gap="24">
          <!-- 启动指标 -->
          <NGi>
            <NFormItem label="启动指标">
              <NSwitch v-model:value="startSwitchChecked" />
            </NFormItem>
          </NGi>

          <!-- 显示头部 -->
          <NGi>
            <NFormItem label="显示头部">
              <NSwitch v-model:value="switchAllChecked" />
            </NFormItem>
          </NGi>

          <!-- 数据周期 -->
          <NGi>
            <NFormItem label="数据周期">
              <NSelect
                v-model:value="form.dataPeriod"
                :options="periodList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="label"
                value-field="key"
              />
            </NFormItem>
          </NGi>

          <!-- 值类型 -->
          <NGi>
            <NFormItem label="值类型">
              <NSelect
                v-model:value="form.valueType"
                :options="valueTypeOptions"
                placeholder="请选择"
                multiple
                clearable
                style="width: 200px"
              />
            </NFormItem>
          </NGi>

          <!-- 正负向 -->
          <NGi>
            <NFormItem label="正负向">
              <NSelect
                v-model:value="form.straight"
                :options="straightOptions"
                placeholder="请选择"
                clearable
                style="width: 200px"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 第一字段 -->
        <NGrid :cols="2" :x-gap="24">
          <NGi>
            <NFormItem label="第一字段">
              <NSelect
                v-model:value="form.oneField"
                :options="fieldsList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="fieldName"
                value-field="fieldId"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="单位">
              <NInput v-model:value="form.oneUnit" placeholder="单位" clearable style="width: 100px" />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 标签 -->
        <NFormItem label="标签">
          <NSpace>
            <NTag v-for="tag in tags" :key="tag" closable @close="handleCloseTag(tag)">
              {{ tag.length > 20 ? tag.slice(0, 20) + '...' : tag }}
            </NTag>
            <NInput
              v-if="inputVisible"
              ref="inputRef"
              v-model:value="inputValue"
              size="small"
              style="width: 78px"
              @blur="handleInputConfirm"
              @keyup.enter="handleInputConfirm"
            />
            <NTag v-else class="add-tag" @click="showInput">
              <template #icon>
                <NIcon aria-hidden="true"><AddIcon /></NIcon>
              </template>
              新标签
            </NTag>
          </NSpace>
        </NFormItem>

        <NGrid :cols="3" :x-gap="24">
          <!-- 责任人员 -->
          <NGi>
            <NFormItem label="责任人员">
              <NInput :value="form.personResponsibleName" placeholder="请选择" readonly @click="changeUser(1)" />
            </NFormItem>
          </NGi>

          <!-- 责任部门 -->
          <NGi>
            <NFormItem label="责任部门">
              <NInput :value="form.responsibleDepartmentName" placeholder="选择部门" readonly @click="changeDept(1)" />
            </NFormItem>
          </NGi>

          <!-- 达标值 -->
          <NGi>
            <NFormItem label="达标值">
              <NInput v-model:value="form.complianceValue" placeholder="达标值" clearable style="width: 200px" />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 预警字段 -->
        <NGrid :cols="2" :x-gap="24">
          <NGi>
            <NFormItem label="预警字段">
              <NSelect
                v-model:value="form.warningField"
                :options="fieldsList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="fieldName"
                value-field="fieldId"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="">
              <NButton text type="primary" @click="showLightUp">亮灯预警与风险提示设置</NButton>
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 变化趋势 -->
        <NGrid :cols="2" :x-gap="24">
          <NGi>
            <NFormItem label="变化趋势">
              <NSelect
                v-model:value="form.trend"
                :options="fieldsList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="fieldName"
                value-field="fieldId"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="统计周期">
              <NSelect
                v-model:value="form.statPeriod"
                :options="periodList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="label"
                value-field="key"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 组成分析 -->
        <NFormItem v-for="(item, composeIndex) in compose" :key="'compose-' + composeIndex" label="组成分析">
          <NSpace align="center">
            <NSelect
              v-model:value="item.field"
              :options="fieldsList"
              placeholder="请选择"
              style="width: 200px"
              label-field="fieldName"
              value-field="fieldId"
            />
            <NInput v-model:value="item.unit" placeholder="单位" clearable style="width: 100px" />
            <NSelect v-model:value="item.type" :options="chartTypeOptions" placeholder="请选择" style="width: 100px" />
            <NInput v-model:value="item.prompt" placeholder="提示文字" clearable style="width: 200px" />
            <NSelect
              v-model:value="item.composeType"
              :options="composeTypeOptions"
              placeholder="请选择"
              style="width: 100px"
            />
            <NInput
              v-if="item.composeType == '1'"
              v-model:value="item.specifyData"
              placeholder="请输入数据，以逗号隔开"
              clearable
              style="width: 200px"
            />
            <NSpace>
              <NIcon size="18" color="#18a058" style="cursor: pointer" aria-hidden="true" @click="copyList('compose')">
                <AddCircleIcon />
              </NIcon>
              <NIcon
                v-if="compose.length > 1"
                aria-hidden="true"
                size="18"
                color="#d03050"
                style="cursor: pointer"
                @click="deleteList(composeIndex, 'compose')"
              >
                <RemoveCircleIcon />
              </NIcon>
            </NSpace>
          </NSpace>
        </NFormItem>

        <!-- 关联指标 -->
        <template v-for="(item, relevanceIndex) in relevance" :key="'relevance-' + relevanceIndex">
          <NFormItem label="关联指标">
            <NSpace align="center">
              <NSelect
                v-model:value="item.formId"
                :options="flowFormList"
                placeholder="请选择表单"
                filterable
                style="width: 200px"
                label-field="label"
                value-field="value"
                @update:value="val => handleChangeForm(val, relevanceIndex)"
              />
              <NSelect
                v-model:value="item.field"
                :options="item.fieldsList"
                placeholder="请选择字段"
                style="width: 217px"
                label-field="fieldName"
                value-field="fieldId"
              />
              <NIcon
                size="18"
                color="#18a058"
                style="cursor: pointer"
                aria-hidden="true"
                @click="copyList('relevance')"
              >
                <AddCircleIcon />
              </NIcon>
              <NIcon
                v-if="relevance.length > 1"
                aria-hidden="true"
                size="18"
                color="#d03050"
                style="cursor: pointer"
                @click="deleteList(relevanceIndex, 'relevance')"
              >
                <RemoveCircleIcon />
              </NIcon>
            </NSpace>
          </NFormItem>
        </template>

        <!-- 个人分析 -->
        <NGrid :cols="2" :x-gap="24">
          <NGi>
            <NFormItem label="个人分析">
              <NSelect
                v-model:value="form.personalAnalysis"
                :options="fieldsList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="fieldName"
                value-field="fieldId"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="部门分析">
              <NSelect
                v-model:value="form.deptAnalysis"
                :options="fieldsList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="fieldName"
                value-field="fieldId"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 明细数据 -->
        <NFormItem label="明细数据">
          <NSelect
            v-model:value="form.detailedDataFields"
            :options="fieldsList"
            placeholder="请选择"
            multiple
            clearable
            style="width: 300px"
            label-field="fieldName"
            value-field="fieldId"
          />
        </NFormItem>

        <!-- 导出明细 -->
        <NFormItem label="导出明细">
          <NSelect
            v-model:value="form.exportDetailedData"
            :options="fieldsList"
            placeholder="请选择"
            multiple
            clearable
            style="width: 300px"
            label-field="fieldName"
            value-field="fieldId"
          />
        </NFormItem>

        <!-- 关联流程 -->
        <NFormItem label="关联流程">
          <NSelect
            v-model:value="form.relatedProcess"
            :options="flowSelect"
            placeholder="选择业务"
            filterable
            clearable
            style="width: 300px"
            label-field="name"
            value-field="id"
          />
        </NFormItem>

        <!-- 开关选项 -->
        <NGrid :cols="3" :x-gap="24">
          <NGi>
            <NFormItem label="人员效率分析">
              <NSwitch v-model:value="userEfficiencyAnalysisChecked" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="办件效率">
              <NSwitch v-model:value="documentsAnalysisChecked" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="单位分析">
              <NSwitch v-model:value="composeUnitChecked" />
            </NFormItem>
          </NGi>
        </NGrid>

        <NGrid :cols="2" :x-gap="24">
          <NGi>
            <NFormItem label="选择部门">
              <NInput :value="form.deptName" placeholder="选择部门" readonly @click="changeDept(0)" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="导出人员">
              <NInput :value="form.exportUserName" placeholder="请选择" readonly @click="changeUser(0)" />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 提示文字 -->
        <NGrid :cols="2" :x-gap="24">
          <NGi>
            <NFormItem label="第一字段提示">
              <NInput v-model:value="form.firstPrompt" placeholder="第一字段提示" clearable style="width: 200px" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="预警字段提示">
              <NInput v-model:value="form.warningPrompt" placeholder="预警字段提示" clearable style="width: 200px" />
            </NFormItem>
          </NGi>
        </NGrid>

        <NFormItem label="关联指标提示">
          <NInput v-model:value="form.relatedPrompt" placeholder="关联指标提示" clearable style="width: 200px" />
        </NFormItem>

        <NGrid :cols="3" :x-gap="24">
          <NGi>
            <NFormItem label="个人分析提示">
              <NInput v-model:value="form.personPrompt" placeholder="个人分析提示" clearable style="width: 200px" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="单位分析提示">
              <NInput v-model:value="form.unitPrompt" placeholder="单位分析提示" clearable style="width: 200px" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="趋势提示">
              <NInput v-model:value="form.trendPrompt" placeholder="趋势提示" clearable style="width: 200px" />
            </NFormItem>
          </NGi>
        </NGrid>

        <NFormItem label="办件提示">
          <NInput v-model:value="form.documentsPrompt" placeholder="办件提示" clearable style="width: 200px" />
        </NFormItem>

        <!-- 菜单目录 -->
        <NGrid :cols="2" :x-gap="24">
          <NGi>
            <NFormItem label="菜单目录">
              <NSelect
                v-model:value="form.menuTypeId"
                :options="menuTypeList"
                placeholder="请选择菜单目录"
                clearable
                filterable
                style="width: 200px"
                label-field="name"
                value-field="id"
                @update:value="val => getMenu(val, true)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="菜单">
              <NTreeSelect
                v-model:value="form.menuId"
                :options="menuList"
                placeholder="请选择菜单"
                clearable
                show-path
                style="width: 200px"
              />
            </NFormItem>
          </NGi>
        </NGrid>
      </template>

      <!-- 展开/收起 -->
      <NFormItem v-if="showFlag">
        <NButton text type="primary" @click="showMore = !showMore">
          {{ showMore ? '收起' : '更多' }}
        </NButton>
      </NFormItem>

      <!-- 指标介绍 -->
      <NFormItem label="指标介绍">
        <TinymceEditor ref="editor" v-model="form.introduce" />
      </NFormItem>
    </NForm>

    <!-- 图片预览 -->
    <NModal v-model:show="previewVisible" preset="card" title="图片预览" :style="{ width: '800px' }" :bordered="false">
      <img :src="previewImage" alt="preview" style="width: 100%" />
    </NModal>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorModel" :limit="limit" @ok="userSelectorFun" />
    <!-- 部门选择器 -->
    <DeptSelector ref="deptSelector" :limit="limit" @ok="setSelectDept" />

    <!-- 亮灯预警 -->
    <LightUp
      ref="lightUp"
      :show-visible="showVisible"
      :light-up-list="lightWarningSetting"
      :show-form="false"
      @close="closeLight"
    />
  </NModal>
</template>

<style scoped>
.picture-box {
  position: relative;
  width: 80px;
  height: 80px;
}

.picture-box img {
  border-radius: 4px;
}

.picture-mask {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.3s;
  border-radius: 4px;
  cursor: pointer;
  color: #fff;
}

.picture-box:hover .picture-mask {
  opacity: 1;
}

.add-tag {
  cursor: pointer;
}

:deep(.n-form-item) {
  margin-bottom: 16px;
}

:deep(.n-form) {
  padding-right: 0;
}
</style>
