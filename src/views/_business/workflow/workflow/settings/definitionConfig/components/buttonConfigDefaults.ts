/**
 * 按钮配置默认值 - 唯一来源（Single Source of Truth）
 *
 * 开发时间：2026-11-10
 * 作者：chenweihua
 *
 * 【背景】
 * 默认按钮（哪些按钮默认勾选、每个角色能看到哪些按钮）原先只写在 ButtonConfigPanel 的
 * initDefaultButtons 里，且仅在「按钮配置 Tab 被真正渲染」时才执行。于是：
 *   - 从未点开过按钮配置的步骤，父组件 ProcessDefSet 只写入了 do/done 全空数组的骨架，
 *     保存后 DB 里就是一份全空 button_config；
 *   - 详情页 buildFunList 读不到任何已启用按钮 → 右上角按钮区空白。
 *
 * 现在把「默认配置怎么生成」抽到这里，由两处共用：
 *   1. ButtonConfigPanel：打开面板时补默认值（界面可编辑）；
 *   2. ProcessDefSet：初始化步骤配置缓存时直接写入完整的默认勾选结果，
 *      使得新定义第一次保存就把默认按钮配置落库，而不是等用户逐个 Tab 点开。
 *
 * 【口径】与旧 tr dict.js instFunDefineList + setFunConfigDefaultValue 完全一致：
 *   - 17 个业务按钮按角色/待办已办移除规则填充；
 *   - 默认启用：主办人/经办人 do = 提交、暂存、业务图、业务处理详情，
 *     done = 日志、业务图、业务处理详情；临时经办人 do = 提交、业务图、业务处理详情；
 *     被抄送人/指定人员 do = 日志、业务图、业务处理详情。
 */

/** 五个按钮角色键名 */
export const BUTTON_ROLE_KEYS = ['sponsor', 'signUser', 'tempSignUser', 'ccSignUser', 'assignUser'] as const;

/**
 * 20261115-chenweihua：各角色「按钮配置」卡片默认是否展开（标题后的勾选框）。
 * 需求：默认全部不打勾；不勾选只是收起设置区，不读取也不改写角色内部已有的默认/已改配置。
 * 该状态存放在各角色对象的 enableConfig 字段，随 button_config 一起落库。
 */
export const ROLE_CONFIG_ENABLED_DEFAULTS: Record<string, boolean> = {
  sponsor: false,
  signUser: false,
  tempSignUser: false,
  ccSignUser: false,
  assignUser: false
};

/** 自定义按钮列表键（每个角色一份） */
export const BUTTON_LIST_KEYS = ['sponsorBtnList', 'signBtnList', 'tempSignBtnList', 'ccSignBtnList', 'assignBtnList'];

/** 操作按钮列表键（每个角色一份） */
export const ACTION_LIST_KEYS = [
  'sponsorActionList',
  'signActionList',
  'tempSignActionList',
  'ccSignActionList',
  'assignActionList'
];

/** 业务实例功能定义 - 对齐旧 tr dict.js instFunDefineList */
const INST_FUN_DEFINE_LIST = [
  { key: 'submit', label: '提交', value: false, foldFlag: false },
  { key: 'saveDraft', label: '暂存', value: false, foldFlag: false },
  { key: 'addTempSignUser', label: '临时增加经办人', value: false, foldFlag: false },
  { key: 'copyTo', label: '抄送', value: false, foldFlag: false },
  { key: 'sendBack', label: '退回', value: false, foldFlag: false },
  { key: 'entrust', label: '委托', value: false, foldFlag: false },
  { key: 'withdraw', label: '撤回', value: false, foldFlag: false },
  { key: 'urge', label: '催办', value: false, foldFlag: false },
  { key: 'instLog', label: '日志', value: false, foldFlag: false },
  { key: 'procImage', label: '业务图', value: false, foldFlag: false },
  { key: 'freeSubmit', label: '自由跳转', value: false, foldFlag: false },
  { key: 'instEnd', label: '结束', value: false, foldFlag: false },
  { key: 'deleteFlow', label: '删除流程', value: false, foldFlag: false },
  { key: 'holdUp', label: '挂起', value: false, foldFlag: false, disabled: true },
  { key: 'instInfo', label: '业务处理详情', value: false, foldFlag: false },
  { key: 'print', label: '打印', value: false, foldFlag: false },
  { key: 'subscribeTo', label: '订阅动态', value: false, foldFlag: false, disabled: true }
];

/** 移除规则：这些 key 不出现在对应角色的列表里（与旧 tr 一致） */
const SPONSOR_DO_REMOVE = ',urge,withdraw,';
const SPONSOR_DONE_REMOVE = ',submit,addTempSignUser,saveDraft,entrust,holdUp,instEnd,';
const TEMP_SIGN_DO_REMOVE = ',sendBack,freeSubmit,instEnd,holdUp,urge,deleteFlow,withdraw,';
const TEMP_SIGN_DONE_REMOVE =
  ',submit,sendBack,addTempSignUser,saveDraft,entrust,freeSubmit,holdUp,instEnd,urge,deleteFlow,withdraw,';
const CC_SIGN_REMOVE =
  ',submit,sendBack,addTempSignUser,saveDraft,entrust,freeSubmit,holdUp,instEnd,deleteFlow,withdraw,urge,';

/** 默认启用规则 */
const SPONSOR_DO_DEFAULT = ',submit,saveDraft,procImage,instInfo,';
const SPONSOR_DONE_DEFAULT = ',instLog,procImage,instInfo,';
const TEMP_SIGN_DO_DEFAULT = ',submit,procImage,instInfo,';
const TEMP_SIGN_DONE_DEFAULT = ',procImage,instInfo,';
const CC_SIGN_DO_DEFAULT = ',instLog,procImage,instInfo,';

/** 默认操作按钮列表 - 对齐旧 tr actionList 默认 5 项 */
const ACTION_LIST_DEFAULTS = [
  { label: '办理', key: 'handle', value: true, placeholder: '办理名称' },
  { label: '加签', key: 'transfer', value: true, placeholder: '加签名称' },
  { label: '委托', key: 'entrust', value: true, placeholder: '委托名称' },
  { label: '收回', key: 'recover', value: true, placeholder: '收回名称' },
  { label: '查看', key: 'view', value: true, placeholder: '查看名称' }
];

/** 默认自定义按钮项 - 对齐旧 tr 每角色默认 1 项 */
const BTN_LIST_DEFAULT = {
  value: false,
  label: '',
  type: 0,
  scene: 0,
  position: '1',
  foldFlag: false
};

/** 深拷贝（配置项都是纯 JSON 结构，不需要 structuredClone） */
function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

/** 保证角色对象结构完整（do/done/userList/userName） */
function ensureRole(role: any): any {
  if (!role || typeof role !== 'object') {
    return { do: [], done: [], userList: [], userName: '' };
  }
  if (!Array.isArray(role.do)) role.do = [];
  if (!Array.isArray(role.done)) role.done = [];
  if (!Array.isArray(role.userList)) role.userList = [];
  if (typeof role.userName !== 'string') role.userName = '';
  return role;
}

/**
 * 把 17 项业务按钮按移除规则填充进某个列表。
 * @param target 目标 do/done 列表
 * @param removeFun 需要排除的 key 串（形如 ',urge,withdraw,'）
 */
function fillRoleList(target: any[], removeFun: string): void {
  for (const funJson of INST_FUN_DEFINE_LIST) {
    if (!removeFun || !removeFun.includes(`,${funJson.key},`)) {
      target.push(clone(funJson));
    }
  }
}

/** 按默认启用规则把列表里对应按钮的 value 置为 true */
function enableDefaults(list: any[], defaultKeys: string): void {
  for (const item of list) {
    if (defaultKeys && defaultKeys.includes(`,${item.key},`)) {
      item.value = true;
    }
  }
}

/**
 * 补齐某个角色的 do / done 列表：各自为空才补，互不影响。
 * 抽成函数只是为了让主流程保持线性、易读（也避免主函数圈复杂度过高）。
 */
function fillRoleLists(role: any, doRemove: string, doneRemove: string): void {
  if (role.do.length === 0) fillRoleList(role.do, doRemove);
  if (role.done.length === 0) fillRoleList(role.done, doneRemove);
}

/**
 * 原地补全一份按钮配置的默认值（只补空的，不动已有内容）。
 *
 * 与 ButtonConfigPanel.initDefaultButtons 完全同源：
 * 角色结构缺失就补结构、列表为空就按规则填 17 项、最后按默认规则勾选。
 * 已经配置过的列表不会被覆盖，可安全地在「打开面板」与「初始化步骤缓存」两处调用。
 */
export function fillDefaultButtonConfig(config: any): void {
  if (!config || typeof config !== 'object') return;

  // 1. 角色结构
  const sponsor = ensureRole(config.sponsor);
  const signUser = ensureRole(config.signUser);
  const tempSignUser = ensureRole(config.tempSignUser);
  const ccSignUser = ensureRole(config.ccSignUser);
  const assignUser = ensureRole(config.assignUser);
  config.sponsor = sponsor;
  config.signUser = signUser;
  config.tempSignUser = tempSignUser;
  config.ccSignUser = ccSignUser;
  config.assignUser = assignUser;

  // 1.1 角色卡片展开开关：只补缺失值，用户手动勾选过的 true/false 原样保留
  for (const roleKey of BUTTON_ROLE_KEYS) {
    const role = config[roleKey];
    if (typeof role.enableConfig !== 'boolean') {
      role.enableConfig = ROLE_CONFIG_ENABLED_DEFAULTS[roleKey];
    }
  }

  // 1.2 20261115-chenweihua：经办人「同主办人」标记，缺省为独立配置，不影响历史数据
  if (typeof config.signUser.sameAsSponsor !== 'boolean') {
    config.signUser.sameAsSponsor = false;
  }

  // 2. 操作按钮列表
  //    只有「五个角色全空」才视为从未配置，整体补默认；
  //    任一角色已有内容时保持原样，避免把别的角色已配置的操作按钮覆盖掉。
  for (const key of ACTION_LIST_KEYS) {
    if (!Array.isArray(config[key])) config[key] = [];
  }
  const actionAllEmpty = ACTION_LIST_KEYS.every(key => config[key].length === 0);
  if (actionAllEmpty) {
    for (const key of ACTION_LIST_KEYS) {
      config[key] = clone(ACTION_LIST_DEFAULTS);
    }
  }

  // 3. 自定义按钮列表（同样只在全空时补默认）
  for (const key of BUTTON_LIST_KEYS) {
    if (!Array.isArray(config[key])) config[key] = [];
  }
  const btnAllEmpty = BUTTON_LIST_KEYS.every(key => config[key].length === 0);
  if (btnAllEmpty) {
    for (const key of BUTTON_LIST_KEYS) {
      config[key] = [clone(BTN_LIST_DEFAULT)];
    }
  }

  // 4. 各角色 do/done 列表（逐角色逐列表独立判断，谁空补谁，不影响其它角色）
  fillRoleLists(sponsor, SPONSOR_DO_REMOVE, SPONSOR_DONE_REMOVE);
  fillRoleLists(signUser, SPONSOR_DO_REMOVE, SPONSOR_DONE_REMOVE);
  fillRoleLists(tempSignUser, TEMP_SIGN_DO_REMOVE, TEMP_SIGN_DONE_REMOVE);
  fillRoleLists(ccSignUser, CC_SIGN_REMOVE, CC_SIGN_REMOVE);
  fillRoleLists(assignUser, CC_SIGN_REMOVE, CC_SIGN_REMOVE);

  // 5. 默认勾选
  enableDefaults(sponsor.do, SPONSOR_DO_DEFAULT);
  enableDefaults(signUser.do, SPONSOR_DO_DEFAULT);
  enableDefaults(tempSignUser.do, TEMP_SIGN_DO_DEFAULT);
  enableDefaults(ccSignUser.do, CC_SIGN_DO_DEFAULT);
  enableDefaults(assignUser.do, CC_SIGN_DO_DEFAULT);

  enableDefaults(sponsor.done, SPONSOR_DONE_DEFAULT);
  enableDefaults(signUser.done, SPONSOR_DONE_DEFAULT);
  enableDefaults(tempSignUser.done, TEMP_SIGN_DONE_DEFAULT);
  enableDefaults(ccSignUser.done, SPONSOR_DONE_DEFAULT);
  enableDefaults(assignUser.done, SPONSOR_DONE_DEFAULT);
}

/**
 * 生成一份完整的默认按钮配置（含默认勾选）。
 * 用于「新步骤还没有任何按钮配置」时直接写入缓存，保证保存即落库。
 */
export function createDefaultButtonConfig(): Record<string, any> {
  const config: Record<string, any> = {};
  fillDefaultButtonConfig(config);
  return config;
}

/**
 * 判断一份按钮配置是否属于「这一步还没配置过」。
 *
 * 两种形态都算未配置：
 * 1) 角色结构缺失 —— 父组件绑的是 buttonConfigs[stepKey] || {}，切到尚未加载完的步骤时传进来就是裸 {}；
 * 2) 结构齐全但所有按钮位全空 —— 历史版本只写入了 do/done 空骨架。
 *
 * 只要任一角色勾过按钮、或有自定义/操作按钮，就认为用户配置过，绝不覆盖。
 */
export function isUnconfiguredButtonConfig(config: any): boolean {
  if (!config || typeof config !== 'object') return false;
  for (const roleKey of BUTTON_ROLE_KEYS) {
    const role = config[roleKey];
    if (!role || !Array.isArray(role.do) || !Array.isArray(role.done)) return true;
  }
  const hasAnyButton =
    BUTTON_ROLE_KEYS.some(r => config[r].do.length > 0 || config[r].done.length > 0) ||
    BUTTON_LIST_KEYS.some(k => config[k]?.length > 0) ||
    ACTION_LIST_KEYS.some(k => config[k]?.length > 0);
  return !hasAnyButton;
}
