<script setup lang="ts">
/**
 * ButtonConfigPanel - 按钮配置面板组件
 *
 * 【对齐旧tr ProcessDefSet.vue: 按钮配置tab 100%】
 * 来源：旧tr\src\views\flow\ProcessDefSet.vue 第739~1442行
 *
 * 与旧tr一一对应的结构：
 *   1. 主办人按钮配置（待办时/已办时 + 操作按钮 + 自定义按钮）
 *   2. 经办人按钮配置（待办时/已办时 + 操作按钮 + 自定义按钮）
 *   3. 临时经办人按钮配置（待办时/已办时 + 操作按钮 + 自定义按钮）
 *   4. 被抄送人按钮配置（待办时/已办时 + 操作按钮 + 自定义按钮）
 *   5. 指定人员按钮配置（待办时/已办时 + 操作按钮 + 自定义按钮 + 指定人员输入框）
 *
 * UI 框架从 antd-vue2 迁移到 Naive UI，界面、交互、数据流 100% 对齐旧tr。
 */
import { defineOptions, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NGi,
  NGrid,
  NInput,
  NInputGroup,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
// 选择器组件 - 【对接选择器组件 - 使用完整版】
import AppSelector from '@/views/_business/workflow/workflow/components/Selector/AppSelector.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { ButtonConfigItem, CustomButtonConfig, FullButtonFunctionConfig } from '../types';
// 20261110-chenweihua：默认按钮配置的唯一来源（面板与保存初始化共用）
import {
  ROLE_CONFIG_ENABLED_DEFAULTS,
  fillDefaultButtonConfig,
  isUnconfiguredButtonConfig
} from './buttonConfigDefaults';

const props = withDefaults(defineProps<Props>(), {
  stepList: () => []
});

const emit = defineEmits<{
  (e: 'update:buttonFunctionConfig', value: FullButtonFunctionConfig): void;
}>();

defineOptions({ name: 'ButtonConfigPanel' });

// ==================== 接口定义 ====================

interface Props {
  /** 按钮功能配置 - 对应旧tr funConfig */
  buttonFunctionConfig: FullButtonFunctionConfig;
  /** 步骤列表（保留接口兼容） */
  stepList?: Array<{ key: string; label: string }>;
}

const message = useMessage();

// ==================== 选择器相关 ====================

/** 应用选择器 ref */
const appSelectorRef = ref<InstanceType<typeof AppSelector> | null>(null);

/** 人员选择器 ref */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 当前选择的索引（用于应用选择器回调） */
const selectIndex = ref(0);

/** 当前选择的角色key（用于应用选择器回调） */
const selectType = ref('');

/** 应用选择器是否显示 */
const appSelectorVisible = ref(false);

// ==================== 常量 ====================

/** 场景选项 - 【对齐旧tr: 待办=0, 已办=1, 操作=2】 */
const sceneOptions = [
  { label: '待办', value: 0 },
  { label: '已办', value: 1 },
  { label: '操作', value: 2 },
  { label: '详情', value: 3 }
];

/** 类型选项 - 【对齐旧tr: 选择应用=0, url类型=1】 */
const typeOptions = [
  { label: '选择应用', value: 0 },
  { label: 'url类型', value: 1 }
];

// ==================== 角色配置 ====================

/**
 * 角色配置 - 【对齐旧tr funConfig结构】
 * 每个角色有：操作按钮列表(actionList)、自定义按钮列表(btnList)、do/done 列表
 */
interface RoleConfig {
  /** 角色key (funConfig 中的字段名) */
  key: 'sponsor' | 'signUser' | 'tempSignUser' | 'ccSignUser' | 'assignUser';
  /** 角色标题 */
  title: string;
  /** 操作按钮列表key (如 sponsorActionList) */
  actionListKey: keyof FullButtonFunctionConfig;
  /** 自定义按钮列表key (如 sponsorBtnList) */
  btnListKey: keyof FullButtonFunctionConfig;
}

/** 【对齐旧tr: 5个角色的配置顺序】 */
const roleConfigs: RoleConfig[] = [
  {
    key: 'sponsor',
    title: '主办人',
    actionListKey: 'sponsorActionList',
    btnListKey: 'sponsorBtnList'
  },
  {
    key: 'signUser',
    title: '经办人',
    actionListKey: 'signActionList',
    btnListKey: 'signBtnList'
  },
  {
    key: 'tempSignUser',
    title: '临时经办人',
    actionListKey: 'tempSignActionList',
    btnListKey: 'tempSignBtnList'
  },
  {
    key: 'ccSignUser',
    title: '被抄送人',
    actionListKey: 'ccSignActionList',
    btnListKey: 'ccSignBtnList'
  },
  {
    key: 'assignUser',
    title: '指定人员',
    actionListKey: 'assignActionList',
    btnListKey: 'assignBtnList'
  }
];

// ==================== 工具方法 ====================

/** 获取角色 do 列表 */
function getDoList(roleKey: string): ButtonConfigItem[] {
  const config = props.buttonFunctionConfig as any;
  const role = config?.[roleKey];
  return role?.do || [];
}

/** 获取角色 done 列表 */
function getDoneList(roleKey: string): ButtonConfigItem[] {
  const config = props.buttonFunctionConfig as any;
  const role = config?.[roleKey];
  return role?.done || [];
}

/** 获取操作按钮列表 */
function getActionList(role: RoleConfig): CustomButtonConfig[] {
  const config = props.buttonFunctionConfig as any;
  return config?.[role.actionListKey] || [];
}

/** 获取自定义按钮列表 */
function getBtnList(role: RoleConfig): CustomButtonConfig[] {
  const config = props.buttonFunctionConfig as any;
  return config?.[role.btnListKey] || [];
}

/** 通知父组件更新 */
function emitChange() {
  // 【根治】深克隆整个 buttonFunctionConfig 后 emit，确保父组件收到全新引用
  // 这避免了 mutate props + 浅拷贝emit 的 Vue 3 响应式失效问题
  const cloned = JSON.parse(JSON.stringify(props.buttonFunctionConfig || {}));
  emit('update:buttonFunctionConfig', cloned);
}

// ==================== 卡片标题勾选（20261115-chenweihua） ====================

/**
 * 读取某个角色「按钮配置」卡片的展开状态。
 * 20261115-chenweihua：状态存放在 buttonFunctionConfig[roleKey].enableConfig，
 * 未写入时回落到 buttonConfigDefaults 里的默认值（主办人/经办人/被抄送人默认勾选）。
 */
function isRoleConfigEnabled(roleKey: string): boolean {
  const role = (props.buttonFunctionConfig as any)?.[roleKey];
  if (!role || typeof role.enableConfig !== 'boolean') {
    return ROLE_CONFIG_ENABLED_DEFAULTS[roleKey] ?? true;
  }
  return role.enableConfig;
}

/**
 * 勾选/取消勾选卡片标题后的勾选框。
 * 20261115-chenweihua：只控制该卡片下方设置区域的显隐，状态随 button_config 落库，
 * 不改变已配置的按钮数据，取消勾选后再勾选可原样恢复。
 */
function setRoleConfigEnabled(roleKey: string, value: boolean) {
  const config = props.buttonFunctionConfig as any;
  const role = config?.[roleKey];
  if (!role) return;
  role.enableConfig = value;
  emitChange();
}

/**
 * 20261115-chenweihua：经办人是否复用主办人配置（经办人卡片标题后的「同主办人」勾选）。
 * 仅读取标记，不改动经办人已保存的独立按钮数据，取消勾选后可原样恢复。
 */
function isSignUserSameAsSponsor(): boolean {
  return (props.buttonFunctionConfig as any)?.signUser?.sameAsSponsor === true;
}

/** 切换经办人「同主办人」：只更新标记并落库，设置区的显隐由模板控制 */
function setSignUserSameAsSponsor(value: boolean) {
  const signUser = (props.buttonFunctionConfig as any)?.signUser;
  if (!signUser) return;
  signUser.sameAsSponsor = value;
  emitChange();
}

// ==================== 按钮配置方法 ====================
/**
 * 以下方法 100% 对齐 旧tr ProcessDefSet.vue 中按钮配置对应方法，
 * 业务逻辑、边界判断、联动逻辑与旧tr完全一致。
 */

/**
 * 设置按钮启用/折叠状态 - 【对齐旧tr setFunConfig】
 * 旧tr逻辑：
 *   this.funConfig[userType][instType][index][key] = !this.funConfig[userType][instType][index][key];
 *   if (key == 'foldFlag') { foldFlag=true => value=true }
 *   if (key == 'value') { value=false => foldFlag=false }
 *   updateStepFunConfig(obj, userType, instType);
 */
function setFunConfig(roleKey: string, instType: 'do' | 'done', index: number, key: string, value: boolean) {
  const config = props.buttonFunctionConfig;
  const arr = config[roleKey as keyof FullButtonFunctionConfig] as any;
  // 对应: this.funConfig[userType][instType][index][key] = !value（UI框架不同，值由@update:checked传入）
  arr[instType][index][key] = value;

  // 【对齐旧tr foldFlag/value 联动逻辑，不能合并、不能简化】
  if (key === 'foldFlag') {
    const foldFlag = arr[instType][index][key];
    if (foldFlag) {
      arr[instType][index].value = true;
    }
  }
  if (key === 'value') {
    const val = arr[instType][index][key];
    if (!val) {
      arr[instType][index].foldFlag = false;
    }
  }

  emitChange();
}

/**
 * 设置按钮位置 - 【对齐旧tr setPositionConfig】
 * 旧tr逻辑：
 *   this.funConfig[userType][instType][index][key] = this.funConfig[userType][instType][index][key];
 *   updateStepFunConfig(obj, userType, instType);
 */
function setPositionConfig(roleKey: string, instType: 'do' | 'done', index: number, value: string) {
  const config = props.buttonFunctionConfig;
  const arr = config[roleKey as keyof FullButtonFunctionConfig] as any;
  arr[instType][index].position = value;
  emitChange();
}

/**
 * 实时更新按钮 label - 【根治 NInput 无法输入问题】
 * 原代码 NInput 只有 @blur，但 Naive UI 的 NInput 是受控组件，
 * 必须监听 @update:value 才能在用户输入时更新内部 local state，
 * 否则字符会被 :value 回滚为旧值，导致"输入不了文字"。
 */
function setFunConfigLabel(roleKey: string, instType: 'do' | 'done', index: number, value: string) {
  const config = props.buttonFunctionConfig;
  const arr = config[roleKey as keyof FullButtonFunctionConfig] as any;
  arr[instType][index].label = value;
  // 注意：不调 emitChange()，否则每次按键都会触发父组件 update，影响输入体验
  // label 会在 @blur / @keyup.enter 时统一通过 handleEditAndHide / hideEdittable 保存
}

/**
 * 编辑按钮名称（进入编辑模式）- 【对齐旧tr editButton】
 * 旧tr逻辑：
 *   for (let i in this.funConfig[userType][instType]) this.funConfig[userType][instType][i].editable = false;
 *   this.funConfig[userType][instType][index].editable = true;
 */
/**
 * 【根治 NInput 无法输入问题】用本地 ref 接管编辑中的 label
 * - 进入编辑模式时把 props.label 同步到本地 ref
 * - 用户在 NInput 输入时只更新本地 ref（不经 props，避免响应式干扰）
 * - 退出编辑模式（blur/enter）时把本地 ref 写回 props + emit 给父组件
 * 之所以之前的写法失败：
 *   Naive UI NInput 是受控组件，:value 模式不会进入"非受控"行为，
 *   若父组件 :value 不能持续同步（mutate props 不触发响应式），
 *   NInput 内部的 display value 会被 :value 重新覆盖，导致"输入不了文字"。
 *   解决方案：editable 时 NInput 用 ref 本地接管，绕开 props 响应式。
 */
const editingLabels = ref<Record<string, string>>({});

function editingKey(roleKey: string, instType: 'do' | 'done', index: number) {
  return `${roleKey}|${instType}|${index}`;
}

function startEditLabel(roleKey: string, instType: 'do' | 'done', index: number) {
  const config = props.buttonFunctionConfig as any;
  const item = config?.[roleKey]?.[instType]?.[index];
  if (!item) return;
  // 同步初始值到本地 ref
  editingLabels.value[editingKey(roleKey, instType, index)] = item.label ?? '';
  item.editable = true;
  emitChange();
}

function onEditInput(roleKey: string, instType: 'do' | 'done', index: number, val: string) {
  // 仅写本地 ref，不回写 props，避免响应式冲突
  editingLabels.value[editingKey(roleKey, instType, index)] = val;
}

function commitEditLabel(roleKey: string, instType: 'do' | 'done', index: number) {
  const config = props.buttonFunctionConfig as any;
  const arr = config?.[roleKey]?.[instType];
  if (!arr || !arr[index]) return;
  const k = editingKey(roleKey, instType, index);
  const v = editingLabels.value[k] ?? arr[index].label ?? '';
  arr[index].label = v;
  arr[index].editable = false;
  delete editingLabels.value[k];
  emitChange();
}

function cancelEditLabel(roleKey: string, instType: 'do' | 'done', index: number) {
  const config = props.buttonFunctionConfig as any;
  const arr = config?.[roleKey]?.[instType];
  if (!arr || !arr[index]) return;
  arr[index].editable = false;
  const k = editingKey(roleKey, instType, index);
  delete editingLabels.value[k];
  emitChange();
}

/** 获取当前编辑中的 input 显示值（本地 ref 优先，否则用 props） */
function getEditingValue(roleKey: string, instType: 'do' | 'done', index: number, fallback: string) {
  const k = editingKey(roleKey, instType, index);
  const v = editingLabels.value[k];
  return v === undefined ? (fallback ?? '') : v;
}

function editButton(roleKey: string, instType: 'do' | 'done', index: number) {
  const config = props.buttonFunctionConfig;
  const arr = config[roleKey as keyof FullButtonFunctionConfig] as any;
  // 先关闭同列表其他项的编辑状态
  for (const i in arr[instType]) {
    if (Number(i) !== index) {
      arr[instType][i].editable = false;
      // 清掉旧的本地 ref
      const oldKey = editingKey(roleKey, instType, Number(i));
      if (editingLabels.value[oldKey] !== undefined) delete editingLabels.value[oldKey];
    }
  }
  startEditLabel(roleKey, instType, index);
}

/**
 * 退出编辑模式 - 【对齐旧tr hideEdittable】
 * 旧tr逻辑：this.funConfig[userType][instType][index].editable = false;
 */
function hideEdittable(roleKey: string, instType: 'do' | 'done', index: number) {
  const config = props.buttonFunctionConfig;
  const arr = config[roleKey as keyof FullButtonFunctionConfig] as any;
  arr[instType][index].editable = false;
  emitChange();
}

/**
 * 处理编辑变更并退出 - 【对齐旧tr handleEdit + hideEdittable】
 * 旧tr逻辑：
 *   this.funConfig[userType][instType][index].label = value;
 *   this.updateButton(this.curFlowNodeData['basic']['funConfig'][userType][instType], key, value);
 */
function handleEditAndHide(roleKey: string, instType: 'do' | 'done', index: number, event: Event) {
  const target = event.target as HTMLInputElement;
  const value = target.value;
  const config = props.buttonFunctionConfig;
  const arr = config[roleKey as keyof FullButtonFunctionConfig] as any;
  arr[instType][index].label = value;
  arr[instType][index].editable = false;
  emitChange();
}

/**
 * 复制自定义按钮列表项 - 【对齐旧tr copybtnList】
 * 旧tr逻辑：复制 index=0 项目 push 到列表末尾
 */
function copybtnList(role: RoleConfig) {
  const config = props.buttonFunctionConfig;
  const list = config[role.btnListKey] as CustomButtonConfig[];
  const first = list[0];
  if (first) {
    // 【对齐旧tr】: this.funConfig[userType].push(JSON.parse(JSON.stringify(funJson)));
    const newItem = JSON.parse(JSON.stringify(first)) as CustomButtonConfig;
    list.push(newItem);
    emitChange();
  }
}

/**
 * 删除自定义按钮列表项 - 【对齐旧tr removebtnList】
 * 旧tr逻辑：splice 删除，保留至少一个
 */
function removebtnList(role: RoleConfig, index: number) {
  const config = props.buttonFunctionConfig;
  const list = config[role.btnListKey] as CustomButtonConfig[];
  // 【对齐旧tr】: if (this.funConfig[userType].length > 1) { this.funConfig[userType].splice(index, 1); }
  if (list.length > 1) {
    list.splice(index, 1);
    emitChange();
  }
}

/**
 * 打开应用选择器 - 【对齐旧tr getUserApp】
 * 旧tr逻辑：
 *   this.selectIndex = index;
 *   this.selectType = type;
 *   this.$refs.appselector.show();
 */
function getUserApp(role: RoleConfig, index: number) {
  selectIndex.value = index;
  selectType.value = role.btnListKey;
  appSelectorRef.value?.show();
}

/**
 * 应用选择器确认回调 - 【对齐旧tr apptusr】
 * 旧tr逻辑：
 *   if (apps.length > 0) {
 *     this.funConfig[this.selectType][this.selectIndex].appName = apps[0].appName;
 *     this.funConfig[this.selectType][this.selectIndex].appId = apps[0].id;
 *   }
 */
function handleAppConfirm(apps: Array<{ id?: string | number; appName?: string }>) {
  const config = props.buttonFunctionConfig;
  const list = config[selectType.value as keyof FullButtonFunctionConfig] as CustomButtonConfig[];
  if (apps.length > 0) {
    list[selectIndex.value].appName = apps[0].appName;
    list[selectIndex.value].appId = apps[0].id as string;
    emitChange();
  }
}

/**
 * 打开指定人员选择器 - 【对齐旧tr setFunConfigAssignUser】
 * 旧tr逻辑：
 *   this.searchUserType = 'funConfigAssignUser';
 *   this.userLimitNum = 0;
 *   this.$refs.userSelectorModel.show(this.funConfig.assignUser.userList);
 */
function setFunConfigAssignUser() {
  userSelectorRef.value?.show(props.buttonFunctionConfig.assignUser?.userList || []);
}

/**
 * 人员选择器确认回调 - 【对齐旧tr userSelectorFun 中的 funConfigAssignUser 分支】
 * 旧tr逻辑：
 *   funConfig.assignUser.userList = userArr;
 *   funConfig.assignUser.userName = userName;
 *   funConfig.assignUser.userIds = userIds;
 */
function handleUserConfirm(users: Array<{ id: string | number; name: string }>) {
  const config = props.buttonFunctionConfig;
  if (!config.assignUser) {
    config.assignUser = { do: [], done: [], userList: [], userName: '', userIds: '' };
  }

  const userArr = users.map(u => ({ id: u.id, name: u.name }));
  const userName = users.map(u => u.name).join('、');
  const userIds = users.map(u => u.id).join(',');

  config.assignUser.userList = userArr;
  config.assignUser.userName = userName;
  config.assignUser.userIds = userIds;
  emitChange();
}

/**
 * 设置自定义按钮属性 - 【对齐旧tr setCustomFunConfig】
 * 旧tr逻辑：
 *   this.funConfig[userType][index][key] = !this.funConfig[userType][index][key];
 *   if (key == 'foldFlag') { foldFlag=true => value=true }
 *   if (key == 'value') { value=false => foldFlag=false }
 *   this.updateStepFunConfig(obj, userType, index);
 */
function setCustomFunConfig(role: RoleConfig, index: number, key: string, value: any) {
  const config = props.buttonFunctionConfig;
  const list = config[role.btnListKey] as CustomButtonConfig[];
  list[index][key] = value;

  // 【对齐旧tr foldFlag/value 联动逻辑】
  if (key === 'foldFlag') {
    if (value) {
      list[index].value = true;
    }
  }
  if (key === 'value') {
    if (!value) {
      list[index].foldFlag = false;
    }
  }

  emitChange();
}

/**
 * 设置自定义按钮位置 - 【对齐旧tr setCustomPositionConfig】
 * 旧tr逻辑：
 *   this.funConfig[userType][index][key] = this.funConfig[userType][index][key];
 *   updateStepFunConfig(obj, userType, index);
 */
function setCustomPositionConfig(role: RoleConfig, index: number, value: string) {
  const config = props.buttonFunctionConfig;
  const list = config[role.btnListKey] as CustomButtonConfig[];
  list[index].position = value;
  emitChange();
}

/**
 * 操作按钮 label 编辑 - 【对齐旧tr v-model:item.label】
 */
function handleActionLabelEdit(role: RoleConfig, index: number, value: string) {
  const config = props.buttonFunctionConfig;
  const list = config[role.actionListKey] as CustomButtonConfig[];
  list[index].label = value;
  emitChange();
}

// ==================== 默认按钮初始化（对齐旧tr initStepFunConfig + setFunConfigDefaultValue） ====================

/**
 * 【对齐旧tr ProcessDefSet.vue 10806-10864行: initStepFunConfig + 11043-11014行: setFunConfigDefaultValue】
 * 旧tr逻辑：
 *   1. 用 instFunDefineList（dict.js 187-205行）初始化 funConfig 各角色的 do/done 列表
 *   2. sponsor_do_removeFun 指定要从主办人/经办人待办时移除的 key
 *   3. sponsor_done_removeFun 指定要从主办人/经办人已办时移除的 key
 *   4. tempSignUser_do/done_removeFun 临时经办人移除规则
 *   5. ccSignUser_removeFun 被抄送人/指定人员移除规则
 *   6. 每个按钮项用 JSON.parse(JSON.stringify(funJson)) 深拷贝
 *   7. 默认启用: submit,saveDraft,procImage,instInfo (do) / instLog,procImage,instInfo (done)
 *
 * 注意：新前端没有 instFunDefineList，这里直接硬编码与旧tr dict.js 一致的默认列表。
 */
function initDefaultButtons() {
  // 20261110-chenweihua：默认值统一由 buttonConfigDefaults 提供，
  // 与 ProcessDefSet 初始化步骤缓存时写入的默认配置同源，避免两处默认规则漂移。
  // 该函数只补空位，已勾选/已填写的按钮不会被覆盖。
  fillDefaultButtonConfig(props.buttonFunctionConfig);
  emitChange();
}

// 组件挂载时初始化默认按钮（配置已有内容时不会被改动）
initDefaultButtons();

// 20261110-chenweihua：角色键 / 列表键 / 未配置判定统一从 buttonConfigDefaults 导入，
// 本文件不再维护第二份常量，避免「面板默认」与「保存默认」两边规则不一致。

/**
 * 20261104 修复【按钮配置】切换步骤后面板变成空壳（step 配置为空）。
 *
 * 现象：步骤 Tab 停在「按钮配置」不动，直接切顶部步骤 Tab，面板只剩 5 张卡片的标题，
 * 一个按钮项都渲染不出来（实测 [role=checkbox] 从 194 掉到 0），再点一次「按钮配置」才恢复。
 * 根因：默认按钮只在 setup 里补了一次，而切步骤并不会重新挂载本组件 ——
 * props.buttonFunctionConfig 被换成另一个步骤的空配置后，initDefaultButtons 不会再执行，
 * v-for 遍历空数组就渲染出「只有标题、没有按钮」的空壳。
 *
 * 这里在配置对象被换掉时补跑一次默认值，并只在「未配置过」时动手，
 * 因此本组件 emit 后父组件回写同一份数据时（此时按钮列表已非空）不会再次进入，
 * 不存在 emit -> watch -> emit 的循环；用户已勾选的配置也不会被抢掉。
 */
watch(
  () => props.buttonFunctionConfig,
  cfg => {
    if (isUnconfiguredButtonConfig(cfg)) initDefaultButtons();
  }
);
</script>

<template>
  <div class="button-config-panel">
    <NSpin :show="false">
      <!-- ============================================================ -->
      <!-- 主办人按钮配置                                              -->
      <!-- ============================================================ -->
      <NCard class="config-group-card">
        <!-- 20261115-chenweihua：标题后加勾选框，勾选后才显示下方设置区域 -->
        <template #header>
          <div class="card-title-row">
            <span class="card-title-text">主办人按钮配置</span>
            <NCheckbox
              :checked="isRoleConfigEnabled('sponsor')"
              @update:checked="val => setRoleConfigEnabled('sponsor', val)"
            />
          </div>
        </template>
        <template v-if="isRoleConfigEnabled('sponsor')">
          <!-- 待办时 -->
          <div class="config-item" style="display: flex; align-items: center">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">待办时：</div>
            <div class="config-item-content">
              <div class="btn-row">
                <div v-for="(item, index) in getDoList('sponsor')" :key="index + 'spdo'" class="btn-item">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setFunConfig('sponsor', 'do', index, 'value', val)"
                  />
                  <NInput
                    v-if="item.editable"
                    :value="getEditingValue('sponsor', 'do', index, item.label)"
                    style="width: 80px"
                    @update:value="val => onEditInput('sponsor', 'do', index, val)"
                    @blur="commitEditLabel('sponsor', 'do', index)"
                    @keyup.enter="cancelEditLabel('sponsor', 'do', index)"
                  />
                  <span
                    v-else
                    class="btn-label"
                    role="button"
                    tabindex="0"
                    @click="editButton('sponsor', 'do', index)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ item.label }}
                  </span>
                  <!-- 20261115-chenweihua：按钮勾选后才显示折叠与上下位置（两者联动，同时出现/隐藏） -->
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setFunConfig('sponsor', 'do', index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setPositionConfig('sponsor', 'do', index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <!-- 已办时 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">已办时：</div>
            <div class="config-item-content">
              <div class="btn-row">
                <div v-for="(item, index) in getDoneList('sponsor')" :key="index + 'spdone'" class="btn-item">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setFunConfig('sponsor', 'done', index, 'value', val)"
                  />
                  <NInput
                    v-if="item.editable"
                    :value="getEditingValue('sponsor', 'done', index, item.label)"
                    style="width: 80px"
                    @update:value="val => onEditInput('sponsor', 'done', index, val)"
                    @blur="commitEditLabel('sponsor', 'done', index)"
                    @keyup.enter="cancelEditLabel('sponsor', 'done', index)"
                  />
                  <span
                    v-else
                    class="btn-label"
                    role="button"
                    tabindex="0"
                    @click="editButton('sponsor', 'done', index)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ item.label }}
                  </span>
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setFunConfig('sponsor', 'done', index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setPositionConfig('sponsor', 'done', index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">操作按钮：</div>
            <div class="config-item-content">
              <div class="btn-row btn-row-single">
                <div v-for="(item, index) in getActionList(roleConfigs[0])" :key="item.key" class="btn-item">
                  <NInput
                    :value="item.label"
                    style="width: 120px"
                    :placeholder="item.placeholder"
                    @update:value="val => handleActionLabelEdit(roleConfigs[0], index, val)"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- 自定义按钮 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">自定义按钮：</div>
            <div class="config-item-content">
              <div class="custom-btn-list">
                <div v-for="(item, index) in getBtnList(roleConfigs[0])" :key="index + 'spbtn'" class="custom-btn-row">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setCustomFunConfig(roleConfigs[0], index, 'value', val)"
                  />
                  <NInput
                    :value="item.label"
                    style="width: 100px"
                    placeholder="按钮名称"
                    @update:value="val => setCustomFunConfig(roleConfigs[0], index, 'label', val)"
                  />
                  <NSelect
                    :value="item.scene"
                    :options="sceneOptions"
                    style="width: 80px"
                    placeholder="场景"
                    @update:value="val => setCustomFunConfig(roleConfigs[0], index, 'scene', val)"
                  />
                  <NSelect
                    :value="item.type"
                    :options="typeOptions"
                    style="width: 90px"
                    placeholder="类型"
                    @update:value="val => setCustomFunConfig(roleConfigs[0], index, 'type', val)"
                  />
                  <NInput
                    v-if="item.type === 0"
                    :value="item.appName"
                    placeholder="选择应用"
                    style="width: 180px"
                    :readonly="true"
                    @click="getUserApp(roleConfigs[0], index)"
                  />
                  <NInput
                    v-else-if="item.type === 1"
                    :value="item.url"
                    placeholder="输入URL"
                    style="width: 180px"
                    @update:value="val => setCustomFunConfig(roleConfigs[0], index, 'url', val)"
                  />
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setCustomFunConfig(roleConfigs[0], index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setCustomPositionConfig(roleConfigs[0], index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                  <NButton v-if="index === 0" text type="primary" @click="copybtnList(roleConfigs[0])">
                    <template #icon><Icon icon="ant-design:plus-outlined" aria-hidden="true" /></template>
                  </NButton>
                  <NButton
                    v-if="getBtnList(roleConfigs[0]).length > 1"
                    text
                    type="error"
                    @click="removebtnList(roleConfigs[0], index)"
                  >
                    <template #icon><Icon icon="ant-design:minus-outlined" aria-hidden="true" /></template>
                  </NButton>
                </div>
              </div>
            </div>
          </div>
        </template>
      </NCard>

      <!-- ============================================================ -->
      <!-- 经办人按钮配置                                              -->
      <!-- ============================================================ -->
      <NCard class="config-group-card">
        <!-- 20261115-chenweihua：标题后加勾选框，勾选后才显示下方设置区域 -->
        <template #header>
          <div class="card-title-row">
            <span class="card-title-text">经办人按钮配置</span>
            <NCheckbox
              :checked="isRoleConfigEnabled('signUser')"
              @update:checked="val => setRoleConfigEnabled('signUser', val)"
            />
            <!-- 20261115-chenweihua：经办人可与主办人共用一套配置，勾选后隐藏独立设置区 -->
            <NCheckbox
              class="same-as-sponsor-checkbox"
              :checked="isSignUserSameAsSponsor()"
              @update:checked="val => setSignUserSameAsSponsor(val)"
            >
              同主办人
            </NCheckbox>
          </div>
        </template>
        <!-- 勾选「同主办人」后只提示配置来源，不再展示独立的经办人设置区 -->
        <div v-if="isRoleConfigEnabled('signUser') && isSignUserSameAsSponsor()" class="role-reuse-tip">
          经办人按钮已复用主办人配置，修改主办人即同步生效。
        </div>
        <template v-if="isRoleConfigEnabled('signUser') && !isSignUserSameAsSponsor()">
          <div class="config-item" style="display: flex; align-items: center">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">待办时：</div>
            <div class="config-item-content">
              <div class="btn-row">
                <div v-for="(item, index) in getDoList('signUser')" :key="index + 'sudo'" class="btn-item">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setFunConfig('signUser', 'do', index, 'value', val)"
                  />
                  <NInput
                    v-if="item.editable"
                    :value="getEditingValue('signUser', 'do', index, item.label)"
                    style="width: 80px"
                    @update:value="val => onEditInput('signUser', 'do', index, val)"
                    @blur="commitEditLabel('signUser', 'do', index)"
                    @keyup.enter="cancelEditLabel('signUser', 'do', index)"
                  />
                  <span
                    v-else
                    class="btn-label"
                    role="button"
                    tabindex="0"
                    @click="editButton('signUser', 'do', index)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ item.label }}
                  </span>
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setFunConfig('signUser', 'do', index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setPositionConfig('signUser', 'do', index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <!-- 已办时 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">已办时：</div>
            <div class="config-item-content">
              <div class="btn-row">
                <div v-for="(item, index) in getDoneList('signUser')" :key="index + 'sudone'" class="btn-item">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setFunConfig('signUser', 'done', index, 'value', val)"
                  />
                  <NInput
                    v-if="item.editable"
                    :value="getEditingValue('signUser', 'done', index, item.label)"
                    style="width: 80px"
                    @update:value="val => onEditInput('signUser', 'done', index, val)"
                    @blur="commitEditLabel('signUser', 'done', index)"
                    @keyup.enter="cancelEditLabel('signUser', 'done', index)"
                  />
                  <span
                    v-else
                    class="btn-label"
                    role="button"
                    tabindex="0"
                    @click="editButton('signUser', 'done', index)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ item.label }}
                  </span>
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setFunConfig('signUser', 'done', index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setPositionConfig('signUser', 'done', index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">操作按钮：</div>
            <div class="config-item-content">
              <div class="btn-row btn-row-single">
                <div v-for="(item, index) in getActionList(roleConfigs[1])" :key="item.key" class="btn-item">
                  <NInput
                    :value="item.label"
                    style="width: 120px"
                    :placeholder="item.placeholder"
                    @update:value="val => handleActionLabelEdit(roleConfigs[1], index, val)"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- 自定义按钮 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">自定义按钮：</div>
            <div class="config-item-content">
              <div class="custom-btn-list">
                <div v-for="(item, index) in getBtnList(roleConfigs[1])" :key="index + 'subtn'" class="custom-btn-row">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setCustomFunConfig(roleConfigs[1], index, 'value', val)"
                  />
                  <NInput
                    :value="item.label"
                    style="width: 100px"
                    placeholder="按钮名称"
                    @update:value="val => setCustomFunConfig(roleConfigs[1], index, 'label', val)"
                  />
                  <NSelect
                    :value="item.scene"
                    :options="sceneOptions"
                    style="width: 80px"
                    placeholder="场景"
                    @update:value="val => setCustomFunConfig(roleConfigs[1], index, 'scene', val)"
                  />
                  <NSelect
                    :value="item.type"
                    :options="typeOptions"
                    style="width: 135px"
                    placeholder="类型"
                    @update:value="val => setCustomFunConfig(roleConfigs[1], index, 'type', val)"
                  />
                  <NInput
                    v-if="item.type === 0"
                    :value="item.appName"
                    placeholder="选择应用"
                    style="width: 180px"
                    :readonly="true"
                    @click="getUserApp(roleConfigs[1], index)"
                  />
                  <NInput
                    v-else-if="item.type === 1"
                    :value="item.url"
                    placeholder="输入URL"
                    style="width: 180px"
                    @update:value="val => setCustomFunConfig(roleConfigs[1], index, 'url', val)"
                  />
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setCustomFunConfig(roleConfigs[1], index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setCustomPositionConfig(roleConfigs[1], index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                  <NButton v-if="index === 0" text type="primary" @click="copybtnList(roleConfigs[1])">
                    <template #icon><Icon icon="ant-design:plus-outlined" aria-hidden="true" /></template>
                  </NButton>
                  <NButton
                    v-if="getBtnList(roleConfigs[1]).length > 1"
                    text
                    type="error"
                    @click="removebtnList(roleConfigs[1], index)"
                  >
                    <template #icon><Icon icon="ant-design:minus-outlined" aria-hidden="true" /></template>
                  </NButton>
                </div>
              </div>
            </div>
          </div>
        </template>
      </NCard>

      <!-- ============================================================ -->
      <!-- 临时经办人按钮配置                                          -->
      <!-- ============================================================ -->
      <NCard class="config-group-card">
        <!-- 20261115-chenweihua：标题后加勾选框，勾选后才显示下方设置区域 -->
        <template #header>
          <div class="card-title-row">
            <span class="card-title-text">临时经办人按钮配置</span>
            <NCheckbox
              :checked="isRoleConfigEnabled('tempSignUser')"
              @update:checked="val => setRoleConfigEnabled('tempSignUser', val)"
            />
          </div>
        </template>
        <template v-if="isRoleConfigEnabled('tempSignUser')">
          <!-- 待办时 -->
          <div class="config-item" style="display: flex; align-items: center">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">待办时：</div>
            <div class="config-item-content">
              <div class="btn-row">
                <div v-for="(item, index) in getDoList('tempSignUser')" :key="index + 'tpdo'" class="btn-item">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setFunConfig('tempSignUser', 'do', index, 'value', val)"
                  />
                  <NInput
                    v-if="item.editable"
                    :value="getEditingValue('tempSignUser', 'do', index, item.label)"
                    style="width: 80px"
                    @update:value="val => onEditInput('tempSignUser', 'do', index, val)"
                    @blur="commitEditLabel('tempSignUser', 'do', index)"
                    @keyup.enter="cancelEditLabel('tempSignUser', 'do', index)"
                  />
                  <span
                    v-else
                    class="btn-label"
                    role="button"
                    tabindex="0"
                    @click="editButton('tempSignUser', 'do', index)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ item.label }}
                  </span>
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setFunConfig('tempSignUser', 'do', index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setPositionConfig('tempSignUser', 'do', index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <!-- 已办时 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">已办时：</div>
            <div class="config-item-content">
              <div class="btn-row">
                <div v-for="(item, index) in getDoneList('tempSignUser')" :key="index + 'tpdone'" class="btn-item">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setFunConfig('tempSignUser', 'done', index, 'value', val)"
                  />
                  <NInput
                    v-if="item.editable"
                    :value="getEditingValue('tempSignUser', 'done', index, item.label)"
                    style="width: 80px"
                    @update:value="val => onEditInput('tempSignUser', 'done', index, val)"
                    @blur="commitEditLabel('tempSignUser', 'done', index)"
                    @keyup.enter="cancelEditLabel('tempSignUser', 'done', index)"
                  />
                  <span
                    v-else
                    class="btn-label"
                    role="button"
                    tabindex="0"
                    @click="editButton('tempSignUser', 'done', index)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ item.label }}
                  </span>
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setFunConfig('tempSignUser', 'done', index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setPositionConfig('tempSignUser', 'done', index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">操作按钮：</div>
            <div class="config-item-content">
              <div class="btn-row btn-row-single">
                <div v-for="(item, index) in getActionList(roleConfigs[2])" :key="item.key" class="btn-item">
                  <NInput
                    :value="item.label"
                    style="width: 120px"
                    :placeholder="item.placeholder"
                    @update:value="val => handleActionLabelEdit(roleConfigs[2], index, val)"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- 自定义按钮 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">自定义按钮：</div>
            <div class="config-item-content">
              <div class="custom-btn-list">
                <div v-for="(item, index) in getBtnList(roleConfigs[2])" :key="index + 'tpbtn'" class="custom-btn-row">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setCustomFunConfig(roleConfigs[2], index, 'value', val)"
                  />
                  <NInput
                    :value="item.label"
                    style="width: 100px"
                    placeholder="按钮名称"
                    @update:value="val => setCustomFunConfig(roleConfigs[2], index, 'label', val)"
                  />
                  <NSelect
                    :value="item.scene"
                    :options="sceneOptions"
                    style="width: 80px"
                    placeholder="场景"
                    @update:value="val => setCustomFunConfig(roleConfigs[2], index, 'scene', val)"
                  />
                  <NSelect
                    :value="item.type"
                    :options="typeOptions"
                    style="width: 135px"
                    placeholder="类型"
                    @update:value="val => setCustomFunConfig(roleConfigs[2], index, 'type', val)"
                  />
                  <NInput
                    v-if="item.type === 0"
                    :value="item.appName"
                    placeholder="选择应用"
                    style="width: 180px"
                    :readonly="true"
                    @click="getUserApp(roleConfigs[2], index)"
                  />
                  <NInput
                    v-else-if="item.type === 1"
                    :value="item.url"
                    placeholder="输入URL"
                    style="width: 180px"
                    @update:value="val => setCustomFunConfig(roleConfigs[2], index, 'url', val)"
                  />
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setCustomFunConfig(roleConfigs[2], index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setCustomPositionConfig(roleConfigs[2], index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                  <NButton v-if="index === 0" text type="primary" @click="copybtnList(roleConfigs[2])">
                    <template #icon><Icon icon="ant-design:plus-outlined" aria-hidden="true" /></template>
                  </NButton>
                  <NButton
                    v-if="getBtnList(roleConfigs[2]).length > 1"
                    text
                    type="error"
                    @click="removebtnList(roleConfigs[2], index)"
                  >
                    <template #icon><Icon icon="ant-design:minus-outlined" aria-hidden="true" /></template>
                  </NButton>
                </div>
              </div>
            </div>
          </div>
        </template>
      </NCard>

      <!-- ============================================================ -->
      <!-- 被抄送人按钮配置                                            -->
      <!-- ============================================================ -->
      <NCard class="config-group-card">
        <!-- 20261115-chenweihua：标题后加勾选框，勾选后才显示下方设置区域 -->
        <template #header>
          <div class="card-title-row">
            <span class="card-title-text">被抄送人按钮配置</span>
            <NCheckbox
              :checked="isRoleConfigEnabled('ccSignUser')"
              @update:checked="val => setRoleConfigEnabled('ccSignUser', val)"
            />
          </div>
        </template>
        <template v-if="isRoleConfigEnabled('ccSignUser')">
          <!-- 待办时 -->
          <div class="config-item" style="display: flex; align-items: center">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">待办时：</div>
            <div class="config-item-content">
              <div class="btn-row">
                <div v-for="(item, index) in getDoList('ccSignUser')" :key="index + 'ccdo'" class="btn-item">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setFunConfig('ccSignUser', 'do', index, 'value', val)"
                  />
                  <NInput
                    v-if="item.editable"
                    :value="getEditingValue('ccSignUser', 'do', index, item.label)"
                    style="width: 80px"
                    @update:value="val => onEditInput('ccSignUser', 'do', index, val)"
                    @blur="commitEditLabel('ccSignUser', 'do', index)"
                    @keyup.enter="cancelEditLabel('ccSignUser', 'do', index)"
                  />
                  <span
                    v-else
                    class="btn-label"
                    role="button"
                    tabindex="0"
                    @click="editButton('ccSignUser', 'do', index)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ item.label }}
                  </span>
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setFunConfig('ccSignUser', 'do', index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setPositionConfig('ccSignUser', 'do', index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <!-- 已办时 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">已办时：</div>
            <div class="config-item-content">
              <div class="btn-row">
                <div v-for="(item, index) in getDoneList('ccSignUser')" :key="index + 'ccdone'" class="btn-item">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setFunConfig('ccSignUser', 'done', index, 'value', val)"
                  />
                  <NInput
                    v-if="item.editable"
                    :value="getEditingValue('ccSignUser', 'done', index, item.label)"
                    style="width: 80px"
                    @update:value="val => onEditInput('ccSignUser', 'done', index, val)"
                    @blur="commitEditLabel('ccSignUser', 'done', index)"
                    @keyup.enter="cancelEditLabel('ccSignUser', 'done', index)"
                  />
                  <span
                    v-else
                    class="btn-label"
                    role="button"
                    tabindex="0"
                    @click="editButton('ccSignUser', 'done', index)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ item.label }}
                  </span>
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setFunConfig('ccSignUser', 'done', index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setPositionConfig('ccSignUser', 'done', index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">操作按钮：</div>
            <div class="config-item-content">
              <div class="btn-row btn-row-single">
                <div v-for="(item, index) in getActionList(roleConfigs[3])" :key="item.key" class="btn-item">
                  <NInput
                    :value="item.label"
                    style="width: 120px"
                    :placeholder="item.placeholder"
                    @update:value="val => handleActionLabelEdit(roleConfigs[3], index, val)"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- 自定义按钮 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">自定义按钮：</div>
            <div class="config-item-content">
              <div class="custom-btn-list">
                <div v-for="(item, index) in getBtnList(roleConfigs[3])" :key="index + 'ccbtn'" class="custom-btn-row">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setCustomFunConfig(roleConfigs[3], index, 'value', val)"
                  />
                  <NInput
                    :value="item.label"
                    style="width: 100px"
                    placeholder="按钮名称"
                    @update:value="val => setCustomFunConfig(roleConfigs[3], index, 'label', val)"
                  />
                  <NSelect
                    :value="item.scene"
                    :options="sceneOptions"
                    style="width: 80px"
                    placeholder="场景"
                    @update:value="val => setCustomFunConfig(roleConfigs[3], index, 'scene', val)"
                  />
                  <NSelect
                    :value="item.type"
                    :options="typeOptions"
                    style="width: 135px"
                    placeholder="类型"
                    @update:value="val => setCustomFunConfig(roleConfigs[3], index, 'type', val)"
                  />
                  <NInput
                    v-if="item.type === 0"
                    :value="item.appName"
                    placeholder="选择应用"
                    style="width: 180px"
                    :readonly="true"
                    @click="getUserApp(roleConfigs[3], index)"
                  />
                  <NInput
                    v-else-if="item.type === 1"
                    :value="item.url"
                    placeholder="输入URL"
                    style="width: 180px"
                    @update:value="val => setCustomFunConfig(roleConfigs[3], index, 'url', val)"
                  />
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setCustomFunConfig(roleConfigs[3], index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setCustomPositionConfig(roleConfigs[3], index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                  <NButton v-if="index === 0" text type="primary" @click="copybtnList(roleConfigs[3])">
                    <template #icon><Icon icon="ant-design:plus-outlined" aria-hidden="true" /></template>
                  </NButton>
                  <NButton
                    v-if="getBtnList(roleConfigs[3]).length > 1"
                    text
                    type="error"
                    @click="removebtnList(roleConfigs[3], index)"
                  >
                    <template #icon><Icon icon="ant-design:minus-outlined" aria-hidden="true" /></template>
                  </NButton>
                </div>
              </div>
            </div>
          </div>
        </template>
      </NCard>

      <!-- ============================================================ -->
      <!-- 指定人员按钮配置                                            -->
      <!-- ============================================================ -->
      <NCard class="config-group-card">
        <!-- 20261115-chenweihua：标题后加勾选框，勾选后才显示下方设置区域 -->
        <template #header>
          <div class="card-title-row">
            <span class="card-title-text">指定人员按钮配置</span>
            <NCheckbox
              :checked="isRoleConfigEnabled('assignUser')"
              @update:checked="val => setRoleConfigEnabled('assignUser', val)"
            />
          </div>
        </template>
        <template v-if="isRoleConfigEnabled('assignUser')">
          <!-- 待办时 -->
          <div class="config-item" style="display: flex; align-items: center">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">待办时：</div>
            <div class="config-item-content">
              <div class="btn-row">
                <div v-for="(item, index) in getDoList('assignUser')" :key="index + 'asdo'" class="btn-item">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setFunConfig('assignUser', 'do', index, 'value', val)"
                  />
                  <NInput
                    v-if="item.editable"
                    :value="getEditingValue('assignUser', 'do', index, item.label)"
                    style="width: 80px"
                    @update:value="val => onEditInput('assignUser', 'do', index, val)"
                    @blur="commitEditLabel('assignUser', 'do', index)"
                    @keyup.enter="cancelEditLabel('assignUser', 'do', index)"
                  />
                  <span
                    v-else
                    class="btn-label"
                    role="button"
                    tabindex="0"
                    @click="editButton('assignUser', 'do', index)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ item.label }}
                  </span>
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setFunConfig('assignUser', 'do', index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setPositionConfig('assignUser', 'do', index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <!-- 已办时 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">已办时：</div>
            <div class="config-item-content">
              <div class="btn-row">
                <div v-for="(item, index) in getDoneList('assignUser')" :key="index + 'asdone'" class="btn-item">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setFunConfig('assignUser', 'done', index, 'value', val)"
                  />
                  <NInput
                    v-if="item.editable"
                    :value="getEditingValue('assignUser', 'done', index, item.label)"
                    style="width: 80px"
                    @update:value="val => onEditInput('assignUser', 'done', index, val)"
                    @blur="commitEditLabel('assignUser', 'done', index)"
                    @keyup.enter="cancelEditLabel('assignUser', 'done', index)"
                  />
                  <span
                    v-else
                    class="btn-label"
                    role="button"
                    tabindex="0"
                    @click="editButton('assignUser', 'done', index)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ item.label }}
                  </span>
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setFunConfig('assignUser', 'done', index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setPositionConfig('assignUser', 'done', index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">操作按钮：</div>
            <div class="config-item-content">
              <div class="btn-row btn-row-single">
                <div v-for="(item, index) in getActionList(roleConfigs[4])" :key="item.key" class="btn-item">
                  <NInput
                    :value="item.label"
                    style="width: 120px"
                    :placeholder="item.placeholder"
                    @update:value="val => handleActionLabelEdit(roleConfigs[4], index, val)"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- 自定义按钮 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">自定义按钮：</div>
            <div class="config-item-content">
              <div class="custom-btn-list">
                <div v-for="(item, index) in getBtnList(roleConfigs[4])" :key="index + 'asbtn'" class="custom-btn-row">
                  <NCheckbox
                    :checked="item.value"
                    @update:checked="val => setCustomFunConfig(roleConfigs[4], index, 'value', val)"
                  />
                  <NInput
                    :value="item.label"
                    style="width: 100px"
                    placeholder="按钮名称"
                    @update:value="val => setCustomFunConfig(roleConfigs[4], index, 'label', val)"
                  />
                  <NSelect
                    :value="item.scene"
                    :options="sceneOptions"
                    style="width: 80px"
                    placeholder="场景"
                    @update:value="val => setCustomFunConfig(roleConfigs[4], index, 'scene', val)"
                  />
                  <NSelect
                    :value="item.type"
                    :options="typeOptions"
                    style="width: 135px"
                    placeholder="类型"
                    @update:value="val => setCustomFunConfig(roleConfigs[4], index, 'type', val)"
                  />
                  <NInput
                    v-if="item.type === 0"
                    :value="item.appName"
                    placeholder="选择应用"
                    style="width: 180px"
                    :readonly="true"
                    @click="getUserApp(roleConfigs[4], index)"
                  />
                  <NInput
                    v-else-if="item.type === 1"
                    :value="item.url"
                    placeholder="输入URL"
                    style="width: 180px"
                    @update:value="val => setCustomFunConfig(roleConfigs[4], index, 'url', val)"
                  />
                  <template v-if="item.value">
                    <NCheckbox
                      :checked="item.foldFlag"
                      @update:checked="val => setCustomFunConfig(roleConfigs[4], index, 'foldFlag', val)"
                    >
                      折叠
                    </NCheckbox>
                    <NRadioGroup
                      :value="item.position"
                      style="display: flex; align-items: center; gap: 4px"
                      @update:value="val => setCustomPositionConfig(roleConfigs[4], index, val)"
                    >
                      <NRadio value="1">上</NRadio>
                      <NRadio value="2">下</NRadio>
                    </NRadioGroup>
                  </template>
                  <NButton v-if="index === 0" text type="primary" @click="copybtnList(roleConfigs[4])">
                    <template #icon><Icon icon="ant-design:plus-outlined" aria-hidden="true" /></template>
                  </NButton>
                  <NButton
                    v-if="getBtnList(roleConfigs[4]).length > 1"
                    text
                    type="error"
                    @click="removebtnList(roleConfigs[4], index)"
                  >
                    <template #icon><Icon icon="ant-design:minus-outlined" aria-hidden="true" /></template>
                  </NButton>
                </div>
              </div>
            </div>
          </div>

          <!-- 指定人员 -->
          <div class="config-item">
            <div class="config-item-label" style="width: 120px; flex-shrink: 0">指定人员：</div>
            <div class="config-item-content">
              <div class="input-group">
                <NInput
                  placeholder="请选择指定人"
                  style="width: 300px"
                  :value="props.buttonFunctionConfig.assignUser?.userName"
                  :readonly="true"
                  @click="setFunConfigAssignUser"
                >
                  <template #prefix><Icon icon="ant-design:user-outlined" aria-hidden="true" /></template>
                  <template #suffix>
                    <Icon icon="ant-design:plus-circle-outlined" aria-hidden="true" @click="setFunConfigAssignUser" />
                  </template>
                </NInput>
              </div>
            </div>
          </div>
        </template>
      </NCard>
    </NSpin>

    <!-- 应用选择器 - 用于自定义按钮选择应用 -->
    <AppSelector
      ref="appSelectorRef"
      :visible="appSelectorVisible"
      @update:visible="(val: boolean) => (appSelectorVisible = val)"
      @confirm="handleAppConfirm"
    />

    <!-- 人员选择器 - 用于指定人员 -->
    <UserSelector ref="userSelectorRef" @confirm="handleUserConfirm" />
  </div>
</template>

<style scoped>
/* 按钮配置面板根容器 */
.button-config-panel {
  overflow-y: auto;
  height: 100%;
}

/* 与 BasicOptionsPanel 共享的卡片样式 */
.config-group-card {
  margin-bottom: 12px;
}

/*
 * 20261115-chenweihua：5 个角色卡片标题栏与「基本属性」面板保持一致——高度 35px、标题字号 16px。
 * 用 .button-config-panel 前缀 + :deep() 提高优先级，压过 ProcessDefSet 中
 * :deep(.config-group-card .n-card-header){ padding: 12px 16px } 的同名规则；
 * 同时清零上下内边距，否则 35px 高度下标题会被内边距顶出可视区。
 */
.button-config-panel :deep(.config-group-card .n-card-header) {
  height: 35px;
  display: flex;
  align-items: center;
  padding-top: 0;
  padding-bottom: 0;
  font-size: 16px;
}
/* 标题文字在 #header 插槽里，需要单独覆盖字号（naive 的标题字号在 __main 上） */
.button-config-panel .card-title-text {
  font-size: 16px;
}

/* 20261115-chenweihua：卡片标题行 —— 标题文字后跟一个勾选框（勾选后才显示下方设置区域） */
.card-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 20261115-chenweihua：经办人「同主办人」勾选框与复用提示，次要信息弱化展示 */
.same-as-sponsor-checkbox {
  margin-left: 4px;
}

.same-as-sponsor-checkbox :deep(.n-checkbox__label) {
  font-size: 14px;
  color: #606266;
}

.role-reuse-tip {
  color: #909399;
  font-size: 13px;
  line-height: 22px;
}

/*
 * 卡片内容区与卡片上边线（标题栏/卡片边框）拉开距离。
 * 本组件 5 个角色卡片（主办人/经办人/临时经办人/被抄送人/指定人员）内的配置条目
 * 只写了 margin-bottom（10px），没有任何 margin-top，
 * 于是每个卡片的第一行内容（「待办时：」那一行）会紧贴卡片上边线，视觉上"贴边"。
 * 这里统一在内容区顶部补 12px 内边距：
 *  - 用 :deep() 是因为 .n-card-content 属于 naive-ui 的 NCard 内部节点，
 *    本组件 scoped 属性不会附加到它上面，不加 :deep() 选不中。
 *  - 只加在内容区、不动 .config-item，是因为一处即可覆盖本组件全部 5 个卡片，
 *    且不会影响条目之间既有的间距。
 */
:deep(.n-card-content) {
  padding-top: 12px;
}

.config-item {
  display: flex;
  align-items: flex-start;
  margin-bottom: 10px;
}

.config-item-label {
  width: 120px;
  flex-shrink: 0;
  font-size: 13px;
  color: #606266;
  padding-top: 2px;
}

.config-item-content {
  flex: 1;
  min-width: 0;
  width: 100%;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: flex-start;
}

/* 横向排列的按钮行 - 表格列对齐效果，固定列宽 */
.btn-row {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 8px 16px;
  align-items: center;
  width: 100%;
}

/* 操作按钮行 - 一行显示完不换行 */
.btn-row-single {
  display: flex;
  flex-wrap: nowrap;
  overflow-x: auto;
}

/* 每个按钮项：内部紧凑排列 */
.btn-item {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: nowrap;
}

/* 按钮文字（可点击编辑） */
.btn-label {
  font-size: 13px;
  color: #409eff;
  cursor: pointer;
  min-width: 40px;
  text-align: left;
}

.btn-label:hover {
  text-decoration: underline;
}

/* 自定义按钮列表 - 强制横排覆盖父容器column方向 */
.custom-btn-list {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 8px;
  align-items: flex-start;
  justify-content: flex-start;
  width: 100%;
}

.custom-btn-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: flex-start;
  text-align: left;
}

/* 共享的 checkbox/input 组样式 */
.checkbox-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.input-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  justify-content: flex-start;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #1890ff;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-left: 3px solid #1890ff;
  margin: 15px 0 10px 0;
  border-radius: 2px;
}

.mb10 {
  margin-bottom: 10px;
}

.mgr10 {
  margin-right: 10px;
}

.mr5 {
  margin-right: 5px;
  margin-left: 5px;
}
</style>
