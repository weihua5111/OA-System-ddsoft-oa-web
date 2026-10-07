/**
 * 真实浏览器场景基线的回归门禁（P0-1b）
 *
 * 20261007-chenweihua
 * 为什么还要单独一把尺子：单元级性能门禁（studioBudget.spec）量的是纯函数热路径，
 * 量不到「载入 / 首次交互 / 保存」这三段在真实浏览器里的样子 —— 而用户感知的恰恰是这三段。
 * tests/e2e/studio-perf-baseline.mjs 已经在量这些，但它是「人工登录、人工看数」的测量脚本，
 * 没有「这次比上次差了多少」的判据。本脚本补的就是这个判据。
 *
 * 三条设计取舍（与 P0-2 类型门禁同一套纪律）：
 *   1. **只拦劣化，不拦改善** —— 优化掉的上行字节不该把门禁打红，否则没人愿意优化
 *   2. **容差按噪声来源定，不按心情定**：时间类 30%（dev server + HMR + 并行负载 + CPU 调度，
 *      量尺自己在 §7.1 就写了「帧率会抖」）；字节与 DOM 数量 5%（同规模下的确定量）
 *   3. **拿不到数据一律 exit 2** —— 缺基线、0 条记录、档位缺失，都不代表「干净」，
 *      与类型门禁的防假干净同源（0 条 = 什么都没跑，不是零问题）
 *
 * 用法：
 *   node tests/e2e/studio-perf-baseline.mjs > perf.log    # 首次需人工登录一次
 *   node scripts/check-studio-perf-baseline.mjs perf.log   # 比对基线
 *   node scripts/check-studio-perf-baseline.mjs perf.log --write  # 写回基线
 * 退出码：0 通过 / 1 存在劣化 / 2 环境或用法问题
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';

const BASELINE_PATH = resolve(process.cwd(), 'studio-browser-baseline.json');
const PERF_LINE = /^PERF_BASELINE\s+(\{.*\})\s*$/;

/** 时间类容差：真实浏览器的帧率与任务时间在 dev 模式下同档多次能差 2~3 倍 */
const TIME_TOL = 0.3;
/** 确定量容差：同样的节点规模必然产出同样的上行字节与 DOM 规模，抖动只来自探针 */
const EXACT_TOL = 0.05;

/**
 * 三段指标。每项的口径都与量尺输出字段一一对应，改动量尺字段时必须同步这里。
 * `pick` 用于需要聚合的指标（提交窗口里逐笔写请求的字节合计）。
 */
const METRICS = [
  { group: '载入', key: 'load.counters.taskMs', label: '主线程任务', tol: TIME_TOL, better: 'lower' },
  { group: '载入', key: 'load.longTaskMs', label: '长任务合计', tol: TIME_TOL, better: 'lower' },
  { group: '载入', key: 'load.p95', label: '帧 p95', tol: TIME_TOL, better: 'lower' },
  { group: '载入', key: 'dom.total', label: 'DOM 元素总数', tol: EXACT_TOL, better: 'lower' },
  { group: '载入', key: 'dom.laidOut', label: '参与布局元素数', tol: EXACT_TOL, better: 'lower' },
  { group: '载入', key: 'renderedNodes', label: '裁剪后渲染节点', tol: EXACT_TOL, better: 'lower' },
  { group: '首次交互', key: 'nodeDrag.counters.taskMs', label: '拖拽主线程任务', tol: TIME_TOL, better: 'lower' },
  { group: '首次交互', key: 'nodeDrag.p95', label: '拖拽帧 p95', tol: TIME_TOL, better: 'lower' },
  { group: '首次交互', key: 'zoom.fps', label: '缩放帧率', tol: TIME_TOL, better: 'higher' },
  { group: '首次交互', key: 'layerTab.counters.taskMs', label: '首切图层任务', tol: TIME_TOL, better: 'lower' },
  { group: '首次交互', key: 'layerTab.longTaskMs', label: '首切图层长任务', tol: TIME_TOL, better: 'lower' },
  { group: '保存', key: 'commit.counters.taskMs', label: '提交主线程任务', tol: TIME_TOL, better: 'lower' },
  { group: '保存', key: 'commit.wallMs', label: '提交墙上时间', tol: TIME_TOL, better: 'lower' },
  {
    group: '保存',
    key: 'commit.writes[].reqBytes',
    label: '提交上行字节',
    tol: EXACT_TOL,
    better: 'lower',
    // 汇总值只说「一共传了多少」，要看「是不是又把整页 PUT 上去了」只能逐笔加。
    pick: result => (result.commit?.writes ?? []).reduce((sum, item) => sum + (item.reqBytes ?? 0), 0)
  }
];

/** 按点号路径取值；中途为空返回 undefined，不抛错（量尺某档缺相时如实标缺失） */
function pickPath(source, path) {
  return path.split('.').reduce((acc, part) => acc?.[part], source);
}

function readValue(result, metric) {
  if (typeof metric.pick === 'function') return metric.pick(result);
  return pickPath(result, metric.key);
}

/** 从量尺日志里取出每档的 PERF_BASELINE JSON，按节点规模去重（后者覆盖前者） */
function parseLog(text) {
  const buckets = new Map();
  for (const line of text.split(/\r?\n/)) {
    const hit = PERF_LINE.exec(line.trim());
    // 非基线行（量尺的过程日志、PERF_READY/PERF_DONE 标记）直接跳过
    if (hit) {
      const parsed = JSON.parse(hit[1]);
      buckets.set(String(parsed.nodes ?? '?'), parsed);
    }
  }
  return buckets;
}

/** 把一档结果压成 { '指标key': 数值 }，缺失的指标留 undefined */
function flatten(result) {
  const flat = {};
  for (const metric of METRICS) {
    const value = readValue(result, metric);
    flat[metric.key] = typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  }
  return flat;
}

function round(value, digits = 2) {
  return Math.round(value * 10 ** digits) / 10 ** digits;
}

/**
 * 判定一项是否劣化：只看「变差」的方向，改善一律放行。
 * 返回 null 表示无劣化。
 */
function judge(metric, base, now) {
  if (base === undefined || now === undefined) return null;
  if (metric.better === 'higher') {
    const floor = base * (1 - metric.tol);
    return now < floor ? { limit: round(floor), delta: round(((now - base) / base) * 100, 1) } : null;
  }
  const ceiling = base * (1 + metric.tol);
  return now > ceiling ? { limit: round(ceiling), delta: round(((now - base) / base) * 100, 1) } : null;
}

function formatNumber(value) {
  return value === undefined ? '(缺失)' : String(round(value));
}

function main() {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const logArg = args.find(item => !item.startsWith('--'));

  if (!logArg) {
    console.error('用法：node scripts/check-studio-perf-baseline.mjs <量尺日志文件|-> [--write]');
    console.error('  -  表示从 stdin 读（可接管道：node tests/e2e/studio-perf-baseline.mjs | ... -）');
    process.exit(2);
  }

  const text = logArg === '-' ? readFileSync(0, 'utf8') : readFileSync(logArg, 'utf8');
  const buckets = parseLog(text);
  if (buckets.size === 0) {
    console.error('日志里没有 PERF_BASELINE 行：量尺没跑完，或日志不是量尺输出。');
    console.error('拒绝放行 —— 0 条记录等于什么都没量，不代表没有问题。');
    process.exit(2);
  }

  const snapshot = {};
  for (const [nodes, result] of buckets) snapshot[nodes] = flatten(result);

  if (write || !existsSync(BASELINE_PATH)) {
    if (!write) {
      // 首次建立基线不算通过：必须先让人看到这轮数字，而不是静默写个基线然后把门禁变绿
      console.error(`基线文件不存在：${BASELINE_PATH}`);
      console.error('本轮实测如下，确认无误后加 --write 建立基线：');
      for (const [nodes, flat] of Object.entries(snapshot)) {
        const shown = METRICS.map(metric => `${metric.label}=${formatNumber(flat[metric.key])}`).join(' ');
        console.error(`  ${nodes} 节点：${shown}`);
      }
      process.exit(2);
    }
    const payload = {
      updatedAt: new Date().toISOString().slice(0, 10),
      source: 'tests/e2e/studio-perf-baseline.mjs',
      note: '真实浏览器三段基线。时间类容差 30%、确定量 5%，只拦劣化。',
      buckets: snapshot
    };
    writeFileSync(BASELINE_PATH, `${JSON.stringify(payload, null, 2)}\n`);
    console.log(`已写入基线 ${BASELINE_PATH}（${Object.keys(snapshot).join(' / ')} 节点档）`);
    process.exit(0);
  }

  const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
  const baseBuckets = baseline.buckets ?? {};
  const missingScales = Object.keys(baseBuckets).filter(nodes => !snapshot[nodes]);
  if (missingScales.length > 0) {
    console.error(`本轮缺少基线里已有的档位：${missingScales.join(' / ')} 节点`);
    console.error('档位缺失会让对应规模彻底失去回归保护，拒绝放行。');
    process.exit(2);
  }

  let breaches = 0;
  for (const [nodes, flat] of Object.entries(snapshot)) {
    const base = baseBuckets[nodes];
    console.log(`\n[${nodes} 节点]`);
    if (!base) {
      console.log('  基线无此档位 —— 本轮为新增档位，需 --write 补进基线');
    } else {
      for (const metric of METRICS) {
        const baseValue = base[metric.key];
        const nowValue = flat[metric.key];
        const hit = judge(metric, baseValue, nowValue);
        if (hit) {
          breaches += 1;
          const direction = metric.better === 'higher' ? '低于' : '超过';
          console.log(
            `  ❌ ${metric.group}/${metric.label}：${formatNumber(nowValue)} ${direction} 容差上限 ${hit.limit}` +
              `（基线 ${formatNumber(baseValue)}，${hit.delta > 0 ? '+' : ''}${hit.delta}%）`
          );
        } else {
          console.log(
            `  ✅ ${metric.group}/${metric.label}：${formatNumber(nowValue)}（基线 ${formatNumber(baseValue)}）`
          );
        }
      }
    }
  }

  if (breaches > 0) {
    console.error(`\n检出 ${breaches} 项劣化。`);
    console.error('确认是真实退化就去修；确认是环境噪声或预期变化（如换了协议、改了 DOM 结构）再 --write 重建基线。');
    process.exit(1);
  }
  console.log('\n真实浏览器场景基线：无劣化。');
  process.exit(0);
}

main();
