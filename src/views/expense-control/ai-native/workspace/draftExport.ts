// 20261229-chenweihua：草稿块导出纯文本（工作台下载 .txt 使用，便于归档与留痕）。
export interface DraftSectionLike {
  heading: string;
  points: string[];
}

export function expandBlock(title: string, sections: DraftSectionLike[]): string {
  const lines: string[] = [title || '费控报告草稿', ''];
  for (const section of sections) {
    lines.push(section.heading);
    for (const point of section.points) lines.push(`- ${point}`);
    lines.push('');
  }
  lines.push(`导出时间：${new Date().toISOString()}`);
  return lines.join('\n');
}
