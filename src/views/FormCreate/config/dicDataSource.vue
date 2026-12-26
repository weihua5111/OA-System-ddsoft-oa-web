<script setup lang="ts">
import { ref } from 'vue';
import { ElMessage } from 'element-plus';
import { getExcelNameAndSheetList } from '@/service/api/common';

const emit = defineEmits(['ok']);

/**
 * 旧版 @/utils/common 的 toZhDigit 已缺失，这里按数据来源序号的展示需要补最小实现：
 * 1..99 转中文数字（如 1→一、10→十、11→十一、20→二十），超出范围回退阿拉伯数字。
 */
function toZhDigit(input: number | string): string {
  const n = Number(input);
  if (!Number.isFinite(n) || n < 0) return String(input);
  const digits = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  if (n < 10) return digits[n];
  if (n === 10) return '十';
  if (n < 20) return `十${digits[n % 10]}`;
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return `${digits[tens]}十${ones ? digits[ones] : ''}`;
  }
  return String(n);
}

const visible = ref(false);
const sourceType = ref('excelData');
const controlElement = ref<any[]>([]);
const operators = ref([
  { label: '等于', value: 'in' },
  { label: '不等于', value: 'nin' }
]);
const valTypeList = ref([
  { label: '固定值', value: 1 },
  { label: '指定单元格', value: 2 },
  { label: '自动表达式', value: 3 },
  { label: '表单组件', value: 4 }
]);
const symbols = ref(['_', '-', '.']);
const activeNames = ref<any[]>([]);
const excelDSOptions = ref<any[]>([]);

let timerGFS: any = null;

function showLinkExpression(path: string, value: string) {
  // 保留原有交互逻辑
}

function deepClone(obj: any) {
  return JSON.parse(JSON.stringify(obj));
}

function edit(data: any) {
  // 重新获取组件数组
  const fcFormColumnArr = localStorage.getItem('fc-form-column-arr');
  controlElement.value = [];
  if (fcFormColumnArr != null) {
    controlElement.value = JSON.parse(fcFormColumnArr);
  }

  if (data.dicDataSource && data.dicDataSource.sourceType) {
    sourceType.value = data.dicDataSource.sourceType;
  } else {
    sourceType.value = 'excelData';
  }

  activeNames.value = [0];
  // 初始化excel数据来源配置
  excelDSOptions.value = [];
  if (data.dicDataSource && Array.isArray(data.dicDataSource.excelDataSourceOptions)) {
    data.dicDataSource.excelDataSourceOptions.forEach((res: any) => {
      const option = deepClone(res);
      const dataSources = option.dataSources.split('!');
      option.fileId = dataSources[0];
      option.sheetName = dataSources[1];
      option.targetList = [];
      for (let t = 0; t < option.columnList.length; t++) {
        option.targetList.push({ column: option.columnList[t], name: option.tableName[t] });
      }
      addDSOption(option);
    });
  }

  visible.value = true;
}

// 数据来源设置完成
function handleDicDataSourceOk() {
  const dicDataSource: any = { sourceType: sourceType.value };
  if (sourceType.value == 'excelData') {
    dicDataSource.excelDataSourceOptions = getEDSOptions();
    if (dicDataSource.excelDataSourceOptions.length !== excelDSOptions.value.length) {
      return;
    }
  }

  emit('ok', dicDataSource);
  visible.value = false;
}

// 设置数据来源
function getEDSOptions() {
  const optionArr: any[] = [];
  for (let i = 0; i < excelDSOptions.value.length; i++) {
    const name = `excel数据来源${toZhDigit(i + 1)}`;
    const eo = excelDSOptions.value[i];
    const option: any = {
      executeOn: {},
      dataLimitRow: eo.dataLimitRow,
      startRow: eo.startRow,
      endRow: eo.endRow,
      columnNameRow: eo.columnNameRow,
      symbol: eo.symbol
    };

    // 判断是否配置了执行条件
    if (eo.executeOn && eo.executeOn.formProp) {
      if (eo.executeOn.valueType == 2 && eo.executeOn.fileId && eo.executeOn.sheetName && eo.executeOn.cell) {
        eo.executeOn.value = `${eo.executeOn.fileId}!${eo.executeOn.sheetName}!${eo.executeOn.cell}`;
      }

      if (eo.executeOn.qeType && eo.executeOn.valueType && eo.executeOn.value) {
        option.executeOn = eo.executeOn;
      } else {
        ElMessage.error(`请配置${name}中，执行该数据来源的条件！`);
        break;
      }
    }
    // 判断是否配置数据来源
    if (eo.fileId && eo.sheetName) {
      option.dataSources = `${eo.fileId}!${eo.sheetName}`;
    } else {
      ElMessage.error(`请配置${name}中的数据来源！`);
      break;
    }
    // 判断是否配置目标列
    if (eo.targetList.length == 0) {
      ElMessage.error(`${name}中的目标列不能为空，请添加目标列！`);
      break;
    } else {
      option.columnList = [];
      option.tableName = [];
      for (let t = 0; t < eo.targetList.length; t++) {
        if (eo.targetList[t].column && eo.targetList[t].name) {
          option.columnList.push(eo.targetList[t].column);
          option.tableName.push(eo.targetList[t].name);
        } else {
          ElMessage.error(`${name}中的目标列的取值列头和赋值列名不能为空！`);
          break;
        }
      }
      if (option.columnList.length !== eo.targetList.length) {
        break;
      }
    }

    // 判断筛选条件
    option.keys = [];
    for (let f = 0; f < eo.keys.length; f++) {
      if (eo.keys[f].valueType == 2 && eo.keys[f].fileId && eo.keys[f].sheetName && eo.keys[f].cell) {
        eo.keys[f].value = `${eo.keys[f].fileId}!${eo.keys[f].sheetName}!${eo.keys[f].cell}`;
      }
      if (eo.keys[f].key && eo.keys[f].qeType && eo.keys[f].value) {
        option.keys.push(eo.keys[f]);
      } else {
        ElMessage.error(`${name}中的筛选条件不能为空，请完整配置！`);
        break;
      }
    }
    if (option.keys.length !== eo.keys.length) {
      break;
    }

    optionArr.push(option);
  }
  return optionArr;
}

// 获得指定文件的 sheet名
function getFilterExcelName(fileId: string, _data: any, atOnce?: boolean) {
  if (!atOnce) {
    clearTimeout(timerGFS);
  }
  timerGFS = setTimeout(() => {
    _data.sheetList = [];
    if (!['', null, undefined].includes(fileId as any)) {
      getExcelNameAndSheetList(fileId).then((res: any) => {
        if (res.code == 0) {
          let sheetArr: string[] = [];
          if (Array.isArray(res.data.sheetList) && res.data.sheetList.length > 0) {
            sheetArr = res.data.sheetList;
          }
          _data.sheetList = sheetArr;
        }
      });
    }
  }, 50);
}

// 添加excel数据来源
function addDSOption(_option?: any) {
  const oldTargetList = [
    { column: '', name: 'label' },
    { column: '', name: 'value' }
  ];
  const data: any = {};
  data.executeOn = !['', null, undefined].includes(_option?.executeOn)
    ? _option.executeOn
    : { sheetList: [], value: '' };
  data.fileId = ![null, undefined].includes(_option?.fileId) ? _option.fileId : '';
  data.sheetName = ![null, undefined].includes(_option?.sheetName) ? _option.sheetName : '';
  data.sheetList = !['', null, undefined].includes(_option?.sheetList) ? _option.sheetList : [];
  data.dataLimitRow = !['', null, undefined].includes(_option?.dataLimitRow) ? _option.dataLimitRow : false;
  data.startRow = !['', null, undefined].includes(_option?.startRow) ? _option.startRow : 2;
  data.endRow = !['', null, undefined].includes(_option?.endRow) ? _option.endRow : 2;
  data.columnNameRow = !['', null, undefined].includes(_option?.columnNameRow) ? _option.columnNameRow : 1;
  data.targetList = !['', null, undefined].includes(_option?.targetList) ? _option.targetList : oldTargetList;
  data.keys = !['', null, undefined].includes(_option?.keys) ? _option.keys : [];
  data.symbol = !['', null, undefined].includes(_option?.sheetName) ? _option.symbol : '_';
  getFilterExcelName(data.fileId, data, true);
  getFilterExcelName(data.executeOn.fileId, data.executeOn, true);

  excelDSOptions.value.push(data);
}

// 给指定数据来源添加筛选条件
function addFilter(index: number | string) {
  const data = {
    key: '',
    qeType: '',
    valueType: 1,
    value: '',
    fileId: '',
    sheetName: '',
    sheetList: [],
    cell: ''
  };
  excelDSOptions.value[Number(index)].keys.push(data);
}

// 删除excel数据来源
function delDSOption(index: number | string) {
  excelDSOptions.value.splice(Number(index), 1);
}

// 删除筛选条件
function delFilter(index: number | string, tIndex: number | string) {
  excelDSOptions.value[Number(index)].keys.splice(Number(tIndex), 1);
}

// 暴露 edit 方法供外部调用
defineExpose({
  edit
});
</script>

<template>
  <ElDialog
    title="字典数据来源"
    width="1050px"
    :visible="visible"
    :before-close="() => (visible = false)"
    class="data-source-dialog"
  >
    <template #footer>
      <ElButton @click="visible = false">取 消</ElButton>
      <ElButton type="primary" @click="handleDicDataSourceOk">确 定</ElButton>
    </template>
    <ElTabs v-model="sourceType">
      <ElTabPane label="excel数据来源" name="excelData">
        <ElCollapse v-model="activeNames">
          <template v-for="(es, index) in excelDSOptions" :key="index">
            <ElCollapseItem :title="'excel数据来源' + toZhDigit(index + 1)" :name="index">
              <ElButton
                type="danger"
                icon="el-icon-delete"
                circle
                style="float: right"
                @click="delDSOption(index)"
              ></ElButton>
              <span>执行该数据来源的条件：</span>
              <div>
                <ElSelect
                  v-model="es.executeOn.formProp"
                  clearable
                  placeholder="表单组件"
                  class="left-space medium-box"
                >
                  <ElOption
                    v-for="item in controlElement"
                    :key="item.key"
                    :label="item.value"
                    :value="item.key"
                  ></ElOption>
                </ElSelect>

                <ElSelect v-model="es.executeOn.qeType" clearable class="mini-box">
                  <ElOption
                    v-for="item in operators"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  ></ElOption>
                </ElSelect>
                <ElSelect
                  v-model="es.executeOn.valueType"
                  clearable
                  class="small-box"
                  @change="es.executeOn.value = ''"
                >
                  <ElOption
                    v-for="item in valTypeList"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                    :disabled="item.value == 4"
                  ></ElOption>
                </ElSelect>
                <template v-if="es.executeOn.valueType == 2">
                  <ElInput
                    v-model="es.executeOn.fileId"
                    placeholder="输入文件ID"
                    class="small-box"
                    @input="getFilterExcelName($event, es.executeOn)"
                  />
                  <ElSelect v-model="es.executeOn.sheetName" placeholder="sheet表" class="medium-box">
                    <ElOption v-for="sheet in es.executeOn.sheetList" :key="sheet" :value="sheet"></ElOption>
                  </ElSelect>
                  <ElInput v-model="es.executeOn.cell" placeholder="输入单元格" class="mini-box" />
                </template>
                <template v-else-if="es.executeOn.valueType == 3">
                  <span
                    role="button"
                    tabindex="0"
                    @click="showLinkExpression(index + '.executeOn', es.executeOn.value)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <ElInput v-model="es.executeOn.value" placeholder="输入表达式" class="large-box" :readonly="true" />
                  </span>
                </template>
                <template v-else>
                  <ElInput v-model="es.executeOn.value" placeholder="输入固定值" allow-clear class="large-box" />
                </template>
              </div>
              <div></div>
              <div>
                <span class="span-label">数据来源：</span>
                <ElInput
                  v-model="es.fileId"
                  placeholder="输入文件ID"
                  class="small-box"
                  @input="getFilterExcelName($event, es)"
                ></ElInput>
                <ElSelect v-model="es.sheetName" placeholder="sheet表" class="medium-box">
                  <ElOption v-for="sheet in es.sheetList" :key="sheet" :value="sheet"></ElOption>
                </ElSelect>
              </div>
              <div>
                <span class="span-label">列头行：</span>
                <ElInputNumber
                  v-model="es.columnNameRow"
                  controls-position="right"
                  placeholder="列头行"
                  :min="1"
                ></ElInputNumber>
                <span class="span-label">取值范围：</span>
                <ElCheckbox v-model="es.dataLimitRow">限制</ElCheckbox>
                <template v-if="es.dataLimitRow">
                  <ElInputNumber
                    v-model="es.startRow"
                    controls-position="right"
                    placeholder="开始行"
                    :min="es.columnNameRow + 1"
                  ></ElInputNumber>
                  <ElInputNumber
                    v-model="es.endRow"
                    controls-position="right"
                    placeholder="结束行"
                    :min="es.startRow"
                  ></ElInputNumber>
                </template>
              </div>
              <div class="flex-box">
                <span class="span-label">目标列：</span>
                <span>分级符</span>
                <ElSelect v-model="es.symbol" class="mini-box">
                  <ElOption v-for="(s, i) in symbols" :key="i" :label="s" :value="s"></ElOption>
                </ElSelect>
                <span>级别</span>
                <ElInput v-model="es.targetList[0].column" placeholder="取值列头" class="mini-box"></ElInput>
                <span>值</span>
                <ElInput v-model="es.targetList[1].column" placeholder="取值列头" class="mini-box"></ElInput>
              </div>
              <div style="position: relative">
                <span class="span-label">筛选条件：</span>
                <div v-for="(f, i) in es.keys" :key="i">
                  <ElInput v-model="f.key" placeholder="筛选列头" class="mini-box left-space"></ElInput>
                  <ElSelect v-model="f.qeType" class="mini-box">
                    <ElOption
                      v-for="item in operators"
                      :key="item.value"
                      :label="item.label"
                      :value="item.value"
                    ></ElOption>
                  </ElSelect>
                  <ElSelect v-model="f.valueType" placeholder="数据类型" class="small-box" @change="f.value = ''">
                    <ElOption
                      v-for="item in valTypeList"
                      :key="item.value"
                      :label="item.label"
                      :value="item.value"
                    ></ElOption>
                  </ElSelect>
                  <template v-if="f.valueType == 4">
                    <ElSelect v-model="f.value" placeholder="表单组件" class="large-box">
                      <ElOption
                        v-for="item in controlElement"
                        :key="item.key"
                        :label="item.value"
                        :value="item.key"
                      ></ElOption>
                    </ElSelect>
                  </template>
                  <template v-else-if="f.valueType == 3">
                    <span
                      role="button"
                      tabindex="0"
                      @click="showLinkExpression(index + '.keys.' + i, f.value)"
                      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                    >
                      <ElInput v-model="f.value" placeholder="输入表达式" class="large-box" :readonly="true" />
                    </span>
                  </template>
                  <template v-else-if="f.valueType == 2">
                    <ElInput
                      v-model="f.fileId"
                      placeholder="输入文件ID"
                      class="small-box"
                      @input="getFilterExcelName($event, f)"
                    />
                    <ElSelect v-model="f.sheetName" placeholder="sheet表" class="medium-box">
                      <ElOption v-for="sheet in f.sheetList" :key="sheet" :value="sheet"></ElOption>
                    </ElSelect>
                    <ElInput v-model="f.cell" placeholder="输入单元格" class="mini-box" />
                  </template>
                  <template v-else>
                    <ElInput v-model="f.value" placeholder="输入固定值" allow-clear class="large-box" />
                  </template>
                  <i class="el-icon-remove-outline mini-icon" @click="delFilter(index, i)"></i>
                </div>
                <i class="el-icon-circle-plus mini-icon right-btn" @click="addFilter(index)"></i>
              </div>
            </ElCollapseItem>
          </template>
        </ElCollapse>
        <ElButton :size="'mini' as any" class="es-add-btn" round @click="addDSOption">添加excel数据来源</ElButton>
      </ElTabPane>
    </ElTabs>
  </ElDialog>
</template>

<style lang="scss" scoped>
.data-source-dialog {
  .el-input,
  .el-input-number,
  .el-select {
    margin: 5px;
  }

  .mini-box {
    width: 100px;
  }
  .small-box {
    width: 150px;
  }

  .medium-box {
    width: 200px;
  }

  .large-box {
    width: 470px;
  }

  .left-space {
    margin-left: 20px;
  }

  .flex-box {
    position: relative;
    display: flex;
    flex-flow: row wrap;
    align-items: center;
  }
}
:deep(.el-dialog__body) {
  position: relative;
  padding: 15px 20px 40px;
}
.mini-icon {
  font-size: 20px;
  color: #409eff;
}
.es-add-btn {
  float: right;
  margin-top: 5px;
  color: #409eff;
  border-color: #c6e2ff;
  background-color: #ecf5ff;
}
.right-btn {
  position: absolute;
  right: 10px;
  bottom: 10px;
}
.span-label {
  width: 80px;
  display: inline-block;
  text-align: right;
}
.layout-box {
  width: 100%;
  display: flex;
  align-items: center;
  padding: 1px 10px;
  .arrow-btn-box {
    display: flex;
    flex-wrap: wrap;
    text-align: center;

    .up-btn {
      border-radius: 5px 5px 0px 0px;
    }
    .down-btn {
      border-radius: 0px 0px 5px 5px;
    }
    .up-btn,
    .down-btn {
      width: 100%;
      color: #000;
      background: #f5f7fa;
      border: 1px solid #dcdfe6;
    }
    .up-btn:hover,
    .down-btn:hover {
      color: #fff;
      background: #7cb2eb;
      border-color: #409eff;
      cursor: pointer;
    }
  }
}
.layout-box:first-of-type .up-btn:hover,
.layout-box:last-of-type .down-btn:hover {
  color: #000;
  background: #f5f7fa;
  border-color: #dcdfe6;
  cursor: not-allowed;
}
</style>
