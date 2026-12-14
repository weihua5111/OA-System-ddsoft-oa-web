import type { ContractVersionSection } from '../types';

/** 左右对照的一行 */
export interface DiffRow {
  left: string | null;
  right: string | null;
  leftType: 'same' | 'del' | 'empty';
  rightType: 'same' | 'add' | 'empty';
}

/**
 * 把章节拆成可比较的行：章节标题行以「## 」开头，正文按中文句读切分。
 * 切分粒度取「句」，既能定位到具体表述，又不会碎到看不出语义。
 */
export function sectionToLines(sections: ContractVersionSection[]): string[] {
  return sections.flatMap(s => [
    `## ${s.title}`,
    ...s.text
      .split(/(?<=[。；])/u)
      .map(t => t.trim())
      .filter(Boolean)
  ]);
}

/** 最长公共子序列比对，返回左右对齐后的行集合 */
export function diffLines(oldLines: string[], newLines: string[]): DiffRow[] {
  const m = oldLines.length;
  const n = newLines.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array.from({ length: n + 1 }, () => 0));

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      dp[i][j] = oldLines[i - 1] === newLines[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }

  const rows: DiffRow[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      rows.unshift({
        left: oldLines[i - 1],
        right: newLines[j - 1],
        leftType: 'same',
        rightType: 'same'
      });
      i -= 1;
      j -= 1;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      rows.unshift({ left: null, right: newLines[j - 1], leftType: 'empty', rightType: 'add' });
      j -= 1;
    } else {
      rows.unshift({ left: oldLines[i - 1], right: null, leftType: 'del', rightType: 'empty' });
      i -= 1;
    }
  }
  return rows;
}

/** 比对统计：新增 / 删除 / 未变行数 */
export function diffStats(rows: DiffRow[]): { added: number; removed: number; same: number } {
  return rows.reduce(
    (acc, r) => {
      if (r.rightType === 'add') acc.added += 1;
      else if (r.leftType === 'del') acc.removed += 1;
      else acc.same += 1;
      return acc;
    },
    { added: 0, removed: 0, same: 0 }
  );
}

/** 是否章节标题行 */
export function isSectionTitle(line: string | null): boolean {
  return line !== null && line.startsWith('## ');
}
