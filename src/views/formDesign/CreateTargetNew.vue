<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    :title="title"
    :style="{ width: '1200px' }"
    :mask-closable="false"
    :bordered="false"
    :positive-button-props="{ type: 'primary', loading: confirmLoading }"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
    positive-text="确定"
    negative-text="取消"
  >
    <n-form ref="formRef" :model="form" :rules="rules" label-placement="left" label-width="100">
      <n-grid :cols="2" :x-gap="24">
        <!-- 指标名称 -->
        <n-gi>
          <n-form-item label="指标名称" path="formName">
            <n-input v-model:value="form.formName" placeholder="指标名称" clearable style="width: 430px" />
          </n-form-item>
        </n-gi>

        <!-- 指标分类 -->
        <n-gi>
          <n-form-item label="指标分类" path="formGroup">
            <n-tree-select
              v-model:value="form.formGroup"
              :options="treeData"
              placeholder="选择指标分类"
              clearable
              show-path
              style="width: 430px"
            />
          </n-form-item>
        </n-gi>
      </n-grid>

      <!-- 指标简介 -->
      <n-form-item label="指标简介" path="description">
        <n-input v-model:value="form.description" placeholder="指标简介" clearable style="width: 960px" />
      </n-form-item>

      <n-grid :cols="3" :x-gap="24">
        <!-- 市场分类 -->
        <n-gi>
          <n-form-item label="市场分类" path="marketGroup">
            <n-select
              v-model:value="form.marketGroup"
              :options="marketClassOptions"
              placeholder="请选择"
              clearable
              style="width: 200px"
              label-field="name"
              value-field="value"
            />
          </n-form-item>
        </n-gi>

        <!-- 行业 -->
        <n-gi>
          <n-form-item label="行业" path="industry">
            <n-select
              v-model:value="form.industry"
              :options="industryOptions"
              placeholder="选择行业"
              clearable
              style="width: 200px"
              label-field="name"
              value-field="value"
            />
          </n-form-item>
        </n-gi>

        <!-- 标签 -->
        <n-gi>
          <n-form-item label="标签" path="type">
            <n-select
              v-model:value="form.type"
              :options="typesOptions"
              placeholder="选择标签"
              clearable
              style="width: 200px"
              label-field="name"
              value-field="value"
            />
          </n-form-item>
        </n-gi>
      </n-grid>

      <!-- 封面图片 -->
      <n-form-item label="封面图片">
        <n-upload
          action="/api/admin/FileUploadServer/uploadFile"
          :headers="{ userAccessToken: userAccessToken }"
          :data="{ direName: 'task' }"
          :show-file-list="false"
          @before-upload="beforeUpload"
          @finish="handleChangeCoverIcon"
        >
          <n-button v-if="!coverImg" size="small">
            <template #icon>
              <n-icon aria-hidden="true"><add-icon /></n-icon>
            </template>
            上传封面
          </n-button>
          <div v-else class="picture-box">
            <img :src="coverImg" alt="picture" style="width: 100%; height: 100%" />
            <div class="picture-mask">
              <n-icon size="20" @click.stop="deleteCoverImg" aria-hidden="true"><delete-icon /></n-icon>
            </div>
          </div>
        </n-upload>
      </n-form-item>

      <!-- 预览图 -->
      <n-form-item label="预览图">
        <n-space>
          <n-upload
            v-for="(viewImg, idx) in [viewImg, viewImg2, viewImg3]"
            :key="idx"
            :action="fileAction"
            :headers="{ userAccessToken: userAccessToken }"
            :data="{ direName: 'task' }"
            :show-file-list="false"
            @before-upload="beforeUpload"
            @finish="(options) => handleChangeViewIcon(options, idx)"
          >
            <div v-if="viewImg" class="picture-box">
              <img :src="imageUrl + viewImg" alt="picture" style="width: 100%; height: 100%" />
              <div class="picture-mask">
                <n-icon size="20" @click.stop="deleteViewImg(idx)" aria-hidden="true"><delete-icon /></n-icon>
              </div>
            </div>
            <n-button v-else size="small">
              <template #icon>
                <n-icon aria-hidden="true"><add-icon /></n-icon>
              </template>
              上传
            </n-button>
          </n-upload>
        </n-space>
      </n-form-item>

      <!-- 高级选项 -->
      <template v-if="showMore && showFlag">
        <n-divider title-placement="left">高级设置</n-divider>

        <n-grid :cols="3" :x-gap="24">
          <!-- 启动指标 -->
          <n-gi>
            <n-form-item label="启动指标">
              <n-switch v-model:value="startSwitchChecked" />
            </n-form-item>
          </n-gi>

          <!-- 显示头部 -->
          <n-gi>
            <n-form-item label="显示头部">
              <n-switch v-model:value="switchAllChecked" />
            </n-form-item>
          </n-gi>

          <!-- 数据周期 -->
          <n-gi>
            <n-form-item label="数据周期">
              <n-select
                v-model:value="form.dataPeriod"
                :options="periodList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="label"
                value-field="key"
              />
            </n-form-item>
          </n-gi>

          <!-- 值类型 -->
          <n-gi>
            <n-form-item label="值类型">
              <n-select
                v-model:value="form.valueType"
                :options="valueTypeOptions"
                placeholder="请选择"
                multiple
                clearable
                style="width: 200px"
              />
            </n-form-item>
          </n-gi>

          <!-- 正负向 -->
          <n-gi>
            <n-form-item label="正负向">
              <n-select
                v-model:value="form.straight"
                :options="straightOptions"
                placeholder="请选择"
                clearable
                style="width: 200px"
              />
            </n-form-item>
          </n-gi>
        </n-grid>

        <!-- 第一字段 -->
        <n-grid :cols="2" :x-gap="24">
          <n-gi>
            <n-form-item label="第一字段">
              <n-select
                v-model:value="form.oneField"
                :options="fieldsList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="fieldName"
                value-field="fieldId"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="单位">
              <n-input v-model:value="form.oneUnit" placeholder="单位" clearable style="width: 100px" />
            </n-form-item>
          </n-gi>
        </n-grid>

        <!-- 标签 -->
        <n-form-item label="标签">
          <n-space>
            <n-tag v-for="tag in tags" :key="tag" closable @close="handleCloseTag(tag)">
              {{ tag.length > 20 ? tag.slice(0, 20) + '...' : tag }}
            </n-tag>
            <n-input
              v-if="inputVisible"
              ref="inputRef"
              v-model:value="inputValue"
              size="small"
              style="width: 78px"
              @blur="handleInputConfirm"
              @keyup.enter="handleInputConfirm"
            />
            <n-tag v-else class="add-tag" @click="showInput">
              <template #icon>
                <n-icon aria-hidden="true"><add-icon /></n-icon>
              </template>
              新标签
            </n-tag>
          </n-space>
        </n-form-item>

        <n-grid :cols="3" :x-gap="24">
          <!-- 责任人员 -->
          <n-gi>
            <n-form-item label="责任人员">
              <n-input :value="form.personResponsibleName" placeholder="请选择" readonly @click="changeUser(1)" />
            </n-form-item>
          </n-gi>

          <!-- 责任部门 -->
          <n-gi>
            <n-form-item label="责任部门">
              <n-input :value="form.responsibleDepartmentName" placeholder="选择部门" readonly @click="changeDept(1)" />
            </n-form-item>
          </n-gi>

          <!-- 达标值 -->
          <n-gi>
            <n-form-item label="达标值">
              <n-input v-model:value="form.complianceValue" placeholder="达标值" clearable style="width: 200px" />
            </n-form-item>
          </n-gi>
        </n-grid>

        <!-- 预警字段 -->
        <n-grid :cols="2" :x-gap="24">
          <n-gi>
            <n-form-item label="预警字段">
              <n-select
                v-model:value="form.warningField"
                :options="fieldsList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="fieldName"
                value-field="fieldId"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="">
              <n-button text type="primary" @click="showLightUp">亮灯预警与风险提示设置</n-button>
            </n-form-item>
          </n-gi>
        </n-grid>

        <!-- 变化趋势 -->
        <n-grid :cols="2" :x-gap="24">
          <n-gi>
            <n-form-item label="变化趋势">
              <n-select
                v-model:value="form.trend"
                :options="fieldsList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="fieldName"
                value-field="fieldId"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="统计周期">
              <n-select
                v-model:value="form.statPeriod"
                :options="periodList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="label"
                value-field="key"
              />
            </n-form-item>
          </n-gi>
        </n-grid>

        <!-- 组成分析 -->
        <n-form-item
          v-for="(item, composeIndex) in compose"
          :key="'compose-' + composeIndex"
          label="组成分析"
        >
          <n-space align="center">
            <n-select
              v-model:value="item.field"
              :options="fieldsList"
              placeholder="请选择"
              style="width: 200px"
              label-field="fieldName"
              value-field="fieldId"
            />
            <n-input v-model:value="item.unit" placeholder="单位" clearable style="width: 100px" />
            <n-select
              v-model:value="item.type"
              :options="chartTypeOptions"
              placeholder="请选择"
              style="width: 100px"
            />
            <n-input v-model:value="item.prompt" placeholder="提示文字" clearable style="width: 200px" />
            <n-select
              v-model:value="item.composeType"
              :options="composeTypeOptions"
              placeholder="请选择"
              style="width: 100px"
            />
            <n-input
              v-if="item.composeType == '1'"
              v-model:value="item.specifyData"
              placeholder="请输入数据，以逗号隔开"
              clearable
              style="width: 200px"
            />
            <n-space>
              <n-icon size="18" color="#18a058" style="cursor: pointer" @click="copyList('compose')" aria-hidden="true">
                <add-circle-icon />
              </n-icon>
              <n-icon
                v-if="compose.length  aria-hidden="true"> 1"
                size="18"
                color="#d03050"
                style="cursor: pointer"
                @click="deleteList(composeIndex, 'compose')"
              >
                <remove-circle-icon />
              </n-icon>
            </n-space>
          </n-space>
        </n-form-item>

        <!-- 关联指标 -->
        <template v-for="(item, relevanceIndex) in relevance" :key="'relevance-' + relevanceIndex">
          <n-form-item label="关联指标">
            <n-space align="center">
              <n-select
                v-model:value="item.formId"
                :options="flowFormList"
                placeholder="请选择表单"
                filterable
                style="width: 200px"
                label-field="label"
                value-field="value"
                @update:value="(val) => handleChangeForm(val, relevanceIndex)"
              />
              <n-select
                v-model:value="item.field"
                :options="item.fieldsList"
                placeholder="请选择字段"
                style="width: 217px"
                label-field="fieldName"
                value-field="fieldId"
              />
              <n-icon size="18" color="#18a058" style="cursor: pointer" @click="copyList('relevance')" aria-hidden="true">
                <add-circle-icon />
              </n-icon>
              <n-icon
                v-if="relevance.length  aria-hidden="true"> 1"
                size="18"
                color="#d03050"
                style="cursor: pointer"
                @click="deleteList(relevanceIndex, 'relevance')"
              >
                <remove-circle-icon />
              </n-icon>
            </n-space>
          </n-form-item>
        </template>

        <!-- 个人分析 -->
        <n-grid :cols="2" :x-gap="24">
          <n-gi>
            <n-form-item label="个人分析">
              <n-select
                v-model:value="form.personalAnalysis"
                :options="fieldsList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="fieldName"
                value-field="fieldId"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="部门分析">
              <n-select
                v-model:value="form.deptAnalysis"
                :options="fieldsList"
                placeholder="请选择"
                clearable
                style="width: 200px"
                label-field="fieldName"
                value-field="fieldId"
              />
            </n-form-item>
          </n-gi>
        </n-grid>

        <!-- 明细数据 -->
        <n-form-item label="明细数据">
          <n-select
            v-model:value="form.detailedDataFields"
            :options="fieldsList"
            placeholder="请选择"
            multiple
            clearable
            style="width: 300px"
            label-field="fieldName"
            value-field="fieldId"
          />
        </n-form-item>

        <!-- 导出明细 -->
        <n-form-item label="导出明细">
          <n-select
            v-model:value="form.exportDetailedData"
            :options="fieldsList"
            placeholder="请选择"
            multiple
            clearable
            style="width: 300px"
            label-field="fieldName"
            value-field="fieldId"
          />
        </n-form-item>

        <!-- 关联流程 -->
        <n-form-item label="关联流程">
          <n-select
            v-model:value="form.relatedProcess"
            :options="flowSelect"
            placeholder="选择业务"
            filterable
            clearable
            style="width: 300px"
            label-field="name"
            value-field="id"
          />
        </n-form-item>

        <!-- 开关选项 -->
        <n-grid :cols="3" :x-gap="24">
          <n-gi>
            <n-form-item label="人员效率分析">
              <n-switch v-model:value="userEfficiencyAnalysisChecked" />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="办件效率">
              <n-switch v-model:value="documentsAnalysisChecked" />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="单位分析">
              <n-switch v-model:value="composeUnitChecked" />
            </n-form-item>
          </n-gi>
        </n-grid>

        <n-grid :cols="2" :x-gap="24">
          <n-gi>
            <n-form-item label="选择部门">
              <n-input :value="form.deptName" placeholder="选择部门" readonly @click="changeDept(0)" />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="导出人员">
              <n-input :value="form.exportUserName" placeholder="请选择" readonly @click="changeUser(0)" />
            </n-form-item>
          </n-gi>
        </n-grid>

        <!-- 提示文字 -->
        <n-grid :cols="2" :x-gap="24">
          <n-gi>
            <n-form-item label="第一字段提示">
              <n-input v-model:value="form.firstPrompt" placeholder="第一字段提示" clearable style="width: 200px" />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="预警字段提示">
              <n-input v-model:value="form.warningPrompt" placeholder="预警字段提示" clearable style="width: 200px" />
            </n-form-item>
          </n-gi>
        </n-grid>

        <n-form-item label="关联指标提示">
          <n-input v-model:value="form.relatedPrompt" placeholder="关联指标提示" clearable style="width: 200px" />
        </n-form-item>

        <n-grid :cols="3" :x-gap="24">
          <n-gi>
            <n-form-item label="个人分析提示">
              <n-input v-model:value="form.personPrompt" placeholder="个人分析提示" clearable style="width: 200px" />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="单位分析提示">
              <n-input v-model:value="form.unitPrompt" placeholder="单位分析提示" clearable style="width: 200px" />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="趋势提示">
              <n-input v-model:value="form.trendPrompt" placeholder="趋势提示" clearable style="width: 200px" />
            </n-form-item>
          </n-gi>
        </n-grid>

        <n-form-item label="办件提示">
          <n-input v-model:value="form.documentsPrompt" placeholder="办件提示" clearable style="width: 200px" />
        </n-form-item>

        <!-- 菜单目录 -->
        <n-grid :cols="2" :x-gap="24">
          <n-gi>
            <n-form-item label="菜单目录">
              <n-select
                v-model:value="form.menuTypeId"
                :options="menuTypeList"
                placeholder="请选择菜单目录"
                clearable
                filterable
                style="width: 200px"
                label-field="name"
                value-field="id"
                @update:value="(val) => getMenu(val, true)"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="菜单">
              <n-tree-select
                v-model:value="form.menuId"
                :options="menuList"
                placeholder="请选择菜单"
                clearable
                show-path
                style="width: 200px"
              />
            </n-form-item>
          </n-gi>
        </n-grid>
      </template>

      <!-- 展开/收起 -->
      <n-form-item v-if="showFlag">
        <n-button text type="primary" @click="showMore = !showMore">
          {{ showMore ? '收起' : '更多' }}
        </n-button>
      </n-form-item>

      <!-- 指标介绍 -->
      <n-form-item label="指标介绍">
        <tinymce-editor ref="editor" v-model="form.introduce" />
      </n-form-item>
    </n-form>

    <!-- 图片预览 -->
    <n-modal v-model:show="previewVisible" preset="card" title="图片预览" :style="{ width: '800px' }" :bordered="false">
      <img :src="previewImage" alt="preview" style="width: 100%" />
    </n-modal>

    <!-- 用户选择器 -->
    <user-selector ref="userSelectorModel" :limit="limit" @ok="userSelectorFun" />
    <!-- 部门选择器 -->
    <dept-selector ref="deptSelector" :limit="limit" @ok="setSelectDept" />

    <!-- 亮灯预警 -->
    <light-up ref="lightUp" :show-visible="showVisible" :light-up-list="lightWarningSetting" @close="closeLight" :show-form="false" />
  </n-modal>
</template>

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
import { ref, reactive, watch, nextTick } from 'vue';
import { useMessage } from 'naive-ui';
import {
  NModal,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NIcon,
  NSpace,
  NTag,
  NSwitch,
  NSelect,
  NTreeSelect,
  NGrid,
  NGi,
  NUpload,
  NDivider,
  NPopconfirm,
  useMessage as useNaiveMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
;

import { getToken as getAccessToken } from '@/store/modules/auth/shared';
import {
  getFormDesignList,
  getFormFields,
  saveFormDesignInfo
} from '@/service/api/formDesign/formDesign';

defineOptions({ name: 'CreateTargetNew' });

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
watch(() => form.value.startSwitch, (val) => {
  startSwitchChecked.value = val === '1';
});

watch(startSwitchChecked, (val) => {
  form.value.startSwitch = val ? '1' : '0';
});

watch(() => form.value.switchAll, (val) => {
  switchAllChecked.value = val === 1;
});

watch(switchAllChecked, (val) => {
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
  tags.value = tags.value.filter((tag) => tag !== removedTag);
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
  } else {
    if (selectType.value === '1') {
      form.value.personResponsibleName = '';
      form.value.personResponsible = '';
    } else {
      form.value.exportUserName = '';
      exportUserList.value = [];
    }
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
  } else {
    if (selectType.value === '1') {
      form.value.responsibleDepartment = '';
      form.value.responsibleDepartmentName = '';
    } else {
      form.value.deptName = '';
      selectDeptList.value = [];
    }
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
