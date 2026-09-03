<template>
  <n-card :bordered="false" :body-style="{ padding: 0 }">
    <n-form style="margin-top: 15px" v-bind="formItemLayout">
      <!-- <n-form-item-gi label=""> -->
      <span>查询条件：</span>
      <n-switch v-model:value="option" checked-children="全部" unchecked-children="最新" @update:value="switchOnChange" />
      <!-- </n-form-item-gi> -->
      <n-form-item-gi label="tab步骤条">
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
      </n-form-item-gi>
      <n-form-item-gi label="列表步骤条">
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
      </n-form-item-gi>
      <n-form-item-gi label="统计字段">
        <div style="position: absolute">
          <n-checkbox :checked="statisticsFlag" @update:checked="isEnable('statistics')" style="margin-right: 10px">是否启用 </n-checkbox>
        </div>
        <template v-for="(item, index) in flowkbSet.statistics" :key="index">
          <div class="stsatis">
            <n-select clearable style="width: 200px" v-model:value="item.dataSource" placeholder="请选择数据来源" @update:value="changeData" class="mgr10" :options="dataSourceOptions" />
            <template v-if="item.dataSource == 'form'">
              <n-select
                placeholder="选择业务步骤"
                style="width: 200px"
                v-model:value="item.stepId"
                :options="stepList"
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
                @update:value="changeForm"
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
              <n-input
                placeholder="请选择指定人"
                @click="setAssignUser(index)"
                v-model:value="item.assignUserName"
                style="width: 300px; margin-left: 10px"
                v-if="item.range == 'appointUser'"
                readonly
                class="mgr10"
              >
              </n-input>
              <n-input
                placeholder="请选择指定部门"
                @click="setAssignDept(index)"
                v-model:value="item.assignDeptName"
                readonly
                style="width: 300px; margin-left: 10px"
                class="mgr10"
                v-if="item.range == 'appointDept'"
              >
              </n-input>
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
            <template v-if="item.dataSource == 'sql'">
              <n-text tag="a" style="color: #1890ff; cursor: pointer;" @click="showConfigModal(index)">设置连接：</n-text>
              <n-input
                readonly
                v-model:value="item.databaseConnectionConfig.database"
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
                ref="connectConfig"
              />
            </template>
            <template v-if="item.dataSource == 'Interface'">
              <n-input v-model:value="item.Interface" placeholder="输入接口" style="width: 500px" class="mgr10" />
            </template>
            <template v-if="item.dataSource == 'fixed'">
              <n-input v-model:value="item.fixed" placeholder="输入固定值" style="width: 500px" class="mgr10" />
            </template>
            <n-input v-model:value="item.company" placeholder="计量单位" style="width: 100px" class="mgr10" />
            <n-input v-model:value="item.companySize" placeholder="字号" style="width: 80px" class="mgr10" />
            <div class="picker mgr10">
              <n-color-picker v-model:value="item.companyColor" :show-alpha="true" :swatches="predefineColorsclone"></n-color-picker>
            </div>
            <n-input v-model:value="item.name" placeholder="自定义名称" style="width: 120px" class="mgr10" />
            <n-input v-model:value="item.nameSize" placeholder="字号" style="width: 80px" class="mgr10" />
            <n-input v-model:value="item.cardHeight" placeholder="自定义最小高度" style="width: 120px" class="mgr10" />
            <div class="picker mgr10">
              <n-color-picker v-model:value="item.nameColor" :show-alpha="true" :swatches="predefineColorsclone"></n-color-picker>
            </div>
            <div>
              <span style="padding-left: 10px">背景图：</span>
              <div class="uploadImg">
                <UploadControl
                  style="position: relative; left: 4px; top: 20px"
                  ref="UploadControl"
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
                  ref="UploadControl"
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
              <NIcon :component="AddOutline" style="margin-left: 5px" @click="copyKanban(index)" aria-hidden="true" />
              <NIcon
                :component="RemoveOutline"
                style="margin-left: 5px"
                :style="{ color: 'red' }"
                v-if="flowkbSet.statistics.length  aria-hidden="true"> 1"
                @click="deleteKanban(index)"
              />
            </div>
          </div>
        </template>
      </n-form-item-gi>
    </n-form>
    <AuthoritySet ref="AuthoritySet" :authorityShowFlag="authorityShowFlag" :authorityObj="formData" @close="close(arguments)" />
    <lightUp ref="lightUp" :showVisible="showVisible" :lightUpList="lightUpList" @close="closeLight" />
    <UserSelector ref="userSelectorModelRef" :limit="userLimitNum" @confirm="userSelectorFun" />
    <DepartmentSelector ref="deptSelectorRef" @confirm="setSelectDept" />
    <RoleSelector ref="roleSelectorRef" @confirm="selectRole"></RoleSelector>
  </n-card>
</template>

<script setup lang="ts">
import { onMounted, watch, ref, reactive, h } from 'vue';
import { useMessage } from 'naive-ui';
import { NCard, NForm, NFormItemGi, NGrid, NGi, NSwitch, NCheckbox, NInput, NSelect, NInputNumber, NIcon, NColorPicker, NText } from 'naive-ui';
;
import DatabaseConnectionConfig from '@/components/DataSelectorModal/components/DatabaseConfigItem/DatabaseConnectionConfig';
import UploadControl from '@/components/tools/UploadControl';
import AuthoritySet from '@/views/businessPortfolio/AuthoritySet';
import lightUp from '../../definitionConfig/operationConfig/lightUp.vue';
import RoleSelector from '../roleSelector.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DepartmentSelector from '@/views/design/components/DepartmentSelector/index.vue';

const message = useMessage();

defineOptions({
  name: 'Kanban',
});

const props = defineProps<{
  stepList?: any[];
  allFlowNodeData?: Record<string, any>;
  flowkbSet?: Record<string, any>;
}>();

const stepList = ref<any[]>([]);
const allFlowNodeData = ref<Record<string, any>>({});
const flowkbSet = ref<Record<string, any>>({});

watch(
  () => props.flowkbSet,
  (val) => {
    if (val) {
      tabFlag.value = val['tabStep']['tabFlag'];
      stepFlag.value = val['tabStep']['stepFlag'];
      showTabFlag.value = val['tabStep']['showTabFlag'];
      listFlag.value = val['listStep']['listFlag'];
      statisticsFlag.value = val['statisticsFlag'];
      tabStepIdList.value = val['tabStep']['tabStepIdList'];
      listStepIdList.value = val['listStep']['listStepIdList'];
      option.value = val['option'];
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

const formItemLayout = reactive({
  labelCol: { span: 1 },
  wrapperCol: { span: 23 },
});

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

const stepStyleList = ref([
  { id: '1', label: '默认步骤条' },
  { id: '2', label: '迷你步骤条' },
]);

const listStyleList = ref([
  { id: '1', label: '默认步骤条' },
  { id: '2', label: '卡片步骤条' },
]);

const badgeList = ref([
  { id: '1', label: '默认' },
  { id: '2', label: '圆形' },
]);

const positionOptions = ref([
  { label: '上', value: 'top' },
  { label: '左', value: 'left' },
]);

const dataSourceOptions = ref([
  { label: '表单字段', value: 'form' },
  { label: 'sql值', value: 'sql' },
  { label: '接口值', value: 'Interface' },
  { label: '固定值', value: 'fixed' },
]);

const cycleList = ref([
  { key: 'all', label: '全部' },
  { key: 'year', label: '本年' },
  { key: 'season', label: '本季' },
  { key: 'month', label: '本月' },
  { key: 'week', label: '本周' },
  { key: 'twoYear', label: '近2年' },
  { key: 'threeYear', label: '近3年' },
  { key: 'fourYear', label: '近4年' },
  { key: 'fiveYear', label: '近5年' },
]);

const rangeList = ref([
  { key: 'all', label: '全部' },
  { key: 'user', label: '本人' },
  { key: 'dept', label: '本部门' },
  { key: 'company', label: '本公司' },
  { key: 'appointUser', label: '指定人' },
  { key: 'appointDept', label: '指定部门' },
  { key: 'appointRole', label: '指定角色' },
]);

const statisticsTypeList = ref([
  { key: 'Sum', label: '求和' },
  { key: 'maximum', label: '最大' },
  { key: 'minimum', label: '最小' },
  { key: 'average', label: '平均' },
  { key: 'newest', label: '最新' },
]);

const subsectionList = ref([
  { key: 'left', label: '左边' },
  { key: 'center', label: '中间' },
  { key: 'right', label: '右边' },
]);

const predefineColorsclone = ref([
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
]);

const sheetIdx = ref(0);
const styleList = ref([
  { key: '1', label: '样式1' },
  { key: '2', label: '样式2' },
]);

const combinationList = ref([
  { key: '1', label: '1' },
  { key: '2', label: '2' },
  { key: '3', label: '3' },
  { key: '4', label: '4' },
  { key: '5', label: '5' },
  { key: '6', label: '6' },
  { key: '7', label: '7' },
]);

const chartList = ref([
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
]);

const trendList = ref([
  { key: '1', label: '同比' },
  { key: '2', label: '环比' },
  { key: '3', label: '变化趋势' },
]);

const inputRef = ref<any>(null);
const AuthoritySetRef = ref<any>(null);
const lightUpRef = ref<any>(null);
const userSelectorModelRef = ref<any>(null);
const deptSelectorRef = ref<any>(null);
const roleSelectorRef = ref<any>(null);

onMounted(() => {
  if (props.flowkbSet) {
    tabFlag.value = props.flowkbSet['tabStep']['tabFlag'];
    stepFlag.value = props.flowkbSet['tabStep']['stepFlag'];
    showTabFlag.value = props.flowkbSet['tabStep']['showTabFlag'];
    listFlag.value = props.flowkbSet['listStep']['listFlag'];
    tabStepStyle.value = props.flowkbSet['tabStep']['tabStepStyle'];
    listStepStyle.value = props.flowkbSet['listStep']['listStepStyle'];
    badgeStyle.value = props.flowkbSet['listStep']['badgeStyle'];
    listPosition.value = props.flowkbSet['listStep']['listPosition'];
    statisticsFlag.value = props.flowkbSet['statisticsFlag'];
    tabStepIdList.value = props.flowkbSet['tabStep']['tabStepIdList'];
    listStepIdList.value = props.flowkbSet['listStep']['listStepIdList'];
    option.value = props.flowkbSet['option'];
  }

  if (props.stepList) {
    stepKbList.value = JSON.parse(JSON.stringify(props.stepList));
    stepKbList.value.unshift({ key: 'null', label: '全部', sort: 1 });
    stepKbList.value.push({ key: 'finish', label: '已完成' });
    listKbList.value = JSON.parse(JSON.stringify(props.stepList));
    listKbList.value.unshift({ key: 'null', label: '全部', sort: 1 });
    listKbList.value.push({ key: 'finish', label: '已完成' });
  }

  init();
});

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
  console.log(listKbList.value, 'this.listKbList', stepKbList.value);
}

function showConfigModal(idx: number) {
  sheetIdx.value = idx;
  flowkbSet.value.statistics[idx].showConnectConfigModal = true;
}

function confirm(data: any) {
  flowkbSet.value.statistics[sheetIdx.value].databaseConnectionConfig = data;
}

function submit() {
  console.log(flowkbSet.value, 'flowkbSet');
}

function changeStyle() {
  flowkbSet.value['tabStep']['tabStepStyle'] = tabStepStyle.value;
  flowkbSet.value['listStep']['listStepStyle'] = listStepStyle.value;
  flowkbSet.value['listStep']['badgeStyle'] = badgeStyle.value;
  flowkbSet.value['listStep']['listPosition'] = listPosition.value;
}

function switchOnChange() {
  flowkbSet.value['option'] = option.value;
  console.log(option.value);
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
        dataSource: 'form',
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
}

function deleteKanban(idx: number) {
  flowkbSet.value.statistics.splice(idx, 1);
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
}

function handleChangeStep(type: string, value: any) {
  console.log(type, value);
  if (type == 'tab') {
    flowkbSet.value['tabStep']['tabStepIdList'] = tabStepIdList.value;
  } else if (type == 'list') {
    flowkbSet.value['listStep']['listStepIdList'] = listStepIdList.value;
  }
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
  flowkbSet.value.statistics[index].formId = '';

  let flowNodeData = allFlowNodeData.value[stepId];
  if (flowNodeData == undefined) {
    return;
  }
  let formArr = flowNodeData['form']['formList'];
  if (formArr != undefined && formArr != null) {
    let formList: any[] = [];
    let formFieldList: any[] = [];
    for (let i in formArr) {
      if (formArr[i].defaultForm) {
        let key = formArr[i].formId + '.' + formArr[i].formVersion;
        if (i == 0) {
          flowkbSet.value.statistics[index].formId = key;

          let fields = formArr[i].fields;
          for (let j in fields) {
            formFieldList.push({ label: fields[j].fieldName, key: fields[j].fieldId });
          }

          var formFieldId = flowkbSet.value.statistics[index].formFieldId;

          if (formFieldId == '') {
            flowkbSet.value.statistics[index].formFieldId = fields[0].fieldId;
          }
          flowkbSet.value.statistics[index].formFieldList = formFieldList;
        }
        formList.push({ label: formArr[i].formName, key: key });
      }
    }
    flowkbSet.value.statistics[index].formList = formList;
  }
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
    let url = file.url || file.response.data.url;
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
  let userList = data[0];
  let deptList = data[1];
  let roleList = data[2];
  flowkbSet.value.statistics[selectIndex.value].userList = userList;
  flowkbSet.value.statistics[selectIndex.value].deptList = deptList;
  flowkbSet.value.statistics[selectIndex.value].roleList = roleList;
  authorityShowFlag.value = false;
}

function showLightUp(item: any, index: number) {
  lightUpList.value = item.lightUpList;
  selectIndex.value = index;
  showVisible.value = true;
}

function closeLight(data: any) {
  flowkbSet.value.statistics[selectIndex.value].lightUpList = data;
  console.log(data);
  showVisible.value = false;
}

function setLightUp(index: number) {
  flowkbSet.value.statistics[index].lightUpOpen = !flowkbSet.value.statistics[index].lightUpOpen;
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
  roleSelectorRef.value?.showSelect();
}

function userSelectorFun(data: any) {
  let userArr: any[] = [];
  var userName = '';

  for (var i in data) {
    if (userName.length > 0) {
      userName += '、';
    }
    userName += data[i].name;
    userArr.push({
      id: data[i].id,
      name: data[i].name,
      loginame: data[i].loginame,
      photo: data[i].photo,
    });
  }
  flowkbSet.value.statistics[selectIndex.value].assignUserName = userName;
  flowkbSet.value.statistics[selectIndex.value]['assignUserList'] = userArr;
}

function setSelectDept(data: any) {
  var titles = '';
  for (var i in data) {
    if (titles.length > 0) {
      titles += '、';
    }
    titles += data[i].title;
  }
  flowkbSet.value.statistics[selectIndex.value].assignDeptName = titles;
  flowkbSet.value.statistics[selectIndex.value]['assignDeptList'] = data;
}

function selectRole(data: any) {
  console.log(data);
  let title: string[] = [];
  data.forEach((item: any) => {
    title.push(item.roleName);
  });
  flowkbSet.value.statistics[selectIndex.value].assignRoleName = title.join(',');
  flowkbSet.value.statistics[selectIndex.value]['assignRoleList'] = data;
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
    console.log(funArr, 'funArr');
    return a.sort - b.sort;
  });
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
