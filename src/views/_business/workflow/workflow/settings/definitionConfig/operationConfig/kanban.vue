<template>
  <n-card :bordered="false" :body-style="{ padding: 0 }">
    <n-form style="margin-top: 15px" v-bind="formItemLayout">
      <!-- 查询条件开关 -->
      <span>查询条件：</span>
      <n-switch v-model:value="option" checked-children="全部" unchecked-children="最新" @update:value="switchOnChange" />

      <!-- tab步骤条配置 - 【对齐旧tr: a-form-item label="tab步骤条"】 -->
      <n-form-item label="tab步骤条">
        <n-checkbox :checked="tabFlag" @update:checked="isEnable('tab')" style="margin-right: 10px">是否启用 </n-checkbox>

        <div v-for="(item, index) in stepKbList" :key="index" style="display: inline-block">
          <n-checkbox :checked="item.value" @update:checked="setFunConfig(index, 'tab')" :class="0 == index ? null : 'funConfigItem'" :disabled="index == 0">
          </n-checkbox>
          <template v-if="!item.editable && item.label">
            <span @click="editButton(index, 'tab')" :key="index" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()"> {{ item.label }}</span>
          </template>
          <n-input
            v-else
            ref="inputRef"
            :value="item.label"
            @change="(e: any) => handleEdit(e.target.value, index, 'tab')"
            @keyup.enter="hideEdittable(index, item.label, 'tab')"
            style="width: 80px; margin-left: 8px"
            @blur="hideEdittable(index, item.label, 'tab')"
          />
        </div>
        <n-select clearable style="margin-left: 10px; width: 200px" v-model:value="tabStepStyle" @update:value="changeStyle" placeholder="请选择样式" :options="stepStyleList" />
        <n-checkbox :checked="stepFlag" @update:checked="isEnable('step')" style="margin: 0 10px">是否启用自定义列 </n-checkbox>
        <n-checkbox :checked="showTabFlag" @update:checked="isEnable('showTabFlag')" style="margin: 0 10px">不显示原tab </n-checkbox>
      </n-form-item>

      <!-- 列表步骤条配置 - 【对齐旧tr: a-form-item label="列表步骤条"】 -->
      <n-form-item label="列表步骤条">
        <n-checkbox :checked="listFlag" @update:checked="isEnable('list')" style="margin-right: 10px">是否启用 </n-checkbox>
        <div v-for="(item, idx) in listKbList" :key="idx" style="display: inline-block">
          <n-checkbox :checked="item.value" @update:checked="setFunConfig(idx, 'list')" :class="0 == idx ? null : 'funConfigItem'" :disabled="idx == 0">
          </n-checkbox>
          <template v-if="!item.editable && item.label">
            <span @click="editButton(idx, 'list')" :key="idx" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()"> {{ item.label }}</span>
          </template>
          <n-input
            v-else
            ref="inputRef"
            :value="item.label"
            @change="(e: any) => handleEdit(e.target.value, idx, 'list')"
            @keyup.enter="hideEdittable(idx, item.label, 'list')"
            style="width: 80px; margin-left: 8px"
            :key="idx"
            @blur="hideEdittable(idx, item.label, 'list')"
          />
        </div>
        <n-select
          clearable
          style="width: 200px; margin-left: 10px"
          class="mgr10"
          v-model:value="listStepStyle"
          @update:value="changeStyle"
          placeholder="请选择样式"
          :options="listStyleList"
        />
        <n-select clearable style="width: 200px" v-model:value="badgeStyle" @update:value="changeStyle" placeholder="请选择角标样式" class="mgr10" :options="badgeList" />
        <n-select style="width: 200px" v-model:value="listPosition" @update:value="changeStyle" placeholder="显示位置" :options="positionOptions" />
      </n-form-item>

      <!-- 统计字段配置 - 【对齐旧tr: a-form-item label="统计字段"】 -->
      <n-form-item label="统计字段">
        <div style="position: absolute">
          <n-checkbox :checked="statisticsFlag" @update:checked="isEnable('statistics')" style="margin-right: 10px">是否启用 </n-checkbox>
        </div>
        <template v-for="(item, index) in flowkbSet.statistics" :key="index">
          <div class="stsatis">
            <n-select clearable style="width: 200px" v-model:value="item.dataSource" placeholder="请选择数据来源" @update:value="changeData" class="mgr10" :options="dataSourceOptions" />
            
            <!-- 表单字段数据来源 -->
            <template v-if="item.dataSource == 'form'">
              <n-select
                placeholder="选择业务步骤"
                style="width: 200px"
                v-model:value="item.stepId"
                :options="stepOptions"
                @update:value="(val: any) => changeUserStep(val, index)"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '180px', overflow: 'auto' }"
                class="mgr10"
              />
              的
              <n-select
                placeholder="选择表单"
                style="width: 180px"
                v-model:value="item.formId"
                :options="item.formList"
                clearable
                filterable
                @update:value="(val: string) => onChangeForm(val, index)"
                :filter="filterOption"
                :style="{ minWidth: '180px', overflow: 'auto' }"
                class="mgr10"
              />
              的
              <n-select
                placeholder="选择组件"
                style="width: 180px"
                v-model:value="item.formFieldId"
                :options="item.formFieldList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '180px', overflow: 'auto' }"
                class="mgr10"
                @update:value="onFieldChange"
              />
              <n-select
                placeholder="统计周期"
                style="width: 120px"
                v-model:value="item.cycle"
                :options="cycleList"
                @update:value="changeCycle"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
              />
              <n-select
                placeholder="统计范围"
                style="width: 120px"
                v-model:value="item.range"
                :options="rangeList"
                @update:value="changeCycle"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
              />
              <!-- 指定人 -->
              <n-input
                placeholder="请选择指定人"
                @click="setAssignUser(index)"
                v-model:value="item.assignUserName"
                style="width: 300px; margin-left: 10px"
                v-if="item.range == 'appointUser'"
                readonly
                class="mgr10"
              />
              <!-- 指定部门 -->
              <n-input
                placeholder="请选择指定部门"
                @click="setAssignDept(index)"
                v-model:value="item.assignDeptName"
                readonly
                style="width: 300px; margin-left: 10px"
                class="mgr10"
                v-if="item.range == 'appointDept'"
              />
              <!-- 指定角色 -->
              <n-input
                placeholder="请选择指定角色"
                readonly
                @click="setAssignRole(index)"
                v-model:value="item.assignRoleName"
                style="width: 300px; margin-left: 10px"
                v-if="item.range == 'appointRole'"
                class="mgr10"
              />
              <n-select
                placeholder="统计类型"
                style="width: 120px"
                v-model:value="item.statisticsType"
                @update:value="changeCycle"
                :options="statisticsTypeList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
              />
            </template>

            <!-- SQL数据来源 -->
            <template v-if="item.dataSource == 'sql'">
              <n-text tag="a" style="color: #1890ff; cursor: pointer;" @click="showConfigModal(index)">设置连接：</n-text>
              <n-input
                readonly
                :value="item.databaseConnectionConfig?.database || ''"
                placeholder="点击设置"
                style="width: 200px"
                @click="showConfigModal(index)"
                class="mgr10"
              />
              <n-input v-model:value="item.sql" placeholder="输入sql语句" style="width: 500px" class="mgr10" />
              <database-connection-config
                @confirm="confirm"
                :visible="item.showConnectConfigModal"
                :data="item.databaseConnectionConfig"
                @cancel="cancelConfigModal(index)"
              />
            </template>

            <!-- 接口数据来源 -->
            <template v-if="item.dataSource == 'Interface'">
              <n-input v-model:value="item.Interface" placeholder="输入接口" style="width: 500px" class="mgr10" />
            </template>

            <!-- 固定值数据来源 -->
            <template v-if="item.dataSource == 'fixed'">
              <n-input v-model:value="item.fixed" placeholder="输入固定值" style="width: 500px" class="mgr10" />
            </template>

            <!-- 计量单位配置 -->
            <n-input v-model:value="item.company" placeholder="计量单位" style="width: 100px" class="mgr10" />
            <n-input v-model:value="item.companySize" placeholder="字号" style="width: 80px" class="mgr10" />
            <div class="picker mgr10">
              <n-color-picker v-model:value="item.companyColor" :show-alpha="true" :swatches="predefineColorsclone"></n-color-picker>
            </div>

            <!-- 自定义名称配置 -->
            <n-input v-model:value="item.name" placeholder="自定义名称" style="width: 120px" class="mgr10" />
            <n-input v-model:value="item.nameSize" placeholder="字号" style="width: 80px" class="mgr10" />
            <n-input v-model:value="item.cardHeight" placeholder="自定义最小高度" style="width: 120px" class="mgr10" />
            <div class="picker mgr10">
              <n-color-picker v-model:value="item.nameColor" :show-alpha="true" :swatches="predefineColorsclone"></n-color-picker>
            </div>

            <!-- 背景图和样式配置 -->
            <div>
              <span style="padding-left: 10px">背景图：</span>
              <div class="uploadImg">
                <UploadControl
                  style="position: relative; left: 4px; top: 20px"
                  ref="UploadControlRef"
                  v-model="item.backgroundfileList"
                  :handleChangeDone="handleChange(item, 'backgroundImg')"
                  :handleChangeRemoved="handleChange(item, 'backgroundImg')"
                  :limit="1"
                ></UploadControl>
              </div>

              <div class="btnblock">
                <span style="margin-left: 10px">背景颜色:</span>
                <div class="picker mgr10">
                  <n-color-picker v-model:value="item.backgroundColor" :show-alpha="true" :swatches="predefineColorsclone"></n-color-picker>
                </div>
              </div>
              <n-input-number v-model:value="item.backgroundWidth" placeholder="背景宽度" style="width: 100px" class="mgr10" />

              <n-select
                placeholder="设置分段参数"
                style="width: 140px"
                v-model:value="item.subsection"
                :options="subsectionList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
              />
              <span>上传图标：</span>
              <div class="uploadImg">
                <UploadControl
                  style="position: relative; left: 4px; top: 20px"
                  ref="UploadControlRef"
                  v-model="item.iconList"
                  :handleChangeDone="handleChange(item, 'icon')"
                  :handleChangeRemoved="handleChange(item, 'icon')"
                  :limit="1"
                ></UploadControl>
              </div>
              <n-input v-model:value="item.iconHeight" placeholder="图标高度" style="width: 100px; margin-right: 10px; margin-left: 10px" />
              <n-input v-model:value="item.iconWidth" placeholder="图标宽度" style="width: 100px; margin-right: 10px" />
              <n-select
                placeholder="设置样式"
                style="width: 120px"
                v-model:value="item.style"
                :options="styleList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
              />
              <n-select
                placeholder="组合（默认不选）"
                style="width: 160px"
                v-model:value="item.combination"
                :options="combinationList"
                clearable
                filterable
                :filter="filterOption"
                @update:value="changeCombination"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
              />
              <n-select
                placeholder="配套图表"
                style="width: 160px"
                v-model:value="item.chart"
                :options="chartList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '160px', overflow: 'auto' }"
                class="mgr10"
              />
              <n-select
                placeholder="趋势情况"
                style="width: 120px"
                v-model:value="item.trend"
                :options="trendList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
              />
              <div class="btnblock">
                <span>报表颜色:</span>
                <div class="picker mgr10">
                  <n-color-picker v-model:value="item.chartColor" :show-alpha="true" :swatches="predefineColorsclone"></n-color-picker>
                </div>
              </div>
              <n-input v-model:value="item.tips" placeholder="提示内容" style="width: 120px; margin-right: 10px" />
              <n-checkbox :checked="item.lightUpOpen" style="margin-right: 10px" @update:checked="setLightUp(index)"> </n-checkbox>
              <n-text tag="a" style="color: #1890ff; cursor: pointer;" @click="showLightUp(item, index)">亮灯预警设置</n-text>

              <n-text tag="a" style="color: #1890ff; cursor: pointer;" @click="showPermissions(item, index)">权限设置</n-text>
              <n-icon :component="AddOutline" style="margin-left: 5px; cursor: pointer;" @click="copyKanban(index)" aria-hidden="true" />
              <n-icon
                :component="RemoveOutline"
                style="margin-left: 5px; cursor: pointer; color: red"
                v-if="flowkbSet.statistics.length > 1" aria-hidden="true"
                @click="deleteKanban(index)"
              />
            </div>
          </div>
        </template>
      </n-form-item>
    </n-form>

    <!-- 权限设置组件 -->
    <AuthoritySet
      ref="AuthoritySetRef"
      v-model:visible="authorityShowFlag"
      :authorityObj="formData"
      @close="close"
    />

    <!-- 亮灯预警设置组件 -->
    <lightUp
      ref="lightUpRef"
      :show-visible="showVisible"
      :light-up-list="lightUpList"
      @close="closeLight"
    />

    <!-- 用户选择器 -->
    <UserSelector
      ref="userSelectorModelRef"
      :multiple="true"
      @confirm="userSelectorFun"
      v-bind="$attrs"
    />

    <!-- 部门选择器 -->
    <DepartmentSelector
      ref="deptSelectorRef"
      :multiple="true"
      @confirm="setSelectDept"
      v-bind="$attrs"
    />

    <!-- 角色选择器 -->
    <RoleSelector
      ref="roleSelectorRef"
      :multiple="true"
      @confirm="selectRole"
      v-bind="$attrs"
    />
  </n-card>
</template>

<script setup lang="ts">
import { onMounted, watch, ref, reactive, computed } from 'vue';
import { useMessage } from 'naive-ui';
import { NCard, NForm, NFormItem, NSwitch, NCheckbox, NInput, NSelect, NInputNumber, NIcon, NColorPicker, NText } from 'naive-ui';
;
import UploadControl from '../components/UploadControl.vue';
import AuthoritySet from '../components/AuthoritySet.vue';
import lightUp from './lightUp.vue';
import RoleSelector from '@/views/design/components/RoleSelector/index.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DepartmentSelector from '@/views/design/components/DepartmentSelector/index.vue';
import DatabaseConnectionConfig from '../components/DatabaseConnectionConfig.vue';

const message = useMessage();

defineOptions({
  name: 'Kanban',
  inheritAttrs: false
});

// Props
const props = defineProps<{
  stepList?: any[];
  allFlowNodeData?: Record<string, any>;
  flowkbSet?: Record<string, any>;
}>();

// Emit
const emit = defineEmits<{
  (e: 'update:flowkbSet', value: Record<string, any>): void;
}>();

/**
 * 【关键修复】把 props.stepList（StepInfo[] 结构 {key, label}）转换为 NSelect 期望的 {label, value} 格式。
 * 之前直接 :options="stepList" 会让下拉打开后看不到任何选项，与 Bug 56 同根因。
 */
const stepOptions = computed(() => {
  const raw = props.stepList || [];
  return raw.map((s: any) => ({
    label: s.label || s.stepName || s.name || s.key || s.stepId || s.id,
    value: s.key || s.stepId || s.id || s.value
  }));
});

// 内部状态 - 必须先声明所有变量
const stepList = ref<any[]>([]);
const allFlowNodeData = ref<Record<string, any>>({});
const flowkbSet = ref<Record<string, any>>({});

// 状态变量 - 【必须放在watch之前】
const tabFlag = ref(false);
const stepFlag = ref(false);
const showTabFlag = ref(false);
const tabStepIdList = ref<any[]>([]);
const tabStepStyle = ref('1');
const listFlag = ref(false);
const listStepIdList = ref<any[]>([]);
const listStepStyle = ref('1');
const badgeStyle = ref('1');
const listPosition = ref('top');
const statisticsFlag = ref(false);
const authorityShowFlag = ref(false);
const showVisible = ref(false);
const option = ref(true);
const lightUpList = ref<any[]>([]);
const formData = ref<Record<string, any>>({});
const selectIndex = ref(0);
const userLimitNum = ref(0);
const deptLimitNum = ref(0);
const stepKbList = ref<any[]>([]);
const listKbList = ref<any[]>([]);

// 监听 props 变化
watch(
  () => props.flowkbSet,
  (val) => {
    if (val) {
      flowkbSet.value = val;
      tabFlag.value = val['tabStep']?.tabFlag || false;
      stepFlag.value = val['tabStep']?.stepFlag || false;
      showTabFlag.value = val['tabStep']?.showTabFlag || false;
      listFlag.value = val['listStep']?.listFlag || false;
      statisticsFlag.value = val['statisticsFlag'] || false;
      tabStepIdList.value = val['tabStep']?.tabStepIdList || [];
      listStepIdList.value = val['listStep']?.listStepIdList || [];
      option.value = val['option'] ?? true;
    }
  },
  { immediate: true, deep: true }
);

watch(
  () => props.stepList,
  (val) => {
    if (val) {
      stepList.value = val;
    }
  },
  { immediate: true, deep: true }
);

watch(
  () => props.allFlowNodeData,
  (val) => {
    if (val) {
      allFlowNodeData.value = val;
    }
  },
  { immediate: true, deep: true }
);

// 同步数据到父组件
function syncToParent() {
  emit('update:flowkbSet', flowkbSet.value);
}

// 表单布局
const formItemLayout = reactive({
  labelCol: { span: 1 },
  wrapperCol: { span: 23 },
});

// 样式选项列表
const stepStyleList = [
  { value: '1', label: '默认步骤条' },
  { value: '2', label: '迷你步骤条' },
];

const listStyleList = [
  { value: '1', label: '默认步骤条' },
  { value: '2', label: '卡片步骤条' },
];

const badgeList = [
  { value: '1', label: '默认' },
  { value: '2', label: '圆形' },
];

const positionOptions = [
  { label: '上', value: 'top' },
  { label: '左', value: 'left' },
];

const dataSourceOptions = [
  { label: '表单字段', value: 'form' },
  { label: 'sql值', value: 'sql' },
  { label: '接口值', value: 'Interface' },
  { label: '固定值', value: 'fixed' },
];

const cycleList = [
  { key: 'all', label: '全部' },
  { key: 'year', label: '本年' },
  { key: 'season', label: '本季' },
  { key: 'month', label: '本月' },
  { key: 'week', label: '本周' },
  { key: 'twoYear', label: '近2年' },
  { key: 'threeYear', label: '近3年' },
  { key: 'fourYear', label: '近4年' },
  { key: 'fiveYear', label: '近5年' },
];

const rangeList = [
  { key: 'all', label: '全部' },
  { key: 'user', label: '本人' },
  { key: 'dept', label: '本部门' },
  { key: 'company', label: '本公司' },
  { key: 'appointUser', label: '指定人' },
  { key: 'appointDept', label: '指定部门' },
  { key: 'appointRole', label: '指定角色' },
];

const statisticsTypeList = [
  { key: 'Sum', label: '求和' },
  { key: 'maximum', label: '最大' },
  { key: 'minimum', label: '最小' },
  { key: 'average', label: '平均' },
  { key: 'newest', label: '最新' },
];

const subsectionList = [
  { key: 'left', label: '左边' },
  { key: 'center', label: '中间' },
  { key: 'right', label: '右边' },
];

const predefineColorsclone = [
  '#ff4500',
  '#ff8c00',
  '#ffd700',
  '#90ee90',
  '#1e90ff',
  '#c71585',
  'rgba(255,69,0,0.68)',
  'rgb(255,120,0)',
  '#e5c100',
  'rgba(120,180,100,0.5)',
  '#008b8b',
  'rgba(80,130,220,0.73)',
  '#c7158577',
];

const sheetIdx = ref(0);
const styleList = [
  { key: '1', label: '样式1' },
  { key: '2', label: '样式2' },
];

const combinationList = [
  { key: '1', label: '1' },
  { key: '2', label: '2' },
  { key: '3', label: '3' },
  { key: '4', label: '4' },
  { key: '5', label: '5' },
  { key: '6', label: '6' },
  { key: '7', label: '7' },
];

const chartList = [
  { key: '1', label: '横向进度' },
  { key: 'radar', label: '雷达' },
  { key: 'line', label: '折线图' },
  { key: 'pie', label: '饼图' },
  { key: 'category', label: '基础柱状图' },
  { key: '9', label: '堆叠柱状图' },
  { key: '10', label: '动态数据' },
  { key: '11', label: '折柱混合' },
  { key: 'pieHuan', label: '圆角环形图' },
  { key: 'gauge', label: '仪表盘' },
];

const trendList = [
  { key: '1', label: '同比' },
  { key: '2', label: '环比' },
  { key: '3', label: '变化趋势' },
];

// Refs
const inputRef = ref<any>(null);
const AuthoritySetRef = ref<any>(null);
const lightUpRef = ref<any>(null);
const userSelectorModelRef = ref<any>(null);
const deptSelectorRef = ref<any>(null);
const roleSelectorRef = ref<any>(null);
const UploadControlRef = ref<any>(null);

onMounted(() => {
  initFromProps();
  init();
  // 对齐旧tr: 初始化statistics数组（当启用统计字段但数组为空时添加默认项）
  if (statisticsFlag.value && (!flowkbSet.value.statistics || flowkbSet.value.statistics.length === 0)) {
    copyKanban();
  }
});

function initFromProps() {
  if (props.flowkbSet) {
    flowkbSet.value = props.flowkbSet;
    tabFlag.value = props.flowkbSet['tabStep']?.tabFlag || false;
    stepFlag.value = props.flowkbSet['tabStep']?.stepFlag || false;
    showTabFlag.value = props.flowkbSet['tabStep']?.showTabFlag || false;
    listFlag.value = props.flowkbSet['listStep']?.listFlag || false;
    tabStepStyle.value = props.flowkbSet['tabStep']?.tabStepStyle || '1';
    listStepStyle.value = props.flowkbSet['listStep']?.listStepStyle || '1';
    badgeStyle.value = props.flowkbSet['listStep']?.badgeStyle || '1';
    listPosition.value = props.flowkbSet['listStep']?.listPosition || 'top';
    statisticsFlag.value = props.flowkbSet['statisticsFlag'] || false;
    tabStepIdList.value = props.flowkbSet['tabStep']?.tabStepIdList || [];
    listStepIdList.value = props.flowkbSet['listStep']?.listStepIdList || [];
    option.value = props.flowkbSet['option'] ?? true;
    
    // 对齐旧tr: 确保statistics数组存在
    if (!flowkbSet.value.statistics) {
      flowkbSet.value.statistics = [];
    }
  } else {
    // 对齐旧tr: 如果props.flowkbSet为空，初始化默认值
    flowkbSet.value = {
      option: true,
      tabStep: {
        tabFlag: false,
        stepFlag: false,
        showTabFlag: false,
        tabStepStyle: '1',
        tabStepIdList: []
      },
      listStep: {
        listFlag: false,
        listStepStyle: '1',
        badgeStyle: '1',
        listPosition: 'top',
        listStepIdList: []
      },
      statisticsFlag: false,
      statistics: []
    };
  }

  if (props.stepList) {
    stepKbList.value = JSON.parse(JSON.stringify(props.stepList));
    stepKbList.value.unshift({ key: 'null', label: '全部', sort: 1 });
    stepKbList.value.push({ key: 'finish', label: '已完成' });
    listKbList.value = JSON.parse(JSON.stringify(props.stepList));
    listKbList.value.unshift({ key: 'null', label: '全部', sort: 1 });
    listKbList.value.push({ key: 'finish', label: '已完成' });
  }
}

function init() {
  if (tabStepIdList.value.length <= 0) {
    tabStepIdList.value.push({ editable: false, key: 'null', label: '全部', value: true, sort: 1 });
  }

  if (listStepIdList.value.length <= 0) {
    listStepIdList.value.push({ editable: false, key: 'null', label: '全部', value: true, sort: 1 });
  }
  
  for (var i in stepKbList.value) {
    stepKbList.value[i].value = false;
    for (var j in tabStepIdList.value) {
      if (stepKbList.value[i].key == tabStepIdList.value[j].key) {
        stepKbList.value[i] = tabStepIdList.value[j];
        stepKbList.value[i].sort = Number(i) + 2;
      }
    }
  }
  
  for (var i in listKbList.value) {
    listKbList.value[i].value = false;
    for (var j in listStepIdList.value) {
      if (listKbList.value[i].key == listStepIdList.value[j].key) {
        listKbList.value[i] = listStepIdList.value[j];
        listKbList.value[i].sort = Number(i) + 2;
      }
    }
  }
}

function showConfigModal(idx: number) {
  sheetIdx.value = idx;
  if (!flowkbSet.value.statistics[idx]) {
    flowkbSet.value.statistics[idx] = {};
  }
  flowkbSet.value.statistics[idx].showConnectConfigModal = true;
}

function cancelConfigModal(idx: number) {
  if (flowkbSet.value.statistics[idx]) {
    flowkbSet.value.statistics[idx].showConnectConfigModal = false;
  }
}

function confirm(data: any) {
  flowkbSet.value.statistics[sheetIdx.value].databaseConnectionConfig = data;
  flowkbSet.value.statistics[sheetIdx.value].showConnectConfigModal = false;
  syncToParent();
}

function submit() {
  console.log(flowkbSet.value, 'flowkbSet');
}

function changeStyle() {
  flowkbSet.value['tabStep']['tabStepStyle'] = tabStepStyle.value;
  flowkbSet.value['listStep']['listStepStyle'] = listStepStyle.value;
  flowkbSet.value['listStep']['badgeStyle'] = badgeStyle.value;
  flowkbSet.value['listStep']['listPosition'] = listPosition.value;
  syncToParent();
}

function switchOnChange() {
  flowkbSet.value['option'] = option.value;
  syncToParent();
}

function filterOption(input: string, option: any) {
  return (option.label as string).toLowerCase().indexOf(input.toLowerCase()) >= 0;
}

function copyKanban() {
  var obj = {
    dataSource: 'form',
    stepId: undefined,
    formId: undefined,
    formFieldId: undefined,
    formList: [],
    formFieldList: [],
    range: undefined,
    statisticsType: undefined,
    cycle: undefined,
    showConnectConfigModal: false,
    databaseConnectionConfig: {},
    sql: '',
    Interface: '',
    fixed: '',
    company: '',
    companySize: '',
    companyColor: '',
    name: '',
    nameSize: '',
    cardHeight: '',
    nameColor: '',
    backgroundfileList: [],
    backgroundImg: '',
    backgroundColor: '',
    backgroundWidth: '',
    subsection: undefined,
    iconList: [],
    icon: '',
    iconHeight: '',
    iconWidth: '',
    style: '1',
    combination: undefined,
    chart: undefined,
    chartColor: '',
    trend: undefined,
    tips: '',
    userList: [],
    deptList: [],
    roleList: [],
    lightUpOpen: false,
    lightUpList: [
      {
        compareType: undefined,
        dataSource: 'sql',
        stepId: undefined,
        formId: undefined,
        formFieldId: undefined,
        statisticsType: undefined,
        stepList: [],
        stepSet: {},
        formList: [],
        fieldList: [],
        showConnectConfigModal: false,
        databaseConnectionConfig: {},
        sql: '',
        Interface: '',
        fixed: '',
        color: '',
        stepListTwo: [],
        stepSetTwo: {},
        formListTwo: [],
        fieldListTwo: [],
        showConnectConfigModalTwo: false,
        databaseConnectionConfigTwo: {},
        sqlTwo: '',
        InterfaceTwo: '',
        fixedTwo: '',
      },
    ],
  };
  flowkbSet.value.statistics.push(JSON.parse(JSON.stringify(obj)));
  syncToParent();
}

function deleteKanban(idx: number) {
  flowkbSet.value.statistics.splice(idx, 1);
  syncToParent();
}

function isEnable(type: string) {
  if (type == 'tab') {
    tabFlag.value = !tabFlag.value;
    flowkbSet.value['tabStep']['tabFlag'] = tabFlag.value;
  } else if (type == 'list') {
    listFlag.value = !listFlag.value;
    flowkbSet.value['listStep']['listFlag'] = listFlag.value;
  } else if (type == 'step') {
    stepFlag.value = !stepFlag.value;
    flowkbSet.value['tabStep']['stepFlag'] = stepFlag.value;
  } else if (type == 'showTabFlag') {
    showTabFlag.value = !showTabFlag.value;
    flowkbSet.value['tabStep']['showTabFlag'] = showTabFlag.value;
  } else {
    statisticsFlag.value = !statisticsFlag.value;
    flowkbSet.value['statisticsFlag'] = statisticsFlag.value;
  }
  syncToParent();
}

function handleChangeStep(type: string, value: any) {
  if (type == 'tab') {
    flowkbSet.value['tabStep']['tabStepIdList'] = tabStepIdList.value;
  } else if (type == 'list') {
    flowkbSet.value['listStep']['listStepIdList'] = listStepIdList.value;
  }
  syncToParent();
}

/**
 * 字段层 NSelect 占位函数
 * - 字段列表已由 onChangeForm 填好
 * - v-model 已自动写 item.formFieldId
 */
function onFieldChange() {
  // 占位：选字段本身不触发额外数据加载
}

function onChangeForm(formKey: string, index: number) {
  const stat = flowkbSet.value.statistics[index];
  if (!stat) return;
  stat.formFieldId = '';
  stat.formFieldList = [];
  if (!formKey) { syncToParent(); return; }
  const flowNodeData = allFlowNodeData.value[stat.stepId];
  if (!flowNodeData) { syncToParent(); return; }
  const formArr: any[] = flowNodeData?.form?.formList || [];
  const target = formArr.find(f => (f.formId + '.' + f.formVersion) === formKey || String(f.formId) === String(formKey));
  if (!target) { syncToParent(); return; }
  stat.formFieldList = (target.fields || []).map((fd: any) => ({ label: fd.fieldName, key: fd.fieldId }));
  if (stat.formFieldList.length > 0) stat.formFieldId = stat.formFieldList[0].key;
  syncToParent();
}

function changeData() {
  // Vue 3 响应式自动更新
}

function changeForm() {
  // Vue 3 响应式自动更新
}

function changeCycle() {
  // Vue 3 响应式自动更新
}

function changeUserStep(stepId: string, index: number) {
  const stat = flowkbSet.value.statistics[index];
  stat.formId = '';
  stat.formFieldId = '';
  stat.formList = [];
  stat.formFieldList = [];

  const flowNodeData = allFlowNodeData.value[stepId];
  if (!flowNodeData) { syncToParent(); return; }

  const formArr: any[] = flowNodeData?.form?.formList || [];
  if (!Array.isArray(formArr) || formArr.length === 0) { syncToParent(); return; }

  // 所有有效表单都进下拉
  const validArr = formArr.filter(f => f && f.formId);
  stat.formList = validArr.map(f => ({
    label: f.formName || (f.formId + '#' + f.formVersion),
    key: (f.formId + '.' + f.formVersion)
  }));

  // 默认表单：先 defaultForm=true，再退回第一个
  const def = validArr.find(f => f.defaultForm) || validArr[0];
  if (def) {
    stat.formId = def.formId + '.' + def.formVersion;
    stat.formFieldList = (def.fields || []).map((fd: any) => ({ label: fd.fieldName, key: fd.fieldId }));
    if (stat.formFieldList.length > 0) stat.formFieldId = stat.formFieldList[0].key;
  }
  syncToParent();
}

function handleChange(listObj: any, key: string) {
  function fun(fileList: any[]) {
    listObj[key] = updateImg(fileList);
  }
  return fun;
}

function updateImg(fileList: any[], imgText?: string) {
  let arr: string[] = [];
  fileList.forEach(function (file: any, index: number) {
    let url = file.url || file.response?.data?.url;
    arr.push(url);
  });
  return arr.join(',');
}

function showPermissions(item: any, index: number) {
  formData.value = item;
  selectIndex.value = index;
  authorityShowFlag.value = true;
}

function close(data: any) {
  let userList = data[0] || [];
  let deptList = data[1] || [];
  let roleList = data[2] || [];
  flowkbSet.value.statistics[selectIndex.value].userList = userList;
  flowkbSet.value.statistics[selectIndex.value].deptList = deptList;
  flowkbSet.value.statistics[selectIndex.value].roleList = roleList;
  authorityShowFlag.value = false;
  syncToParent();
}

function showLightUp(item: any, index: number) {
  lightUpList.value = item.lightUpList || [];
  selectIndex.value = index;
  showVisible.value = true;
}

function closeLight(data: any) {
  flowkbSet.value.statistics[selectIndex.value].lightUpList = data || [];
  showVisible.value = false;
  syncToParent();
}

function setLightUp(index: number) {
  flowkbSet.value.statistics[index].lightUpOpen = !flowkbSet.value.statistics[index].lightUpOpen;
  syncToParent();
}

function setAssignUser(index: number) {
  selectIndex.value = index;
  userLimitNum.value = 0;
  const currentData = flowkbSet.value.statistics[index];
  const selectedUsers = currentData.assignUserList?.length
    ? currentData.assignUserList.map((u: any) => ({ id: u.id, name: u.name }))
    : [];
  userSelectorModelRef.value?.show(selectedUsers);
}

function setAssignDept(index: number) {
  selectIndex.value = index;
  deptLimitNum.value = 0;
  const currentData = flowkbSet.value.statistics[index];
  const selectedDept = currentData.assignDeptList?.length
    ? currentData.assignDeptList.map((d: any) => ({ key: d.key || d.id, title: d.title || d.name }))
    : [];
  deptSelectorRef.value?.show(selectedDept);
}

function setAssignRole(index: number) {
  selectIndex.value = index;
  const currentData = flowkbSet.value.statistics[index];
  const selectedRoles = currentData.assignRoleList?.length
    ? currentData.assignRoleList.map((r: any) => ({ id: r.id, roleName: r.roleName || r.name }))
    : [];
  roleSelectorRef.value?.show(selectedRoles);
}

function userSelectorFun(data: any) {
  let userArr: any[] = [];
  var userName = '';

  if (Array.isArray(data)) {
    for (var i in data) {
      if (userName.length > 0) {
        userName += '、';
      }
      userName += data[i].name;
      userArr.push({
        id: data[i].id,
        name: data[i].name,
        loginname: data[i].loginName || data[i].loginame,
        photo: data[i].photo,
      });
    }
  }
  flowkbSet.value.statistics[selectIndex.value].assignUserName = userName;
  flowkbSet.value.statistics[selectIndex.value]['assignUserList'] = userArr;
  syncToParent();
}

function setSelectDept(data: any) {
  var titles = '';
  if (Array.isArray(data)) {
    for (var i in data) {
      if (titles.length > 0) {
        titles += '、';
      }
      titles += data[i].title || data[i].name;
    }
    flowkbSet.value.statistics[selectIndex.value].assignDeptName = titles;
    flowkbSet.value.statistics[selectIndex.value]['assignDeptList'] = data;
  }
  syncToParent();
}

function selectRole(data: any) {
  let title: string[] = [];
  if (Array.isArray(data)) {
    data.forEach((item: any) => {
      title.push(item.roleName || item.name);
    });
    flowkbSet.value.statistics[selectIndex.value].assignRoleName = title.join(',');
    flowkbSet.value.statistics[selectIndex.value]['assignRoleList'] = data;
  }
  syncToParent();
}

function changeCombination(e: any) {
  console.log(e);
}

function setFunConfig(index: number, type: string) {
  if (type == 'tab') {
    stepKbList.value[index]['value'] = !stepKbList.value[index]['value'];
    var obj = JSON.parse(JSON.stringify(stepKbList.value[index]));
  } else if (type == 'list') {
    listKbList.value[index]['value'] = !listKbList.value[index]['value'];
    var obj = JSON.parse(JSON.stringify(listKbList.value[index]));
  }
  updateStepFunConfig(obj, type);
  syncToParent();
}

function updateStepFunConfig(obj: any, type: string) {
  if (type == 'tab') {
    var funArr = tabStepIdList.value;
  } else if (type == 'list') {
    var funArr = listStepIdList.value;
  }

  for (let i in funArr) {
    let children = funArr[i];
    if (children.key == obj.key) {
      funArr.splice(i, 1);
    }
  }
  if (obj.value) {
    funArr.push(obj);
  }
  funArr.sort(function (a: any, b: any) {
    return (a.sort || 0) - (b.sort || 0);
  });
  
  // 同步到 flowkbSet
  if (type == 'tab') {
    flowkbSet.value['tabStep']['tabStepIdList'] = tabStepIdList.value;
  } else if (type == 'list') {
    flowkbSet.value['listStep']['listStepIdList'] = listStepIdList.value;
  }
}

function editButton(index: number, type: string) {
  if (type == 'tab') {
    for (var i in stepKbList.value) {
      if (!stepKbList.value[i].label) {
        stepKbList.value[index].editable = true;
      }
      stepKbList.value[i].editable = false;
    }
    stepKbList.value[index].editable = true;
    setTimeout(() => {
      inputRef.value?.[0]?.focus();
    }, 500);
  } else {
    for (var j in listKbList.value) {
      if (!listKbList.value[j].label) {
        listKbList.value[index].editable = true;
      }
      listKbList.value[j].editable = false;
    }
    listKbList.value[index].editable = true;
    setTimeout(() => {
      inputRef.value?.[0]?.focus();
    }, 500);
  }
}

function handleEdit(value: string, index: number, type: string) {
  if (type == 'tab') {
    stepKbList.value[index].label = value;
  } else {
    listKbList.value[index].label = value;
  }
}

function hideEdittable(index: number, label: string, type: string) {
  if (!label) {
    return message.error('内容不能为空');
  }
  if (type == 'tab') {
    stepKbList.value[index].label = label;
    for (var i in stepKbList.value) {
      stepKbList.value[i].editable = false;
    }
    var obj = JSON.parse(JSON.stringify(stepKbList.value[index]));
  } else {
    listKbList.value[index].label = label;
    for (var i in listKbList.value) {
      listKbList.value[i].editable = false;
    }
    var obj = JSON.parse(JSON.stringify(listKbList.value[index]));
  }
  updateStepFunConfig(obj, type);
  syncToParent();
}
</script>

<style lang="less" scoped>
.n-form-item {
  height: auto;
}
.activeClass {
  margin-left: 26px;
  margin-top: 10px;
}
.btnblock {
  position: relative;
  display: inline-block;
  margin-right: 6px;
}
.picker {
  display: inline-block;
  position: relative;
  top: 10px;
}
.uploadImg {
  display: inline-block;
  position: relative;
  top: 12px;
  width: 110px;
}
.stsatis {
  position: relative;
  top: -15px;
  display: inline-block;
  padding: 20px;
  margin: 25px;
  margin-bottom: 0;
  border: 1px solid #ccc;
}
.funConfigItem {
  margin-left: 20px;
}
.mgr10 {
  margin-right: 10px;
}
</style>
