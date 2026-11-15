// 20261115-chenweihua：组卷纯逻辑（固定选题解析 + 规则抽题 + 乱序 + 校验）。
// 依赖：types/api/exam。被依赖：demo/store（开考快照）、试卷页（预览/校验）。
// 约束：随机可复现（种子 RNG）；抽题不足必须抛错指明缺口，不静默少抽（规范 §2.5）。
import type {
  Paper,
  PaperSection,
  Question,
  QuestionCategory,
  QuestionType,
  RandomRule,
  SessionQuestion
} from '@/types/api/exam';
import { QUESTION_TYPE_LABEL } from '@/types/api/exam';

/** mulberry32：确定性种子随机，保证同种子同结果（PAP-T03）。
 *  种子 PRNG 的本质是 32 位整数位运算，无法用算术等价替代，故对本函数局部关闭 no-bitwise。 */
/* eslint-disable no-bitwise, operator-assignment */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* eslint-enable no-bitwise, operator-assignment */

function shuffled<T>(list: T[], rng: () => number): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function shuffleQuestions<T>(list: T[], seed: number): T[] {
  return shuffled(list, createSeededRng(seed));
}

/** 选项乱序：重排选项并重排 key（A/B/C…），答案 key 同步映射，判分仍正确（PAP-T09）。泛型保留子类型（SessionQuestion）。 */
export function shuffleOptions<T extends Question>(question: T, seed: number): T {
  if (question.options.length === 0) return question;
  const rng = createSeededRng(seed);
  const order = shuffled(question.options, rng);
  const keys = question.options.map(o => o.key);
  const remap = new Map(order.map((o, i) => [o.key, keys[i]]));
  return {
    ...question,
    options: order.map((o, i) => ({ key: keys[i], text: o.text })),
    answer: question.answer.map(a => remap.get(a) ?? a)
  };
}

/** 分类范围：自身 + 全部后代（BFS，避免在循环里建闭包） */
export function categoryWithDescendants(categories: QuestionCategory[], rootId: string): Set<string> {
  const out = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length > 0) {
    const parent = queue.shift() as string;
    for (const c of categories) {
      if (c.parentId === parent && !out.has(c.id)) {
        out.add(c.id);
        queue.push(c.id);
      }
    }
  }
  return out;
}

/** 难度分档：易 1-2 / 中 3 / 难 4-5 */
function difficultyBucket(q: Question): number {
  if (q.difficulty <= 2) return 0;
  if (q.difficulty === 3) return 1;
  return 2;
}

/** 按比例分配配额（最大余数法），保证总数恰好 = count */
function quotaOf(mix: [number, number, number], count: number): [number, number, number] {
  const total = mix[0] + mix[1] + mix[2];
  if (total <= 0) return [count, 0, 0];
  const raw = mix.map(m => (m / total) * count);
  const base = raw.map(v => Math.floor(v)) as [number, number, number];
  let rest = count - base[0] - base[1] - base[2];
  const byFrac = [0, 1, 2].sort((a, b) => (raw[b] % 1) - (raw[a] % 1));
  for (const idx of byFrac) {
    if (rest <= 0) break;
    base[idx] += 1;
    rest -= 1;
  }
  return base;
}

export interface DrawOptions {
  type: QuestionType;
  rule: RandomRule;
  rng: () => number;
  exclude: Set<string>;
}

/**
 * 按规则从题库抽题。
 * 难度档不足时从相邻档（中→易/难）补齐，仍不足才抛错；exclude 用于混合模式避开固定题。
 */
export function drawQuestions(pool: Question[], categories: QuestionCategory[], opts: DrawOptions): Question[] {
  const { type, rule, rng, exclude } = opts;
  const scope = rule.categoryId ? categoryWithDescendants(categories, rule.categoryId) : null;
  const candidates = pool.filter(
    q => q.type === type && q.status === 'approved' && !exclude.has(q.id) && (!scope || scope.has(q.categoryId))
  );
  if (candidates.length < rule.count) {
    throw new Error(
      `${QUESTION_TYPE_LABEL[type]}题库存量不足：需要 ${rule.count} 题，可用 ${candidates.length} 题，缺 ${rule.count - candidates.length} 题`
    );
  }
  const buckets: Question[][] = [[], [], []];
  candidates.forEach(q => buckets[difficultyBucket(q)].push(q));
  const quota = quotaOf(rule.difficultyMix, rule.count);
  const picked: Question[] = [];
  const taken = new Set<string>();
  const takeFrom = (bucket: number, n: number) => {
    const available = shuffled(
      buckets[bucket].filter(q => !taken.has(q.id)),
      rng
    );
    available.slice(0, n).forEach(q => {
      picked.push(q);
      taken.add(q.id);
    });
  };
  quota.forEach((n, bucket) => takeFrom(bucket, n));
  if (picked.length < rule.count) {
    [1, 0, 2].forEach(bucket => takeFrom(bucket, rule.count - picked.length));
  }
  if (picked.length < rule.count) {
    throw new Error(`${QUESTION_TYPE_LABEL[type]}题库存量不足：难度配额无法满足，缺 ${rule.count - picked.length} 题`);
  }
  return picked;
}

export interface ComposeOptions {
  categories: QuestionCategory[];
  seed: number;
}

/**
 * 解析整卷：固定段按选题顺序，随机段按规则抽题（避开已选）。
 * 返回扁平题目快照（含该卷分值 paperScore），段内顺序保持、段间按 sections 顺序。
 */
export function composePaper(sections: PaperSection[], pool: Question[], opts: ComposeOptions): SessionQuestion[] {
  const rng = createSeededRng(opts.seed);
  const byId = new Map(pool.map(q => [q.id, q]));
  const used = new Set<string>();
  const out: SessionQuestion[] = [];
  sections.forEach(sec => {
    let picked: Question[];
    if (sec.rule) {
      picked = drawQuestions(pool, opts.categories, { type: sec.questionType, rule: sec.rule, rng, exclude: used });
    } else {
      picked = sec.questionIds.map(id => byId.get(id)).filter((q): q is Question => Boolean(q));
    }
    picked.forEach(q => {
      used.add(q.id);
      out.push({ ...q, paperScore: sec.scoreEach });
    });
  });
  return out;
}

/** 保存/发布前校验：返回错误清单（空数组 = 通过） */
export function validatePaper(paper: Paper): string[] {
  const errors: string[] = [];
  const hasQuestions = paper.sections.some(s => s.questionIds.length > 0 || (s.rule && s.rule.count > 0));
  if (!hasQuestions) errors.push('试卷为空');
  if (paper.totalScore <= 0) errors.push('总分必须大于 0');
  if (paper.passScore <= 0) errors.push('及格分必须大于 0');
  if (paper.passScore > paper.totalScore) errors.push('及格分不能大于总分');
  return errors;
}
