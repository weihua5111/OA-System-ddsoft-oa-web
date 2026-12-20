// 20261220：F0 演示种子（开放集成/凭证/自助/点检/合规/采购/盘点任务）。
// 依赖：./f0-types。被依赖：demo/index（并入 db，随 demoMode 整体恢复/清空）。
// 约束：独立成文件避免 index.ts 超过单文件行数上限；演示态写入仅存当前会话，刷新即还原。

import type {
  ApiKey,
  ComplianceDevice,
  InspectionPlan,
  InspectionRecord,
  InventoryTask,
  OpenApiLog,
  PurchaseOrder,
  SelfTask,
  VerifyLog,
  Voucher,
  Webhook
} from './f0-types';

export const apiKeys: ApiKey[] = [
  {
    id: 'AK01',
    keyName: '财务系统对接',
    appName: '金蝶云·财务',
    keyPrefix: 'ak_live_7f2a****',
    scopes: '资产读, 折旧读',
    status: '启用',
    createdAt: '2026-09-01 10:20',
    lastUsedAt: '2026-12-19 08:30',
    callCount: 12840
  },
  {
    id: 'AK02',
    keyName: 'OA 单点同步',
    appName: '泛微 OA',
    keyPrefix: 'ak_live_3d91****',
    scopes: '资产读, 单据读',
    status: '启用',
    createdAt: '2026-10-12 15:40',
    lastUsedAt: '2026-12-18 17:22',
    callCount: 5620
  },
  {
    id: 'AK03',
    keyName: '历史数据迁移',
    appName: '迁移脚本',
    keyPrefix: 'ak_live_a04c****',
    scopes: '资产写',
    status: '禁用',
    createdAt: '2026-06-03 09:15',
    lastUsedAt: '2026-06-30 11:00',
    callCount: 3400
  }
];

export const webhooks: Webhook[] = [
  {
    id: 'WH01',
    name: '单据生效推送财务',
    url: 'https://openapi.kingdee.com/asset/effect-callback',
    events: '单据生效, 折旧过账',
    status: '启用',
    lastPushAt: '2026-12-19 09:12',
    successRate: 99.2
  },
  {
    id: 'WH02',
    name: '预警通知企业微信',
    url: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send',
    events: '预警触发',
    status: '启用',
    lastPushAt: '2026-12-18 20:05',
    successRate: 97.8
  }
];

export const openApiLogs: OpenApiLog[] = [
  {
    id: 'LOG01',
    appName: '金蝶云·财务',
    method: 'GET',
    path: '/asset/open/v1/assets',
    statusCode: 200,
    ip: '10.20.1.31',
    costMs: 86,
    time: '2026-12-19 08:30:12'
  },
  {
    id: 'LOG02',
    appName: '泛微 OA',
    method: 'GET',
    path: '/asset/open/v1/bills',
    statusCode: 200,
    ip: '10.20.1.44',
    costMs: 64,
    time: '2026-12-19 08:28:40'
  },
  {
    id: 'LOG03',
    appName: '未知',
    method: 'GET',
    path: '/asset/open/v1/assets',
    statusCode: 401,
    ip: '203.0.113.9',
    costMs: 4,
    time: '2026-12-19 08:20:05'
  },
  {
    id: 'LOG04',
    appName: '金蝶云·财务',
    method: 'POST',
    path: '/asset/open/v1/bills',
    statusCode: 403,
    ip: '10.20.1.31',
    costMs: 9,
    time: '2026-12-18 16:44:18'
  },
  {
    id: 'LOG05',
    appName: '泛微 OA',
    method: 'GET',
    path: '/asset/open/v1/assets/A0001',
    statusCode: 200,
    ip: '10.20.1.44',
    costMs: 51,
    time: '2026-12-18 15:03:22'
  }
];

export const vouchers: Voucher[] = [
  {
    id: 'VC01',
    period: '202611',
    voucherNo: 'PZ-2026-11-0231',
    assetCount: 16,
    amount: 72450,
    status: '已推送',
    targetSystem: '金蝶云·财务',
    pushTime: '2026-12-02 16:35'
  },
  {
    id: 'VC02',
    period: '202610',
    voucherNo: 'PZ-2026-10-0218',
    assetCount: 16,
    amount: 72980,
    status: '已推送',
    targetSystem: '金蝶云·财务',
    pushTime: '2026-11-03 11:08'
  },
  {
    id: 'VC03',
    period: '202612',
    voucherNo: 'PZ-2026-12-0240',
    assetCount: 16,
    amount: 72690,
    status: '待推送',
    targetSystem: '金蝶云·财务'
  }
];

export const selfTasks: SelfTask[] = [
  {
    id: 'ST01',
    type: '领用确认',
    title: '联想 ThinkPad 笔记本领用',
    assetNo: 'PC-HQ-2025-000103',
    assetName: 'ThinkPad X1 Carbon',
    from: 'IT 部 · 李芳',
    deadline: '2026-12-22',
    status: '待确认'
  },
  {
    id: 'ST02',
    type: '盘点确认',
    title: '2026 年末部门资产盘点',
    assetNo: 'SV-HQ-2024-000018',
    assetName: '服务器 Dell R750',
    from: '资产管理部',
    deadline: '2026-12-25',
    status: '待确认'
  },
  {
    id: 'ST03',
    type: '退还确认',
    title: '投影仪退还归还',
    assetNo: 'QC-QC-2024-000011',
    assetName: '爱普生投影仪',
    from: '行政部 · 张敏',
    deadline: '2026-12-20',
    status: '已同意'
  }
];

export const inspectionPlans: InspectionPlan[] = [
  {
    id: 'IP01',
    planNo: 'INSP-PLAN-001',
    name: '车间设备日常点检',
    scopeText: '一号车间 / 二号车间',
    itemCount: 8,
    cycle: '每日',
    assignee: '林晓',
    status: '启用'
  },
  {
    id: 'IP02',
    planNo: 'INSP-PLAN-002',
    name: '特种设备周检',
    scopeText: '客梯 / 行车 / 叉车',
    itemCount: 12,
    cycle: '每周',
    assignee: '郑凯',
    status: '启用'
  },
  {
    id: 'IP03',
    planNo: 'INSP-PLAN-003',
    name: '机房环境点检',
    scopeText: '机房 302',
    itemCount: 6,
    cycle: '每日',
    assignee: '陈涛',
    status: '停用'
  }
];

export const inspectionRecords: InspectionRecord[] = [
  {
    id: 'IR01',
    taskId: 'IT01',
    assetNo: 'PL-MFG-2022-000001',
    result: '正常',
    readings: '温度 42℃ / 压力 0.6MPa',
    photo: true,
    time: '2026-12-18 09:20',
    operator: '林晓'
  },
  {
    id: 'IR02',
    taskId: 'IT01',
    assetNo: 'PL-MFG-2023-000002',
    result: '异常',
    readings: '真空度 -0.04MPa（低于 -0.06）',
    photo: true,
    abnormalDesc: '贴片头真空度偏低，疑似密封圈老化',
    convertedWo: 'WO-20261218-00012',
    time: '2026-12-18 09:45',
    operator: '林晓'
  },
  {
    id: 'IR03',
    taskId: 'IT03',
    assetNo: 'EL-FAC-2020-000002',
    result: '异常',
    readings: '限位开关触发不稳定',
    photo: true,
    abnormalDesc: '行车限位开关偶发误动作',
    time: '2026-12-16 10:30',
    operator: '郑凯'
  }
];

export const complianceDevices: ComplianceDevice[] = [
  {
    id: 'CD01',
    deviceNo: 'JL-2024-0081',
    deviceName: '压力表（蒸汽管路）',
    type: '计量器具',
    model: 'Y-100',
    serialNo: 'YL24081',
    location: '动力站 1F',
    owner: '动力车间',
    verifyCycleMonths: 12,
    lastVerify: '2025-12-20',
    nextDue: '2026-12-20',
    certNo: 'JL-2025-88213',
    agency: '市计量测试所',
    status: '临期'
  },
  {
    id: 'CD02',
    deviceNo: 'TZ-2023-0005',
    deviceName: '客梯 2#',
    type: '特种设备',
    model: 'METIS-MR',
    serialNo: 'EL23005',
    location: '行政楼',
    owner: '行政部',
    verifyCycleMonths: 12,
    lastVerify: '2025-11-15',
    nextDue: '2026-11-15',
    certNo: 'TZ-2025-41002',
    agency: '市特种设备检验院',
    status: '已过期'
  },
  {
    id: 'CD03',
    deviceNo: 'AQ-2025-0032',
    deviceName: '安全附件（安全阀）',
    type: '安全附件',
    model: 'A42Y-16',
    serialNo: 'AQ25032',
    location: '动力站 2F',
    owner: '动力车间',
    verifyCycleMonths: 6,
    lastVerify: '2026-08-10',
    nextDue: '2027-02-10',
    certNo: 'AQ-2026-12901',
    agency: '市计量测试所',
    status: '有效'
  },
  {
    id: 'CD04',
    deviceNo: 'JL-2025-0144',
    deviceName: '电子天平',
    type: '计量器具',
    model: 'ME204',
    serialNo: 'JL25144',
    location: '质检中心',
    owner: '质检部',
    verifyCycleMonths: 12,
    lastVerify: '2025-10-08',
    nextDue: '2026-10-08',
    certNo: 'JL-2025-77340',
    agency: '市计量测试所',
    status: '已过期'
  }
];

export const verifyLogs: VerifyLog[] = [
  {
    id: 'VL01',
    deviceId: 'CD01',
    verifyDate: '2025-12-20',
    result: '合格',
    certNo: 'JL-2025-88213',
    agency: '市计量测试所',
    operator: '王建国'
  },
  {
    id: 'VL02',
    deviceId: 'CD01',
    verifyDate: '2024-12-18',
    result: '合格',
    certNo: 'JL-2024-81009',
    agency: '市计量测试所',
    operator: '王建国'
  },
  {
    id: 'VL03',
    deviceId: 'CD02',
    verifyDate: '2025-11-15',
    result: '合格',
    certNo: 'TZ-2025-41002',
    agency: '市特种设备检验院',
    operator: '郑凯'
  },
  {
    id: 'VL04',
    deviceId: 'CD04',
    verifyDate: '2025-10-08',
    result: '合格',
    certNo: 'JL-2025-77340',
    agency: '市计量测试所',
    operator: '孙丽'
  }
];

export const purchaseOrders: PurchaseOrder[] = [
  {
    id: 'PO01',
    orderNo: 'PO-20261215-008',
    supplier: '华南机电设备有限公司',
    contractNo: 'HT-2026-118',
    orderDate: '2026-12-15',
    expectedDate: '2026-12-25',
    totalQty: 2,
    receivedQty: 0,
    totalAmount: 24000,
    status: '在途',
    items: [
      {
        assetName: '联想 ThinkPad X1 Carbon',
        category: 'IT 设备',
        spec: 'i7/32G/1T',
        qty: 2,
        receivedQty: 0,
        unitPrice: 12000
      }
    ]
  },
  {
    id: 'PO02',
    orderNo: 'PO-20261210-005',
    supplier: '苏州精密传动有限公司',
    contractNo: 'HT-2026-112',
    orderDate: '2026-12-10',
    expectedDate: '2026-12-18',
    totalQty: 3,
    receivedQty: 2,
    totalAmount: 45000,
    status: '部分验收',
    items: [{ assetName: 'SMT 供料器', category: '生产设备', spec: 'G3 型', qty: 3, receivedQty: 2, unitPrice: 15000 }]
  },
  {
    id: 'PO03',
    orderNo: 'PO-20261120-002',
    supplier: 'Dell 中国',
    contractNo: 'HT-2026-101',
    orderDate: '2026-11-20',
    expectedDate: '2026-12-01',
    totalQty: 1,
    receivedQty: 1,
    totalAmount: 68000,
    status: '已验收',
    acceptor: '王建国',
    acceptDate: '2026-12-01 14:20',
    items: [
      {
        assetName: 'Dell PowerEdge R750 服务器',
        category: 'IT 设备',
        spec: '双路/128G/4T',
        qty: 1,
        receivedQty: 1,
        unitPrice: 68000
      }
    ]
  }
];

export const inventoryTasks: InventoryTask[] = [
  {
    id: 'ITK01',
    taskNo: 'INV-TASK-001',
    planNo: 'IP-2026-001',
    name: '一号车间抽盘',
    owner: '林晓',
    scope: '一号车间',
    method: '盲盘',
    assetCount: 12,
    doneCount: 12,
    diffCount: 2,
    status: '已完成',
    deadline: '2026-12-18'
  },
  {
    id: 'ITK02',
    taskNo: 'INV-TASK-002',
    planNo: 'IP-2026-001',
    name: '二号车间抽盘',
    owner: '陈涛',
    scope: '二号车间',
    method: '盲盘',
    assetCount: 10,
    doneCount: 6,
    diffCount: 1,
    status: '进行中',
    deadline: '2026-12-20'
  },
  {
    id: 'ITK03',
    taskNo: 'INV-TASK-003',
    planNo: 'IP-2026-002',
    name: 'IT 设备复盘',
    owner: '王建国',
    scope: '总部办公区 IT 设备',
    method: '复盘',
    assetCount: 24,
    doneCount: 0,
    diffCount: 0,
    status: '待开始',
    deadline: '2026-12-25'
  }
];
