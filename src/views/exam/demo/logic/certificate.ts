// 20261115-chenweihua：证书编号/校验/颁发条件/正文渲染纯逻辑。
// 依赖：types/api/exam。被依赖：demo/store（成绩发布时颁发）、证书页、考生端。
// 约束：编号含校验位（字符码加权和 mod 36），篡改任一字符即校验失败；同成绩不重复颁发（由 store 保证）。
import type { CertTemplate, Exam, ScoreRecord } from '@/types/api/exam';

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function checkChar(payload: string): string {
  let sum = 0;
  for (let i = 0; i < payload.length; i += 1) {
    sum += payload.charCodeAt(i) * (i + 1);
  }
  return ALPHABET[sum % 36];
}

/** 编号格式：CERT-{考试码}-{4位序号}-{校验位} */
export function generateCertNo(examCode: string, seq: number): string {
  const payload = `CERT-${examCode}-${String(seq).padStart(4, '0')}`;
  return `${payload}-${checkChar(payload)}`;
}

export function validateCertNo(certNo: string): boolean {
  const match = /^CERT-([A-Z0-9]+)-(\d{4})-([0-9A-Z])$/.exec(certNo);
  if (!match) return false;
  const payload = certNo.slice(0, -2);
  return checkChar(payload) === match[3];
}

/** 颁发条件：及格 + 成绩已公布（含改判）+ 考试绑定模板 + 非违纪 */
export function shouldIssueCert(score: ScoreRecord, exam: Exam): boolean {
  return (
    score.passed &&
    !score.disqualified &&
    (score.status === 'published' || score.status === 'adjusted') &&
    Boolean(exam.certTemplateId)
  );
}

export interface CertContext {
  name: string;
  exam: string;
  score: number;
  date: string;
}

export function renderCertBody(template: CertTemplate, ctx: CertContext): string {
  return template.body
    .replaceAll('{name}', ctx.name)
    .replaceAll('{exam}', ctx.exam)
    .replaceAll('{score}', String(ctx.score))
    .replaceAll('{date}', ctx.date);
}
