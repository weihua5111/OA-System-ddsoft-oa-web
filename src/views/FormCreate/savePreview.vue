<script>
import { h } from 'vue';
import moment from 'dayjs';
// 20260528-迁移到Vue3：移除vuex mapGetters
import JsonEditorVue from 'json-editor-vue';
import { saveAs } from 'file-saver';
import flowInstApi from '@/service/api/flowInstApi';
import formDesignApi from '@/service/api/formDesign';
import formTableFlowApi from '@/service/api/formTableFlow';

// 20260202-陈伟华-移除 Router 导入，Router 不是组件，不应该被注入

import { getTimeUUID } from '@/service/api/dateUtil';
import { getDataSelectorByid, getSelectorData } from '@/service/api/dataSelectorApi';
import { ACCESS_TOKEN, USER_INFO } from '@/store/mutation-types';
import { useAuthStore } from '@/store/modules/auth';
import { openLinkage } from '@/utils/menu';
// 20261017-安全修复：动态表格的导入/导出原先依赖 webpack 时代的全局 XLSX 与
// require.ensure 加载的 Export2Excel（模块已不存在，点击即报错），改走统一的
// exceljs 封装；旧版 .xls（BIFF）不在支持范围内，入口处给出转换指引。
import { readExcelWorkbook, rowsToXlsxBlob, worksheetToRows } from '@/utils/excel';
import { getSessionToken } from '@/utils/auth/tokenStore';
import * as formCommon from '@/views/FormCreate/common/formCommon';
import { calValuePrecision, conversionArray, dataIsNull, isArray } from '@/views/FormCreate/common/common';
import { calculateResult } from '@/views/FormCreate/common/calculate';
// 20260825-修复：.vue 组件文件只有默认导出，改为默认导入
import DataSelectorDataModal from '@/components/DataSelectorModal.vue';
// 20260202-陈伟华-显式导入用户选择器和部门选择器组件
// 原因：savePreview 是异步加载的组件，不能依赖全局注册
import UserSelector from '@/components/UserSelector.vue';
import DeptSelector from '@/views/FormCreate/config/deptSelector.vue';
import TableFormPreview from './TableFormPreview.vue';
import fields from './fieldsConfig';
// 20260529-Element Plus 字段渲染组件
import RenderField from './component/RenderField.vue';

let tokenKey = '';
let tokenValue = '';
let formId = '';
let formVersion = 1;
let flowId = '1';
let flowInstId = null;
let taskId = '';
let step = 0;

export default {
  name: 'SavePreview',
  components: {
    JsonEditorVue,
    // 20260202-陈伟华-移除 Router 组件注册，Router 不是 Vue 组件
    TableFormPreview,
    DataSelectorDataModal,
    // 20260202-陈伟华-显式注册用户选择器和部门选择器组件
    UserSelector,
    DeptSelector,
    // 20260529-注册 Element Plus 字段渲染组件
    RenderField
  },
  props: {
    param: {},
    moreParam: {},
    options: {
      type: Object,
      default: () => {
        return {
          column: []
        };
      }
    },
    storage: {
      type: Boolean,
      default: false
    },
    asideLeftWidth: {
      type: [String, Number],
      default: '270px'
    },
    asideRightWidth: {
      type: [String, Number],
      default: '380px'
    },
    printFontSize: {
      type: String,
      default: '14px'
    },
    headField: {
      type: String,
      default: ''
    }
  },
  data() {
    tokenKey = 'userAccessToken';
    tokenValue = getSessionToken();

    return {
      selectorDataModal: false,

      fields,
      formStyle: { width: '100%' },
      activeTab: '', // 20260529-活动标签
      widgetForm: {
        column: [],
        group: [],
        table: [],
        labelPosition: 'left',
        labelWidth: 120,
        noTermNum: 0,
        termNum: 0,
        gutter: 0,
        // 20260205-陈伟华-不初始化rowGutter，让它保持undefined
        // 这样在applyFieldStyles中可以正确应用默认px
        // 如果初始化为0，条件判断会认为已设置，不会使用默认
        menuBtn: false,
        submitBtn: false,
        submitSize: 'medium',
        submitText: '提交',
        emptyBtn: false,
        emptySize: 'medium',
        emptyText: '清空',
        menuPosition: 'center',
        formType: '',
        card: false,
        type: '',
        position: 'top',
        tabs: false,
        detail: false,
        // 20251212-陈伟华-显式设置disabled为false防止表单被意外禁用
        disabled: false
      },
      widgetFormPreview: {},
      configTab: 'widget',
      previewVisible: false,
      nodata: false,
      generateJsonVisible: false,
      importJsonVisible: false,
      importJson: undefined,
      widgetModels: {},
      fullscreenLoading: false, // 加载
      imFile: '', // 导入文件el
      errorMsg: '', // 错误信息内容
      macroSelectDataProp: -1, // 宏控件ID，点击某个宏控件后赋值，设置成功后取
      selectDynamicColumn: null, // 导入导出选中的子表单
      dynamicRowData: {}, // 子表单最后点击行
      timerStyle: 0,
      loadingFlag: false,
      dataLoadComplete: false, // 20260112-Kiro-数据加载完成标志，防止数据未加载完就提交
      loadingMsg: '加载..',
      userLimitNum: 0, // ，可以随便选人，为 1 仅能选一个人
      deptLimitNum: 0, // ，可以随便选部门，1 仅能选一个部
      formNum: 0,
      oldWidgetModels: {},
      curStepFormFields: {},
      saveFlag: false,
      // 业务步骤设置的默认值组件关系[{"sourceKey":"1583209617601_69723","targetKey":"1583209627564_88422"}]
      // sourceKey：绑定组件，targetKey：被绑定组件
      defaultDataPropRalation: [],
      dicDataPropRelation: {}, // 数据项监听组件关
      defaultValuePropRelation: {}, // 默认值指定列数据项监听组件关
      secretWidgetModels: {}, // 加密原始数据
      fieldDicDataMap: {}, // 组件新字典项列表，步骤配置数据项后可重新设置组件下拉
      fromCalFormulaArr: [], // 表单计算公式
      formDataCache: null,
      selectors: [],
      selectorDataMap: [],
      readOnly: false,
      previewSize: '14px',
      // 20260113-Kiro-记录已触发过查询的关联字段值，防止重复触发
      triggeredSelectorValues: {},
      // 20260113-Kiro-防抖定时器，防止输入时频繁查
      selectorDebounceTimer: null,
      // 20260114-陈伟华-性能优化：收集需要设置样式的字段，统一处理避免多个setTimeout
      pendingStyleColumns: [],
      renderComplete: false // 渲染是否完成
    };
  },
  computed: {},
  watch: {
    param: {
      handler(newName, oldName) {
        // 20251212-陈伟华-避免不必要的重新加载导致表单变只读
        // 只有当关键参数变化时才重新加载表
        if (oldName && newName) {
          const isSameForm =
            oldName.flowId === newName.flowId &&
            oldName.stepId === newName.stepId &&
            oldName.formId === newName.formId &&
            oldName.formVersion === newName.formVersion &&
            oldName.instId === newName.instId;
          if (isSameForm) {
            return; // 相同表单，不重新加载
          }
        }
        this.defaultDataPropRalation = [];
        this.dicDataPropRelation = {}; // 数据项监听组件关
        this.defaultValuePropRelation = {}; // 默认值指定列数据项监听组件关
        if (this.param != undefined) {
          const _flowId = this.param.flowId;
          const _step = this.param.stepId;
          const _formId = this.param.formId;
          const _formVersion = this.param.formVersion;
          const _flowInstId = this.param.instId;
          const _taskId = this.param.taskId;
          const readOnly = this.param.readonly;
          const flowAllFormList = this.param.flowAllFormList;
          const curStepFormFields = this.param.stepFormFieldAttri;
          const shareStepId = this.param.shareStepId;
          const busNo = this.param.busNo;
          this.curStepFormFields = curStepFormFields;

          this.loadFormData(
            _flowId,
            _step,
            _formId,
            _formVersion,
            _flowInstId,
            _taskId,
            readOnly,
            flowAllFormList,
            curStepFormFields,
            shareStepId,
            busNo,
            null
          );
        }
      },
      immediate: true,
      // 20260124-陈伟华-性能优化：不需要深度监听，只监听对象引用变化即可
      // 深度监听会递归遍历所有属性，对象很大时性能开销巨大
      deep: false
    },
    moreParam: {
      handler(newName, oldName) {
        this.defaultDataPropRalation = [];
        this.dicDataPropRelation = {}; // 数据项监听组件关
        this.defaultValuePropRelation = {}; // 默认值指定列数据项监听组件关
        if (this.moreParam != undefined) {
          const id = this.moreParam.id;
          const flowId = this.moreParam.flowId;
          const flowStepId = this.moreParam.stepId;
          const formId = this.moreParam.formId;
          const formVersion = this.moreParam.formVersion;
          const flowInstId = this.moreParam.instId;
          const readOnly = this.moreParam.readonly;
          const busNo = this.moreParam.busNo;
          const curStepFormFields = this.moreParam.curStepFormFields;
          this.widgetForm.detail = this.moreParam.hideFormBorderFlag;
          if (JSON.stringify(this.moreParam) == '{}') {
            this.nodata = true;
          } else {
            this.getFromData(id, flowId, flowStepId, formId, formVersion, busNo, readOnly, curStepFormFields);
          }
        }
      },
      immediate: true,
      // 20260124-陈伟华-性能优化：不需要深度监听，只监听对象引用变化即可
      deep: false
    },
    widgetModels: {
      handler(newName, oldName) {
        // 20251212-陈伟华-添加try-catch防止错误导致表单状态异常
        try {
          // 20260114-陈伟华-性能优化：数据加载期间跳过复杂逻辑，避免频繁触发导致逐行渲染
          if (this.loadingFlag || !this.dataLoadComplete) {
            this.oldWidgetModels = JSON.parse(JSON.stringify(newName || {}));
            return;
          }
          this.saveFlag = true;
          const columnJson = formCommon.getFormColumnList(this.widgetForm);
          for (const i in columnJson) {
            const comType = columnJson[i].type;
            const prop = columnJson[i].prop;
            if (comType == 'dynamic' && newName != undefined && newName != null) {
              const dynamicObjValArr = newName[prop];
              const oldDynamicObjValArr = this.oldWidgetModels[prop];

              if (Array.isArray(dynamicObjValArr) && dynamicObjValArr.length > 0) {
                let flag = true;
                if (oldDynamicObjValArr != undefined && oldDynamicObjValArr != null && oldDynamicObjValArr.length > 0) {
                  if (dynamicObjValArr.length <= oldDynamicObjValArr.length) {
                    flag = false;
                  }
                }
                if (flag) {
                  const dynamicObjValObj = dynamicObjValArr[dynamicObjValArr.length - 1];
                  const childrens = columnJson[i].children;
                  if (childrens != undefined) {
                    const childrenColumnArr = childrens.column;
                    for (const k in childrenColumnArr) {
                      const childrenProp = childrenColumnArr[k].prop;
                      const childrenObjVal = dynamicObjValObj[childrenProp];
                      if (childrenObjVal == undefined) {
                        if (childrenColumnArr[k].type == 'macroinput') {
                          dynamicObjValObj[childrenProp] = childrenColumnArr[k].valueDefault;
                        } else if (childrenColumnArr[k].type == 'calculate') {
                          dynamicObjValObj[childrenProp] = childrenColumnArr[k].valueDefault;
                        } else {
                          // dynamicObjValObj[childrenProp] = childrenColumnArr[k].valueDefault
                          const dataSource =
                            this.curStepFormFields[childrenProp] == null
                              ? undefined
                              : this.curStepFormFields[childrenProp].dataSource;
                          if (dataSource != undefined && dataSource.valType != 'not') {
                            let cellVal = dataSource.cellVal;
                            if (cellVal != undefined && cellVal != null && cellVal != '') {
                              const cellValArr = cellVal.split('!');
                              const zm = cellValArr[cellValArr.length - 1].match(/^[a-z|A-Z]+/gi);
                              let sz = cellValArr[cellValArr.length - 1].match(/\d+$/gi);
                              sz = Number.parseInt(sz) + Number.parseInt(dynamicObjValArr.length - 1);
                              cellVal = '';
                              for (let l = 0; l < cellValArr.length - 1; l++) {
                                cellVal += `${cellValArr[l]}!`;
                              }
                              cellVal = cellVal + zm + sz;
                              const jon = new Object();
                              jon.findCriteria = cellVal;
                              flowInstApi
                                .getExcelOneCellVal(jon)
                                .then(response => {
                                  const resultCode = response.code;
                                  if (resultCode == '0') {
                                    dynamicObjValObj[childrenProp] = response.data;
                                  }
                                })
                                .catch(error => {
                                  this.$message.error('获取指定单元格数据失败');
                                });
                            } else {
                              dynamicObjValObj[childrenProp] = childrenColumnArr[k].valueDefault;
                            }
                          }
                        }
                      }
                    }
                  }
                }
              } else if (Array.isArray(dynamicObjValArr) && dynamicObjValArr.length == 0 && !columnJson[i].loading) {
                // 无数据时 导入Excel数据
                this.importExcelData(columnJson[i]);
              }
            } else {
              const newValue = newName[prop];
              const oldValue = this.oldWidgetModels[prop];

              // 意见框默认值不是数组类型时，重置为空数
              if (comType == 'opinion' && !Array.isArray(newValue)) {
                this.widgetModels[prop] = Array.isArray(oldValue) ? oldValue : [];
              }

              // 数据项绑定监
              if (this.dicDataPropRelation[prop] != undefined && newValue != oldValue) {
                this.monitorDicDataPropRelation(prop);
              }
              // 默认值指定列绑定监听
              if (this.defaultValuePropRelation[prop] != undefined && newValue != oldValue) {
                this.monitorDefaultValuePropRelation(prop);
              }
            }
          }
          this.oldWidgetModels = JSON.parse(JSON.stringify(newName));
        } catch (e) {
          // 20251212-陈伟华-捕获错误防止表单状态异常
          console.error('[savePreview] widgetModels watch error:', e);
        }
      },
      immediate: true,
      deep: true
    },
    'widgetForm.column': {
      async handler(val) {
        // 20251212-陈伟华-添加try-catch防止错误导致表单状态异常
        try {
          if (val) {
            await this.initAutoAssign(val);
            // 20260205-应用字段样式
            this.applyFieldStyles();
          }
          if (this.widgetModels) {
            this.formDataCache = JSON.parse(JSON.stringify(this.widgetModels));
          }
        } catch (e) {
          console.error('[savePreview] widgetForm.column watch error:', e);
        }
      },
      immediate: true
    },
    widgetModels: {
      async handler(val, oldVal) {
        // 20251212-陈伟华-添加try-catch防止错误导致表单状态异常
        try {
          // 20260113-Kiro-数据加载完成前不触发数据选择器查
          // 防止表单加载过程中字段从空变成有值被误认为是用户修改
          if (!this.dataLoadComplete) {
            return;
          }

          // 20260113-Kiro-使用防抖机制，用户停止输00ms后才触发查询
          if (this.selectorDebounceTimer) {
            clearTimeout(this.selectorDebounceTimer);
          }
          this.selectorDebounceTimer = setTimeout(() => {
            if (Object.keys(this.selectorDataMap).length > 0) {
              this.relationFieldAutoAssign(val);
            }
          }, 800);
        } catch (e) {
          console.error('[savePreview] widgetModels watch2 error:', e);
        }
      },
      deep: true,
      immediate: true
    },
    printFontSize: {
      handler(val) {
        console.log(val, 'printFontSize');
        const className = document.getElementsByClassName('el-form')[0].style;
        const inputName = document.getElementsByClassName('el-input--small');
        const radioName = document.getElementsByClassName('el-radio__label');
        const checkboxName = document.getElementsByClassName('el-checkbox__label');

        const tableName = document.getElementsByClassName('el-table')[0].style;
        for (var i in inputName) {
          if (inputName[i].style) {
            inputName[i].style.fontSize = val;
          }
        }
        for (var i in radioName) {
          if (radioName[i].style) {
            radioName[i].style.fontSize = val;
          }
        }
        for (var i in checkboxName) {
          if (checkboxName[i].style) {
            checkboxName[i].style.fontSize = val;
          }
        }

        className.fontSize = val;
        tableName.fontSize = val;
        this.previewSize = val;
      }
    },
    // 20260205-监听上下间距变化，立即应用样
    'widgetForm.rowGutter': {
      handler(val) {
        // 立即应用
        this.applyFieldStyles();
        // 再次确保应用（处理异步渲染的情况
        this.$nextTick().then(() => {
          this.applyFieldStyles();
        });
        // 最后一次确保（处理Fc延迟渲染
        setTimeout(() => {
          this.applyFieldStyles();
        }, 100);
        // 20260205-陈伟华-再加一次延迟，确保样式不被覆盖
        setTimeout(() => {
          this.applyFieldStyles();
        }, 300);
        setTimeout(() => {
          this.applyFieldStyles();
        }, 500);
      },
      immediate: true
    },
    // 20260205-陈伟华-监听previewVisible变化，表单显示后应用样式
    previewVisible: {
      handler(val) {
        if (val) {
          // 表单显示后，多次应用样式确保生效
          this.$nextTick().then(() => {
            this.applyFieldStyles();
            setTimeout(() => {
              this.applyFieldStyles();
              this.forceFixUploadAlignment();
            }, 100);
            setTimeout(() => {
              this.applyFieldStyles();
              this.forceFixUploadAlignment();
              // 预览与编辑一致：延迟应用分组头背标题，确Fc 已渲染出 Fc-group__header
              if (this.widgetForm.formType === 'tabs' && this.widgetForm.column && this.widgetForm.column[0]) {
                this.toSetGroupStyle(this.widgetForm.column[0].prop);
              } else if (this.widgetForm.formType === 'group') {
                this.toSetGroupStyle();
              }
            }, 300);
            setTimeout(() => {
              this.applyFieldStyles();
              this.forceFixUploadAlignment();
              if (this.widgetForm.formType === 'tabs' && this.widgetForm.column && this.widgetForm.column[0]) {
                this.toSetGroupStyle(this.widgetForm.column[0].prop);
              } else if (this.widgetForm.formType === 'group') {
                this.toSetGroupStyle();
              }
            }, 500);
            setTimeout(() => {
              this.forceFixUploadAlignment();
            }, 1000);
          });
        }
      }
    }
  },
  created() {},
  mounted() {
    this.loadingMsg = '加载..';
    this.getData();
    this.imFile = document.getElementById('imFile');
    this.readOnly = this.$route.query.readOnly;
    // 20260205-应用字段样式
    this.applyFieldStyles();

    // 替换 Fc 后，使用 formRef 获取表单元素
    this.$nextTick().then(() => {
      // 延迟应用，确el-form 完全渲染
      setTimeout(() => {
        this.applyFieldStyles();
        this.forceFixUploadAlignment();
      }, 200);

      // 再次延迟应用，处理异步渲染的字段
      setTimeout(() => {
        this.applyFieldStyles();
        this.forceFixUploadAlignment();
      }, 500);

      // 20260529-最后一次确保upload字段对齐
      setTimeout(() => {
        this.forceFixUploadAlignment();
      }, 1000);

      // 20260529-启动样式监控，防止被覆盖
      this.startUploadStyleMonitor();
    });
  },
  updated() {
    // 20260205-视图更新后重新应用样
    this.applyFieldStyles();

    // 延迟再次应用，确保Fc-form更新后样式不被覆盖
    this.$nextTick().then(() => {
      setTimeout(() => {
        this.applyFieldStyles();
        this.forceFixUploadAlignment();
      }, 100);
    });
  },
  // 20260114-Kiro-内存泄漏修复：组件销毁时清理定时
  beforeDestroy() {
    // 清理分组样式定时
    if (this.timerStyle) {
      clearInterval(this.timerStyle);
      this.timerStyle = null;
    }
    // 清理 tab 切换定时
    if (this._tabTimer) {
      clearInterval(this._tabTimer);
      this._tabTimer = null;
    }
    // 清理防抖定时
    if (this.selectorDebounceTimer) {
      clearTimeout(this.selectorDebounceTimer);
      this.selectorDebounceTimer = null;
    }
    // 20260205-陈伟华-清理样式监控
    if (this._uploadStyleObservers) {
      this._uploadStyleObservers.forEach(observer => observer.disconnect());
      this._uploadStyleObservers = null;
    }
  },
  methods: {
    // 20260205-陈伟华-应用字段样式（边框控制、上下间距、标签对齐）
    // 功能1：设置字段之间的垂直间距（支持负值）
    // 功能2：为showBorder=false的字段隐藏边
    // 功能3：应用字段级标签对齐（优先级：字段级 > 表单级）
    // 调用时机：mounted、updated、watch触发
    applyFieldStyles() {
      // 20260205-陈伟华-检查DOM是否已渲染
      if (!this.$el || !this.$el.querySelectorAll) {
        return;
      }

      try {
        // 20260529-修复：使formRef 获取当前 el-form 的根元素
        const formEl = this.$refs.formRef && this.$refs.formRef.$el;
        if (!formEl) return;

        // 20260205-陈伟华-功能1：应用项之间的上下间距
        // 默认值为 5px，如果明确设置了 rowGutter 则使用设置的值
        const rowGutter =
          this.widgetForm.rowGutter !== undefined && this.widgetForm.rowGutter !== null ? this.widgetForm.rowGutter : 5; // 默认 5px

        // 20260205-陈伟华-查找当前表单内的所有表单项（el-form-item内）
        const formItems = formEl.querySelectorAll('.el-form-item');
        formItems.forEach(item => {
          item.style.marginBottom = `${rowGutter}px`;
          item.style.transition = 'none'; // 移除过渡动画
        });

        // 20260205-陈伟华-同时也设置el-col（如果存在）
        const cols = formEl.querySelectorAll('.el-col');
        cols.forEach(col => {
          col.style.marginBottom = `${rowGutter}px`;
          col.style.transition = 'none'; // 移除过渡动画
        });

        // 20260205-陈伟华-设置el-row的margin（如果存在）
        const rows = formEl.querySelectorAll('.el-row');
        rows.forEach(row => {
          row.style.marginBottom = `${rowGutter}px`;
          row.style.transition = 'none'; // 移除过渡动画
        });

        // 20260205-陈伟华-功能2：应用边框控制
        const columnList = formCommon.getFormColumnList(this.widgetForm);
        columnList.forEach(col => {
          if (col.showBorder === false) {
            const allFormItems = formEl.querySelectorAll('.el-form-item');
            allFormItems.forEach(item => {
              const label = item.querySelector('.el-form-item__label');
              if (label && label.textContent.trim().replace(', ', '').replace(':', '') === col.label) {
                item.classList.add('no-border');

                const inputs = item.querySelectorAll('input, textarea, .el-input__inner, .el-textarea__inner');
                inputs.forEach(input => {
                  input.style.border = 'none';
                  input.style.background = 'transparent';
                  input.style.paddingLeft = '0';
                });
              }
            });
          }
        });

        // 20260205-陈伟华-功能3：应用字段级标签对齐
        this.applyFieldLabelPosition();

        // 20260205-陈伟华-功能4：强制修复upload字段对齐（额外保障）
        this.forceFixUploadAlignment();
      } catch (e) {
        console.error('[savePreview] applyFieldStyles error:', e);
      }
    },

    // 20260205-陈伟华-强制修复upload字段对齐（额外保障措施）
    // 使用 inline-block 布局，不使用 flex，避免和 Fc 冲突
    forceFixUploadAlignment() {
      this.$nextTick().then(() => {
        try {
          // 20260205-陈伟华-只选择当前表单内的元素
          const formEl = this.$refs.form && this.$refs.form.$el;
          if (!formEl) return;

          const formItems = formEl.querySelectorAll('.el-form-item');
          formItems.forEach(item => {
            const content = item.querySelector('.el-form-item__content');
            const label = item.querySelector('.el-form-item__label');

            // 检查是否包含上传组
            if (content && content.querySelector('.el-upload') && label) {
              // 使用 inline-block 布局
              item.style.setProperty('display', 'block', 'important');

              // 标签样式
              label.style.setProperty('display', 'inline-block', 'important');
              label.style.setProperty('width', '120px', 'important');
              label.style.setProperty('vertical-align', 'top', 'important');
              label.style.setProperty('float', 'none', 'important');
              label.style.setProperty('margin-right', '0', 'important');
              label.style.setProperty('padding-top', '0', 'important');
              label.style.setProperty('line-height', '32px', 'important');
              label.style.setProperty('text-align', 'left', 'important');

              // 内容区域样式
              content.style.setProperty('display', 'inline-block', 'important');
              content.style.setProperty('vertical-align', 'top', 'important');
              content.style.setProperty('margin-left', '0', 'important');
              content.style.setProperty('width', 'auto', 'important');
              content.style.setProperty('position', 'static', 'important');

              // 上传组件样式
              const uploadWrapper = content.querySelector('.el-upload');
              if (uploadWrapper) {
                uploadWrapper.style.setProperty('display', 'inline-block', 'important');
                uploadWrapper.style.setProperty('vertical-align', 'top', 'important');
                uploadWrapper.style.setProperty('margin', '0', 'important');

                const uploadBtn = uploadWrapper.querySelector('.el-upload, .el-button');
                if (uploadBtn) {
                  uploadBtn.style.setProperty('margin', '0', 'important');
                  uploadBtn.style.setProperty('vertical-align', 'top', 'important');
                }
              }

              // 添加class标记
              item.classList.add('upload-field');
            }
          });
        } catch (e) {
          console.error('[savePreview] forceFixUploadAlignment error:', e);
        }
      });
    },

    // 20260205-陈伟华-启动样式监控，防止被Fc覆盖
    // 使用 MutationObserver 监听 DOM 变化，一旦检测到 upload 字段样式被修改就重新应用
    startUploadStyleMonitor() {
      try {
        // 20260205-陈伟华-只选择当前表单内的元素
        const formEl = this.$refs.form && this.$refs.form.$el;
        if (!formEl) return;

        // 查找所upload 字段
        const uploadFields = [];
        this.$nextTick().then(() => {
          const formItems = formEl.querySelectorAll('.el-form-item');
          formItems.forEach(item => {
            const content = item.querySelector('.el-form-item__content');
            if (content && content.querySelector('.el-upload')) {
              uploadFields.push(item);
            }
          });

          // 为每upload 字段设置监控
          uploadFields.forEach(item => {
            const label = item.querySelector('.el-form-item__label');
            if (!label) return;

            // 创建 MutationObserver 监听样式变化
            const observer = new MutationObserver(mutations => {
              mutations.forEach(mutation => {
                if (mutation.type === 'attributes' && mutation.attributeName === 'style') {
                  // 样式被修改，重新应用
                  const currentDisplay = label.style.display;
                  const currentLineHeight = label.style.lineHeight;
                  const currentPaddingTop = label.style.paddingTop;

                  // 如果不是我们设置的值，重新设置
                  if (
                    currentDisplay !== 'inline-block' ||
                    currentLineHeight !== '20px' ||
                    currentPaddingTop !== '10px'
                  ) {
                    label.style.setProperty('display', 'inline-block', 'important');
                    label.style.setProperty('padding-top', '10px', 'important');
                    label.style.setProperty('line-height', '20px', 'important');
                    label.style.setProperty('height', 'auto', 'important');
                    label.style.setProperty('vertical-align', 'top', 'important');

                    item.style.setProperty('display', 'flex', 'important');
                    item.style.setProperty('flex-direction', 'row', 'important');
                    item.style.setProperty('align-items', 'flex-start', 'important');

                    const content = item.querySelector('.el-form-item__content');
                    if (content) {
                      content.style.setProperty('display', 'inline-block', 'important');
                      content.style.setProperty('vertical-align', 'top', 'important');
                    }
                  }
                }
              });
            });

            // 开始监
            observer.observe(label, {
              attributes: true,
              attributeFilter: ['style']
            });
            observer.observe(item, {
              attributes: true,
              attributeFilter: ['style']
            });

            // 保存 observer 引用，用于清
            if (!this._uploadStyleObservers) {
              this._uploadStyleObservers = [];
            }
            this._uploadStyleObservers.push(observer);
          });
        });
      } catch (e) {
        console.error('[savePreview] startUploadStyleMonitor error:', e);
      }
    },

    // 20260205-陈伟华-应用字段级标签对齐（预览页面）
    // 功能：根据字段级和表单级配置，应用标签对齐样
    // 优先级：字段级labelPosition > 表单级labelPosition
    applyFieldLabelPosition() {
      this.$nextTick().then(() => {
        // 20260205-陈伟华-检查DOM是否已渲染
        if (!this.$el || !this.$el.querySelectorAll) {
          return;
        }

        try {
          // 20260205-陈伟华-只选择当前表单内的元素
          const formEl = this.$refs.form && this.$refs.form.$el;
          if (!formEl) return;

          const columnList = formCommon.getFormColumnList(this.widgetForm);
          const allFormItems = formEl.querySelectorAll('.el-form-item');
          // 20260205-陈伟华-默认值为 5px，如果明确设置了 rowGutter 则使用设置的值
          const rowGutter =
            this.widgetForm.rowGutter !== undefined && this.widgetForm.rowGutter !== null
              ? this.widgetForm.rowGutter
              : 5; // 默认 5px

          columnList.forEach((column, index) => {
            if (allFormItems[index]) {
              const formItem = allFormItems[index];
              const label = formItem.querySelector('.el-form-item__label');
              const content = formItem.querySelector('.el-form-item__content');

              if (!label || !content) return;

              // 20260205-陈伟华-特殊处理：upload类型字段强制使用flex-start对齐
              // 原因：上传按钮高度较大，使用center会导致标签位置不合
              const isUploadField = column.type === 'upload';

              // 20260205-陈伟华-为upload字段添加特殊class，便于CSS选择器识
              if (isUploadField) {
                formItem.classList.add('upload-field');
                // 20260205-陈伟华-upload字段使用 inline-block 布局，不使用 flex
                // 这样可以避免Fc 的样式冲
                return; // 跳过后续flex 布局设置，让 CSS forceFixUploadAlignment 处理
              }
              formItem.classList.remove('upload-field');

              // 确定最终使用的对齐方式（字段级优先于表单级
              const finalPosition = column.labelPosition || this.widgetForm.labelPosition || 'left';
              const labelWidth = column.labelWidth || this.widgetForm.labelWidth || 120;

              // 20260205-陈伟华-不使用cssText，逐个设置样式，避免覆盖间
              if (finalPosition === 'top') {
                // 顶部对齐：标签在字段上方
                formItem.style.display = 'flex';
                formItem.style.flexDirection = 'column';
                formItem.style.alignItems = 'flex-start';
                formItem.style.marginBottom = `${rowGutter}px`;

                label.style.float = 'none';
                label.style.display = 'block';
                label.style.textAlign = 'left';
                label.style.paddingBottom = '10px';
                label.style.paddingTop = '';
                label.style.width = '100%';
                label.style.lineHeight = '';

                content.style.marginLeft = '0';
                content.style.display = 'block';
                content.style.width = '100%';
              } else if (finalPosition === 'left') {
                // 左对齐：标签在左侧，文本左对
                formItem.style.display = 'flex';
                formItem.style.flexDirection = 'row';
                // 20260205-陈伟华-upload字段使用flex-start，其他字段使用center
                formItem.style.alignItems = isUploadField ? 'flex-start' : '';
                formItem.style.marginBottom = `${rowGutter}px`;

                // 20260205-陈伟华-关键修复：upload字段的标签要inline-block
                if (isUploadField) {
                  label.style.display = 'inline-block';
                  label.style.verticalAlign = 'top';
                } else {
                  label.style.display = '';
                  label.style.verticalAlign = '';
                }
                label.style.float = 'none';
                label.style.textAlign = 'left';
                label.style.width = `${labelWidth}px`;
                label.style.flexShrink = '0';
                label.style.marginRight = '0';
                label.style.paddingBottom = '';
                // 20260205-陈伟华-upload字段标签添加顶部padding，与按钮对齐
                if (isUploadField) {
                  label.style.paddingTop = '10px';
                  // 20260205-陈伟华-关键修复：使用具体像素
                  label.style.lineHeight = '20px';
                  label.style.height = 'auto';
                } else {
                  label.style.paddingTop = '';
                  label.style.lineHeight = '';
                  label.style.height = '';
                }

                // 20260205-陈伟华-内容区域也要设置正确display
                if (isUploadField) {
                  content.style.display = 'inline-block';
                  content.style.verticalAlign = 'top';
                } else {
                  content.style.display = '';
                  content.style.verticalAlign = '';
                }
                content.style.marginLeft = '0';
                content.style.flex = '1';
              } else if (finalPosition === 'right') {
                // 右对齐：标签在左侧，文本右对
                formItem.style.display = 'flex';
                formItem.style.flexDirection = 'row';
                // 20260205-陈伟华-upload字段使用flex-start，其他字段保持默认对齐
                formItem.style.alignItems = isUploadField ? 'flex-start' : '';
                formItem.style.marginBottom = `${rowGutter}px`;

                // 20260205-陈伟华-关键修复：upload字段的标签要inline-block
                if (isUploadField) {
                  label.style.display = 'inline-block';
                  label.style.verticalAlign = 'top';
                } else {
                  label.style.display = '';
                  label.style.verticalAlign = '';
                }
                label.style.float = 'none';
                label.style.textAlign = 'right';
                label.style.width = `${labelWidth}px`;
                label.style.flexShrink = '0';
                label.style.marginRight = '0';
                label.style.paddingBottom = '';
                // 20260205-陈伟华-upload字段标签添加顶部padding，与按钮对齐
                if (isUploadField) {
                  label.style.paddingTop = '10px';
                  // 20260205-陈伟华-关键修复：使用具体像素
                  label.style.lineHeight = '20px';
                  label.style.height = 'auto';
                } else {
                  label.style.paddingTop = '';
                  label.style.lineHeight = '';
                  label.style.height = '';
                }

                // 20260205-陈伟华-内容区域也要设置正确display
                if (isUploadField) {
                  content.style.display = 'inline-block';
                  content.style.verticalAlign = 'top';
                } else {
                  content.style.display = '';
                  content.style.verticalAlign = '';
                }
                content.style.marginLeft = '0';
                content.style.flex = '1';
              }
            }
          });
        } catch (e) {
          console.error('[savePreview] applyFieldLabelPosition error:', e);
        }
      });
    },
    // 20260113-陈伟华-处理upload字段的下载和删除按钮
    handleUploadButtons() {
      const self = this;
      this.$nextTick().then(() => {
        setTimeout(() => {
          // 20260113-陈伟华-收集所有upload字段的文件数据，后端返回格式是{label:文件 value:文件路径}
          const fileUrlMap = {};
          for (const key in this.widgetModels) {
            const val = this.widgetModels[key];
            if (Array.isArray(val)) {
              val.forEach(file => {
                if (file && typeof file === 'object') {
                  // 后端返回的是label和value
                  const name = file.label || file.name || '';
                  const url = file.value || file.url || '';
                  if (name && url) {
                    fileUrlMap[name] = url;
                  }
                }
              });
            }
          }

          // 获取所有upload字段的文件列表项
          const uploadItems = document.querySelectorAll('.el-upload .el-upload-list__item');

          uploadItems.forEach(item => {
            // 检查是否已经添加过下载按钮
            if (item.querySelector('.custom-download-btn')) {
              return;
            }

            // 获取文件名链接元
            const fileNameEl = item.querySelector('.el-upload-list__item-name');
            if (!fileNameEl) return;

            // 20260113-陈伟华-获取文件
            let fileName = fileNameEl.innerText || fileNameEl.textContent || '';
            fileName = fileName.trim();

            // 20260113-陈伟华-从映射中获取文件URL
            let fileUrl = fileUrlMap[fileName] || '';
            if (!fileUrl) {
              // 尝试模糊匹配
              for (const name in fileUrlMap) {
                if (name.includes(fileName) || fileName.includes(name)) {
                  fileUrl = fileUrlMap[name];
                  break;
                }
              }
            }

            // 20260113-陈伟华-修复下载URL
            if (fileUrl && !fileUrl.startsWith('http')) {
              if (!fileUrl.startsWith('/api')) {
                fileUrl = `/api${fileUrl.startsWith('/') ? '' : '/'}${fileUrl}`;
              }
            }

            // 20260113-陈伟华-创建下载按钮，添加到文件名元素内
            const downloadBtn = document.createElement('i');
            downloadBtn.className = 'el-icon-download custom-download-btn';
            downloadBtn.style.cssText = 'color: #1890ff; cursor: pointer; font-size: 14px; margin-left: 5px;';
            downloadBtn.title = '下载';
            fileNameEl.appendChild(downloadBtn);

            // 20260113-陈伟华-绑定点击事件，使用fetch下载保留原文件名
            const downloadUrl = fileUrl;
            const downloadName = fileName;
            downloadBtn.addEventListener('click', function (e) {
              e.preventDefault();
              e.stopPropagation();
              if (downloadUrl) {
                // 20260113-陈伟华-使用fetch下载文件，保留原文件
                fetch(downloadUrl)
                  .then(response => response.blob())
                  .then(blob => {
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = downloadName; // 使用原文件名
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    window.URL.revokeObjectURL(url);
                  })
                  .catch(err => {
                    console.error('下载失败:', err);
                    window.open(downloadUrl, '_blank');
                  });
              } else {
                self.$message.warning('文件URL为空，无法下载');
              }
            });

            // 20260113-陈伟华-根据readonly状态控制删除按
            const deleteBtn = item.querySelector('.el-icon-close');
            if (deleteBtn && self.readOnly) {
              deleteBtn.style.display = 'none';
            }
          });
        }, 800);
      });
    },

    // 20260114-陈伟华-性能优化：批量应用字段样式，避免多个setTimeout导致逐行渲染
    applyPendingStyles() {
      try {
        for (const col of this.pendingStyleColumns) {
          this.applyColumnStyle(col);
        }
        this.pendingStyleColumns = [];
      } catch (e) {
        console.error('[savePreview] applyPendingStyles error:', e);
      }
    },

    // 20260114-陈伟华-性能优化：单个字段样式应用（从原setColumnAttributeVal提取的DOM操作逻辑
    applyColumnStyle(col) {
      try {
        const targetClass = document.getElementsByClassName(col.class);
        const arr = Array.prototype.slice.call(targetClass);
        if (!arr[0]) return;

        const arrChildren = Array.prototype.slice.call(arr[0].children);
        const sonChildren = arrChildren[0] ? Array.prototype.slice.call(arrChildren[0].children) : [];
        const allChildren = Array.prototype.slice.call(sonChildren);

        let bgColor = null;
        if (col.readonly) {
          bgColor = col.readOnlyColor;
        } else if (col.required) {
          bgColor = col.requiredColor;
        } else if (col.notColor) {
          bgColor = col.notColor;
        }

        if (bgColor) {
          for (const i in arrChildren) {
            if (arrChildren[i] && arrChildren[i].style) arrChildren[i].style.backgroundColor = bgColor;
          }
          for (const i in allChildren) {
            if (allChildren[i] && allChildren[i].style) allChildren[i].style.backgroundColor = bgColor;
          }
          if (sonChildren[0] && sonChildren[0].style) {
            sonChildren[0].style.backgroundColor = bgColor;
          }
          if (arrChildren[0] && arrChildren[0].style) {
            arrChildren[0].style.backgroundColor = bgColor;
          }

          // datetime类型特殊处理
          if (col.type == 'datetime' && arrChildren[0] && arrChildren[0].style) {
            arrChildren[0].style.backgroundColor = '';
          }
          // number类型特殊处理
          if (col.type == 'number' && arrChildren[2] && arrChildren[2].children) {
            const num = Array.prototype.slice.call(arrChildren[2].children);
            if (num[0] && num[0].style) num[0].style.backgroundColor = bgColor;
          }
        }
      } catch (e) {
        console.error('[savePreview] applyColumnStyle error:', e);
      }
    },

    getFieldConfig(key) {
      for (const column of this.widgetForm.column) {
        if (column.prop === key) {
          return column;
        }
      }
    },
    getMutationField(oldValue, newValue) {
      if (!oldValue || !newValue) {
        return;
      }
      const mutationValue = {};
      for (const key in newValue) {
        if (typeof newValue[key] !== 'object' && oldValue[key] !== newValue[key]) {
          mutationValue[key] = newValue[key];
        }
      }
      return mutationValue;
    },
    getSelectorByField(key) {
      const selfSelectors = [];
      const passiveSelectors = [];
      // 判断是否绑定数据选择
      for (const [selectorId, selector] of Object.entries(this.selectorDataMap)) {
        for (const formColumn of selector.columns) {
          if (formColumn.prop === key) {
            selfSelectors.push(selector);
          }
        }
        // 判断是否作为选择器筛选条

        for (const column of selector.selector.columnList) {
          if (column.valueType === 4 && column.value.field === key) {
            passiveSelectors.push(selector);
          }
        }
      }
      return { selfSelectors, passiveSelectors };
    },
    autoAssign(data, autoAssign) {
      const assignFields = [];
      const assignSubForms = {};
      for (const [index, column] of data.tableColumnName.entries()) {
        if (column.quote) {
          for (const formColumn of this.widgetForm.column) {
            if (formColumn.type !== 'dynamic' && formColumn.label === column.columnName) {
              assignFields.push({ prop: formColumn.prop, index });
            } else if (formColumn.type === 'dynamic') {
              if (!assignSubForms[formColumn.prop]) {
                assignSubForms[formColumn.prop] = [];
              }

              for (const subFormColumn of formColumn.children.column) {
                if (subFormColumn.label == column.columnName) {
                  assignSubForms[formColumn.prop].push({ prop: subFormColumn.prop, index });
                  break;
                }
              }
            }
          }
        }
      }
      let row = null;
      if (data.dataList.length > 0) {
        row = data.dataList[0];
      }
      for (const assignField of assignFields) {
        const fieldConfig = this.getFieldConfig(assignField.prop);
        // console.log(fieldConfig,'fieldConfig');
        // todo 需要判断是否覆盖
        if (fieldConfig && fieldConfig.assignOverride) {
          if (Array.isArray(row) && row[assignField.index]) {
            // console.log(row,'row','22222222');
            this.widgetModels[assignField.prop] = row[assignField.index];
            // console.log(this.widgetModels[assignField.prop],'this.widgetModels[assignField.prop]');
          } else {
            this.widgetModels[assignField.prop] = '';
          }
        }
      }
      const subFormData = {};

      for (const row of data.dataList) {
        for (const [subFormProp, assignSubFields] of Object.entries(assignSubForms)) {
          const newRow = {};
          for (const assignSubField of assignSubFields) {
            newRow[assignSubField.prop] = row[assignSubField.index];
          }
          newRow.$cellEdit = true;
          if (!Array.isArray(subFormData[subFormProp])) {
            subFormData[subFormProp] = [newRow];
          } else {
            subFormData[subFormProp].push(newRow);
          }
        }
      }
      if (Object.keys(subFormData).length === 0) {
        // todo 判断追加还是覆盖还是局部更
        for (const prop in assignSubForms) {
          const fieldConfig = this.getFieldConfig(prop);
          // console.log(fieldConfig,'fieldConfig');
          if (fieldConfig.assignType === 'override') {
            this.widgetModels[prop] = [];
          }
        }
      } else {
        for (const [prop, data] of Object.entries(subFormData)) {
          const fieldConfig = this.getFieldConfig(prop);
          if (fieldConfig.assignType === 'override') {
            this.widgetModels[prop] = data;
          } else if (fieldConfig.assignType === 'append') {
            this.widgetModels[prop] = this.widgetModels[prop].concat(data);
          }
        }
      }
    },
    async relationFieldAutoAssign(val) {
      const mutationValue = this.getMutationField(this.formDataCache, val);
      // console.log('Ok', mutationValue);
      if (this.readOnly != 'true') {
        if (mutationValue) {
          for (let [key, value] of Object.entries(mutationValue)) {
            const fieldConfig = this.getFieldConfig(key);
            const selectors = this.getSelectorByField(key);
            // 判断是否绑定选择
            if (selectors.selfSelectors.length > 0) {
            }
            // 判断是否作为选择器筛选条
            if (selectors.passiveSelectors.length > 0) {
              // console.log(selectors,'selectors');

              for (const selector of selectors.passiveSelectors) {
                // 20260113-Kiro-检查该关联字段值是否已经触发过查询，防止重复触发覆盖用户修改的数据
                const selectorKey = `${selector.selector.orderId}_${key}`;
                const currentValue = String(value);
                if (this.triggeredSelectorValues[selectorKey] === currentValue) {
                  // 该字段值已经触发过查询，跳
                  console.log('[relationFieldAutoAssign] 跳过重复触发，字', key, '', currentValue);
                  continue;
                }

                const conditions = [];
                // console.log(selector.selector,'selector.selector');
                if (!selector.selector.autoAssign) {
                  for (const column of selector.selector.columnList) {
                    if (column.autoAssign) {
                      if (column.valueType === 4 && column.value.field === key) {
                        // 需要判断between的情况下获取另一条数
                        if (column.qeType === 'between' && this.widgetModels[column.otherValue.field]) {
                          value = `${value}|${this.widgetModels[column.otherValue.field]}`;
                        }
                        conditions.push({ column: column.column, operation: column.qeType, value });
                      } else if (column.valueType === 2) {
                        conditions.push({ column: column.column, operation: column.qeType, value: column.fileValue });
                      } else {
                        conditions.push({ column: column.column, operation: column.qeType, value: column.value });
                      }
                    }
                  }
                  if (conditions.length === 0) {
                    return;
                  }
                  for (const i in conditions) {
                    if (conditions[i].value == '') {
                      return;
                    }
                  }
                }
                const { data } = await getSelectorData({ id: selector.selector.orderId, conditionList: conditions });
                // 2025-12-14-陈伟华-增加空值检查，防止 data null 时访问属性报
                if (!data) {
                  console.warn('getSelectorData 返回空数据');
                  return;
                }

                // 20260113-Kiro-记录已触发的关联字段值，防止重复触发
                this.triggeredSelectorValues[selectorKey] = currentValue;

                // 20260113-Kiro-数据选择器自动填充不记录日志
                // 真正的数据变化日志由后端保存时记录（getFormValueChange方法
                // 前端只负责触发数据填充，不重复记录日

                this.autoAssign(data, selector.selector.autoAssign);
              }
            }
          }
        }
      }

      this.formDataCache = JSON.parse(JSON.stringify(val));
    },
    async initAutoAssign(formColumns) {
      const selectorDataMap = {};
      for (const column of formColumns) {
        if (Array.isArray(column.selectors) && column.selectors.length > 0) {
          for (const selector of column.selectors) {
            if (selectorDataMap[selector.orderId]) {
              selectorDataMap[selector.orderId].columns.push(column);
            } else {
              const response = await getDataSelectorByid(selector.orderId);
              if (response.data) {
                const selector = response.data;
                // console.log(selector, 'selector');
                for (let columnConfig of selector.columnList) {
                  columnConfig = this.parseColumnConfig(columnConfig);
                  // console.log(columnConfig,'columnConfig');
                }

                selectorDataMap[selector.orderId] = { columns: [column], selector };
              }
            }
          }
        }
      }

      for (const [orderId, selector] of Object.entries(selectorDataMap)) {
        const conditions = [];
        if (!selector.selector.autoAssign) {
          for (const column of selector.selector.columnList) {
            if (column.autoAssign) {
              if (column.valueType === 2) {
                conditions.push({ column: column.column, operation: column.qeType, value: column.fileValue });
              } else if (column.valueType !== 4) {
                conditions.push({ column: column.column, operation: column.qeType, value: column.value });
              }
            }
          }
          if (conditions.length === 0) {
            this.selectorDataMap = selectorDataMap;
            return;
          }
        }
        const { data } = await getSelectorData({ id: selector.selector.orderId, conditionList: conditions });
        // 20260113-Kiro-initAutoAssign是表单初始化时自动触发的，不记录日志
        // 因为这是系统加载数据，不是用户操
        if (data) {
          this.autoAssign(data, selector.selector.autoAssign);
        }
      }
      this.selectorDataMap = selectorDataMap;

      // 20260113-Kiro-初始化时记录所有关联字段的当前值，防止后续重复触发
      this.initTriggeredSelectorValues();
    },
    // 20260113-Kiro-初始化已触发的关联字段值记
    initTriggeredSelectorValues() {
      if (!this.selectorDataMap || Object.keys(this.selectorDataMap).length === 0) {
        return;
      }
      for (const [selectorId, selector] of Object.entries(this.selectorDataMap)) {
        if (selector.selector && selector.selector.columnList) {
          for (const column of selector.selector.columnList) {
            // valueType === 4 表示关联表单字段
            if (column.valueType === 4 && column.value && column.value.field) {
              const fieldKey = column.value.field;
              const currentValue = this.widgetModels[fieldKey];
              if (currentValue !== undefined && currentValue !== null && currentValue !== '') {
                const selectorKey = `${selectorId}_${fieldKey}`;
                this.triggeredSelectorValues[selectorKey] = String(currentValue);
                console.log('[initTriggeredSelectorValues] 记录初始值，字段:', fieldKey, '', currentValue);
              }
            }
          }
        }
      }
    },
    parseColumnConfig(config) {
      const valueTypeMap = {
        1: value => value,
        2: value => {
          const [fileId, sheet, cell] = value.split('!');
          return {
            fileId,
            sheet,
            cell
          };
        },
        3: value => value,
        4: value => {
          const data = {};
          const splitedValue = value.split('!');
          if (splitedValue.length === 2) {
            data.form = splitedValue[0];
            data.field = splitedValue[1];
          } else if (splitedValue.length === 4) {
            data.process = splitedValue[0];
            data.step = splitedValue[1];
            data.form = splitedValue[2];
            data.field = splitedValue[3];
          }
          return data;
        }
      };
      if (config.value) {
        if (config.qeType === 'between') {
          let [value, otherValue] = config.value.split('|');
          const values = value.split('!');
          const otherValues = otherValue.split('!');
          const valueType = values.shift();
          const otherValueType = otherValues.shift();
          value = values.join('!');
          otherValue = otherValues.join('!');
          config.value = valueTypeMap[valueType](value);
          config.otherValue = valueTypeMap[otherValueType](otherValue);
        } else {
          config.value = valueTypeMap[config.valueType](config.value);
        }
      }
      return config;
    },
    // 20260528-迁移到Vue3：使用Pinia store
    userInfo() {
      const authStore = useAuthStore();
      return authStore.userInfo;
    },
    //= ========================初始化widgetForm 开=============================
    getData() {
      formId = dataIsNull(this.$route.query.formId);
      formVersion = dataIsNull(this.$route.query.version);
      const preview = dataIsNull(this.$route.query.preview);
      const seqId = dataIsNull(this.$route.query.seqId);
      if (seqId) {
        this.getFormDataBySEQID(seqId);
      }
      if (formId != null && preview != undefined && preview && !seqId) {
        this.loadFromPreviewData();
      }
    },
    getSaveFlag() {
      if (this.saveFlag) {
        this.saveFlag = false;
        return true;
      }
      return false;
    },
    getFormDataBySEQID(seqId) {
      const jon = new Object();
      jon.formId = formId;
      jon.formVersion = formVersion;
      jon.seqId = seqId;
      const curStepInfo = { formId, formVersion };

      // 获取表单
      formDesignApi
        .getFormDataBySEQID(jon)
        .then(response => {
          const resultCode = response.code;
          if (resultCode == '0') {
            let dataJson = response.data.content;
            if (dataJson != null && dataJson != '') {
              dataJson = JSON.parse(dataJson);
              let data = formCommon.analyzeFormJson(dataJson, this.marcoCallBackFun, null);

              // 20260124-陈伟华-修复：深拷贝整个data对象，避免Fc的deepClone方法报只读属性错
              if (data) {
                data = JSON.parse(JSON.stringify(data));
              }

              const formJson = data && data.formJson ? data.formJson : null;
              const fromCalFormulaArr = data && data.fromCalFormulaArr ? data.fromCalFormulaArr : null;

              if (formJson != null) {
                this.resolveData(formJson, fromCalFormulaArr, false, null, curStepInfo);
              } else {
                this.nodata = true;
              }
              this.handlePreview();
            }
          } else {
            this.nodata = true;
            this.$message.error(response.message);
          }
        })
        .catch(error => {
          this.nodata = true;
          // this.$message.error('加载表单数据失败');
        });
    },
    loadFromPreviewData() {
      const jon = new Object();
      jon.formId = formId;
      jon.version = formVersion;

      const curStepInfo = { formId, formVersion };

      // 获取表单
      formDesignApi
        .formContentView(jon)
        .then(response => {
          const resultCode = response.code;
          if (resultCode == '0') {
            let dataJson = response.data;
            if (dataJson != null && dataJson != '') {
              dataJson = JSON.parse(dataJson);
              let data = formCommon.analyzeFormJson(dataJson, this.marcoCallBackFun, null);

              // 20260124-陈伟华-修复：深拷贝整个data对象，避免Fc的deepClone方法报只读属性错
              if (data) {
                data = JSON.parse(JSON.stringify(data));
              }

              const formJson = data && data.formJson ? data.formJson : null;
              const fromCalFormulaArr = data && data.fromCalFormulaArr ? data.fromCalFormulaArr : null;

              if (formJson != null) {
                this.resolveData(formJson, fromCalFormulaArr, false, null, curStepInfo);
              } else {
                this.nodata = true;
              }
              this.handlePreview();
            }
          } else {
            this.nodata = true;
            this.$message.error(response.message);
          }
        })
        .catch(error => {
          this.nodata = true;
          // this.$message.error('加载表单数据失败');
        });
    },
    clearData() {
      this.widgetForm.column = undefined;
      this.widgetModels = undefined;
      this.oldWidgetModels = undefined;
    },
    resolveData(formJson, fromCalFormulaArr, readOnly, formFieldDataSources, initProcessStepFormFieldVal, curStepInfo) {
      // 20260124-陈伟华-修复说明：formJson已在analyzeFormContent中深拷贝
      // 但在赋值给Vue响应式对象时需要再次深拷贝，防止Vue冻结对象

      if (['', null, undefined].includes(fromCalFormulaArr)) {
        this.fromCalFormulaArr = [];
      } else {
        this.fromCalFormulaArr = fromCalFormulaArr;
      }
      // 多分组转标签
      if (formJson.group && formJson.group.length > 0 && formJson.tabs) {
        formJson.group.forEach(g => {
          delete g.display;
        });
      }
      const formKeys = [
        'formType',
        'labelPosition',
        'labelWidth',
        'gutter',
        'rowGutter', // 20260205-陈伟华-添加项之间上下间距配
        'card',
        'type',
        'position',
        'tabs',
        'tableAttributes',
        'column',
        'group',
        'table',
        'noTermNum',
        'termNum'
      ];
      formKeys.forEach(key => {
        if (formJson[key] !== undefined) {
          // 20260124-陈伟华-终极修复v6：在赋值给Vue响应式对象前再次深拷贝
          // 原因：Vue的响应式系统可能在赋值时冻结对象，必须创建全新副
          if (Array.isArray(formJson[key]) || (typeof formJson[key] === 'object' && formJson[key] !== null)) {
            this.widgetForm[key] = JSON.parse(JSON.stringify(formJson[key]));
          } else {
            this.widgetForm[key] = formJson[key];
          }
        }
      });

      // 20251223-修复：替换所有上传组件的 action 为公共上传接
      this.fixUploadAction(this.widgetForm);

      this.widgetModels = {};

      if (formJson.column.length + formJson.group.length + formJson.table.length > 0) {
        // 20260205-陈伟华-先显示loading，避免字段延时显示造成卡顿
        this.loadingFlag = true;
        this.loadingMsg = '正在加载表单...';

        this.previewVisible = true;
        this.nodata = false;

        // 20260205-陈伟华-延迟隐藏loading，确保表单完全渲
        this.$nextTick().then(() => {
          setTimeout(() => {
            // 应用样式
            this.applyFieldStyles();
            // 预览与编辑一致：DOM 就绪后再应用分组头背景色/标题样式，避免取不到 Fc-group__header
            if (this.widgetForm.formType === 'tabs' && this.widgetForm.column && this.widgetForm.column[0]) {
              this.toSetGroupStyle(this.widgetForm.column[0].prop);
            } else if (this.widgetForm.formType === 'group') {
              this.toSetGroupStyle();
            }
            // 再延迟一点隐藏loading，确保样式已应用
            setTimeout(() => {
              this.loadingFlag = false;
            }, 300);
          }, 200);
        });
      } else {
        this.previewVisible = false;
        this.nodata = true;
        this.loadingFlag = false;
      }

      this.setColumnAttribute(readOnly, formFieldDataSources, initProcessStepFormFieldVal, curStepInfo);
      this.initFromCalFormulaArr();

      // 20260124-陈伟华-终极修复v7：在setColumnAttribute之后再次深拷贝column
      // 原因：setColumnAttribute可能修改了column的引用，导致冻结对象被引
      if (this.widgetForm.column && Array.isArray(this.widgetForm.column)) {
        this.widgetForm.column = JSON.parse(JSON.stringify(this.widgetForm.column));
      }
      if (this.widgetForm.group && Array.isArray(this.widgetForm.group)) {
        this.widgetForm.group = JSON.parse(JSON.stringify(this.widgetForm.group));
      }
      if (this.widgetForm.table && Array.isArray(this.widgetForm.table)) {
        this.widgetForm.table = JSON.parse(JSON.stringify(this.widgetForm.table));
      }

      if (this.widgetForm.formType == 'tabs') {
        for (const i in this.widgetForm.column) {
          if (this.widgetForm.column[i].option.formType != 'group') {
            delete this.widgetForm.column[i].option.group;
          }
        }
        this.handleTabsChange(this.widgetForm.column[0]);
      } else {
        this.toSetGroupStyle();
      }

      // 20260124-陈伟华-性能优化：只调用一forceUpdate，避免频繁重新渲
      this.$nextTick().then(() => {
        this.$forceUpdate();
      });
    },

    // 设置字段属
    setColumnAttribute(readOnly, formFieldDataSources, initProcessStepFormFieldVal, curStepInfo) {
      // 20260114-陈伟华-性能优化：重置样式收集数
      this.pendingStyleColumns = [];

      const columnJson = formCommon.getFormColumnList(this.widgetForm);
      for (const i in columnJson) {
        this.setColumnAttributeVal(
          columnJson[i],
          readOnly,
          formFieldDataSources,
          initProcessStepFormFieldVal,
          curStepInfo
        );

        const comType = columnJson[i].type;
        if (comType == 'dynamic') {
          const dynamicProp = columnJson[i].prop;
          const childrens = columnJson[i].children;
          if (childrens != undefined) {
            const childrenColumnArr = childrens.column;
            for (const k in childrenColumnArr) {
              childrenColumnArr[k].dynamicProp = dynamicProp;
              this.setColumnAttributeVal(
                childrenColumnArr[k],
                readOnly,
                formFieldDataSources,
                initProcessStepFormFieldVal,
                curStepInfo
              );
            }
          }
        }
      }

      // 20260113-陈伟华-处理upload字段的下载和删除按钮
      this.handleUploadButtons();

      // 20260114-陈伟华-性能优化：统一设置所有字段样式，避免多个setTimeout导致逐行渲染
      if (this.pendingStyleColumns.length > 0) {
        this.$nextTick().then(() => {
          setTimeout(() => {
            this.applyPendingStyles();
          }, 500);
        });
      }
    },
    // 设置字段属
    setColumnAttributeVal(columnJsonObj, readOnly, formFieldDataSources, initProcessStepFormFieldVal, curStepInfo) {
      const cType = columnJsonObj.type;
      const cProp = columnJsonObj.prop;
      if (initProcessStepFormFieldVal != undefined && initProcessStepFormFieldVal != null) {
        const _value = initProcessStepFormFieldVal[cProp];
        if (_value != undefined) {
          columnJsonObj.valueDefault = _value;
        }
      }

      // 重新设置字典
      this.setDicData(columnJsonObj, formFieldDataSources, curStepInfo);

      // 隐藏上传按钮
      if (cType == 'upload') formCommon.hideUploadButton(columnJsonObj);

      // 设置是否只读
      if (readOnly) formCommon.setReadOnly(columnJsonObj, cType, readOnly);

      // 重新设置标签显示的
      formCommon.setColumnWidgetModels(columnJsonObj, this.widgetModels, this.userInfo());

      // 公式计算
      this.setCalculateMethodSqlData(columnJsonObj);

      // 字段点击事件
      columnJsonObj.click = $e => {
        this.handleColumnClick($e.value, $e.column, readOnly);
      };

      // 20260202-陈伟华-为用户选择器和部门选择器添加后置图
      // 只有在非只读且非禁用状态下才显示图标和允许选择
      if (
        ['userSelector', 'deptSelector'].includes(columnJsonObj.type) &&
        !readOnly &&
        !columnJsonObj.disabled &&
        !columnJsonObj.readonly
      ) {
        // 使用append添加占位符，稍后替换为图
        columnJsonObj.append = 'icon-placeholder';

        // 添加唯一class 用于定位
        const uniqueClass = `selector-append-${columnJsonObj.prop}`;
        if (!columnJsonObj.class) {
          columnJsonObj.class = uniqueClass;
        } else {
          columnJsonObj.class += ` ${uniqueClass}`;
        }

        // 20260202-陈伟华-使用 $nextTick DOM 渲染后替换为图标并添加点击事
        this.$nextTick().then(() => {
          setTimeout(() => {
            // 通过唯一 class 精确查找对应的输入框
            const formItem = document.querySelector(`.${uniqueClass}`);
            if (formItem) {
              const appendEl = formItem.querySelector('.el-input-group__append');
              const inputEl = formItem.querySelector('input');

              if (appendEl) {
                // 替换文字为图
                const iconClass =
                  columnJsonObj.type === 'userSelector' ? 'el-icon-user-solid' : 'el-icon-office-building';
                appendEl.innerHTML = `<i class="${iconClass}"></i>`;

                // 20260202-陈伟华-根据 allowInput 控制输入框是否可编辑
                // allowInput 默认true（可输入），设置false 时不可输
                if (inputEl) {
                  if (columnJsonObj.allowInput === false) {
                    // 不可输入：设置为只读
                    inputEl.setAttribute('readonly', 'readonly');
                    inputEl.style.cursor = 'pointer';
                  } else {
                    // 可输入：移除只读属性（如果有）
                    inputEl.removeAttribute('readonly');
                    inputEl.style.cursor = 'text';
                  }
                }

                // 添加点击事件
                appendEl.onclick = e => {
                  e.stopPropagation();
                  console.log('Append icon clicked for', columnJsonObj.prop);
                  this.handleColumnClick(this.widgetModels[columnJsonObj.prop], columnJsonObj, readOnly);
                };
              }
            }
          }, 500);
        });
      }

      // 字段值改变事
      columnJsonObj.change = $e => {
        this.handleColumnChange($e.value, $e.column);
      };
      // 字段失去焦点事件
      columnJsonObj.blur = $e => {
        this.handleColumnBlur(columnJsonObj);
      };
      // console.log(columnJsonObj, 'columnJsonObj');\

      // 20260114-陈伟华-性能优化：收集样式信息到pendingStyleColumns，统一处理避免多个setTimeout
      // 原代码每个字段都有独立的setTimeout(500ms)，导致样式设置分散执行造成视觉闪烁
      if (this.readOnly != 'true') {
        if (columnJsonObj.readonly || columnJsonObj.required || columnJsonObj.notColor) {
          this.pendingStyleColumns.push({
            class: columnJsonObj.class,
            type: columnJsonObj.type,
            readonly: columnJsonObj.readonly,
            required: columnJsonObj.required,
            notColor: columnJsonObj.notColor,
            readOnlyColor: columnJsonObj.readOnlyColor,
            requiredColor: columnJsonObj.requiredColor
          });
        }
      }

      if (cType == 'dynamic') {
        this.setFcDynamic(columnJsonObj, readOnly);
      }
      if (this.widgetForm.detail) {
        var fcUpload = document.getElementsByClassName('el-upload');
        const elFormLabel = document.getElementsByClassName('el-form-item__label');
        if (this.widgetForm.noTermNum != 0) {
          var elForm = document.getElementsByClassName('el-form-item');

          setTimeout(() => {
            const arr = Array.from(elForm);
            for (const i in arr) {
              if (arr[i].style) {
                arr[i].style.marginBottom = `${this.widgetForm.noTermNum}px`;
              }
            }
          }, 200);
        }
        setTimeout(() => {
          const upload = Array.from(fcUpload);
          for (const j in upload) {
            if (upload[j].style) {
              upload[j].style.position = 'relative';
              upload[j].style.top = '-3px';
            }
          }
          const elLabel = Array.from(elFormLabel);
          for (const k in elLabel) {
            if (elLabel[k].style) {
              elLabel[k].style.fontWeight = '600';
            }
          }
        }, 200);
      } else if (this.widgetForm.termNum != 0) {
        var elForm = document.getElementsByClassName('el-form-item');
        var fcUpload = document.getElementsByClassName('el-upload');

        setTimeout(() => {
          const arr = Array.from(elForm);
          for (const i in arr) {
            if (arr[i].style) {
              arr[i].style.marginBottom = `${this.widgetForm.termNum}px`;
            }
          }
          const upload = Array.from(fcUpload);
          for (const j in upload) {
            if (upload[j].style) {
              upload[j].style.position = 'relative';
              upload[j].style.top = '-3px';
            }
          }
        }, 200);
      }
    },
    // 重新设置字典
    setDicData(columnJson, formFieldDataSources, curStepInfo) {
      const comType = columnJson.type;
      if (comType == 'dynamic') {
        const childrens = columnJson.children;
        if (childrens != undefined) {
          const childrenColumnArr = childrens.column;
          for (const k in childrenColumnArr) {
            this.setComponentDicData(childrenColumnArr[k], formFieldDataSources, curStepInfo);
          }
        }
      } else {
        this.setComponentDicData(columnJson, formFieldDataSources, curStepInfo);
      }
    },
    // 重新设置字典
    setComponentDicData(columnJson, formFieldDataSources, curStepInfo) {
      let dicData = null;
      if (formFieldDataSources && !['', null, undefined].includes(formFieldDataSources[columnJson.prop])) {
        dicData = formFieldDataSources[columnJson.prop].dicData;
      }
      // 根据条件显示隐藏
      if (columnJson.isShowCondition) {
        const condition = columnJson.condition;
        // 20260314-陈伟华-移除调试语句，避免控制台对象堆积导致内存溢出
        // console.log(columnJson,'columnJson.value.');
        for (const i in condition) {
          if (columnJson.value) {
            // 处理不同类型的值：字符串使用trim()，数组转为字符串比较
            let compareValue = columnJson.value;
            if (typeof columnJson.value === 'string') {
              compareValue = columnJson.value.trim();
            } else if (Array.isArray(columnJson.value)) {
              compareValue = columnJson.value.join(',');
            }

            if (compareValue == condition[i].conditionValue) {
              const controlFields = condition[i].controlFields;
              controlFields.forEach(f => {
                const field = this.getColumnByProp(f.key);
                if (field && field != -1) {
                  field.display = true;
                }
              });
            }
          }
        }
      }
      if (!['', null, undefined].includes(dicData)) {
        const params = new Object();
        params.procId = flowId;
        params.stepId = curStepInfo.step;
        params.stepFormId = curStepInfo.formId;
        params.stepFormVersion = curStepInfo.formVersion;
        params.stepFormField = columnJson.prop;
        params.instId = flowInstId;
        params.dataSourceType = 'dicData';
        this.setComponentDicDataVal(columnJson, params, true);
      } else if (['tree'].includes(columnJson.type) && columnJson.dicDataSource) {
        // 表单配置的字典数据来
        if (columnJson.dicDataSource.sourceType == 'excelData') {
          formCommon
            .getExcelData(columnJson.dicDataSource.excelDataSourceOptions, this.widgetModels, columnJson.type)
            .then(arr => {
              columnJson.dicData = arr;
            });
        }
      }
    },
    // 获得指定组件
    getColumnByProp(prop) {
      const columnList = formCommon.getFormColumnList(this.widgetForm);
      let groupList = [];
      if (this.widgetForm.group && this.widgetForm.group.length > 0) {
        groupList = groupList.concat(this.widgetForm.group);
      }
      if (this.widgetForm.formType == 'tabs' && this.widgetForm.column && this.widgetForm.column.length > 0) {
        this.widgetForm.column.forEach(tab => {
          if (tab.option.group && tab.option.group.length > 0) {
            groupList = groupList.concat(tab.option.group);
          }
        });
      }

      let column = this.findObject(columnList, prop, 'prop');
      if (!column) {
        groupList.forEach(g => {
          if (g.prop == prop) {
            column = g;
          }
        });
      }

      return column;
    },
    // 处理点击事件
    handleColumnClick(value, column, readOnly) {
      console.log('handleColumnClick called', { value, column: column?.type, prop: column?.prop, readOnly });
      if (!column) return;
      const type = { cProp: column.prop };

      // 打开链接页面
      if (column.url) this.toJumpUrl(column);

      // 子表单中的组
      if (column.dynamicProp) {
        type.dProp = column.dynamicProp;

        // 打开组件的数据选择器进行数据选择
        if (Array.isArray(column.excelSelectors) && column.excelSelectors.length > 0) {
          this.selectDynamicColumn = this.getColumnByProp(column.dynamicProp);
          column.excelSelectors.forEach(es => {
            es.fuzzyValue = this.widgetModels[es.fuzzyProp];
            es.columnList.forEach(c => {
              c.searchValue = this.widgetModels[c.searchProp];
            });
          });
          this.selectorDataModal = true;
        }
      }

      if (column.type == 'userSelector' && !readOnly && !column.disabled) {
        console.log('Opening userSelector', { userLimitNum: column.multiple ? 0 : 1, selectData: column.selectData });
        this.userLimitNum = column.multiple ? 0 : 1;
        this.$refs.userSelector.show(column.selectData, type);
      }
      if (column.type == 'deptSelector' && !readOnly && !column.disabled) {
        this.deptLimitNum = column.multiple ? 0 : 1;
        this.$refs.deptSelector.show(column.selectData, type);
      }
      // 时间范围初始
      if (column.type == 'timerange' && value.length == 0) {
        const dateValue = moment(new Date()).format(column.valueFormat ? column.valueFormat : 'HH:mm:ss');
        this.$set(this.widgetModels, column.prop, [dateValue, dateValue]);
      }
    },
    // 处理值改变事
    handleColumnChange(value, column) {
      // 20251212-陈伟华-添加try-catch防止错误导致表单状态异常
      try {
        if ([null, undefined].includes(value) || !column) return;

        this.widgetModels[column.prop] = value;
        // 以下类型 必选时 值改变后重新校验radio
        // 20251212-陈伟华-注释掉实时验证，避免触发表单状态异常导致只
        // if (column.required && ['checkbox', 'radio', 'cascader', 'time', 'datetime'].includes(column.type)) {
        //   this.handleFormValidate();
        // }

        // 业务步骤设置的默认
        this.setDefaultDataPropRalation(column);

        // 控件计算
        this.fromCalFormulaArr.forEach(obj => {
          for (const propId in obj) {
            if (propId === column.prop) {
              const calArr = obj[propId];
              for (const key in calArr) {
                const funParamJson = calArr[key];
                this.calCallBackFun(funParamJson.param1, funParamJson.param2);
              }
            }
          }
        });

        // 动态显
        if (column.typeName == 'showHidden') {
          column.controlFields.forEach(f => {
            const columnJsonArr = formCommon.getFormColumnList(this.widgetForm);
            const field = this.getColumnByProp(f.key);
            if (field && field != -1) {
              field.display = value == '1';
            }
          });
        }
        // 根据条件显示隐藏
        if (column.isShowCondition) {
          const condition = column.condition;
          for (const i in condition) {
            // 处理不同类型的值：字符串使用trim()，数组转为字符串比较
            let compareValue = value;
            if (typeof value === 'string') {
              compareValue = value.trim();
            } else if (Array.isArray(value)) {
              compareValue = value.join(',');
            }

            if (compareValue == condition[i].conditionValue) {
              const controlFields = condition[i].controlFields;
              console.log(value, condition[i].conditionValue, 'condition[i].conditionValue', controlFields);

              controlFields.forEach(f => {
                const field = this.getColumnByProp(f.key);
                if (field && field != -1) {
                  field.display = true;
                }
              });
            } else {
              const controlFields = condition[i].controlFields;
              controlFields.forEach(f => {
                const field = this.getColumnByProp(f.key);
                if (field && field != -1) {
                  field.display = false;
                }
              });
            }
          }
        }
      } catch (e) {
        console.error('[savePreview] handleColumnChange error:', e);
      }
    },
    // 处理失去焦点事件
    handleColumnBlur(column) {
      // 业务步骤设置的默认
      this.setDefaultDataPropRalation(column);
    },
    // 公式计算
    setCalculateMethodSqlData(_column) {
      // 判断是否存在计算公式，如果存在则进行计算
      const calculateMethodSqlData = _column.calculateMethodSqlData;
      if (calculateMethodSqlData != undefined && calculateMethodSqlData != null && calculateMethodSqlData != '') {
        const dataParams = new Object();
        dataParams.dataMethod = _column.calculateMethod;
        dataParams.sqlData = calculateMethodSqlData;
        if (_column.curInst) {
          dataParams.flowInstId = flowInstId;
        }
        return flowInstApi
          .getReportValue(JSON.stringify(dataParams))
          .then(response => {
            const resultCode = response.code;
            if (resultCode == '0') {
              const result = calValuePrecision(response.data, _column.precision);
              this.widgetModels[_column.prop] = result;
            }
          })
          .catch(error => {
            this.$message.warning(`${_column.label}控件计算失败`);
          });
      }
    },
    async toJumpUrl(_column) {
      let linkUrl = _column.url;
      const linkUrlParam = await this.getLinkUrlParam(_column);
      if (linkUrlParam != '') {
        if (linkUrl.includes('?')) {
          linkUrl = `${linkUrl}&${linkUrlParam}`;
        } else {
          linkUrl = `${linkUrl}?${linkUrlParam}`;
        }
      }

      const linkage = { href: linkUrl, openMode: 'newPage', linkType: 'url' };
      if (_column.urlPrompt) {
        const urlPromptValue = _column.urlPromptValue ? _column.urlPromptValue : `是否跳转${linkUrl}`;
        this.$confirm(urlPromptValue, '提示', {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning'
        })
          .then(() => {
            openLinkage(linkage);
          })
          .catch(() => {});
      } else {
        openLinkage(linkage);
      }
    },
    async getLinkUrlParam(_column) {
      const _link = _column.link;
      let linkUrlParam = '';
      if (_link != undefined && _link != null) {
        if (_link.linkType == 'file') {
          _link.instId = flowInstId;
          this.loadingFlag = true;
          this.loadingMsg = '正在打开链接，请稍后...';
          await openComponentLink(_link).then(rst => {
            this.loadingFlag = false;
            if (rst.success) {
              const data = rst.data;
              const fileId = rst.data.fileId;
              let fileUrl = rst.data.fileUrl;
              if (fileUrl != null) {
                fileUrl = fileUrl.replace(new RegExp('\\\\', 'gm'), '/');
              }
              linkUrlParam = `mode=view&fileUrl=${fileUrl}&id=${fileId}`;
            }
          });
        } else if (_link.linkType == 'process') {
          const startParams = new Object();
          startParams.procId = _link.processId;
          await startProc(startParams).then(rst => {
            if (rst.success) {
              const uuId = getTimeUUID();
              linkUrlParam = `flowId=${rst.data.procId}&stepId=${rst.data.stepId}&formId=${rst.data.formId}&frmVer=${
                rst.data.frmVer
              }&instId=${rst.data.instId}&taskId=${rst.data.taskId}&stepName=${rst.data.stepName}&start=true&uuId=${
                uuId
              }`;

              this.getProcessLinkColumnRelation(_column, _link, uuId);
            } else {
              this.$message.error(rst.message);
            }
          });
        }
      }
      return linkUrlParam;
    },
    // 导入Excel数据
    importExcelData(_column) {
      // 导入表格数据
      if (Array.isArray(_column.excelDataSourceOptions) && _column.excelDataSourceOptions.length > 0) {
        _column.loading = true;
        const childrenDatas = {};
        const childrens = _column.children;
        if (childrens != undefined) {
          const childrenColumnArr = childrens.column;
          for (const k in childrenColumnArr) {
            const childrenProp = childrenColumnArr[k].prop;

            // 控件计算
            this.fromCalFormulaArr.forEach(obj => {
              for (const propId in obj) {
                const calArr = obj[propId];
                for (const key in calArr) {
                  const funParamJson = calArr[key];
                  if (funParamJson.param2.prop == childrenProp) {
                    this.calCallBackFun(funParamJson.param1, funParamJson.param2);
                  }
                }
              }
            });

            const valueDefault = childrenColumnArr[k].valueDefault;
            if (valueDefault != undefined) {
              childrenDatas[childrenProp] = valueDefault;
            }
          }
        }

        // 根据数据来源获取子表单数
        formCommon.getExcelData(_column.excelDataSourceOptions, this.widgetModels, _column.typee).then(dataArr => {
          // 开始导入数
          this.dealFile(dataArr, _column);
          const dynamicProp = _column.prop;
          if (this.widgetModels[dynamicProp] != undefined) {
            const datas = this.widgetModels[dynamicProp];
            for (const i in datas) {
              for (const key in childrenDatas) {
                datas[i][key] = childrenDatas[key];
              }
            }
          }
          _column.loading = false;
        });
      }
    },
    // 上传附件前的回调
    // 20251224-陈伟华-完善上传校验，禁止上传可执行文件（与后端保持一致）
    uploadBefore(file, done, loading, column) {
      const forbiddenTypes = ['exe', 'js', 'bat', 'cmd', 'sh'];
      const fileType = getFileType(file.name);
      if (forbiddenTypes.includes(fileType)) {
        this.$message.error(`禁止上传此类型的文件${fileType}`);
        loading();
      } else {
        done();
      }
    },
    // 上传的附件查看前的回
    uploadPreview(file, column, done) {
      // 修正 URL：如URL /userfiles 开头，说明是相对路径，需要加/api 前缀以通过代理访问
      let url = file.url;
      if (url && url.indexOf('/userfiles') === 0) {
        url = `/api${url}`;
      }

      // 也是为了修正 Fc 图片预览的路
      if (url !== file.url) {
        file.url = url;
      }

      if (['jpg', 'jpeg', 'png', 'gif'].includes(getFileType(file.name))) {
        done();
      } else {
        window.open(url, '_blank');
      }
    },
    // 20251223-修复：递归替换所有上传组件的 action 为公共上传接
    fixUploadAction(formConfig) {
      // 修复：去/api 前缀，因Fc/全局配置会自动拼接，避免出现 /api/api/...
      const newAction = '/admin/common/upload?direName=formFile';
      const oldActionPattern = /FileUploadServer\/uploadFile/;

      // 处理 column
      if (formConfig.column && Array.isArray(formConfig.column)) {
        formConfig.column.forEach(item => {
          if (item.type === 'upload') {
            // 1. 替换 action
            if (item.action && oldActionPattern.test(item.action)) {
              // console.log('[fixUploadAction] 替换 action:', item.action, '->', newAction);
              item.action = newAction;
            } else if (!item.action) {
              // 如果没有 action，也设置默认
              item.action = newAction;
            }
          }

          // 处理 tabs 类型的嵌
          if (item.option && item.option.column) {
            this.fixUploadAction(item.option);
          }
        });
      }

      // 处理 group
      if (formConfig.group && Array.isArray(formConfig.group)) {
        formConfig.group.forEach(group => {
          if (group.column && Array.isArray(group.column)) {
            group.column.forEach(item => {
              if (item.type === 'upload') {
                // 1. 替换 action
                if (item.action && oldActionPattern.test(item.action)) {
                  // console.log('[fixUploadAction] 替换 group action:', item.action, '->', newAction);
                  item.action = newAction;
                } else if (!item.action) {
                  item.action = newAction;
                }
              }
            });
          }
        });
      }
    },
    //= ========================初始化widgetForm 结束==============================
    async handleFormValidate() {
      let resultValid = false;

      // Safety check: ensure form ref exists
      if (!this.$refs.form) {
        console.warn('Form reference is undefined, skipping validation');
        return true;
      }

      if (this.widgetForm.formType == 'tabs') {
        // 选项卡表单类型的验证
        try {
          await this.$refs.form
            .validate()
            .then(() => {
              resultValid = true;
            })
            .catch(() => {
              resultValid = false;
            });
        } catch (error) {
          console.error('选项卡表单验证出', error);
          resultValid = true; // 验证出错时默认通过，避免阻塞流
        }
      } else if (this.widgetForm.formType == 'table') {
        // 表格表单类型的验-新增支持
        try {
          await new Promise(resolve => {
            if (this.$refs.form && typeof this.$refs.form.validate === 'function') {
              this.$refs.form.validate(resolve);
            } else {
              resolve(true);
            }
          }).then(valid => {
            resultValid = valid;
          });
        } catch (error) {
          console.error('表格表单验证出错:', error);
          resultValid = false;
        }
      } else {
        // 普通表单类型的验证-保持原有逻辑
        try {
          // 20251212-陈伟华-使用Promise包装validate确保异步正确处理
          await new Promise(resolve => {
            this.$refs.form.validate(valid => {
              resultValid = valid;
              resolve(valid);
            });
          });
        } catch (error) {
          console.error('普通表单验证出', error);
          resultValid = true; // 验证出错时默认通过，避免阻塞流
        }
      }

      return resultValid;
    },
    async handlePreviewSubmit() {
      const valid = await this.handleFormValidate();
      if (valid) {
        this.$alert(this.widgetModels).catch(() => {});
      }
    },
    async handleSubmit(form, done) {
      const valid = await this.handleFormValidate();
      if (valid) {
        this.saveFormJson(this.widgetModels, null);
        setTimeout(() => {
          done();
        }, 3000);
      }
    },
    async saveFormData(instParamObj, verify) {
      // 20251212-陈伟华-添加try-catch防止验证错误导致表单状态异常
      try {
        // 20260113-Kiro-数据加载保护：检查数据是否加载完
        if (!this.dataLoadComplete) {
          console.warn('[savePreview] 数据尚未加载完成，禁止提交');
          this.$message.warning('表单数据正在加载中，请稍后再试');
          // 返回特殊状态，让父组件知道是数据未加载完成
          return { status: 'loading', msg: '表单数据正在加载中，请稍后再试' };
        }

        this.saveFlag = false;
        let resultJson = null;
        if (this.$refs.form == undefined) {
          resultJson = this.saveFormJson(new Object(), instParamObj);
        } else {
          for (const key in this.secretWidgetModels) {
            this.widgetModels[key] = this.secretWidgetModels[key];
          }

          if (verify) {
            resultJson = this.saveFormJson(this.widgetModels, instParamObj);
          } else {
            const valid = await this.handleFormValidate();
            if (valid) {
              resultJson = this.saveFormJson(this.widgetModels, instParamObj);
            }
          }
        }

        return resultJson;
      } catch (e) {
        console.error('[savePreview] saveFormData error:', e);
        return null;
      }
    },
    async getFormData() {
      // 20260112-Kiro-数据加载保护：检查数据是否加载完
      if (!this.dataLoadComplete) {
        console.warn('[savePreview] 数据尚未加载完成，禁止获取表单数据');
        this.$message.warning('表单数据正在加载中，请稍后再试');
        return null;
      }

      let resultJson = null;
      const valid = await this.handleFormValidate();

      if (valid) {
        resultJson = this.widgetModels;
      }
      return resultJson;
    },
    loadFormData(
      _flowId,
      _step,
      _formId,
      _formVersion,
      _flowInstId,
      _taskId,
      readOnly,
      flowAllFormList,
      curStepFormFields,
      shareStepId,
      busNo,
      initProcessStepFormFieldVal,
      hideFormBorderFlag
    ) {
      // 20260112-Kiro-数据加载保护：重置加载状
      this.dataLoadComplete = false;
      this.loadingFlag = true;

      this.widgetForm.detail = hideFormBorderFlag;
      this.defaultDataPropRalation = [];
      this.previewVisible = false;
      this.nodata = false;
      this.curStepFormFields = curStepFormFields;
      flowId = _flowId;
      formId = _formId;
      formVersion = _formVersion;
      flowInstId = _flowInstId;
      taskId = _taskId;
      step = _step;

      if (flowId == null || formId == null || formVersion == null) {
        this.nodata = true;
        this.$message.error('Business ID, form ID, or version is missing');
      } else {
        const curStepInfo = new Object();
        curStepInfo.step = _step;
        curStepInfo.taskId = _taskId;
        curStepInfo.formId = _formId;
        curStepInfo.formVersion = _formVersion;

        this.loadFromData(
          this.marcoCallBackFun,
          flowAllFormList,
          curStepFormFields,
          readOnly,
          shareStepId,
          busNo,
          initProcessStepFormFieldVal,
          curStepInfo
        );
      }
    },
    loadFromData(
      marcoCallBackFun,
      nodeTableJson,
      curStepFormFields,
      readOnly,
      shareStepId,
      busNo,
      initProcessStepFormFieldVal,
      curStepInfo
    ) {
      this.fieldDicDataMap = {};
      // 20260112-Kiro-数据加载保护：开始加载时设置加载状
      this.loadingFlag = true;
      this.dataLoadComplete = false; // 标记数据未加载完

      const jon = new Object();
      jon.formId = formId;
      jon.formVersion = formVersion;
      jon.flowId = flowId;
      jon.flowStepId = step;
      jon.nodeTableJson = JSON.stringify(nodeTableJson);
      jon.flowInstId = flowInstId;
      jon.headField = this.headField;
      if (shareStepId == undefined || shareStepId == null) {
        shareStepId = '';
      }
      jon.shareStepId = shareStepId;
      jon.busNo = busNo;

      flowInstApi
        .openWorkFlow(jon)
        .then(response => {
          const resultCode = response.code;
          if (resultCode == '0') {
            const dataJson = response.data;
            // console.log(JSON.parse(dataJson, 'dataJson'));
            this.analyzeFormContent(dataJson, readOnly, curStepFormFields, initProcessStepFormFieldVal, curStepInfo);
          } else {
            this.nodata = true;
            this.$message.error(response.message);
          }
        })
        .catch(error => {
          this.nodata = true;
          // this.$message.error('加载表单数据失败');
        })
        .finally(() => {
          // 20260112-Kiro-数据加载保护：加载完成后关闭加载状
          this.loadingFlag = false;
          this.dataLoadComplete = true;
        });
    },
    getFormFieldDataSource(curStepFormFields, curStepInfo, readOnly) {
      this.defaultValuePropRelation = {};
      const columnJsonArr = formCommon.getFormColumnList(this.widgetForm);
      for (const i in columnJsonArr) {
        const columnJson = columnJsonArr[i];
        const comType = columnJson.type;
        if (!readOnly) {
          if (comType == 'dynamic') {
            const childrens = columnJson.children;
            if (childrens != undefined) {
              const childrenColumnArr = childrens.column;
              for (const k in childrenColumnArr) {
                this.getFormFieldDataSourceVal(childrenColumnArr[k], curStepFormFields, curStepInfo);
              }
            }
          }
          this.getFormFieldDataSourceVal(columnJson, curStepFormFields, curStepInfo);
        }

        // 加密
        const secret = columnJson.secret;
        if (secret != undefined && secret && comType != 'dynamic') {
          const widgetData = this.widgetModels[columnJson.prop];
          if ((widgetData.includes('[') && widgetData.includes(']')) || Array.isArray(widgetData)) {
            this.secretWidgetModels[columnJson.prop] = JSON.parse(JSON.stringify(widgetData));
          } else {
            this.secretWidgetModels[columnJson.prop] = widgetData;
            this.widgetModels[columnJson.prop] = '...';
          }
        }
      }
    },
    getFormFieldDataSourceVal(columnJson, curStepFormFields, curStepInfo) {
      const key = columnJson.prop;
      if (curStepFormFields[key] != undefined) {
        const _val = this.widgetModels[key];
        const dataSource = curStepFormFields[key].dataSource;
        if (dataSource != undefined) {
          if (dataSource.valType == 'fixedVal') {
            if (_val == undefined || _val == null || _val == '') {
              const fixedVal = dataSource.fixedVal;
              this.widgetModels[key] = fixedVal;
              columnJson.valueDefault = fixedVal;
            }
          } else if (dataSource.valType == 'cellVal') {
            this.getExcelOneCellVal(columnJson, _val, dataSource, key);
          } else if (dataSource.valType == 'formComponent') {
            this.getWorkFlowInstFormVal(columnJson, _val, dataSource, key, curStepInfo);
          } else if (dataSource.valType == 'column') {
            this.getExcelColumnVal(columnJson, _val, dataSource, key, curStepInfo);
          } else if (dataSource.valType == 'database') {
            this.getDataBaseVal(columnJson, dataSource, key, curStepInfo, null, true);
          }
        }

        const attachVal = curStepFormFields[key].attachVal;
        if (attachVal != undefined) {
          this.getWorkFlowInstAttachVal(columnJson, attachVal, key, curStepInfo, true);
        }
      }
    },
    getWorkFlowInstAttachVal(columnJson, attachVal, key, curStepInfo, flag) {
      const jon = new Object();
      jon.flowId = flowId;
      jon.flowInstId = flowInstId;
      jon.getTags = attachVal;

      const curStepId = curStepInfo.step;
      const curFormId = curStepInfo.formId;
      const curFormVersion = curStepInfo.formVersion;

      if (flag) {
        attachVal.forEach(f => {
          const attachKey = f.key;
          const attachKeyArr = attachKey.split('.');
          if (curStepId == attachKeyArr[0] && curFormId == attachKeyArr[1] && curFormVersion == attachKeyArr[2]) {
            const params = new Object();
            params.stepFormField = key;
            params.columnJson = columnJson;
            params.attachVal = attachVal;
            params.dataSourceType = 'attachList';
            params.curStepId = curStepId;
            params.curFormId = curFormId;
            params.curFormVersion = curFormVersion;
            const relationFieldIds = [];
            if (attachKeyArr.length == 5) {
              params.formFieldId = attachKeyArr[4];
              relationFieldIds.push(attachKeyArr[4]);
            } else {
              params.formFieldId = attachKeyArr[3];
              relationFieldIds.push(attachKeyArr[3]);
            }
            this.setDefaultValuePropRelation(relationFieldIds, params);
          }
        });
      }

      const dynamicProp = columnJson.dynamicProp;
      if (dynamicProp != undefined && dynamicProp != null && dynamicProp != '') {
        const dynamicDataList = this.widgetModels[dynamicProp];
        const valObj = new Object();
        attachVal.forEach(f => {
          const attachKey = f.key;
          const attachKeyArr = attachKey.split('.');
          if (curStepId == attachKeyArr[0] && curFormId == attachKeyArr[1] && curFormVersion == attachKeyArr[2]) {
            if (attachKeyArr.length == 4) {
              valObj[f.key] = this.widgetModels[attachKeyArr[3]];
            }
          }
        });

        let dynamicPropObj = null;
        attachVal.forEach(f => {
          const attachKey = f.key;
          const attachKeyArr = attachKey.split('.');
          if (curStepId == attachKeyArr[0] && curFormId == attachKeyArr[1] && curFormVersion == attachKeyArr[2]) {
            if (attachKeyArr.length == 5) {
              if (dynamicProp == attachKeyArr[4]) {
                if (dynamicPropObj == null) {
                  dynamicPropObj = new Object();
                }
                dynamicPropObj[attachKeyArr[3]] = f.key;
              } else {
                valObj[f.key] = null;
              }
            }
          }
        });

        const tempDynamicDataList = JSON.parse(JSON.stringify(dynamicDataList));
        for (const j in tempDynamicDataList) {
          if (dynamicPropObj != null) {
            for (const i in dynamicPropObj) {
              const _val = tempDynamicDataList[j][i];
              if (_val != undefined) {
                _val == null;
              }
              valObj[dynamicPropObj[i]] = _val;
            }
          }
          jon.fieldVals = valObj;
          const paramJson = JSON.parse(JSON.stringify(jon));
          paramJson.index = j;
          flowInstApi
            .getFlowInstFile(paramJson)
            .then(response => {
              const resultCode = response.code;
              const index = paramJson.index;
              if (resultCode == '0') {
                const data = response.data;
                if (data != null && data != '') {
                  dynamicDataList[index][key] = data;
                } else {
                  dynamicDataList[index][key] = [];
                }
              } else {
                dynamicDataList[index][key] = [];
              }
            })
            .catch(error => {
              this.$message.error(`${columnJson.label}获取默认附件失败`);
            });
        }
      } else {
        const valObj = new Object();
        attachVal.forEach(f => {
          const attachKey = f.key;
          const attachKeyArr = attachKey.split('.');
          if (curStepId == attachKeyArr[0] && curFormId == attachKeyArr[1] && curFormVersion == attachKeyArr[2]) {
            valObj[f.key] = this.widgetModels[attachKeyArr[3]];
          }
        });
        jon.fieldVals = valObj;
        flowInstApi
          .getFlowInstFile(jon)
          .then(response => {
            const resultCode = response.code;
            if (resultCode == '0') {
              const data = response.data;
              if (data != null && data != '') {
                this.widgetModels[key] = data;
                columnJson.valueDefault = data;
              } else {
                this.widgetModels[key] = [];
                columnJson.valueDefault = [];
              }
            } else {
              this.widgetModels[key] = [];
              columnJson.valueDefault = [];
            }
          })
          .catch(error => {
            this.$message.error(`${columnJson.label}获取默认附件失败`);
          });
      }
    },
    getExcelColumnVal(columnJson, _val, dataSource, key, curStepInfo) {
      // if (_val == undefined || _val == null || _val == '') {
      const params = new Object();
      params.procId = flowId;
      params.stepId = curStepInfo.step;
      params.stepFormId = curStepInfo.formId;
      params.stepFormVersion = curStepInfo.formVersion;
      params.stepFormField = key;
      params.instId = flowInstId;
      params.dataSourceType = 'column';
      this.setExcelColumnVal(columnJson, params, true);
      // }
    },
    getExcelOneCellVal(columnJson, _val, dataSource, key) {
      if (_val == undefined || _val == null || _val == '') {
        const jon = new Object();
        jon.findCriteria = dataSource.cellVal; // "11111111111111111111111124!A1";
        flowInstApi
          .getExcelOneCellVal(jon)
          .then(response => {
            const resultCode = response.code;
            if (resultCode == '0') {
              const data = response.data;
              if (data != null) {
                // 父级子表单Id
                const dynamicProp = columnJson.dynamicProp;
                if (dynamicProp != undefined && dynamicProp != null && dynamicProp != '') {
                  const dynamicDataList = this.widgetModels[dynamicProp];
                  if (dynamicDataList != undefined && dynamicDataList != null && dynamicDataList.length > 0) {
                    dynamicDataList[0][columnJson.prop] = data;
                  } else {
                    const dataArr = [];
                    const dataObj = {};
                    dataObj.$cellEdit = true;
                    dataObj.$index = 0;
                    dataObj[columnJson.prop] = data;
                    dataArr.push(dataObj);
                    this.widgetModels[dynamicProp] = dataArr;
                  }
                } else {
                  this.widgetModels[key] = data;
                  columnJson.valueDefault = data;
                }
              } else {
                // 父级子表单Id
                const dynamicProp = columnJson.dynamicProp;
                if (dynamicProp != undefined && dynamicProp != null && dynamicProp != '') {
                  const dynamicDataList = this.widgetModels[dynamicProp];
                  if (dynamicDataList != undefined && dynamicDataList != null && dynamicDataList.length > 0) {
                    dynamicDataList[0][columnJson.prop] = '';
                  }
                } else {
                  this.widgetModels[key] = '';
                  columnJson.valueDefault = '';
                }
              }
            }
          })
          .catch(error => {
            this.$message.error('获取指定单元格数据失败');
          });
      }
    },
    getWorkFlowInstFormVal(columnJson, _val, dataSource, key, curStepInfo) {
      const stepId = dataSource.stepId;
      const formIdStr = dataSource.formId;
      const formFieldId = dataSource.formFieldId;
      const formIds = formIdStr.split('.');
      if (stepId == curStepInfo.step && curStepInfo.formId == formIds[0] && curStepInfo.formVersion == formIds[1]) {
        const defaultDataPropRalationObj = { sourceKey: key, targetKey: dataSource.formFieldId };
        this.defaultDataPropRalation.push(defaultDataPropRalationObj);
      }

      if (_val == undefined || _val == null || _val == '') {
        if (stepId == curStepInfo.step && curStepInfo.formId == formIds[0] && curStepInfo.formVersion == formIds[1]) {
          setTimeout(() => {
            this.widgetModels[key] = this.widgetModels[formFieldId];
          }, 1000);
        } else {
          const jon = new Object();
          jon.flowId = flowId;
          jon.instId = flowInstId;
          jon.stepId = stepId;
          jon.formId = formIds[0];
          jon.formVersion = formIds[1];
          jon.dataField = formFieldId;
          flowInstApi
            .getWorkFlowInstFormVal(jon)
            .then(response => {
              const resultCode = response.code;
              if (resultCode == '0') {
                const data = response.data;
                if (data != null && data != '') {
                  const dataValue = formCommon.getValueDefault(columnJson.type, data[formFieldId.toUpperCase()]);
                  this.widgetModels[key] = dataValue;
                  columnJson.valueDefault = dataValue;
                }
              }
            })
            .catch(error => {
              this.$message.error('获取指定表单数据失败');
            });
        }
      }
    },
    getDataBaseVal(columnJson, dataSource, key, curStepInfo, valObj, flag) {
      if (dataSource != undefined || dataSource.database != undefined) {
        const dataBaseConfig = dataSource.database.config;
        const jon = new Object();
        jon.flowId = dataBaseConfig.procId;
        jon.stepId = dataBaseConfig.stepId;
        jon.formId = dataBaseConfig.stepFormId;
        jon.formVersion = dataBaseConfig.stepFormVersion;

        const formFieldIdList = [];
        let formFieldIds = '';
        const valueFormList = dataBaseConfig.valueFormList;
        const valueFormRelationList = dataBaseConfig.valueFormRelationList;
        if (valueFormList != null) {
          for (const i in valueFormList) {
            if (formFieldIds.length > 0) {
              formFieldIds += ',';
            }
            const formField = valueFormList[i];
            formFieldIds += formField;
            const valueForms = formField.split('.');
            formFieldIdList.push(valueForms[0]);
          }
        }
        jon.dataField = formFieldIds;
        jon.resultType = dataBaseConfig.resultType;
        jon.instId = flowInstId;
        jon.conditionList = dataBaseConfig.conditionList;
        jon.conditionValList = valObj;
        if (flag && dataBaseConfig.conditionList != null) {
          dataBaseConfig.conditionList.forEach(rel => {
            const stepId1 = rel.stepId1;
            const formFieldId1 = rel.formFieldId1;
            if (stepId1 == curStepInfo.step && formFieldId1 != undefined) {
              const valueForms = formFieldId1.split('.');
              const params = new Object();
              params.stepFormField = key;
              params.columnJson = columnJson;
              params.dataSource = dataSource;
              params.curStepId = curStepInfo.step;
              params.dataSourceType = 'database';
              params.formFieldId = valueForms[0];
              params.formFieldType = valueForms[1];

              const relationFieldIds = [];
              relationFieldIds.push(valueForms[0]);
              this.setDefaultValuePropRelation(relationFieldIds, params);
            }

            const stepId2 = rel.stepId2;
            const formFieldId2 = rel.formFieldId2;
            if (stepId2 == curStepInfo.step && formFieldId2 != undefined) {
              const valueForms = formFieldId2.split('.');
              const params = new Object();
              params.stepFormField = key;
              params.columnJson = columnJson;
              params.dataSource = dataSource;
              params.dataSourceType = 'database';
              params.curStepId = curStepInfo.step;
              params.formFieldId = valueForms[0];
              params.formFieldType = valueForms[1];
              const relationFieldIds = [];
              relationFieldIds.push(valueForms[0]);
              this.setDefaultValuePropRelation(relationFieldIds, params);
            }
          });
        }

        flowInstApi
          .getFlowInstFormValueList(jon)
          .then(response => {
            const resultCode = response.code;
            if (resultCode == '0') {
              const data = response.data;
              if (data != null && data.length > 0) {
                const formFieldVal = formFieldIdList[0].toUpperCase();
                const fieldType = columnJson.type;
                const dynamicProp = columnJson.dynamicProp;
                if (fieldType == 'dynamic') {
                  if (valueFormRelationList != undefined) {
                    const valueFormRelationObj = new Object();
                    valueFormRelationList.forEach(rel => {
                      const valueForms = rel.key.split('.');
                      valueFormRelationObj[valueForms[0]] = rel.valKey;
                    });

                    let dynamicDataArr = this.widgetModels[key];
                    if (dynamicDataArr != undefined && dynamicDataArr != null) {
                      dynamicDataArr = JSON.parse(JSON.stringify(dynamicDataArr));
                    } else {
                      dynamicDataArr = [];
                    }

                    if (dynamicDataArr.length == data.length) {
                      for (const i in data) {
                        const dataRow = data[i];
                        for (const f in dataRow) {
                          const valKey = valueFormRelationObj[f];
                          const _val = conversionArray(dataRow[f]);
                          dynamicDataArr[i][valKey] = _val;
                        }
                      }
                    } else if (dynamicDataArr.length == data.length) {
                      for (const i in data) {
                        const dataRow = data[i];
                        for (const f in dataRow) {
                          const valKey = valueFormRelationObj[f];
                          const _val = conversionArray(dataRow[f]);
                          dynamicDataArr[i][valKey] = _val;
                        }
                      }
                    } else if (dynamicDataArr.length > data.length) {
                      const dataList = [];
                      for (const i in data) {
                        dataList.push(JSON.parse(JSON.stringify(dynamicDataArr[i])));
                        const dataRow = data[i];
                        for (const f in dataRow) {
                          const valKey = valueFormRelationObj[f];
                          if (i < data.length) {
                            const _val = conversionArray(dataRow[f]);
                            dataList[i][valKey] = _val;
                          } else {
                            dataList[i][valKey] = '';
                          }
                        }
                      }
                      dynamicDataArr = dataList;
                    } else {
                      for (const i in data) {
                        if (i < dynamicDataArr.length) {
                          const dataRow = data[i];
                          for (const f in dataRow) {
                            const valKey = valueFormRelationObj[f];
                            const _val = conversionArray(dataRow[f]);
                            dynamicDataArr[i][valKey] = _val;
                          }
                        } else {
                          const dataObj = {};
                          dataObj.$cellEdit = true;
                          dataObj.$index = i + 1;
                          const dataRow = data[i];
                          for (const f in dataRow) {
                            const valKey = valueFormRelationObj[f];
                            const _val = conversionArray(dataRow[f]);
                            dataObj[valKey] = _val;
                          }
                          dynamicDataArr.push(dataObj);
                        }
                      }
                    }
                    this.widgetModels[key] = dynamicDataArr;
                  }
                } else if (dynamicProp != undefined && dynamicProp != '') {
                  let dynamicDataArr = this.widgetModels[dynamicProp];
                  if (dynamicDataArr != undefined && dynamicDataArr != null) {
                    dynamicDataArr = JSON.parse(JSON.stringify(dynamicDataArr));
                  } else {
                    dynamicDataArr = [];
                  }

                  if (dynamicDataArr.length == data.length) {
                    for (const i in data) {
                      const _val = conversionArray(data[i][formFieldVal]);
                      dynamicDataArr[i][key] = _val;
                    }
                  } else if (dynamicDataArr.length > data.length) {
                    for (const i in data) {
                      if (i < data.length) {
                        const _val = conversionArray(data[i][formFieldVal]);
                        dynamicDataArr[i][key] = _val;
                      } else {
                        dynamicDataArr[i][key] = '';
                      }
                    }
                  } else {
                    for (const i in data) {
                      const _val = conversionArray(data[i][formFieldVal]);
                      if (i < dynamicDataArr.length) {
                        dynamicDataArr[i][key] = _val;
                      } else {
                        const dataObj = {};
                        dataObj.$cellEdit = true;
                        dataObj.$index = i + 1;
                        dataObj[key] = _val;
                        dynamicDataArr.push(dataObj);
                      }
                    }
                  }
                  this.widgetModels[dynamicProp] = dynamicDataArr;
                } else {
                  // for(let i in formFieldIdList){
                  const dataValue = formCommon.getValueDefault(columnJson.type, data[0][formFieldVal]);
                  this.widgetModels[key] = dataValue;
                  columnJson.valueDefault = dataValue;
                  // }
                }
              }
              this.$forceUpdate();
            }
          })
          .catch(error => {
            this.$message.error(`${columnJson.label}组件获取指定数据库数据失败，请检查配置！`);
          });
      }
    },
    loadTableData(_formId, editDataId, readOnly) {
      formId = _formId;
      if (formId == null) {
        this.$message.error('表单ID为空');
      } else {
        this.loadTableFromData(editDataId, this.marcoCallBackFun, readOnly);
      }
    },
    // 加载表格数据
    loadTableFromData(editDataId, marcoCallBackFun, readOnly) {
      const jon = new Object();
      jon.formId = formId;
      jon.dataId = editDataId;

      const curStepInfo = { formId, formVersion };

      formTableFlowApi
        .getTableContentJson(jon)
        .then(response => {
          const resultCode = response.code;
          if (resultCode == '0') {
            let dataJson = response.data;
            if (dataJson != null && dataJson != '') {
              dataJson = JSON.parse(dataJson);
              let data = formCommon.analyzeFormJson(dataJson, marcoCallBackFun, null);

              // 20260124-陈伟华-修复：深拷贝整个data对象，避免Fc的deepClone方法报只读属性错
              if (data) {
                data = JSON.parse(JSON.stringify(data));
              }

              const formJson = data && data.formJson ? data.formJson : null;
              const fromCalFormulaArr = data && data.fromCalFormulaArr ? data.fromCalFormulaArr : null;
              if (formJson != null) {
                this.resolveData(formJson, fromCalFormulaArr, false, null, curStepInfo);
              } else {
                this.nodata = true;
              }
              this.handlePreview();
            }
          } else {
            this.nodata = true;
            this.$message.error(response.message);
          }
        })
        .catch(error => {
          this.nodata = true;
          this.$message.error('加载表格数据失败');
        });
    },
    handlePreview() {
      const cNum = this.widgetForm.column ? this.widgetForm.column.length : 0;
      const gNum = this.widgetForm.group ? this.widgetForm.group.length : 0;
      const tNum = this.widgetForm.table ? this.widgetForm.table.length : 0;
      if (cNum + gNum + tNum == 0) this.$message.error('没有需要展示的内容');
      else this.previewVisible = true;
    },
    marcoCallBackFun(_obj) {
      // 宏控件回调方
      this.macroSelectDataProp = _obj.column.prop;
      const _callBackFun = _obj.column.callBackFun;
      if (_callBackFun == 'userList') {
        this.$refs.userSelector.show();
      }
    },
    calCallBackFun(_obj, _targetObj) {
      // 计算控件回调方法
      let _precision = _targetObj.precision;

      if (_precision == undefined || _precision == null || _precision == '') {
        _precision = 0;
      }

      const result = calculateResult(this.widgetModels, _targetObj.calFormula, _precision);

      _targetObj.valueDefault = result;
      this.widgetModels[_targetObj.prop] = result;

      const dynamicProp = _targetObj.dynamicProp;
      if (this.widgetModels[dynamicProp] != undefined) {
        const datas = this.widgetModels[dynamicProp];
        for (const i in datas) {
          for (const j in datas[i]) {
            if (_targetObj.prop == j) {
              datas[i][j] = result;
            }
          }
        }
      }
    },
    // 导出的方
    exportExcel(curFormColumn) {
      if (curFormColumn != null) {
        const prop = curFormColumn.prop;
        const title = curFormColumn.label;
        const childrenColumns = curFormColumn.children.column;
        const tHeader = []; // excel表头
        const filterVal = []; // 过滤字段
        const componentTypes = new Object(); // 组件类型
        const dicDataValue = new Object();
        for (const i in childrenColumns) {
          tHeader.push(childrenColumns[i].label);
          filterVal.push(childrenColumns[i].prop);
          componentTypes[childrenColumns[i].prop] = childrenColumns[i].type;
          const dicDataArr = childrenColumns[i].dicData;
          if (dicDataArr != undefined) {
            for (const j in dicDataArr) {
              const key = `${childrenColumns[i].prop}_${dicDataArr[j].value}`;
              dicDataValue[key] = dicDataArr[j].label;

              const childrenArr = dicDataArr[j].children;
              this.recursiveData(childrenColumns[i].prop, dicDataValue, childrenArr);
            }
          }
        }

        // 20261017-安全修复：原 require.ensure + Export2Excel 是 webpack 时代的写法，
        // Vite 下 require 未定义、目标模块也已不存在，点击导出只会静默失败。
        // 这里直接生成 .xlsx（exceljs 只写 OOXML，不再产出旧版 .xls）。
        const list = this.widgetModels[prop]; // 把data里的tableData存到list
        const dataList = [];

        for (const k in list) {
          const childrenJson = list[k];
          const resultJson = new Object();
          for (const idx in childrenJson) {
            let _val = childrenJson[idx];
            _val = formCommon.getValueDefault(componentTypes[idx], _val);

            if (_val != undefined && _val != null) {
              if (isArray(_val)) {
                let str = '';
                for (const v in _val) {
                  if (str.length > 0) {
                    str += ',';
                  }
                  if (componentTypes[idx] == 'upload') {
                    str += _val[v].label;
                  } else {
                    const tempValue = dicDataValue[`${idx}_${_val[v]}`];
                    if (tempValue != undefined) {
                      str += tempValue;
                    } else {
                      str += _val[v];
                    }
                  }
                }
                resultJson[idx] = str;
              } else {
                const tempValue = dicDataValue[`${idx}_${_val}`];
                if (tempValue != undefined) {
                  resultJson[idx] = tempValue;
                } else {
                  resultJson[idx] = _val;
                }
              }
            } else {
              resultJson[idx] = _val;
            }
          }
          dataList.push(resultJson);
        }

        const data = this.formatJson(filterVal, dataList);
        this.exportTableToExcel(tHeader, data, title);
      }
    },
    async exportTableToExcel(tHeader, data, title) {
      // Excel 工作表名上限 31 字符且不能含 []:*?/\ ，超限 exceljs 会直接抛错
      const sheetName = String(title || 'Sheet1')
        .slice(0, 31)
        .replace(/[[\]:*?/\\]/g, '');
      try {
        const blob = await rowsToXlsxBlob([tHeader, ...data], { sheetName });
        saveAs(blob, `${title}.xlsx`);
      } catch (error) {
        console.error('导出失败:', error);
        this.$message.error('导出失败，请重试');
      }
    },
    formatJson(filterVal, jsonData) {
      return jsonData.map(v => filterVal.map(j => v[j]));
    },
    recursiveData(prop, dicDataValue, _childrenArr) {
      while (_childrenArr != undefined && _childrenArr != null) {
        for (const k in _childrenArr) {
          const key = `${prop}_${_childrenArr[k].value}`;
          dicDataValue[key] = _childrenArr[k].label;
          const childrenArr = _childrenArr[k].children;
          this.recursiveData(prop, dicDataValue, childrenArr);
        }
        _childrenArr = null;
      }
    },
    importExcel(item) {
      if (item) this.selectDynamicColumn = item;
      // 点击导入按钮
      this.imFile.click();
    },
    importFile() {
      // 导入excel
      this.fullscreenLoading = true;
      const obj = this.imFile;
      if (!obj.files) {
        this.fullscreenLoading = false;
        return;
      }
      const f = obj.files[0];
      const $t = this;
      // 20261017-安全修复：原全局 XLSX.read 依赖 webpack 时代挂在 window 上的 SheetJS，
      // 现已不存在，改走 exceljs 封装。exceljs 只支持 .xlsx（OOXML），
      // 旧版 .xls（BIFF）在入口处拦截并给出「另存为 .xlsx」指引。
      if (/\.xls$/i.test(f.name)) {
        this.fullscreenLoading = false;
        this.$message.error('暂不支持旧版 .xls 格式，请在 Excel/WPS 中另存为 .xlsx 后导入');
        return;
      }
      f.arrayBuffer()
        .then(buffer => $t.readExcelFile(buffer))
        .catch(err => {
          console.error('导入失败:', err);
          $t.fullscreenLoading = false;
          $t.$message.error('文件读取失败，请重试');
        });
    },
    async readExcelFile(buffer) {
      // 与旧 sheet_to_json 的产物对齐：首行作表头，后续行转成以表头为键的对象
      try {
        const workbook = await readExcelWorkbook(buffer);
        const worksheet = workbook.worksheets[0];
        if (!worksheet) {
          this.dealFile([], null, -1);
          return;
        }
        const rows = worksheetToRows(worksheet);
        const header = rows.length > 0 ? rows[0] : [];
        const json = rows.slice(1).map(row => {
          const item = {};
          header.forEach((key, index) => {
            item[key] = row[index] ?? '';
          });
          return item;
        });
        this.dealFile(json, null, -1); // analyzeData: 解析导入数据
      } catch (error) {
        console.error('导入失败:', error);
        this.errorMsg = '请导入正确信息';
        this.$message.error('仅支持 .xlsx 文件，旧版 .xls 请先另存为 .xlsx');
      } finally {
        this.fullscreenLoading = false;
      }
    },
    dealFile(data, dynamicColumn, row) {
      // 处理导入的数
      this.imFile.value = '';
      this.fullscreenLoading = false;
      if (data.length <= 0) {
        this.errorMsg = '请导入正确信息';
      } else {
        // 导入成功，处理数
        let curFormColumn = this.selectDynamicColumn;
        this.selectDynamicColumn = null;
        if (!['', null, undefined].includes(dynamicColumn)) {
          curFormColumn = dynamicColumn;
        }

        if (curFormColumn != null) {
          const prop = curFormColumn.prop;
          const arrElementTypes = 'checkbox';
          const arrElements = new Object();
          const intElementTypes = 'rate';
          const intElements = new Object();
          const dicDataValue = new Object();
          const labelPropValue = new Object();

          const childrenColumns = curFormColumn.children.column;
          for (var i in childrenColumns) {
            const childProp = childrenColumns[i].prop;
            const childLabel = childrenColumns[i].label;
            labelPropValue[childLabel] = childProp;

            if (intElementTypes.includes(childrenColumns[i].type)) {
              intElements[childProp] = true;
            }

            const dicDataArr = childrenColumns[i].dicData;
            if (dicDataArr != undefined) {
              if (arrElementTypes.includes(childrenColumns[i].type)) {
                arrElements[childProp] = true;
              }

              for (var j in dicDataArr) {
                var key = `${childProp}_${dicDataArr[j].label}`;
                dicDataValue[key] = dicDataArr[j].value;

                const childrenArr = dicDataArr[j].children;
                this.recursiveLableValueData(childrenColumns[i].prop, dicDataValue, childrenArr);
              }
            }
          }

          let impResultDataList = [];
          for (var i in data) {
            const resultDataJson = new Object();
            const dataJson = data[i];
            for (var j in dataJson) {
              const jsonVal = `${dataJson[j]}`;
              var key = labelPropValue[j];
              if (!['', null, undefined].includes(key)) {
                if (jsonVal.includes('!')) {
                  var dataArr = [];
                  const jsonValArr = jsonVal.split('!');
                  for (const k in jsonValArr) {
                    var code = dicDataValue[`${key}_${jsonValArr[k]}`];
                    if (code != undefined) {
                      dataArr.push(code);
                    } else {
                      dataArr.push(k);
                    }
                  }
                  resultDataJson[key] = dataArr;
                } else {
                  var code = dicDataValue[`${key}_${jsonVal}`];
                  if (code != undefined) {
                    var flag = arrElements[key];
                    if (flag != undefined && flag) {
                      var dataArr = [];
                      dataArr.push(code);
                      resultDataJson[key] = dataArr;
                    } else {
                      resultDataJson[key] = code;
                    }
                  } else {
                    var flag = intElements[key];
                    if (flag != undefined && flag) {
                      resultDataJson[key] = Number.parseInt(jsonVal);
                    } else {
                      resultDataJson[key] = jsonVal;
                    }
                  }
                }
              }
            }

            if (!['', '{}'].includes(JSON.stringify(resultDataJson))) {
              impResultDataList.push(resultDataJson);
            }
          }

          const propVal = this.widgetModels[prop];

          if (['', null, undefined].includes(row)) {
            row = this.getDynamicClickRowData(prop).valIndex;
          }

          if (propVal != undefined && propVal != null && propVal != '') {
            if (row >= 0 && impResultDataList.length > 0) {
              propVal[row] = impResultDataList[0];
              impResultDataList.splice(0, 1);
            }
            impResultDataList = propVal.concat(impResultDataList);
          }

          for (let i = 0; i < impResultDataList.length; i++) {
            impResultDataList[i].$cellEdit = true;
            impResultDataList[i].$index = i;
          }
          this.$set(this.widgetModels, prop, impResultDataList);
        }
      }
    },
    recursiveLableValueData(prop, dicDataValue, _childrenArr) {
      while (_childrenArr != undefined && _childrenArr != null) {
        for (const k in _childrenArr) {
          const key = `${prop}_${_childrenArr[k].label}`;
          dicDataValue[key] = _childrenArr[k].value;
          const childrenArr = _childrenArr[k].children;
          this.recursiveLableValueData(prop, dicDataValue, childrenArr);
        }
        _childrenArr = null;
      }
    },
    setSelectUser(data, type) {
      const userName = formCommon.getValueByKey(data, 'name');

      if (type) {
        if (type.dProp) {
          const rowData = this.getDynamicClickRowData(type.dProp);
          if (rowData.valIndex >= 0) {
            rowData.row[type.cProp] = userName;
            this.$set(this.widgetModels[type.dProp], rowData.valIndex, rowData.row);
          }
        } else {
          this.widgetModels[type.cProp] = userName;
          formCommon.setColumnSelectData(this.widgetForm, data, type.cProp);
        }
      } else if (this.macroSelectDataProp !== -1) {
        this.widgetModels[this.macroSelectDataProp] = userName;
        this.macroSelectDataProp = -1;
      }

      this.userLimitNum = 0;
      this.formNum++;
    },
    setSelectDept(data, type) {
      if (!type) return;
      const deptTitle = formCommon.getValueByKey(data, 'title');

      if (type.dProp) {
        const rowData = this.getDynamicClickRowData(type.dProp);
        if (rowData.valIndex >= 0) {
          rowData.row[type.cProp] = deptTitle;
          this.$set(this.widgetModels[type.dProp], rowData.valIndex, rowData.row);
        }
      } else {
        this.widgetModels[type.cProp] = deptTitle;
        formCommon.setColumnSelectData(this.widgetForm, data, type.cProp);
      }

      this.deptLimitNum = 0;
      this.formNum++;
    },
    setSelectExcelData(data, conditions) {
      const quoteArr = conditions.filter(c => {
        return c.quote;
      });

      const dataArr = data.map(d => {
        const data = {};
        quoteArr.forEach(q => {
          data[q.tableName] = d[q.column];
        });
        return data;
      });

      this.dealFile(dataArr);
    },
    // 保存Json
    // 20260112-Kiro-增加详细日志记录，用于排查子表单数据丢失问题
    async saveFormJson(_data, instParamObj) {
      flowId = instParamObj.flowId;
      flowInstId = instParamObj.flowInstId;
      const resultJson = new Object();

      // 20260112-Kiro-记录保存表单数据的入口日
      console.log('[saveFormJson] ========== 开始保存表单数==========');
      console.log('[saveFormJson] flowId:', flowId, ', flowInstId:', flowInstId);
      console.log('[saveFormJson] 原始_data:', JSON.stringify(_data));

      if (flowInstId != null) {
        const jon = new Object();
        jon.flowId = flowId;
        jon.flowInstId = flowInstId;
        jon.dataJson = formCommon.getdataJson(_data, this.widgetForm);
        jon.fieldDicDataMap = this.fieldDicDataMap;
        jon.headField = this.headField;
        jon.busNo = instParamObj.busNo;

        // 20260112-Kiro-传递字段权限信息，用于后端空值覆盖保护时判断字段是否只读
        if (this.curStepFormFields) {
          jon.fieldAttriMap = this.curStepFormFields;
          console.log('[saveFormJson] 字段权限信息(fieldAttriMap):', JSON.stringify(this.curStepFormFields));
        }

        // 20260112-Kiro-详细记录dataJson中的每个字段，特别关注子表单数据
        console.log('[saveFormJson] 组装后的dataJson:');
        for (const key in jon.dataJson) {
          const value = jon.dataJson[key];
          if (Array.isArray(value)) {
            // 子表单数
            console.log(`[saveFormJson] 子表单字段[${key}]: 行数=${value.length}`);
            value.forEach((row, index) => {
              console.log(`[saveFormJson] 子表单[${key}] 行号[${index}]`, JSON.stringify(row));
              // 20260112-Kiro-检查是否有undefined或空
              for (const rowKey in row) {
                if (row[rowKey] === undefined) {
                  console.warn(`[saveFormJson] ⚠️ 警告: 子表单[${key}] 行号[${index}] 字段[${rowKey}] 值为undefined!`);
                } else if (row[rowKey] === '' || row[rowKey] === null) {
                  console.warn(`[saveFormJson] ⚠️ 注意: 子表单[${key}] 行号[${index}] 字段[${rowKey}] 值为`);
                }
              }
            });
          } else {
            // 普通字
            let logValue = value;
            if (typeof value === 'string' && value.length > 200) {
              logValue = `${value.substring(0, 200)}...(截断)`;
            }
            console.log(`[saveFormJson] 普通字段[${key}]:`, logValue);
            // 20260112-Kiro-检查undefined
            if (value === undefined) {
              console.warn(`[saveFormJson] ⚠️ 警告: 字段[${key}]值为undefined!`);
            }
          }
        }

        if (instParamObj != null) {
          for (const key in instParamObj) {
            jon[key] = instParamObj[key];
          }
        }

        // 20260112-Kiro-记录最终发送的数据
        console.log('[saveFormJson] 准备发送到后端的完整数', JSON.stringify(jon));

        await flowInstApi
          .saveWorkFlowInst(JSON.stringify(jon))
          .then(response => {
            const code = response.code;
            // 20260112-Kiro-记录后端响应
            console.log('[saveFormJson] 后端响应:', JSON.stringify(response));
            if (code == '0') {
              resultJson.status = code;
              resultJson.msg = response.message;
              resultJson.workName = response.data.workName;
              resultJson.changeInfo = response.data.changeInfo;
              // 20260112-Kiro-记录changeInfo，这是数据变化的关键信息
              if (response.data.changeInfo) {
                console.log('[saveFormJson] 数据变化信息(changeInfo):', response.data.changeInfo);
              }
            } else {
              resultJson.status = '-1';
              resultJson.msg = response.message;
              console.error('[saveFormJson] 保存失败:', response.message);
            }
          })
          .catch(error => {
            resultJson.status = '-1';
            resultJson.msg = '网络繁忙，请稍后重试';
            console.error('[saveFormJson] 网络错误:', error);
          });
      } else {
        resultJson.status = '-1';
        resultJson.msg = '业务实例ID为空';
        console.error('[saveFormJson] 错误: flowInstId为空');
      }

      console.log('[saveFormJson] ========== 表单数据保存完成 ==========');
      return resultJson;
    },
    //= ==============分组样式开==========
    handleTabsChange(e) {
      // 20260314-陈伟华-修复：将 tabTimer 改为实例属性，确保能被正确清理
      this._tabTimer = setInterval(() => {
        if (this.$refs.form && this.$refs.form.formRef) {
          this.$refs.form.formRef.uploadBefore = this.uploadBefore;
          this.$refs.form.formRef.uploadPreview = this.uploadPreview;
          clearInterval(this._tabTimer);
          this._tabTimer = null;
        }
      }, 10);
      if (e.option && e.option.formType == 'group') {
        this.toSetGroupStyle(e.prop);
      }
    },
    toSetGroupStyle(tabProp) {
      clearInterval(this.timerStyle);
      let index = 0;
      this.timerStyle = setInterval(() => {
        if (index++ == 30) clearInterval(this.timerStyle);
        // Element Plus 分组样式设置
        this.setGroupStrly('el-fieldset__header', 'setGroupHeaderStyle', tabProp);
        this.setGroupStrly('el-fieldset__title', 'setGroupTitleStyle', tabProp);
      }, 100);
    },
    setGroupStrly(className, methodName, tabProp) {
      // 获取预览表单根节点，兼容多个 ref="form" 的情
      let formEl = this.$refs.form;
      if (formEl && Array.isArray(formEl)) {
        formEl = formEl.find(el => el && el.$el) || formEl[0];
      }
      if (formEl && formEl.$el) {
        formEl = formEl.$el;
      }
      // fallback：尝试通过 class 选择器获取预览表单根节点
      if (!formEl || !formEl.getElementsByClassName) {
        formEl = document.querySelector('.preview-form');
      }
      if (!formEl || !formEl.getElementsByClassName) {
        return;
      }

      let i = 0;
      const formType = this.widgetForm.formType;
      let groupList = null;

      if (formType == 'tabs') {
        if (!tabProp) tabProp = this.widgetForm.column[0].prop;
        for (let n = 0; n < this.widgetForm.column.length; n++) {
          const tab = this.widgetForm.column[n];
          if (tab.prop == tabProp && tab.option.formType == 'group') {
            groupList = tab.option.group;
            let tag = formEl.querySelector(`#pane-${n}`);
            if (!tag) {
              // 尝试用其他方式查pane
              tag = formEl.querySelector(`.el-tab-pane[key="${n}"]`);
            }
            if (!tag) {
              // 再尝试直接查pane 元素
              const panes = formEl.querySelectorAll('.el-tab-pane');
              if (panes[n]) tag = panes[n];
            }
            if (!tag) {
              // 最后一个尝试：formEl 内查pane-n
              tag = formEl.querySelector('[id*="pane"]');
            }
            if (!tag) return;
            let item = tag.getElementsByClassName(className);
            if (item.length === 0) {
              item = formEl.getElementsByClassName(className);
            }
            if (groupList) {
              groupList.forEach(g => {
                if (item[i]) this[methodName](item[i], g);
                if (g.label) i++;
              });
            }
            break;
          }
        }
      } else if (formType == 'group' && this.widgetForm.group) {
        groupList = this.widgetForm.group;
        const item = formEl.getElementsByClassName(className);
        groupList.forEach(g => {
          if (item[i]) this[methodName](item[i], g);
          if (g.label) i++;
        });
      } else {
        // tabs 且非 group 时，尝试column group 配置并直接按顺序应用
        const items = formEl.getElementsByClassName(className);
        if (this.widgetForm.group && this.widgetForm.group.length > 0) {
          groupList = this.widgetForm.group;
        } else if (this.widgetForm.column) {
          for (const col of this.widgetForm.column) {
            if (col.option && col.option.group) {
              groupList = col.option.group;
              break;
            }
          }
        }
        if (items.length > 0 && groupList) {
          for (let idx = 0; idx < items.length && idx < groupList.length; idx++) {
            this[methodName](items[idx], groupList[idx]);
          }
        }
      }
    },
    setGroupHeaderStyle(item, group) {
      // 严格读取配置：有配置用配置，无配置用默认（与设计WidgetFormGroup 一致）
      item.style.backgroundColor =
        group && group.headerBGColor != null && group.headerBGColor !== '' ? group.headerBGColor : '#f6f6f6';
      item.style.textAlign = (group && (group.titlePostion || group.titlePosition)) || 'left';
    },
    setGroupTitleStyle(item, group) {
      // 严格读取配置：仅根据配置设置对齐，不人为写死
      const pos = (group && (group.titlePostion || group.titlePosition)) || 'left';
      if (pos === 'center') {
        item.style.margin = '0 auto';
      } else if (pos === 'right') {
        item.style.margin = '0 0 0 auto';
      } else {
        item.style.margin = '0';
      }
    },
    //= ==============分组样式结束===========
    getDynamicClickRowData(prop) {
      let rowData = {};
      if (prop == this.dynamicRowData.prop) {
        rowData = this.dynamicRowData;
      }
      return rowData;
    },
    setFcDynamic(dynamic, readOnly) {
      dynamic.rowClick = rowData => {
        this.dynamicRowData = rowData;
      };

      dynamic.getWidgetModels = () => {
        const dataJson = new Object();
        dataJson.widgetModels = this.widgetModels;
        dataJson.dynamicDefaultValuePropRelation = this.defaultValuePropRelation[dynamic.prop];
        dataJson.flowInstId = flowInstId;
        dataJson.flowId = flowId;
        return dataJson;
      };

      let iBtn = h(
        'a',
        {
          href: '#',
          onClick: () => {
            this.importExcel(dynamic);
          }
        },
        '导入'
      );
      let eBtn = h(
        'a',
        {
          href: '#',
          onClick: () => {
            this.exportExcel(dynamic);
          }
        },
        '导出'
      );

      let secret = true;
      dynamic.children.column.forEach(c => {
        if (!c.secret) {
          secret = false;
        }
      });

      // 子组件倒序循环
      for (let i = dynamic.children.column.length - 1; i >= 0; i--) {
        const endColumn = dynamic.children.column[i];
        // 最后一列显示则设置导出导入按钮
        if (endColumn.display) {
          endColumn.renderHeader = (h, data) => {
            if (readOnly || secret || !dynamic.isImport) {
              iBtn = '';
            }
            if (secret || !dynamic.isExport) {
              eBtn = '';
            }
            return h('span', null, [
              h('span', null, endColumn.label),
              h('span', { class: 'fcDynamicExpImpClass' }, [iBtn, eBtn])
            ]);
          };
          break;
        }
      }
    },
    initFromCalFormulaArr() {
      this.fromCalFormulaArr.forEach(obj => {
        for (const propId in obj) {
          const calArr = obj[propId];
          for (const key in calArr) {
            const funParamJson = calArr[key];
            this.calCallBackFun(funParamJson.param1, funParamJson.param2);
          }
        }
      });
    },
    setDicDataPropRelation(stepId, relationFieldIds, params) {
      if (relationFieldIds != undefined && relationFieldIds != null && relationFieldIds.length > 0) {
        params.relationFieldIds = relationFieldIds;
        for (const i in relationFieldIds) {
          const relationProp = relationFieldIds[i];
          const arr = [];
          arr.push(params);
          if (this.dicDataPropRelation[relationProp] != undefined) {
            for (const j in this.dicDataPropRelation[relationProp]) {
              if (this.dicDataPropRelation[relationProp][j].stepFormField == params.stepFormField) {
                flag = false;
              }
            }
            if (flag) {
              this.dicDataPropRelation[relationProp].push(params);
            }
          } else {
            this.dicDataPropRelation[relationProp] = arr;
          }
        }
      }
    },
    setComponentDicDataVal(columnJson, params, flag) {
      getColumnExpression(params)
        .then(rst => {
          if (rst.success) {
            if (rst.data != undefined && rst.data != null && rst.data != '') {
              const dataObj = rst.data;
              const stepFormField = dataObj.stepFormField;
              const relationFieldId = dataObj.relationFieldId;
              if (flag) {
                this.setDicDataPropRelation(stepFormField, relationFieldId, params);
              }

              const jon = new Object();
              jon.findCriteria = dataObj.data; // 考勤统计xlsx.F000020!软件部员工考勤!C2:E5
              flowInstApi
                .getExcelListCellVal(jon)
                .then(response => {
                  const resultCode = response.code;
                  if (resultCode == '0') {
                    const data = response.data;
                    const dicDataArr = [];
                    if (data != null && data.length > 0) {
                      let valueStr = '';
                      const fChildren = data[0];
                      const sChildren = data.length > 1 ? data[1] : null;
                      for (const j in fChildren) {
                        if (fChildren[j] != null && fChildren[j] != '' && !valueStr.includes(`,${fChildren[j]}`)) {
                          if (sChildren != null && sChildren[j] != '') {
                            const childrenArr = { label: sChildren[j], value: sChildren[j] };
                            dicDataArr.push({
                              label: fChildren[j],
                              value: fChildren[j],
                              children: [childrenArr]
                            });
                          } else {
                            dicDataArr.push({ label: fChildren[j], value: fChildren[j] });
                          }
                        }
                        valueStr += `,${fChildren[j]}`;
                      }
                    } else {
                      dicDataArr.push({ label: '', value: '' });
                    }
                    columnJson.dicData = dicDataArr;
                    this.fieldDicDataMap[columnJson.prop] = dicDataArr;
                    this.$forceUpdate();
                  }
                })
                .catch(error => {
                  // this.$message.error('获取组件数据项失);
                });
            }
          }
        })
        .catch(error => {
          // this.$message.error('获取组件数据项异);
        });
    },
    setDefaultValuePropRelation(relationFieldIds, params) {
      if (relationFieldIds != undefined && relationFieldIds != null && relationFieldIds.length > 0) {
        params.relationFieldIds = relationFieldIds;
        for (const i in relationFieldIds) {
          const relationProp = relationFieldIds[i];
          console.log(relationProp, 'relationProp');
          const arr = [];
          arr.push(params);

          if (this.defaultValuePropRelation[relationProp] != undefined) {
            let flag = true;
            for (const j in this.defaultValuePropRelation[relationProp]) {
              if (this.defaultValuePropRelation[relationProp][j].stepFormField == params.stepFormField) {
                flag = false;
              }
            }
            if (flag) {
              this.defaultValuePropRelation[relationProp].push(arr);
            }
          } else {
            this.defaultValuePropRelation[relationProp] = arr;
          }
        }
      }
    },
    setExcelColumnVal(columnJson, params, flag) {
      getColumnExpression(params)
        .then(rst => {
          if (rst.success) {
            if (rst.data != undefined && rst.data != null && rst.data != '') {
              const dataObj = rst.data;
              const stepFormField = dataObj.stepFormField;
              const relationFieldId = dataObj.relationFieldId;
              if (flag) {
                this.setDefaultValuePropRelation(relationFieldId, params);
              }

              const jon = new Object();
              jon.findCriteria = dataObj.data; // 考勤统计xlsx.F000020!软件部员工考勤!C2:E5
              flowInstApi
                .getExcelListCellVal(jon)
                .then(response => {
                  const resultCode = response.code;
                  if (resultCode == '0') {
                    let valueStr = '';
                    const data = response.data;
                    if (data != null && data.length > 0) {
                      // 父级子表单Id
                      const dynamicProp = columnJson.dynamicProp;
                      if (dynamicProp != undefined && dynamicProp != null && dynamicProp != '') {
                        const firstDataList = data[0];
                        const dynamicDataList = this.widgetModels[dynamicProp];
                        if (dynamicDataList != undefined && dynamicDataList != null) {
                          if (dynamicDataList.length >= firstDataList.length) {
                            for (const i in dynamicDataList) {
                              dynamicDataList[i][columnJson.prop] = firstDataList[i];
                            }
                          } else {
                            for (const i in firstDataList) {
                              let dyDataObj = dynamicDataList[i];
                              if (dyDataObj == undefined) {
                                dyDataObj = {};
                                dyDataObj.$cellEdit = true;
                                dyDataObj.$index = i;
                                dyDataObj[columnJson.prop] = firstDataList[i];
                                console.log(dyDataObj[columnJson.prop], ' dyDataObj[columnJson.prop]');

                                // 把其余子表单组件补齐
                                const columnJsonArr = formCommon.getFormColumnList(this.widgetForm);
                                for (const j in columnJsonArr) {
                                  const colJson = columnJsonArr[j];
                                  if (dynamicProp == colJson.prop) {
                                    const childrens = colJson.children;
                                    if (childrens != undefined) {
                                      const childrenColumnArr = childrens.column;
                                      for (const k in childrenColumnArr) {
                                        if (childrenColumnArr[k].prop != columnJson.prop) {
                                          dyDataObj[childrenColumnArr[k].prop] = childrenColumnArr[k].valueDefault;
                                        }
                                      }
                                    }
                                  }
                                }
                                dynamicDataList.push(dyDataObj);
                              } else {
                                dyDataObj[columnJson.prop] = firstDataList[i];
                              }
                            }
                          }
                        } else {
                          const dataArr = [];
                          for (const i in firstDataList) {
                            const dataObj = {};
                            dataObj.$cellEdit = true;
                            dataObj.$index = i;
                            dataObj[columnJson.prop] = firstDataList[i];
                            console.log(dataObj[columnJson.prop], ' dataObj[columnJson.prop] ');
                            dataArr.push(dataObj);
                          }
                          this.widgetModels[dynamicProp] = dataArr;
                        }
                      } else {
                        for (const i in data) {
                          for (const j in data[i]) {
                            if (data[i][j] != null && data[i][j] != '') {
                              if (valueStr.length > 0) {
                                valueStr += ',';
                              }
                              valueStr += data[i][j];
                            }
                          }
                        }
                        this.widgetModels[columnJson.prop] = valueStr;
                        columnJson.valueDefault = valueStr;
                      }
                    } else {
                      // 父级子表单Id
                      const dynamicProp = columnJson.dynamicProp;
                      if (dynamicProp != undefined && dynamicProp != null && dynamicProp != '') {
                        const dynamicDataList = this.widgetModels[dynamicProp];
                        if (dynamicDataList != undefined && dynamicDataList != null) {
                          for (const i in dynamicDataList) {
                            dynamicDataList[i][columnJson.prop] = '';
                          }
                        }
                      } else {
                        this.widgetModels[columnJson.prop] = '';
                        columnJson.valueDefault = '';
                      }
                    }
                  }
                })
                .catch(error => {
                  // this.$message.error('获取组件数据项失);
                });
            }
          }
        })
        .catch(error => {
          // this.$message.error('获取组件数据项异);
        });
    },
    monitorDicDataPropRelation(prop) {
      const paramArr = this.dicDataPropRelation[prop];
      for (const a in paramArr) {
        const params = paramArr[a];
        const relationFieldIds = params.relationFieldIds;
        if (relationFieldIds != undefined && relationFieldIds != null && relationFieldIds != '') {
          const valObj = new Object();
          for (const k in relationFieldIds) {
            const _val = this.widgetModels[relationFieldIds[k]];
            if (_val != undefined && _val != null) {
              valObj[relationFieldIds[k]] = _val;
            }
          }
          params.formFieldValueMap = valObj;
        }

        const stepFormField = params.stepFormField;
        const innerColumnJson = formCommon.getFormColumnList(this.widgetForm);
        for (const j in innerColumnJson) {
          const comType = innerColumnJson[j].type;
          if (comType == 'dynamic') {
            const childrens = innerColumnJson[j].children;
            if (childrens != undefined) {
              const childrenColumnArr = childrens.column;
              for (const k in childrenColumnArr) {
                if (stepFormField == childrenColumnArr[k].prop) {
                  this.setComponentDicDataVal(childrenColumnArr[k], params, false);
                }
              }
            }
          } else if (stepFormField == innerColumnJson[j].prop) {
            this.setComponentDicDataVal(innerColumnJson[j], params, false);
          }
        }
      }
    },
    monitorDefaultValuePropRelation(prop) {
      const paramArr = this.defaultValuePropRelation[prop];
      for (const a in paramArr) {
        const params = paramArr[a];
        if (params.dataSourceType == 'database') {
          const columnJson = params.columnJson;
          const dataSource = params.dataSource;
          const formFieldId = params.formFieldId;
          const formFieldType = params.formFieldType;
          const curStepId = params.curStepId;
          const valObj = new Object();
          valObj[`${curStepId}.${formFieldId}`] = this.widgetModels[formFieldId];
          this.getDataBaseVal(columnJson, dataSource, columnJson.prop, null, valObj, false);
        } else if (params.dataSourceType == 'attachList') {
          const columnJson = params.columnJson;
          const attachVal = params.attachVal;
          const formFieldId = params.formFieldId;
          const curStepId = params.curStepId;
          const curFormId = params.curFormId;
          const curFormVersion = params.curFormVersion;

          const curStepInfoObj = new Object();
          curStepInfoObj.step = curStepId;
          curStepInfoObj.formId = curFormId;
          curStepInfoObj.formVersion = curFormVersion;
          curStepInfoObj.formFieldId = formFieldId;

          this.getWorkFlowInstAttachVal(columnJson, attachVal, columnJson.prop, curStepInfoObj, false);
        } else {
          const relationFieldIds = params.relationFieldIds;
          if (relationFieldIds != undefined && relationFieldIds != null && relationFieldIds != '') {
            const valObj = new Object();
            for (const k in relationFieldIds) {
              const _val = this.widgetModels[relationFieldIds[k]];
              if (_val != undefined && _val != null) {
                valObj[relationFieldIds[k]] = _val;
              }
            }
            params.formFieldValueMap = valObj;
          }

          const stepFormField = params.stepFormField;
          const innerColumnJson = formCommon.getFormColumnList(this.widgetForm);
          for (const j in innerColumnJson) {
            const comType = innerColumnJson[j].type;
            if (comType == 'dynamic') {
              const childrens = innerColumnJson[j].children;
              if (childrens != undefined) {
                const childrenColumnArr = childrens.column;
                for (const k in childrenColumnArr) {
                  if (stepFormField == childrenColumnArr[k].prop) {
                    this.setExcelColumnVal(childrenColumnArr[k], params, false);
                  }
                }
              }
            } else if (stepFormField == innerColumnJson[j].prop) {
              this.setExcelColumnVal(innerColumnJson[j], params, false);
            }
          }
        }
      }
    },
    getProcessLinkColumnRelation(clickColumn, _link, uuId) {
      const allObjList = {};
      const columnJson = formCommon.getFormColumnList(this.widgetForm);
      for (const i in columnJson) {
        if (columnJson[i].type == 'dynamic') {
          const childrens = columnJson[i].children;
          if (childrens != undefined) {
            const childrenColumnArr = childrens.column;
            for (const k in childrenColumnArr) {
              allObjList[childrenColumnArr[k].prop] = childrenColumnArr[k];
            }
          }
        } else {
          allObjList[columnJson[i].prop] = columnJson[i];
        }
      }

      const columnRelationArr = _link.columnRelation;

      if (columnRelationArr != undefined && columnRelationArr != null) {
        const columnRelationVal = {};
        for (const i in columnRelationArr) {
          const valType = columnRelationArr[i].valType;
          const sourceFieldId = columnRelationArr[i].sourceFieldId;
          const targetFieldId = columnRelationArr[i].targetFieldId;

          let _value = '';
          const columnObj = allObjList[sourceFieldId];
          if (valType == 'value') {
            const dynamicProp = columnObj.dynamicProp;
            if (dynamicProp == undefined) {
              _value = this.widgetModels[columnObj.prop];
            } else {
              // 子表单子组件
              if (clickColumn.dynamicProp == dynamicProp) {
                const rowData = this.getDynamicClickRowData(dynamicProp);
                if (rowData.row[columnObj.prop] !== undefined) {
                  _value = rowData.row[columnObj.prop];
                }
              } else {
                _value = columnObj.valueDefault;
              }
            }
          } else if (valType == 'name') {
            _value = columnObj.label;
          }
          columnRelationVal[targetFieldId] = _value;
        }
        window.sessionStorage.setItem(`stepDetail${uuId}`, JSON.stringify(columnRelationVal));
      }
    },
    setDefaultDataPropRalation(column) {
      // 业务步骤设置的默认
      this.defaultDataPropRalation.forEach(data => {
        const sourceValue = this.deepClone(this.widgetModels[data.sourceKey]);
        const targetValue = this.deepClone(this.widgetModels[data.targetKey]);
        // 当前组件为绑定组件， 绑定组件为空，被绑定组件不为
        if (data.sourceKey == column.prop && !sourceValue && targetValue) {
          this.$set(this.widgetModels, data.sourceKey, targetValue);
        }
        // 当前组件为被绑定组件绑定组件不等于被绑定组件
        if (data.targetKey == column.prop && sourceValue != targetValue) {
          this.$set(this.widgetModels, data.sourceKey, targetValue);

          // 对子表单组件设置
          const columnJson = formCommon.getFormColumnList(this.widgetForm);
          for (const i in columnJson) {
            if (columnJson[i].type == 'dynamic') {
              const childrens = columnJson[i].children;
              if (childrens != undefined) {
                const childrenColumnArr = childrens.column;
                for (const k in childrenColumnArr) {
                  if (data.sourceKey == childrenColumnArr[k].prop) {
                    childrenColumnArr[k].valueDefault = targetValue;
                    childrenColumnArr[k].value = targetValue;
                  }
                }

                const rowData = this.widgetModels[columnJson[i].prop];
                if (rowData != undefined) {
                  rowData.forEach(e => {
                    for (const key in e) {
                      if (data.sourceKey == key) {
                        e[key] = targetValue;
                      }
                    }
                  });
                }
                this.$forceUpdate();
              }
            }
          }
        }
      });
    },
    //  curStepFormFields, readOnly, shareStepId, busNo, initProcessStepFormFieldVal,curStepInfo
    getFromData(id, flowId, flowStepId, formId, formVersion, busNo, readOnly, curStepFormFields) {
      const jon = new Object();
      jon.id = id;
      jon.flowId = flowId;
      jon.flowStepId = flowStepId;
      jon.formId = formId;
      jon.formVersion = formVersion;
      jon.busNo = busNo;
      jon.headField = this.headField;

      openFlowMoreForm(jon)
        .then(response => {
          const resultCode = response.code;
          if (resultCode == '0') {
            const dataJson = response.data;
            const curStepInfo = new Object();
            curStepInfo.step = flowStepId;
            curStepInfo.formId = formId;
            curStepInfo.formVersion = formVersion;
            this.analyzeFormContent(dataJson, readOnly, curStepFormFields, null, curStepInfo);
          } else {
            this.nodata = true;
            this.$message.error(response.message);
          }
        })
        .catch(error => {
          this.nodata = true;
          // this.$message.error('加载表单数据失败');
        });
    },
    saveMoreFormData(instParamObj) {
      this.$emit('save', this.widgetModels, this.widgetForm);
    },
    async analyzeFormContent(dataJson, readOnly, curStepFormFields, initProcessStepFormFieldVal, curStepInfo) {
      // delete curStepFormFields['undefined'];    非默认表单的tab有数据没有表、、注释就
      if (dataJson != null && dataJson != '') {
        dataJson = JSON.parse(dataJson);
        let data = await formCommon.analyzeFormJson(dataJson, this.marcoCallBackFun, curStepFormFields);

        // 20260124-陈伟华-终极修复：深拷贝整个data对象，彻底解决冻结问
        // 原因：analyzeFormJson返回的对象可能被冻结，必须在这里就深拷贝
        if (data && data.formJson) {
          // 深拷贝整个data对象
          data = JSON.parse(JSON.stringify(data));
        }

        const formJson = data && data.formJson ? data.formJson : null;
        const fromCalFormulaArr = data && data.fromCalFormulaArr ? data.fromCalFormulaArr : null;
        if (formJson != null) {
          if (readOnly == undefined) {
            readOnly = true;
          }

          this.resolveData(
            formJson,
            fromCalFormulaArr,
            readOnly,
            curStepFormFields,
            initProcessStepFormFieldVal,
            curStepInfo
          );
          setTimeout(() => {
            this.getFormFieldDataSource(curStepFormFields, curStepInfo, readOnly);
          }, 400);
        } else {
          this.nodata = true;
        }

        this.handlePreview();
        this.$forceUpdate();

        // 20260112-Kiro-数据加载保护：标记数据加载完
        this.dataLoadComplete = true;
        this.loadingFlag = false;
      }
    },
    addInstOperateLog(_changeInfo) {
      const logParam = new Object();
      logParam.instId = flowInstId;
      logParam.stepId = step;
      logParam.stepName = this.$route.query.stepName;
      logParam.content = _changeInfo;
      logParam.approvalResult = '1';

      addInstOperateLog(logParam).then(rst => {
        if (!rst.success) {
          this.$message.error(rst.message);
        }
      });
    }
  }
};
</script>

<template>
  <div v-loading="loadingFlag" class="form-designer" :element-loading-text="loadingMsg">
    <!--Element Plus tabs-->
    <ElTabs
      v-if="previewVisible && widgetForm.formType == 'tabs'"
      ref="form"
      v-model="activeTab"
      class="preview-form"
      style="width: 100%"
      @tab-change="handleTabsChange"
    >
      <ElTabPane v-for="tab in widgetForm.column" :key="tab.prop" :label="tab.label" :name="tab.prop">
        <div class="tab-content">
          <slot :name="'tab-' + tab.prop" :form-data="widgetModels"></slot>
        </div>
      </ElTabPane>
    </ElTabs>

    <TableFormPreview
      v-else-if="previewVisible && widgetForm.formType == 'table'"
      ref="form"
      :key="'tableForm' + formNum"
      class="preview-form"
      :option="widgetForm"
      :form.sync="widgetModels"
      :style="formStyle"
      :read-only="readOnly"
    ></TableFormPreview>

    <!--Element Plus form + 自定义字段渲-->
    <ElForm
      v-else-if="previewVisible"
      ref="formRef"
      class="preview-form"
      :model="widgetModels"
      :label-position="widgetForm.labelPosition || 'left'"
      :label-width="(widgetForm.labelWidth || 120) + 'px'"
      :size="widgetForm.size || 'default'"
      style="width: 100%"
      @submit.prevent="handleSubmit"
    >
      <!--渲染分组/卡片字段-->
      <template v-for="(column, index) in widgetForm.column" :key="column.prop + '_' + index">
        <!--分组-->
        <div v-if="column.type === 'group'" class="form-group">
          <div class="group-header">{{ column.label }}</div>
          <div class="group-body">
            <template v-for="(child, cIdx) in column.children?.column || []" :key="child.prop + '_' + cIdx">
              <RenderField :column="child" :form-data="widgetModels" :readonly="readOnly" />
            </template>
          </div>
        </div>
        <!--普通字-->
        <RenderField v-else :column="column" :form-data="widgetModels" :readonly="readOnly" />
      </template>

      <!--按钮区域-->
      <ElFormItem v-if="widgetForm.menuBtn !== false" :class="widgetForm.formType">
        <ElButton
          v-if="widgetForm.submitBtn !== false"
          type="primary"
          :size="widgetForm.submitSize || 'default'"
          @click="handleSubmit"
        >
          {{ widgetForm.submitText || '提交' }}
        </ElButton>
        <ElButton v-if="widgetForm.emptyBtn !== false" :size="widgetForm.emptySize || 'default'" @click="handleReset">
          {{ widgetForm.emptyText || '清空' }}
        </ElButton>
      </ElFormItem>
    </ElForm>

    <!--无数据提-->
    <div v-else-if="nodata" class="ant-empty ant-empty-normal" style="text-align: center">
      <div class="ant-empty-image">
        <img
          alt="暂无数据"
          src="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjQiIGhlaWdodD0iNDEiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMCAxKSIgZmlsbD0ibm9uZSIgZmlsbC1ydWxlPSJldmVub2RkIj4KICAgIDxlbGxpcHNlIGZpbGw9IiNGNUY1RjUiIGN4PSIzMiIgY3k9IjMzIiByeD0iMzIiIHJ5PSI3Ii8+CiAgICA8ZyBmaWxsLXJ1bGU9Im5vbnplcm8iIHN0cm9rZT0iI0Q5RDlEOSI+CiAgICAgIDxwYXRoIGQ9Ik01NSAxMi43Nkw0NC44NTQgMS4yNThDNDQuMzY3LjQ3NCA0My42NTYgMCA0Mi45MDcgMEgyMS4wOTNjLS43NDkgMC0xLjQ2LjQ3NC0xLjk0NyAxLjI1N0w5IDEyLjc2MVYyMmg0NnYtOS4yNHoiLz4KICAgICAgPHBhdGggZD0iTTQxLjYxMyAxNS45MzFjMC0xLjYwNS45OTQtMi45MyAyLjIyNy0yLjkzMUg1NXYxOC4xMzdDNTUgMzMuMjYgNTMuNjggMzUgNTIuMDUgMzVoLTQwLjFDMTAuMzIgMzUgOSAzMy4yNTkgOSAzMS4xMzdWMTNoMTEuMTZjMS4yMzMgMCAyLjIyNyAxLjMyMyAyLjIyNyAyLjkyOHYuMDIyYzAgMS42MDUgMS4wMDUgMi45MDEgMi4yMzcgMi45MDFoMTQuNzUyYzEuMjMyIDAgMi4yMzctMS4zMDggMi4yMzctMi45MTN2LS4wMDd6IiBmaWxsPSIjRkFGQUZBIi8+CiAgICA8L2c+CiAgPC9nPgo8L3N2Zz4K"
        />
      </div>
      <p class="ant-empty-description">暂无数据</p>
    </div>

    <!--文件上传控件（20261017：exceljs 只支持 .xlsx，.xls 需先另存为）-->
    <input id="imFile" type="file" style="display: none" accept=".xlsx" @change="importFile(this)" />
    <!--用户选择-->
    <UserSelector ref="userSelector" :limit="userLimitNum" @ok="setSelectUser" />
    <!--部门选择-->
    <DeptSelector ref="deptSelector" :limit="deptLimitNum" @ok="setSelectDept" />
    <!--数据选择-->
    <DataSelectorDataModal></DataSelectorDataModal>
  </div>
</template>

<style lang="scss" scoped>
@import './index.scss';
.drawer-nodata {
  font-size: 38px;
  position: absolute;
  left: 50%;
  top: 50%;
}
.drawer-foot {
  position: absolute;
  bottom: 0;
  left: 50%;
  right: 0;
  padding: 20px;
  display: flex;

  .buttons {
    width: 50%;
  }
}

.preview-form {
  overflow-y: auto;
  height: 100% !important;
  border-radius: 12px;
  padding: 16px 0 0 0;

  /* 20260124-陈伟华-性能优化：使用CSS contain优化渲染性能 */
  /* contain: layout style paint; 告诉浏览器该元素的子元素不会影响外部布局 */
  contain: layout style;
}

/* 20260205-陈伟华-移除全局transition: none，改为通过 JavaScript 动态设*/
/* 这样可以避免影响其他表单 */

/* 20260205-陈伟华-附件字段特殊处理：标签和上传按钮在同一*/
/* 使用 inline-block 布局，不使用 flex */
/* 预览与编辑一致：分组标题高度与默认背景（与设计端 widget-form-group__head / WidgetTabs 一致） */
/* 分组标题栏：仅保留结构样式，背景色与对齐方式toSetGroupStyle 根据字段属性配置写入，无配置时用默认*/
.preview-form ::v-deep .el-fieldset__header {
  padding: 10px 15px !important;
  line-height: 22px !important;
  min-height: 20px !important;
  margin-bottom: 8px;
  box-sizing: border-box;
}

/* 分组标题文字：字号和加粗不写死，由浏览器默认；对齐由 setGroupTitleStyle 根据配置写入 */
.preview-form ::v-deep .el-fieldset__title {
  font-size: 14px !important;
  font-weight: bold !important;
  margin: 0 !important;
  line-height: 22px !important;
}

.preview-form ::v-deep .el-form-item.upload-field {
  display: block !important;
}

.preview-form ::v-deep .el-form-item.upload-field .el-form-item__label {
  display: inline-block !important;
  width: 120px !important;
  vertical-align: top !important;
  float: none !important;
  margin-right: 0 !important;
  padding-top: 0 !important;
  line-height: 32px !important;
  text-align: left !important;
}

.preview-form ::v-deep .el-form-item.upload-field .el-form-item__content {
  display: inline-block !important;
  vertical-align: top !important;
  margin-left: 0 !important;
  width: auto !important;
  position: static !important;
}

.preview-form ::v-deep .el-form-item.upload-field .el-upload {
  display: inline-block !important;
  vertical-align: top !important;
  margin: 0 !important;
}

.preview-form ::v-deep .el-form-item.upload-field .el-upload .el-upload-list__item,
.preview-form ::v-deep .el-form-item.upload-field .el-upload .el-button {
  margin: 0 !important;
  vertical-align: top !important;
}

/* 20260205-支持详情是否显示边框 */
.preview-form ::v-deep .no-border .el-input__inner,
.preview-form ::v-deep .no-border .el-textarea__inner,
.preview-form ::v-deep .no-border .el-select .el-input__inner,
.preview-form ::v-deep .no-border .el-date-editor .el-input__inner,
.preview-form ::v-deep .no-border .el-input-number .el-input__inner,
.preview-form ::v-deep .no-border .el-cascader .el-input__inner {
  border: none !important;
  background: transparent !important;
  padding-left: 0 !important;
}

.preview-form ::v-deep .no-border .el-textarea__inner {
  padding: 0 !important;
}

.preview-form ::v-deep .is-success .el-input-number__increase {
  right: 0px !important;
}
.preview-form ::v-deep .el-form-item__label {
  font-size: var(--previewSize);

  /* 20260124-陈伟华-性能优化：优化字体渲染，防止字体加载阻塞 */
  font-display: swap;
}

// .preview-form ::v-deep .el-table{
//   font-size: 16px;
// }

.el-date-editor .el-range-separator {
  width: 10%;
}

.example {
  text-align: center;
  background: rgba(0, 0, 0, 0.05);
  border-radius: 4px;
  margin-bottom: 20px;
  padding: 30px 50px;
  margin: 20px 0;
}
::v-deep .fc-crud {
  width: 100%;
}
::v-deep.el-upload-list__item:first-child {
  margin-top: 5px;
}
::v-deep .el-upload__tip {
  margin-top: 5px;
}

/* 20260202-陈伟华-用户选择器和部门选择器的append图标样式优化 */
/* 让append按钮看起来像一个纯图标 */
::v-deep .el-input-group__append {
  background-color: transparent !important;
  border: none !important;
  padding: 0 10px !important;
  cursor: pointer;
  color: #909399;

  &:hover {
    color: #409eff;
  }

  i {
    font-size: 16px;
  }
}
</style>
