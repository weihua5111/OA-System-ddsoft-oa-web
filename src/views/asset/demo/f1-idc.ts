// F1 三赛道演示种子出口：按赛道拆分子文件，调用方仍只从 ./f1 导入。
// 依赖：./f1-idc、./f1-mfg、./f1-itsm。被依赖：demo/index（并入 db）。
// 约束：导出名保持不变，主 agent 直接按这些名字挂载到 db。

import type { Cable, Ip, Port, Rack, RackUnit, Subnet, TopoEdge, TopoNode } from './f1-types';
/* ------------------------------ IDC 赛道 ------------------------------ */
export const racks: Rack[] = [
  {
    id: 'RK01',
    rackCode: 'A01',
    rackName: '核心机房 A 区机柜 01',
    locationId: 'LOC-IDC-A',
    uTotal: 42,
    powerLimitKw: 8,
    usedU: 28,
    status: '在线',
    remark: '核心业务主柜，双路供电'
  },
  {
    id: 'RK02',
    rackCode: 'A02',
    rackName: '核心机房 A 区机柜 02',
    locationId: 'LOC-IDC-A',
    uTotal: 42,
    powerLimitKw: 8,
    usedU: 34,
    status: '在线',
    remark: '存储与计算混合部署'
  },
  {
    id: 'RK03',
    rackCode: 'B01',
    rackName: '灾备机房 B 区机柜 01',
    locationId: 'LOC-IDC-B',
    uTotal: 48,
    powerLimitKw: 12,
    usedU: 12,
    status: '维护',
    remark: '制冷模块检修中'
  },
  {
    id: 'RK04',
    rackCode: 'B02',
    rackName: '灾备机房 B 区机柜 02',
    locationId: 'LOC-IDC-B',
    uTotal: 48,
    powerLimitKw: 12,
    usedU: 40,
    status: '在线',
    remark: '灾备业务主柜'
  }
];

export const rackUnits: RackUnit[] = [
  {
    id: 'RU01',
    rackId: 'RK01',
    uStart: 1,
    uCount: 2,
    assetId: 'SV-IDC-0001',
    deviceName: '核心交换机 SW-CORE-01',
    status: '已占用'
  },
  {
    id: 'RU02',
    rackId: 'RK01',
    uStart: 3,
    uCount: 4,
    assetId: 'SV-IDC-0002',
    deviceName: '刀片服务器 BLade-01',
    status: '已占用'
  },
  {
    id: 'RU03',
    rackId: 'RK01',
    uStart: 10,
    uCount: 2,
    assetId: 'SV-IDC-0003',
    deviceName: '边界防火墙 FW-01',
    status: '已占用'
  },
  {
    id: 'RU04',
    rackId: 'RK02',
    uStart: 1,
    uCount: 4,
    assetId: 'SV-IDC-0004',
    deviceName: '存储阵列 Storage-01',
    status: '已占用'
  },
  {
    id: 'RU05',
    rackId: 'RK03',
    uStart: 5,
    uCount: 2,
    assetId: 'SV-IDC-0005',
    deviceName: '备份服务器 Backup-01',
    status: '预留'
  }
];

export const subnets: Subnet[] = [
  {
    id: 'SN01',
    subnetCidr: '10.20.1.0/24',
    subnetName: '核心业务网段',
    gateway: '10.20.1.1',
    vlanId: 100,
    ipVersion: 'IPv4',
    status: '启用'
  },
  {
    id: 'SN02',
    subnetCidr: '10.20.2.0/24',
    subnetName: '带外管理网段',
    gateway: '10.20.2.1',
    vlanId: 200,
    ipVersion: 'IPv4',
    status: '启用'
  },
  {
    id: 'SN03',
    subnetCidr: '10.30.0.0/16',
    subnetName: '灾备业务网段',
    gateway: '10.30.0.1',
    vlanId: 300,
    ipVersion: 'IPv4',
    status: '启用'
  },
  {
    id: 'SN04',
    subnetCidr: '172.16.10.0/24',
    subnetName: '办公网段',
    gateway: '172.16.10.1',
    vlanId: 400,
    ipVersion: 'IPv4',
    status: '停用'
  }
];

export const ips: Ip[] = [
  {
    id: 'IP01',
    subnetId: 'SN01',
    ip: '10.20.1.10',
    mac: '00:1B:21:8C:01:0A',
    bindAssetId: 'SV-IDC-0001',
    bindPort: 'GE0/1',
    isPrimary: true,
    status: '已用'
  },
  {
    id: 'IP02',
    subnetId: 'SN01',
    ip: '10.20.1.11',
    mac: '00:1B:21:8C:01:0B',
    bindAssetId: 'SV-IDC-0002',
    bindPort: 'GE0/1',
    isPrimary: false,
    status: '已用'
  },
  {
    id: 'IP03',
    subnetId: 'SN01',
    ip: '10.20.1.20',
    mac: '',
    bindAssetId: '',
    bindPort: '',
    isPrimary: false,
    status: '空闲'
  },
  {
    id: 'IP04',
    subnetId: 'SN02',
    ip: '10.20.2.10',
    mac: '00:1B:21:8C:02:0A',
    bindAssetId: 'SV-IDC-0003',
    bindPort: 'MGMT',
    isPrimary: true,
    status: '已用'
  },
  {
    id: 'IP05',
    subnetId: 'SN03',
    ip: '10.30.0.8',
    mac: '',
    bindAssetId: '',
    bindPort: '',
    isPrimary: false,
    status: '预留'
  },
  {
    id: 'IP06',
    subnetId: 'SN01',
    ip: '10.20.1.11',
    mac: '',
    bindAssetId: '',
    bindPort: '',
    isPrimary: false,
    status: '冲突'
  }
];

export const ports: Port[] = [
  {
    id: 'PT01',
    assetId: 'SV-IDC-0001',
    portName: 'GE0/1',
    portType: '光口',
    speed: '10G',
    mac: '00:1B:21:8C:01:0A',
    status: '已连接'
  },
  {
    id: 'PT02',
    assetId: 'SV-IDC-0001',
    portName: 'GE0/2',
    portType: '光口',
    speed: '10G',
    mac: '00:1B:21:8C:01:0B',
    status: '已连接'
  },
  {
    id: 'PT03',
    assetId: 'SV-IDC-0002',
    portName: 'GE0/1',
    portType: '光口',
    speed: '25G',
    mac: '00:1B:21:8C:02:0A',
    status: '已连接'
  },
  {
    id: 'PT04',
    assetId: 'SV-IDC-0004',
    portName: 'GE0/3',
    portType: '电口',
    speed: '1G',
    mac: '00:1B:21:8C:04:03',
    status: '空闲'
  },
  {
    id: 'PT05',
    assetId: 'SV-IDC-0003',
    portName: 'GE0/1',
    portType: '电口',
    speed: '1G',
    mac: '00:1B:21:8C:03:01',
    status: '故障'
  }
];

export const cables: Cable[] = [
  { id: 'CB01', fromPortId: 'PT01', toPortId: 'PT03', cableType: '光纤', lengthM: 15, status: '在用' },
  { id: 'CB02', fromPortId: 'PT02', toPortId: 'PT04', cableType: '光纤', lengthM: 20, status: '在用' },
  { id: 'CB03', fromPortId: 'PT05', toPortId: 'PT01', cableType: '六类网线', lengthM: 8, status: '闲置' },
  { id: 'CB04', fromPortId: 'PT03', toPortId: 'PT02', cableType: '光纤', lengthM: 12, status: '在用' }
];

export const topoNodes: TopoNode[] = [
  { id: 'TN01', assetId: 'SV-IDC-0001', assetName: '核心交换机 SW-CORE-01', posX: 150, posY: 80, status: '在线' },
  { id: 'TN02', assetId: 'SV-IDC-0002', assetName: '刀片服务器 Blade-01', posX: 420, posY: 80, status: '在线' },
  { id: 'TN03', assetId: 'SV-IDC-0003', assetName: '边界防火墙 FW-01', posX: 690, posY: 80, status: '在线' },
  { id: 'TN04', assetId: 'SV-IDC-0004', assetName: '存储阵列 Storage-01', posX: 420, posY: 300, status: '在线' },
  { id: 'TN05', assetId: 'SV-IDC-0005', assetName: '备份服务器 Backup-01', posX: 150, posY: 300, status: '离线' },
  { id: 'TN06', assetId: 'SV-IDC-0006', assetName: '接入交换机 SW-ACC-01', posX: 690, posY: 300, status: '在线' }
];

export const topoEdges: TopoEdge[] = [
  { id: 'TE01', fromAssetId: 'SV-IDC-0001', toAssetId: 'SV-IDC-0002', edgeType: '业务', label: '10G 上联' },
  { id: 'TE02', fromAssetId: 'SV-IDC-0001', toAssetId: 'SV-IDC-0003', edgeType: '业务', label: '安全策略' },
  { id: 'TE03', fromAssetId: 'SV-IDC-0002', toAssetId: 'SV-IDC-0004', edgeType: '存储', label: 'iSCSI' },
  { id: 'TE04', fromAssetId: 'SV-IDC-0001', toAssetId: 'SV-IDC-0005', edgeType: '备份', label: '备份链路' },
  { id: 'TE05', fromAssetId: 'SV-IDC-0003', toAssetId: 'SV-IDC-0006', edgeType: '业务', label: '下联' },
  { id: 'TE06', fromAssetId: 'SV-IDC-0006', toAssetId: 'SV-IDC-0004', edgeType: '存储', label: '存储访问' }
];
