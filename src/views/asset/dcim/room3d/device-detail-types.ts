// DCIM 设备详情抽屉展示模型：由机柜 U 位 + 设备台账拼装，不含任何实时采集值。
// 被依赖：DcimDeviceDrawer.vue、DcimSpace.vue。
export interface DeviceDetail {
  deviceId: string;
  deviceName: string;
  assetId: string;
  rackCode: string;
  uRange: string;
  status: string;
  category: string;
  model: string;
}
