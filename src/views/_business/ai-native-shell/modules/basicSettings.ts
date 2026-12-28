import type { ModuleAiNativeConfig } from '../moduleEntry';

const CONFIG_TYPE_OPTIONS = [
  { label: '账号设置', value: 'account' },
  { label: '右键菜单', value: 'contextmenu' },
  { label: '悬浮窗', value: 'float' },
  { label: 'IM 设置', value: 'im' },
  { label: '通知设置', value: 'notification' },
  { label: '站点设置', value: 'site' },
  { label: '工作台', value: 'workbench' },
  { label: '主题偏好', value: 'theme-preference' },
  { label: '页签会话', value: 'tab-session' },
  { label: '分屏设置', value: 'split-screen' },
  { label: '快捷方式', value: 'shortcut' },
  { label: '安全设置', value: 'security-config' },
  { label: '浏览器基础', value: 'browser-basic' },
  { label: '浏览器标签栏', value: 'browser-tabbar' },
  { label: '浏览器右键菜单', value: 'browser-contextmenu' },
  { label: '浏览器悬浮窗', value: 'browser-float' },
  { label: '黑白名单', value: 'browser-blacklist-whitelist' },
  { label: '访问监控', value: 'browser-access-monitoring' },
  { label: '应用界面状态', value: 'app-ui-state' },
  { label: '协议同意', value: 'eula' }
];

/**
 * 基础设置（/basic-settings、/basic-settings-copy）AI 原生语义入口配置（20261228-FE-ADMIN-MODULES）。
 * 读动作 settings.config.list / settings.config.get 为只读（L0），入参与输出列对齐后端
 * spec/actions/settings.config.*.json 与 spec/schema/action/settings.config.*.input.json：
 * list 无入参；get 必填 configType（白名单 20 项枚举，下拉选择），resultColumns 取自 SystemUserConfigVo 真实返回 key。
 * 保存设置 settings.config.save 为 L2 写操作，经抽屉表单 → /action/invoke → 网关确认 → 执行留痕。
 */
export const basicSettingsAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'basic-settings',
  uiSchemaId: 'basic-settings',
  featureId: 'BASIC-SETTINGS',
  title: '基础设置',
  classicRoute: '/svc/basic',
  classicComponent: 'src/views/_common/basic-settings/index.vue',
  routePrefixes: ['/basic-settings', '/basic-settings-copy', '/svc/basic', '/svc/basic-copy'],
  intents: [
    {
      id: 'settings-config-list',
      label: '查看我的全部设置',
      utterance: '查看全部基础设置',
      keywords: ['全部设置', '我的设置', '基础设置', '查看设置'],
      action: 'settings.config.list',
      description: '只读查看当前用户的全部基础设置项。',
      riskLevel: 0,
      resultHint: 'list',
      resultColumns: ['configType', 'configContent', 'createTime', 'updateTime']
    },
    {
      id: 'settings-config-get',
      label: '查看某项设置',
      utterance: '查看某项基础设置',
      keywords: ['某项设置', '设置详情', '单项设置'],
      action: 'settings.config.get',
      description: '只读查看当前登录用户的某项基础设置（configType 必须在后端白名单枚举内）。',
      riskLevel: 0,
      inputs: [
        {
          name: 'configType',
          label: '配置类型',
          required: true,
          placeholder: '请选择配置类型',
          options: CONFIG_TYPE_OPTIONS
        }
      ],
      resultHint: 'detail',
      resultColumns: ['configType', 'configContent', 'createTime', 'updateTime']
    },
    {
      id: 'settings-config-save',
      label: '保存基础设置',
      utterance: '保存我的基础设置',
      keywords: ['保存设置', '保存基础设置', '修改基础设置'],
      action: 'settings.config.save',
      description: '保存当前用户某项基础设置（L2 写操作，整份覆盖写入，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        {
          name: 'configType',
          label: '配置类型',
          required: true,
          placeholder: '请选择配置类型',
          options: CONFIG_TYPE_OPTIONS
        },
        {
          name: 'configContent',
          label: '配置内容',
          required: true,
          placeholder: '必填，整份配置 JSON 字符串（不超过 1MB）'
        }
      ]
    }
  ]
};
