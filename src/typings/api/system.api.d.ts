/**
 * System 系统管理模块类型定义
 */
declare namespace Api {
  namespace System {
    /** 用户信息 */
    type UserInfo = {
      /** 用户ID */
      userId: number;
      /** 用户名 */
      userName: string;
      /** 用户昵称 */
      nickName: string;
      /** 用户头像 */
      avatar: string;
      /** 部门ID */
      deptId: number;
      /** 部门名称 */
      deptName: string;
      /** 部门树 */
      deptTree: string;
      /** 用户性别 */
      sex: string;
      /** 手机号码 */
      phonenumber: string;
      /** 用户邮箱 */
      email: string;
      /** 用户角色 */
      roles: { roleId: number; roleName: string; roleKey: string }[];
      /** 用户权限 */
      permissions: string[];
      /** 用户状态 */
      status: string;
      /** 删除标志 */
      delFlag: string;
      /** 登录IP地址 */
      loginIp: string;
      /** 登录地址 */
      loginLocation: string;
      /** 浏览器 */
      browser: string;
      /** 操作系统 */
      os: string;
      /** 登录时间 */
      loginDate: string;
      /** 创建者 */
      createBy: string;
      /** 创建时间 */
      createTime: string;
      /** 更新者 */
      updateBy: string;
      /** 更新时间 */
      updateTime: string;
      /** 备注 */
      remark: string;
      /** 角色ID串 */
      roleIds: number[];
      /** 角色权限 */
      rolePermission: string[];
      /** 用户语言设置 */
      locale?: string;
      /** 用户主题设置JSON */
      themeSettings?: string;
      // 新增扩展字段
      /** 工号 */
      employeeNo?: string;
      /** 用户级别（1-10级） */
      userLevel?: number;
      /** 学历 */
      education?: string;
      /** 地址 */
      address?: string;
      /** 身份证号 */
      idCard?: string;
      /** 用户签名 */
      userSignature?: string;
      /** 微信 */
      wechat?: string;
      /** 入职日期 */
      entryDate?: string;
      /** 转正日期 */
      formalDate?: string;
      /** 身份证正面URL */
      idCardFront?: string;
      /** 身份证反面URL */
      idCardBack?: string;
      /** 用户类型 */
      extUserType?: string;
      /** 主岗位公司部门ID */
      mainPostDeptId?: number;
      /** 主岗位公司部门名称 */
      mainPostDeptName?: string;
      /** 兼任岗位公司部门ID */
      otherPostDeptIds?: string;
      /** 兼任岗位公司部门名称 */
      otherPostDeptNames?: string;
      /**
       * 历史遗留别名字段（旧 Vuex 用户对象使用 name/username/nickname）。
       * 现网主字段为 userName/nickName，这三个可选字段仅用于兼容只读兜底，
       * 后端通常不返回，类型上保持可选以维持旧调用点运行时行为不变。
       */
      name?: string;
      username?: string;
      nickname?: string;
    };

    /** 用户信息别名：store/auth、service/user、login、migrate user 等 17+ 处引用 Api.System.User */
    type User = UserInfo;

    /** 菜单类型：M 目录 / C 菜单 / F 按钮 */
    type MenuType = 'M' | 'C' | 'F';

    /** 菜单是否外链：0 是 / 1 否 / 2 iframe */
    type IsMenuFrame = '0' | '1' | '2';

    /** 菜单图标类型：1 iconify / 2 本地图标 */
    type IconType = '1' | '2';

    /** 菜单布局：0 默认布局 / 1 空白布局 */
    type MenuLayout = '0' | '1';

    /** 数据权限范围：1 全部 / 2 自定义 / 3 本部门 / 4 本部门及以下 / 5 仅本人 / 6 部门及以下或无人员 */
    type DataScope = '1' | '2' | '3' | '4' | '5' | '6';

    /** 用户查询参数 */
    type UserSearchParams = {
      pageNum?: number;
      pageSize?: number;
      userId?: number;
      userName?: string;
      phonenumber?: string;
      status?: string;
      deptId?: number;
      /** 岗位ID（多选）：后端 SysUserBo.postIds，用于按岗位筛选用户 */
      postIds?: CommonType.IdType[];
    };

    /** 用户编辑参数 */
    type UserOperateParams = {
      userId?: number;
      userName: string;
      nickName?: string;
      deptId?: number;
      phonenumber?: string;
      email?: string;
      sex?: string;
      avatar?: string;
      password?: string;
      status?: string;
      roleIds?: number[];
      /** 岗位ID串 */
      postIds?: number[];
      /** 角色权限 */
      rolePermission?: string[];
      createBy?: string;
      createTime?: string;
      // 新增扩展字段
      /** 工号 */
      employeeNo?: string;
      /** 用户级别（1-10级） */
      userLevel?: number;
      /** 学历 */
      education?: string;
      /** 地址 */
      address?: string;
      /** 身份证号 */
      idCard?: string;
      /** 用户签名 */
      userSignature?: string;
      /** 微信 */
      wechat?: string;
      /** 入职日期 */
      entryDate?: string;
      /** 转正日期 */
      formalDate?: string;
      /** 身份证正面（OSS对象ID） */
      idCardFront?: string;
      /** 身份证反面（OSS对象ID） */
      idCardBack?: string;
      /** 用户类型 */
      extUserType?: string;
      /** 主岗位公司部门ID */
      mainPostDeptId?: number;
      /** 兼任岗位公司部门ID */
      otherPostDeptIds?: string;
    };

    /** 用户列表 */
    type UserList = Api.Common.PaginatingQueryRecord<UserInfo>;

    /** 用户授权角色信息（GET /system/user/authRole/{userId} 返回） */
    type AuthRole = {
      /** 可选角色列表 */
      roles: Array<{ roleId: number; roleName: string; roleKey?: string }>;
      /** 已授权角色ID */
      roleIds: number[];
      /** 用户详情 */
      user?: UserInfo;
    };

    /** 角色信息 */
    type Role = {
      /** 角色ID */
      roleId: number;
      /** 角色名称 */
      roleName: string;
      /** 角色权限字符串 */
      roleKey: string;
      /** 角色排序 */
      roleSort: number;
      /** 数据范围 */
      dataScope: string;
      /** 角色状态 */
      status: Common.EnableStatus;
      /** 删除标志 */
      delFlag: string;
      /** 创建者 */
      createBy: string;
      /** 创建时间 */
      createTime: string;
      /** 更新者 */
      updateBy: string;
      /** 更新时间 */
      updateTime: string;
      /** 备注 */
      remark: string;
      /** 菜单树选择项是否关联显示（0：父子不互相关联显示 1：父子互相关联显示） */
      menuCheckStrictly: boolean;
      /** 部门树选择项是否关联显示（0：父子不互相关联显示 1：父子互相关联显示） */
      deptCheckStrictly: boolean;
      /** 角色菜单权限 */
      menuIds: number[];
      /** 角色部门权限 */
      deptIds: number[];
    };

    /** 角色查询参数 */
    type RoleSearchParams = CommonType.RecordNullable<
      Pick<Role, 'roleName' | 'roleKey' | 'status'> & Api.Common.CommonSearchParams
    >;

    /** 角色编辑参数 */
    type RoleOperateParams = CommonType.RecordNullable<
      Pick<
        Role,
        | 'roleId'
        | 'roleName'
        | 'roleKey'
        | 'roleSort'
        | 'dataScope'
        | 'status'
        | 'menuCheckStrictly'
        | 'deptCheckStrictly'
        | 'menuIds'
        | 'deptIds'
        | 'remark'
      >
    >;

    /** 角色列表 */
    type RoleList = Api.Common.PaginatingQueryRecord<Role>;

    /** 菜单信息 */
    type Menu = {
      /** 菜单ID */
      menuId: number;
      /** 菜单名称 */
      menuName: string;
      /** 父菜单ID */
      parentId: number;
      /** 显示顺序 */
      orderNum: number;
      /** 路由地址 */
      path: string;
      /** 组件路径 */
      component: string;
      /** 是否外链 */
      isFrame: number;
      /** 是否缓存 */
      isCache: number;
      /** 菜单类型 */
      menuType: string;
      /** 显示状态 */
      visible: string;
      /** 菜单状态 */
      status: string;
      /** 权限标识 */
      perms: string;
      /** 菜单图标 */
      icon: string;
      /** 创建者 */
      createBy: string;
      /** 创建时间 */
      createTime: string;
      /** 更新者 */
      updateBy: string;
      /** 更新时间 */
      updateTime: string;
      /** 备注 */
      remark: string;
    };

    /** 菜单查询参数 */
    type MenuSearchParams = CommonType.RecordNullable<Pick<Menu, 'menuName' | 'status' | 'visible'>>;

    /** 菜单编辑参数 */
    type MenuOperateParams = CommonType.RecordNullable<
      Pick<
        Menu,
        | 'menuId'
        | 'menuName'
        | 'parentId'
        | 'orderNum'
        | 'path'
        | 'component'
        | 'isFrame'
        | 'isCache'
        | 'menuType'
        | 'visible'
        | 'status'
        | 'perms'
        | 'icon'
        | 'remark'
      >
    >;

    /** 部门信息 */
    type Dept = {
      /** 部门ID */
      deptId: number;
      /** 父部门ID */
      parentId: number;
      /** 祖级列表 */
      ancestors: string;
      /** 机构编码（6-8 位数字） */
      deptCode: string;
      /** 部门级别（1-10） */
      deptLevel: number;
      /** 部门名称 */
      deptName: string;
      /** 部门类别编码 */
      deptCategory: string;
      /** 显示顺序 */
      orderNum: number;
      /** 负责人 */
      leader: string;
      /** 部门副负责人（用户ID JSON 数组字符串） */
      deputyLeader: string;
      /** 部门文员（用户ID JSON 数组字符串） */
      clerk: string;
      /** 联系电话 */
      phone: string;
      /** 邮箱 */
      email: string;
      /** 地址 */
      address: string;
      /** 部门状态 */
      status: string;
      /** 是否启用（0启用 1停用） */
      isEnable: string;
      /** 是否审批（0否 1是） */
      isApprove: string;
      /** 审批人员枚举（逗号分隔：LEADER/DEPUTY_LEADER/CLERK） */
      approvers: string;
      /** 删除标志 */
      delFlag: string;
      /** 创建者 */
      createBy: string;
      /** 创建时间 */
      createTime: string;
      /** 更新者 */
      updateBy: string;
      /** 更新时间 */
      updateTime: string;
    };

    /** 部门查询参数 */
    type DeptSearchParams = CommonType.RecordNullable<Pick<Dept, 'deptName' | 'status' | 'leader'>>;

    /** 部门编辑参数 */
    type DeptOperateParams = CommonType.RecordNullable<
      Pick<
        Dept,
        | 'deptId'
        | 'parentId'
        | 'deptCode'
        | 'deptLevel'
        | 'deptName'
        | 'deptCategory'
        | 'orderNum'
        | 'leader'
        | 'deputyLeader'
        | 'clerk'
        | 'phone'
        | 'email'
        | 'address'
        | 'status'
        | 'isEnable'
        | 'isApprove'
        | 'approvers'
      >
    >;

    /** 字典信息 */
    type Dict = {
      /** 字典主键 */
      dictId: number;
      /** 字典名称 */
      dictName: string;
      /** 字典类型 */
      dictType: string;
      /** 状态 */
      status: string;
      /** 创建者 */
      createBy: string;
      /** 创建时间 */
      createTime: string;
      /** 更新者 */
      updateBy: string;
      /** 更新时间 */
      updateTime: string;
      /** 备注 */
      remark: string;
    };

    /** 字典查询参数 */
    type DictSearchParams = CommonType.RecordNullable<Pick<Dict, 'dictName' | 'dictType' | 'status'>>;

    /** 字典编辑参数 */
    type DictOperateParams = CommonType.RecordNullable<
      Pick<Dict, 'dictId' | 'dictName' | 'dictType' | 'status' | 'remark'>
    >;

    /** 字典类型列表 */
    type DictList = Api.Common.PaginatingQueryRecord<Dict>;

    /** 字典数据 */
    type DictData = {
      /** 字典编码 */
      dictCode: number;
      /** 字典排序 */
      dictSort: number;
      /** 字典标签 */
      dictLabel: string;
      /** 字典键值 */
      dictValue: string;
      /** 字典类型 */
      dictType: string;
      /** 样式属性 */
      cssClass: string;
      /** 表格回显样式 */
      listClass: string;
      /** 是否默认 */
      isDefault: string;
      /** 状态 */
      status: string;
      /** 创建者 */
      createBy: string;
      /** 创建时间 */
      createTime: string;
      /** 更新者 */
      updateBy: string;
      /** 更新时间 */
      updateTime: string;
      /** 备注 */
      remark: string;
    };

    /** 字典数据查询参数 */
    type DictDataSearchParams = CommonType.RecordNullable<
      Pick<DictData, 'dictType' | 'dictLabel' | 'status'> & Api.Common.CommonSearchParams
    >;

    /** 字典数据编辑参数 */
    type DictDataOperateParams = CommonType.RecordNullable<
      Pick<
        DictData,
        | 'dictCode'
        | 'dictSort'
        | 'dictLabel'
        | 'dictValue'
        | 'dictType'
        | 'cssClass'
        | 'listClass'
        | 'isDefault'
        | 'status'
        | 'remark'
      >
    >;

    /** 字典数据列表 */
    type DictDataList = Api.Common.PaginatingQueryRecord<DictData>;

    /** 参数配置 */
    type Config = {
      /** 参数主键 */
      configId: number;
      /** 参数名称 */
      configName: string;
      /** 参数键名 */
      configKey: string;
      /** 参数键值 */
      configValue: string;
      /** 系统内置 */
      configType: string;
      /** 创建者 */
      createBy: string;
      /** 创建时间 */
      createTime: string;
      /** 更新者 */
      updateBy: string;
      /** 更新时间 */
      updateTime: string;
      /** 备注 */
      remark: string;
    };

    /** 参数查询参数 */
    type ConfigSearchParams = CommonType.RecordNullable<
      Pick<Config, 'configName' | 'configKey' | 'configType'> & Api.Common.CommonSearchParams
    >;

    /** 参数编辑参数 */
    type ConfigOperateParams = CommonType.RecordNullable<
      Pick<Config, 'configId' | 'configName' | 'configKey' | 'configValue' | 'configType' | 'remark'>
    >;

    /** 参数列表 */
    type ConfigList = Api.Common.PaginatingQueryRecord<Config>;

    /** 公告类型（sys_notice_type 字典：0=通知 1=公告）。用 string 而非窄联合，避免 DictSelect/DictRadio 绑定产生新 TS2322 */
    type NoticeType = string;

    /** 通知公告 */
    type Notice = Common.CommonRecord<{
      /** 公告ID */
      noticeId: CommonType.IdType;
      /** 租户编号 */
      tenantId: CommonType.IdType;
      /** 公告标题 */
      noticeTitle: string;
      /** 公告类型 */
      noticeType: System.NoticeType;
      /** 公告内容 */
      noticeContent: string;
      /** 公告状态 */
      status: Common.EnableStatus;
      /** 创建人 */
      createByName: string;
      /** 备注 */
      remark: string;
    }>;

    /** notice search params */
    type NoticeSearchParams = CommonType.RecordNullable<
      Pick<Api.System.Notice, 'noticeTitle' | 'noticeType'> & Api.Common.CommonSearchParams
    >;

    /** notice operate params */
    type NoticeOperateParams = CommonType.RecordNullable<
      Pick<Api.System.Notice, 'noticeId' | 'noticeTitle' | 'noticeType' | 'noticeContent' | 'status'>
    >;

    /** notice list */
    type NoticeList = Api.Common.PaginatingQueryRecord<Notice>;

    /** 授权类型 */
    type GrantType = 'password' | 'sms' | 'password' | 'email' | 'xcx' | 'social';

    /** 设备类型 */
    type DeviceType = 'pc' | 'android' | 'ios' | 'xcx';

    /** client */
    type Client = Common.CommonRecord<{
      /** id */
      id: CommonType.IdType;
      /** 客户端id */
      clientId: string;
      /** 客户端key */
      clientKey: string;
      /** 客户端密钥 */
      clientSecret: string;
      /** 授权类型 */
      grantType: System.GrantType;
      /** 授权类型列表 */
      grantTypeList: System.GrantType[];
      /** 设备类型 */
      deviceType: System.DeviceType;
      /** token活跃超时时间 */
      activeTimeout: number;
      /** token固定超时 */
      timeout: number;
      /** 状态 */
      status: Common.EnableStatus;
      /** 删除标志：0代表存在 1代表删除 */
      delFlag: string;
    }>;

    /** client search params */
    type ClientSearchParams = CommonType.RecordNullable<
      Pick<Api.System.Client, 'clientKey' | 'clientSecret' | 'status'> & Api.Common.CommonSearchParams
    >;

    /** client operate params */
    type ClientOperateParams = CommonType.RecordNullable<
      Pick<
        Api.System.Client,
        | 'id'
        | 'clientId'
        | 'clientKey'
        | 'clientSecret'
        | 'grantTypeList'
        | 'deviceType'
        | 'activeTimeout'
        | 'timeout'
        | 'status'
      >
    >;

    /** client list */
    type ClientList = Api.Common.PaginatingQueryRecord<Client>;

    /** social source */
    type SocialSource =
      | 'maxkey'
      | 'topiam'
      | 'qq'
      | 'weibo'
      | 'gitee'
      | 'dingtalk'
      | 'baidu'
      | 'csdn'
      | 'coding'
      | 'oschina'
      | 'alipay_wallet'
      | 'wechat_open'
      | 'wechat_mp'
      | 'wechat_enterprise'
      | 'gitlab'
      | 'github';

    /** oss */
    type Oss = Common.CommonRecord<{
      /** 对象存储主键 */
      ossId: CommonType.IdType;
      /** 租户编号 */
      tenantId: CommonType.IdType;
      /** 文件名 */
      fileName: string;
      /** 原名 */
      originalName: string;
      /** 文件后缀名 */
      fileSuffix: string;
      /** URL地址 */
      url: string;
      /** 扩展属性 */
      ext1: string;
      /** 服务商 */
      service: string;
      /** 创建人名称 */
      createByName: string;
    }>;

    /** oss search params */
    type OssSearchParams = CommonType.RecordNullable<
      Pick<Api.System.Oss, 'fileName' | 'originalName' | 'fileSuffix' | 'service'> & Api.Common.CommonSearchParams
    >;

    /** oss list */
    type OssList = Api.Common.PaginatingQueryRecord<Oss>;

    /** oss access policy */
    type OssAccessPolicy = '0' | '1' | '2';

    /** oss config */
    type OssConfig = Common.CommonRecord<{
      /** 主键 */
      ossConfigId: CommonType.IdType;
      /** 租户编号 */
      tenantId: CommonType.IdType;
      /** 配置名称 */
      configKey: string;
      /** accessKey */
      accessKey: string;
      /** 密钥secretKey */
      secretKey: string;
      /** 桶名称 */
      bucketName: string;
      /** 前缀 */
      prefix: string;
      /** 访问站点 */
      endpoint: string;
      /** 自定义域名 */
      domain: string;
      /** 是否https（A=是 N=否） */
      isHttps: Common.YesOrNoStatus;
      /** 区域 */
      region: string;
      /** 桶权限类型 */
      accessPolicy: System.OssAccessPolicy;
      /** 是否默认（A=是 1=否） */
      status: Common.EnableStatus;
      /** 扩展字段 */
      ext1: string;
      /** 备注 */
      remark: string;
    }>;

    /** oss config search params */
    type OssConfigSearchParams = CommonType.RecordNullable<
      Pick<Api.System.OssConfig, 'configKey' | 'bucketName' | 'region' | 'status'> & Api.Common.CommonSearchParams
    >;

    /** oss config operate params */
    type OssConfigOperateParams = CommonType.RecordNullable<
      Pick<
        Api.System.OssConfig,
        | 'ossConfigId'
        | 'configKey'
        | 'accessKey'
        | 'secretKey'
        | 'bucketName'
        | 'prefix'
        | 'endpoint'
        | 'domain'
        | 'isHttps'
        | 'region'
        | 'accessPolicy'
        | 'status'
        | 'remark'
      >
    >;

    /** oss config list */
    type OssConfigList = Api.Common.PaginatingQueryRecord<OssConfig>;

    /** 右键菜单项操作类型 */
    type ContextMenuActionType = 'route' | 'link' | 'event' | 'iframe';

    /** 右键菜单项 */
    type ContextMenuItem = Common.CommonRecord<{
      /** 主键ID */
      id: number;
      /** 菜单ID */
      menuId: number;
      /** 菜单项名称 */
      name: string;
      /** 图标 */
      icon?: string;
      /** 操作类型 */
      actionType: ContextMenuActionType;
      /** 操作值 */
      actionValue?: string;
      /** 排序号 */
      orderNum: number;
      /** 状态 */
      status: Common.EnableStatus;
    }>;

    /** 右键菜单 */
    type ContextMenu = Common.CommonRecord<{
      /** 主键ID */
      id: number;
      /** 菜单名称 */
      name: string;
      /** 菜单编码 */
      code: string;
      /** 描述 */
      description?: string;
      /** 状态 */
      status: Common.EnableStatus;
      /** 菜单项列表 */
      items?: ContextMenuItem[];
    }>;

    /** 右键菜单列表查询参数 */
    type ContextMenuSearchParams = CommonType.RecordNullable<
      Pick<ContextMenu, 'name' | 'code' | 'status'> & Api.Common.CommonSearchParams
    >;

    /** 右键菜单操作参数 */
    type ContextMenuOperateParams = CommonType.RecordNullable<
      Pick<ContextMenu, 'id' | 'name' | 'code' | 'description' | 'status'>
    >;

    /** 右键菜单项操作参数 */
    type ContextMenuItemOperateParams = CommonType.RecordNullable<
      Pick<ContextMenuItem, 'menuId' | 'name' | 'icon' | 'actionType' | 'actionValue' | 'orderNum' | 'status'>
    >;

    /** 右键菜单列表响应 */
    type ContextMenuList = Api.Common.PaginatingQueryRecord<ContextMenu>;
  }
}
