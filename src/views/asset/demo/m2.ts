// M2 演示种子：采购入库单与资产组件清单（BOM）。
// 依赖：./types。被依赖：demo/index（并入 db，随 demoMode 整体恢复/清空）。
// 约束：独立成文件避免 master.ts 超过单文件行数上限；演示态写入仅存当前会话，刷新即还原。

import type { Bom, StockIn } from './types';

export const stockIns: StockIn[] = [
  {
    id: 'SI001',
    stockInNo: 'RK-20261218-0001',
    supplierName: '华南机电设备有限公司',
    purchaseOrderNo: 'PO-20261215-008',
    warehouse: '备件主库',
    location: '备件库 A-01-02',
    status: 'POSTED',
    postTime: '2026-12-18 15:20',
    totalQty: 6,
    totalAmount: 39000,
    items: [
      {
        partCode: 'SP-SMT-0112',
        partName: '真空发生器',
        spec: 'SMC ZK2-10',
        unit: '个',
        quantity: 5,
        unitPrice: 6300,
        batchNo: 'B241218-01',
        location: '备件库 A-01-02'
      },
      {
        partCode: 'SP-SMT-0118',
        partName: '密封圈套件',
        spec: 'HC-SEAL-08',
        unit: '套',
        quantity: 1,
        unitPrice: 7500,
        batchNo: 'B241218-02',
        location: '备件库 A-01-05'
      }
    ]
  },
  {
    id: 'SI002',
    stockInNo: 'RK-20261219-0002',
    supplierName: '苏州精密传动有限公司',
    purchaseOrderNo: 'PO-20261218-003',
    warehouse: '备件主库',
    location: '备件库 B-02-01',
    status: 'DRAFT',
    totalQty: 4,
    totalAmount: 5600,
    remark: '待质检后过账',
    items: [
      {
        partCode: 'SP-SMT-0125',
        partName: '供料器齿轮组件',
        spec: 'HC-FEED-G3',
        unit: '套',
        quantity: 4,
        unitPrice: 1400,
        batchNo: 'B241219-01',
        location: '备件库 B-02-01'
      }
    ]
  }
];

export const boms: Bom[] = [
  {
    id: 'BM001',
    assetId: 'A0001',
    revisionNo: 2,
    status: 'PUBLISHED',
    changeReason: '电源模块升级为冗余配置',
    effectiveDate: '2026-11-01',
    items: [
      {
        level: 0,
        partNo: 'ASSY-R750-BASE',
        partName: '服务器主机总成',
        qtyPerParent: 1,
        unit: '台',
        makeBuy: 'MAKE',
        isCritical: true,
        criticality: 'A',
        supplier: 'Dell',
        leadTimeDays: 45,
        substitute: ''
      },
      {
        level: 1,
        partNo: 'CPU-XEON-6338',
        partName: 'Intel Xeon Gold 6338 处理器',
        qtyPerParent: 2,
        unit: '颗',
        makeBuy: 'BUY',
        isCritical: true,
        criticality: 'A',
        supplier: 'Intel',
        leadTimeDays: 30,
        substitute: ''
      },
      {
        level: 1,
        partNo: 'MEM-128G-DDR5',
        partName: '内存条 128G DDR5',
        qtyPerParent: 4,
        unit: '条',
        makeBuy: 'BUY',
        isCritical: true,
        criticality: 'A',
        supplier: '长鑫存储',
        leadTimeDays: 15,
        substitute: 'MEM-64G-DDR5'
      },
      {
        level: 1,
        partNo: 'SSD-1920G-SAS',
        partName: '1.92TB SSD 硬盘',
        qtyPerParent: 4,
        unit: '块',
        makeBuy: 'BUY',
        isCritical: true,
        criticality: 'A',
        supplier: '三星电子',
        leadTimeDays: 20,
        substitute: 'SSD-960G-SAS'
      },
      {
        level: 1,
        partNo: 'PSU-RED-800',
        partName: '冗余电源模块',
        qtyPerParent: 2,
        unit: '个',
        makeBuy: 'BUY',
        isCritical: true,
        criticality: 'A',
        supplier: '华南机电设备有限公司',
        leadTimeDays: 30,
        substitute: 'PSU-RED-750'
      },
      {
        level: 1,
        partNo: 'FAN-R750-HS',
        partName: '热插拔风扇',
        qtyPerParent: 6,
        unit: '个',
        makeBuy: 'BUY',
        isCritical: false,
        criticality: 'C',
        supplier: 'Dell',
        leadTimeDays: 20,
        substitute: ''
      }
    ]
  },
  {
    id: 'BM002',
    assetId: 'A0001',
    revisionNo: 1,
    status: 'OBSOLETE',
    changeReason: '初版组件清单',
    effectiveDate: '2024-02-01',
    items: [
      {
        level: 0,
        partNo: 'ASSY-R750-BASE',
        partName: '服务器主机总成',
        qtyPerParent: 1,
        unit: '台',
        makeBuy: 'MAKE',
        isCritical: true,
        criticality: 'A',
        supplier: 'Dell',
        leadTimeDays: 45,
        substitute: ''
      }
    ]
  },
  {
    id: 'BM003',
    assetId: 'A0004',
    revisionNo: 1,
    status: 'PUBLISHED',
    changeReason: '贴片机投产初始清单',
    effectiveDate: '2022-06-01',
    items: [
      {
        level: 0,
        partNo: 'ASSY-SMT-M1',
        partName: '贴片机主机总成',
        qtyPerParent: 1,
        unit: '台',
        makeBuy: 'MAKE',
        isCritical: true,
        criticality: 'A',
        supplier: 'ASM',
        leadTimeDays: 90,
        substitute: ''
      },
      {
        level: 1,
        partNo: 'FEED-G3',
        partName: '供料器',
        qtyPerParent: 8,
        unit: '套',
        makeBuy: 'BUY',
        isCritical: false,
        criticality: 'B',
        supplier: '苏州精密传动有限公司',
        leadTimeDays: 21,
        substitute: 'FEED-G3-PRO'
      }
    ]
  }
];
