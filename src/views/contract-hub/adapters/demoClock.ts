/**
 * 演示数据的统一时间基准
 *
 * 依赖：无
 * 被依赖：demoContractRepository、demoEngineData
 * 约束：合同相对日期、统计口径、引擎决策必须共用同一个「今天」。
 *       各模块各自 new Date() 会在跨零点或长会话里出现"台账算逾期、引擎算未逾期"的口径漂移。
 *       真实接口接入后由服务端时间替换本常量，页面与引擎规则不变。
 */
export const DEMO_TODAY = new Date();
