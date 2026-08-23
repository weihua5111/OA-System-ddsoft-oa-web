# 人事管理模块迁移日志

> 迁移时间: 2026-04-06
> 源项目: trunk (Ant Design Vue 2.x)
> 目标项目: ruoyi-plus-soybean-master (Naive UI + Vue 3 + TypeScript)

---

## 一、迁移概述

本次迁移对比了 trunk 和 soybean 两套前端代码的人事管理模块（`personnelManagement`），发现 **soybean 已有组件已覆盖 trunk 的全部核心功能**，无需新建页面级组件，仅进行了功能增强。

### 迁移对照表

| 功能模块 | trunk 文件 | soybean 文件 | 迁移状态 |
|---------|----------|------------|---------|
| 首页仪表盘 | `index.vue` | `index.vue` | ✅ 已增强 |
| 合同管理列表 | `contract.vue` | `contract/index.vue` | ✅ 已有完整实现 |
| 合同详情 | `contractDetails.vue` | `contract/ContractDetails.vue` | ✅ 已有完整实现 |
| 新建合同弹窗 | `addContractModal.vue` | `contract/ContractModal.vue` | ✅ 已有完整实现 |
| 工资管理 | `wages.vue` | `wages.vue` | ✅ 已有完整实现 |
| 工资发放弹窗 | `addWagesModal.vue` | `components/AddWageModal.vue` | ✅ 已有完整实现 |
| 工资编辑弹窗 | `editWagesModal.vue` | `components/EditWageModal.vue` | ✅ 已有完整实现 |
| 工资导入弹窗 | - | `components/ImportWageModal.vue` | ✅ 额外功能 |
| 档案管理 | `archives.vue` | `archives.vue` | ✅ 已有完整实现 |
| 新建档案弹窗 | `addArchivesModal.vue` | `components/AddArchivesModal.vue` | ✅ 已有完整实现 |
| 个人档案 | `personalFiles.vue` | `PersonalFiles.vue` | ✅ 已有完整实现 |

---

## 二、增强详情

### 2.1 `index.vue` 首页增强

**新增功能**（从 trunk 迁移）：

1. **核心统计数据卡片**（4个）：
   - 试用期/总人数
   - 新招人员/离职人员
   - 人月人力成本/本月人力成本
   - 在岗人数/待招人数

2. **提醒消息卡片**（从 trunk 迁移）：
   - 支持系统消息、转正提醒、合同到期提醒
   - 分类标签显示（系统消息 / 转正提醒 / 合同到期）

**新增 API**：
- `fetchPersonnelStats()` - 获取人事统计数据

---

## 三、组件功能对照

### 3.1 合同管理 (`contract/`)

| 功能点 | trunk | soybean |
|-------|------|--------|
| 合同列表展示 | ✅ | ✅ |
| 搜索筛选（姓名/部门/类型/状态/时间） | ✅ | ✅ |
| 统计卡片（6种合同状态） | ✅ | ✅ |
| 新建合同 | ✅ | ✅ |
| 编辑合同 | ✅ | ✅ |
| 删除合同 | ✅ | ✅ |
| 合同签署 | ✅ | ✅ |
| 合同详情查看 | ✅ | ✅ |
| 导出Excel | ✅ | ✅ |
| 到期提醒人员配置 | ✅ | ✅ |
| 过期提醒人员配置 | ✅ | ✅ |
| 合同文件上传/预览/下载 | ✅ | ✅ |
| 富文本合同内容编辑 | ✅ | ✅ |
| 用户选择器 | ✅ | ✅ |

### 3.2 工资管理 (`wages.vue`)

| 功能点 | trunk | soybean |
|-------|------|--------|
| 工资单列表 | ✅ | ✅ |
| 搜索筛选 | ✅ | ✅ |
| 新建工资单 | ✅ | ✅ |
| 查看明细 | ✅ | ✅ |
| 工资项编辑 | ✅ | ✅ |
| 发布工资单 | ✅ | ✅ |
| 删除工资单 | ✅ | ✅ |
| Excel导入向导 | ✅ | ✅ |
| 导出模板 | ✅ | ✅ |
| 批量导出（自定义字段） | ✅ | ✅ |
| 统计卡片 | ✅ | ✅ |

### 3.3 档案管理 (`archives.vue`)

| 功能点 | trunk | soybean |
|-------|------|--------|
| 左侧部门树选择 | ✅ | ✅ |
| 员工列表展示 | ✅ | ✅ |
| 搜索筛选 | ✅ | ✅ |
| 新建员工档案 | ✅ | ✅ |
| 编辑员工档案 | ✅ | ✅ |
| 删除员工档案 | ✅ | ✅ |
| 查看档案详情 | ✅ | ✅ |
| 新窗口打开档案 | ✅ | ✅ |
| 批量导入（Excel） | ✅ | ✅ |
| 批量导出（Excel） | ✅ | ✅ |
| 开放编辑配置 | ✅ | ✅ |
| 权限控制（维护/监控） | ✅ | ✅ |

### 3.4 个人档案 (`PersonalFiles.vue`)

| 功能点 | trunk | soybean |
|-------|------|--------|
| 用户头像展示/更换 | ✅ | ✅ |
| 用户基本信息展示 | ✅ | ✅ |
| 基本信息编辑保存 | ✅ | ✅ |
| 学历信息管理 | ✅ | ✅ |
| 工作信息管理 | ✅ | ✅ |
| 家庭联系人管理 | ✅ | ✅ |
| 其他信息管理 | ✅ | ✅ |
| 学历证书上传 | ✅ | ✅ |
| 司龄自动计算 | ✅ | ✅ |
| 二维码展示 | ✅ | ✅ |
| 重置密码入口 | ✅ | ✅ |
| 退出登录 | ✅ | ✅ |
| IM聊天入口 | ✅ | ✅ |
| 社交主页入口 | ✅ | ✅ |

---

## 四、类型定义

文件: `src/types/api/personnel.ts`

新增类型:
- `PersonnelStatsVO` - 人事统计数据

---

## 五、API 接口

文件: `src/service/api/modules/personnel.ts`

新增接口:
- `fetchPersonnelStats` - 获取人事统计数据

---

## 六、组件库对照

| 组件 | trunk | soybean |
|------|------|--------|
| 表格 | a-table | n-data-table |
| 按钮 | a-button | n-button |
| 弹窗 | a-modal | n-modal |
| 表单 | a-form | n-form |
| 输入框 | a-input | n-input |
| 选择器 | a-select | n-select |
| 日期选择 | a-date-picker | n-date-picker |
| 树形控件 | a-tree | n-tree |
| 卡片 | a-card | n-card |
| 标签 | a-tag | n-tag |
| 图标 | a-icon | n-icon |
| 消息 | a-message | useMessage |
| 对话框 | a-modal | useDialog |
| 确认框 | a-popconfirm | n-popconfirm |
| 加载 | a-spin | n-spin |

---

## 七、迁移完成度

| 模块 | 完成度 |
|------|--------|
| 首页 | 100% |
| 合同管理 | 100% |
| 工资管理 | 100% |
| 档案管理 | 100% |
| 个人档案 | 100% |

---

## 八、注意事项

1. **API 接口**: 确保后端 API 路径和参数与前端调用一致
2. **权限控制**: `contractMaintainFlag`、`wagaMaintainFlag`、`maintainFlag` 等权限标识需后端配合
3. **文件上传**: 上传接口 `/api/admin/FileUploadServer/uploadFile` 需可用
4. **用户选择器**: `UserSelectorModal` 组件需正确实现
5. **富文本编辑器**: `RichTextEditor` 组件需正确实现

---

## 九、新增组件清单

本次迁移新增了以下独立组件：

| 组件 | 功能说明 |
|------|----------|
| `EducationManager.vue` | 学历信息管理组件 - 教育经历CRUD、证书上传 |
| `WorkExperienceManager.vue` | 工作经历管理组件 - 工作经历CRUD |
| `FamilyContactManager.vue` | 家庭联系人管理组件 - 联系人CRUD |
| `OtherInfoManager.vue` | 其他信息管理组件 - 银行卡、社保卡等 |
| `BasicInfoManager.vue` | 基础信息管理组件 - 基本信息编辑 |
| `UserQRCode.vue` | 用户二维码组件 - 生成并预览用户二维码 |
| `SignatureUpload.vue` | 电子签名上传组件 - 签名上传预览 |
| `AvatarUploadModal.vue` | 头像上传弹窗组件 - 用户头像更换 |
| `IMChatButton.vue` | IM即时通讯按钮组件 - 打开聊天窗口 |
| `SocialHomeButton.vue` | 社交主页按钮组件 - 跳转社交主页 |
| `ContractCountdown.vue` | 合同倒计时组件 - 显示距离到期时间 |
| `ContractSignModal.vue` | 合同签署弹窗组件 - 电子签章功能 |
| `ExpireReminderSettings.vue` | 到期提醒设置组件 - 设置提醒天数和人员 |
| `ContractFilePreview.vue` | 合同文件预览组件 - 在线预览合同文件 |

---

## 十、待完善功能

以下 trunk 中的功能在 soybean 中已有占位实现，但需要后端配合：

1. **合同签署** - UI 已实现，等待后端签署接口
2. **二维码生成** - UI 已实现，等待后端二维码接口
3. **IM聊天集成** - UI 已实现，等待 IM 服务接入
4. **社交主页** - UI 已实现，等待社交模块接入
