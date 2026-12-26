// 20261219-chenweihua：生命周期单据演示数据。
// 依赖：./types。被依赖：demo/index、bill/ledger/dashboard 页。
// 约束：单据状态遵循 02 册单据状态机；在途单据（审批中/已通过未生效）不得与台账状态矛盾。

import type { Bill } from './types';

export const bills: Bill[] = [
  {
    id: 'B001',
    billNo: 'BL-20261216-00087',
    type: 'RECV',
    title: '研发部新员工领用台式机 2 台',
    applicant: '吴磊',
    dept: '研发部',
    applyTime: '2026-12-16 09:20',
    reason: '新入职工程师 2 人配置办公终端',
    approveStatus: '审批中',
    effectStatus: '未生效',
    assetCount: 2,
    expectedDate: '2026-12-22',
    flowInstanceId: 'FL-9f21c8',
    items: [
      {
        assetNo: 'PC-HQ-2025-000104',
        assetName: '台式机 OptiPlex 7010',
        quantity: 1,
        before: '状态=闲置',
        after: '状态=在用；使用人=待定',
        itemStatus: '待执行'
      },
      {
        assetNo: 'PC-HQ-2025-000105',
        assetName: '台式机 OptiPlex 7010',
        quantity: 1,
        before: '状态=闲置',
        after: '状态=在用；使用人=待定',
        itemStatus: '待执行'
      }
    ]
  },
  {
    id: 'B002',
    billNo: 'BL-20261215-00084',
    type: 'TRANSFER',
    title: '办公椅跨组织调拨（行政部 → 制造一部）',
    applicant: '赵强',
    dept: '制造一部',
    applyTime: '2026-12-15 14:05',
    reason: '二期车间办公区启用，需补充座椅',
    approveStatus: '已通过',
    effectStatus: '未生效',
    assetCount: 1,
    expectedDate: '2026-12-21',
    flowInstanceId: 'FL-9f1b02',
    items: [
      {
        assetNo: 'FN-ADM-2024-000008',
        assetName: '人体工学椅',
        quantity: 12,
        before: '部门=行政部；数量=60',
        after: '部门=制造一部；数量=48（剩余 12 留原卡片）',
        itemStatus: '待执行'
      }
    ]
  },
  {
    id: 'B003',
    billNo: 'BL-20261212-00079',
    type: 'RETURN',
    title: '外部审计借用归还（笔记本 1 台）',
    applicant: '孙丽',
    dept: '财务部',
    applyTime: '2026-12-12 16:30',
    reason: '审计现场结束，归还借用设备',
    approveStatus: '已通过',
    effectStatus: '未生效',
    assetCount: 1,
    expectedDate: '2026-12-20',
    items: [
      {
        assetNo: 'PC-HQ-2022-000041',
        assetName: '笔记本电脑 Latitude 5420',
        quantity: 1,
        before: '状态=借出',
        after: '状态=闲置；现状=完好',
        itemStatus: '待执行'
      }
    ]
  },
  {
    id: 'B004',
    billNo: 'BL-20261210-00076',
    type: 'CHANGE',
    title: '暂估资产价值确认（光学影像测量仪）',
    applicant: '孙丽',
    dept: '财务部',
    applyTime: '2026-12-10 10:12',
    reason: '发票到齐，确认原值并启动折旧',
    approveStatus: '审批中',
    effectStatus: '未生效',
    assetCount: 1,
    amount: 268000,
    expectedDate: '2026-12-24',
    flowInstanceId: 'FL-9ee7d1',
    items: [
      {
        assetNo: 'QC-QC-2026-000019',
        assetName: '光学影像测量仪',
        quantity: 1,
        before: '原值=0；价值未确认',
        after: '原值=268,000；价值已确认；折旧起始=202701',
        itemStatus: '待执行'
      }
    ]
  },
  {
    id: 'B005',
    billNo: 'BL-20261208-00075',
    type: 'RECV',
    title: '质量部领用光学影像测量仪',
    applicant: '林晓',
    dept: '质量部',
    applyTime: '2026-12-08 13:40',
    reason: '新品检测需求',
    approveStatus: '已通过',
    effectStatus: '已生效',
    effectTime: '2026-12-08 14:10',
    assetCount: 1,
    flowInstanceId: 'FL-9ec2a5',
    items: [
      {
        assetNo: 'QC-QC-2026-000019',
        assetName: '光学影像测量仪',
        quantity: 1,
        before: '状态=闲置',
        after: '状态=在用；使用人=林晓',
        itemStatus: '已执行'
      }
    ]
  },
  {
    id: 'B006',
    billNo: 'BL-20261205-00071',
    type: 'IN',
    title: '光学影像测量仪验收入库',
    applicant: '李敏',
    dept: '行政部',
    applyTime: '2026-12-05 08:50',
    reason: '采购到货验收合格，建卡入库',
    approveStatus: '已通过',
    effectStatus: '已生效',
    effectTime: '2026-12-05 09:30',
    assetCount: 1,
    amount: 268000,
    items: [
      {
        assetNo: 'QC-QC-2026-000019',
        assetName: '光学影像测量仪',
        quantity: 1,
        after: '新建卡片；暂估入账（价值未确认）',
        itemStatus: '已执行'
      }
    ]
  },
  {
    id: 'B007',
    billNo: 'BL-20261130-00090',
    type: 'LOSS',
    title: '滚动盘点盘亏认定（文件柜 8 组）',
    applicant: '李敏',
    dept: '行政部',
    applyTime: '2026-11-30 16:20',
    reason: '旧备件库改造，8 组文件柜去向不明',
    approveStatus: '审批中',
    effectStatus: '未生效',
    assetCount: 1,
    amount: 4128,
    expectedDate: '2026-12-25',
    flowInstanceId: 'FL-9d90b7',
    items: [
      {
        assetNo: 'FN-ADM-2022-000030',
        assetName: '文件柜 4 抽',
        quantity: 8,
        before: '状态=闲置；净值=4,128',
        after: '状态=盘亏',
        itemStatus: '待执行'
      }
    ]
  },
  {
    id: 'B008',
    billNo: 'BL-20261120-00061',
    type: 'BORROW',
    title: '市场部借用投影仪',
    applicant: '何静',
    dept: '市场部',
    applyTime: '2026-11-20 09:15',
    reason: '客户答谢会现场使用',
    approveStatus: '已通过',
    effectStatus: '已生效',
    effectTime: '2026-11-20 11:00',
    assetCount: 1,
    expectedDate: '2026-11-30',
    items: [
      {
        assetNo: 'PC-HQ-2023-000077',
        assetName: '投影仪 EB-X51',
        quantity: 1,
        before: '状态=闲置',
        after: '状态=借出；预计归还=2026-11-30',
        itemStatus: '已执行'
      }
    ]
  },
  {
    id: 'B009',
    billNo: 'BL-20261104-00033',
    type: 'BORROW',
    title: '外部审计借用笔记本',
    applicant: '孙丽',
    dept: '财务部',
    applyTime: '2026-11-04 09:30',
    reason: '年度审计现场使用',
    approveStatus: '已通过',
    effectStatus: '已生效',
    effectTime: '2026-11-04 10:02',
    assetCount: 1,
    expectedDate: '2026-12-13',
    items: [
      {
        assetNo: 'PC-HQ-2022-000041',
        assetName: '笔记本电脑 Latitude 5420',
        quantity: 1,
        before: '状态=闲置',
        after: '状态=借出；预计归还=2026-12-13',
        itemStatus: '已执行'
      }
    ]
  },
  {
    id: 'B010',
    billNo: 'BL-20261022-00027',
    type: 'DISPOSE',
    title: '一体机报废处置（回收）',
    applicant: '李敏',
    dept: '行政部',
    applyTime: '2026-10-22 14:00',
    reason: '已报废设备交回收商处置',
    approveStatus: '已通过',
    effectStatus: '已生效',
    effectTime: '2026-10-22 15:48',
    assetCount: 1,
    amount: 320,
    items: [
      {
        assetNo: 'PC-HQ-2020-000003',
        assetName: '一体机 OptiPlex 7070',
        quantity: 1,
        before: '状态=已报废；净值=0',
        after: '状态=已处置；收入=320；费用=0',
        itemStatus: '已执行'
      }
    ]
  },
  {
    id: 'B011',
    billNo: 'BL-20260914-00018',
    type: 'SCRAP',
    title: '笔记本报废（主板烧毁）',
    applicant: '何静',
    dept: '市场部',
    applyTime: '2026-09-14 09:40',
    reason: '主板烧毁，维修报价 2,800 元高于残值',
    approveStatus: '已通过',
    effectStatus: '已生效',
    effectTime: '2026-09-14 11:15',
    assetCount: 1,
    items: [
      {
        assetNo: 'PC-HQ-2021-000012',
        assetName: '笔记本电脑 Latitude 5410',
        quantity: 1,
        before: '状态=闲置',
        after: '状态=已报废',
        itemStatus: '已执行'
      }
    ]
  },
  {
    id: 'B012',
    billNo: 'BL-20260812-00052',
    type: 'RET',
    title: '离职员工设备退库',
    applicant: '吴磊',
    dept: '研发部',
    applyTime: '2026-08-12 15:20',
    reason: '员工刘洋离职，设备退回',
    approveStatus: '已通过',
    effectStatus: '已生效',
    effectTime: '2026-08-12 16:40',
    assetCount: 1,
    items: [
      {
        assetNo: 'PC-HQ-2025-000104',
        assetName: '台式机 OptiPlex 7010',
        quantity: 1,
        before: '状态=在用；使用人=刘洋',
        after: '状态=闲置；使用人=—',
        itemStatus: '已执行'
      }
    ]
  },
  {
    id: 'B013',
    billNo: 'BL-20261217-00091',
    type: 'SCRAP',
    title: '恒温恒湿试验箱报废申请',
    applicant: '吴磊',
    dept: '质量部',
    applyTime: '2026-12-17 11:05',
    reason: '压缩机损坏，维修报价 6.8 万元高于净值 7,800 元',
    approveStatus: '草稿',
    effectStatus: '未生效',
    assetCount: 1,
    items: [
      {
        assetNo: 'QC-QC-2021-000004',
        assetName: '恒温恒湿试验箱',
        quantity: 1,
        before: '状态=停用',
        after: '状态=已报废',
        itemStatus: '待执行'
      }
    ]
  },
  {
    id: 'B014',
    billNo: 'BL-20261218-00093',
    type: 'TRANSFER',
    title: '服务器位置调整（机房 302 → 机房 303）',
    applicant: '陈涛',
    dept: '信息技术部',
    applyTime: '2026-12-18 08:40',
    reason: '机柜扩容，位置调整',
    approveStatus: '已驳回',
    effectStatus: '未生效',
    assetCount: 1,
    items: [
      {
        assetNo: 'SV-HQ-2024-000018',
        assetName: '应用服务器 R750',
        quantity: 1,
        before: '位置=机房 302',
        after: '位置=机房 303',
        itemStatus: '待执行',
        failReason: '驳回：目标位置尚未启用，请先完成位置启用'
      }
    ]
  },
  // 20261225-workbuddy：补充在途单据，覆盖领用/借用/调拨/变更/报废/盘盈等类型，与台账现状不冲突
  {
    id: 'B015',
    billNo: 'BL-20261224-00096',
    type: 'RECV',
    title: '行政部领用大会议室空调',
    applicant: '何静',
    dept: '行政部',
    applyTime: '2026-12-24 14:35',
    reason: '大会议室改造完成，启用闲置空调',
    approveStatus: '审批中',
    effectStatus: '未生效',
    assetCount: 1,
    expectedDate: '2026-12-29',
    flowInstanceId: 'FL-9fa102',
    items: [
      {
        assetNo: 'AC-ADM-2021-000006',
        assetName: '分体式空调（大会议室）',
        quantity: 1,
        before: '状态=闲置',
        after: '状态=在用；使用人=何静',
        itemStatus: '待执行'
      }
    ]
  },
  {
    id: 'B016',
    billNo: 'BL-20261223-00095',
    type: 'BORROW',
    title: '研发部借用无线 AC 控制器做联调',
    applicant: '吴磊',
    dept: '研发部',
    applyTime: '2026-12-23 10:20',
    reason: '新厂区无线覆盖方案联调',
    approveStatus: '审批中',
    effectStatus: '未生效',
    assetCount: 1,
    expectedDate: '2026-12-30',
    flowInstanceId: 'FL-9f9e44',
    items: [
      {
        assetNo: 'NW-HQ-2022-000004',
        assetName: '无线 AC 控制器',
        quantity: 1,
        before: '状态=闲置',
        after: '状态=借出；预计归还=2026-12-30',
        itemStatus: '待执行'
      }
    ]
  },
  {
    id: 'B017',
    billNo: 'BL-20261222-00094',
    type: 'TRANSFER',
    title: '二号车间液压搬运车调拨至一号车间',
    applicant: '赵强',
    dept: '制造一部',
    applyTime: '2026-12-22 09:40',
    reason: '一号车间物料周转量上升',
    approveStatus: '已通过',
    effectStatus: '未生效',
    assetCount: 1,
    expectedDate: '2026-12-26',
    flowInstanceId: 'FL-9f8c31',
    items: [
      {
        assetNo: 'CR-MFG-2023-000006',
        assetName: '液压搬运车 2T',
        quantity: 1,
        before: '部门=制造二部；位置=备件库',
        after: '部门=制造一部；位置=一号车间',
        itemStatus: '待执行'
      }
    ]
  },
  {
    id: 'B018',
    billNo: 'BL-20261221-00093',
    type: 'CHANGE',
    title: '应用服务器 R760 保修期延长变更',
    applicant: '陈涛',
    dept: '信息技术部',
    applyTime: '2026-12-21 16:05',
    reason: '原厂延保 2 年已签约，同步更新卡片保修信息',
    approveStatus: '审批中',
    effectStatus: '未生效',
    assetCount: 1,
    expectedDate: '2026-12-28',
    flowInstanceId: 'FL-9f7b90',
    items: [
      {
        assetNo: 'SV-HQ-2025-000031',
        assetName: '应用服务器 R760',
        quantity: 1,
        before: '质保到期=2028-04-14',
        after: '质保到期=2030-04-14',
        itemStatus: '待执行'
      }
    ]
  },
  {
    id: 'B019',
    billNo: 'BL-20261220-00092',
    type: 'SCRAP',
    title: '冷却塔 1# 报废申请',
    applicant: '郑凯',
    dept: '设备动力部',
    applyTime: '2026-12-20 11:05',
    reason: '填料老化、噪声超标，维修报价 9.2 万元接近净值 4.8 万元',
    approveStatus: '审批中',
    effectStatus: '未生效',
    assetCount: 1,
    expectedDate: '2026-12-31',
    flowInstanceId: 'FL-9f6a12',
    items: [
      {
        assetNo: 'AC-FAC-2020-000003',
        assetName: '冷却塔 1#',
        quantity: 1,
        before: '状态=停用',
        after: '状态=已报废',
        itemStatus: '待执行'
      }
    ]
  },
  {
    id: 'B020',
    billNo: 'BL-20261219-00089',
    type: 'SURPLUS',
    title: '年末盘点盘盈补录（扭力扳手 1 套）',
    applicant: '李敏',
    dept: '行政部',
    applyTime: '2026-12-19 16:10',
    reason: '二号车间工具柜清点发现未建卡扭力扳手',
    approveStatus: '已通过',
    effectStatus: '未生效',
    assetCount: 1,
    amount: 3200,
    expectedDate: '2026-12-26',
    flowInstanceId: 'FL-9f5d08',
    items: [
      {
        assetNo: 'TL-MFG-2026-000031',
        assetName: '扭力扳手套装（盘盈补录）',
        quantity: 1,
        after: '新建卡片；原值=3,200；状态=闲置',
        itemStatus: '待执行'
      }
    ]
  }
];
