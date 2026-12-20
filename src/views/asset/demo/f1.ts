// F1 三赛道演示种子出口：按赛道拆分子文件，调用方仍只从 ./f1 导入。
// 依赖：./f1-idc、./f1-mfg、./f1-itsm。被依赖：demo/index（并入 db）。
// 约束：导出名保持不变，主 agent 直接按这些名字挂载到 db。
export * from './f1-idc';
export * from './f1-mfg';
export * from './f1-itsm';
