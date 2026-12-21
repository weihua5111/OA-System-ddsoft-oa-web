// DCIM 演示种子出口：类型与数据分文件维护，调用方统一从 ./dcim 导入。
// 依赖：./dcim-data。被依赖：demo/index（并入 db）、DCIM 各页面。
// 约束：导出名保持不变，主 agent 直接按这些名字挂载到 db。
export * from './dcim-data';
