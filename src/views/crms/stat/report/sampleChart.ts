/**
 * CRM 报表静态示例图表数据
 *
 * 20261029-chenweihua：为什么单独一个文件
 * ------------------------------------------------------------------
 * 报表域有两种页面形态：
 * ① 通用报表页（`CrmReportPage.vue`）—— 表格 + 统计条，数据由 `sampleData.ts` 生成；
 * ② 图表页（业务综合统计 / 业务增长统计 / 客户成交率 / 财务数据分析）——
 *    只有一张 ECharts 图，没有表格，列定义那套用不上。
 * 这两种形态的取数口径不一样，但「按语义给值」「确定性」两条要求一样，
 * 所以共用同一套取值规则，只是入口不同。
 *
 * 20261029-chenweihua：数值语义怎么判断
 * ------------------------------------------------------------------
 * 按系列名判断 —— 「成交金额 / 销售成本 / 销售利润」是金额，
 * 「首次成交率 / 续约率 / 流失率」是百分比，「新增客户 / 成交订单」是计数。
 * 与列语义同一套思路，不引入第二套规则。
 */
import { createRandom, hash } from '@/views/crms/stat/report/sampleData';
import type { CrmChartPoint, CrmReportChartDef } from '@/views/crms/stat/report/chartOptions';

/** 系列名含这些词 → 百分比 */
const RATE_LABEL_PATTERN = /率|占比/;

/** 系列名含这些词 → 金额 */
const MONEY_LABEL_PATTERN = /金额|成本|利润|总额|收入|支出/;

/** 金额取值上限 */
const MONEY_UPPER = 260000;

/** 百分比取值上限 */
const RATE_UPPER = 100;

/** 计数值上限 */
const COUNT_UPPER = 180;

/**
 * 按系列名给出该系列的取值。
 *
 * @param label 系列名
 * @param draw 随机数
 * @returns 数值
 */
function seriesValue(label: string, draw: number): number {
  if (RATE_LABEL_PATTERN.test(label)) return 5 + (draw % (RATE_UPPER - 5));
  if (MONEY_LABEL_PATTERN.test(label)) return 20000 + (draw % (MONEY_UPPER - 20000));
  return 5 + (draw % (COUNT_UPPER - 5));
}

/**
 * 生成图表的示例数据点。
 *
 * @param def 图表声明（给出类目轴与系列）
 * @param categories 类目标签（如 1~12 月）
 * @param seedKey 种子串（同一张图每次打开的数不变）
 * @returns 数据点
 */
export function buildSampleChartPoints(def: CrmReportChartDef, categories: string[], seedKey: string): CrmChartPoint[] {
  const random = createRandom(hash(seedKey));
  return categories.map((category, index) => {
    const values: Record<string, number> = {};
    def.series.forEach(series => {
      // 类目序号参与扰动：同一个系列在不同类目上的值不能挨着
      const draw = (random() + index * 7919) % 2147483647;
      values[series.key] = seriesValue(series.label, draw);
    });
    return { category, values };
  });
}

/** 原型的月份类目（横轴 1~12 月） */
export const SAMPLE_MONTH_CATEGORIES = [
  '1月',
  '2月',
  '3月',
  '4月',
  '5月',
  '6月',
  '7月',
  '8月',
  '9月',
  '10月',
  '11月',
  '12月'
];
