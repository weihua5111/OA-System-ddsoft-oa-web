// 20261115-chenweihua：证书单测（需求 EX-CERT-*，用例 CER-T01~T05）。
import { describe, expect, it } from 'vitest';
import type { CertTemplate, Exam, ScoreRecord } from '@/types/api/exam';
import { generateCertNo, renderCertBody, shouldIssueCert, validateCertNo } from '../certificate';

describe('证书编号', () => {
  it('CER-T01 格式 CERT-{考试码}-{4位序号}-{校验位}', () => {
    const no = generateCertNo('AQ2026', 7);
    expect(no).toMatch(/^CERT-AQ2026-0007-[0-9A-Z]$/);
  });

  it('CER-T02 校验位：正确通过，篡改失败', () => {
    const no = generateCertNo('AQ2026', 42);
    expect(validateCertNo(no)).toBe(true);
    const tampered = `${no.slice(0, -1)}${no.endsWith('0') ? '1' : '0'}`;
    expect(validateCertNo(tampered)).toBe(false);
    expect(validateCertNo('CERT-XX-0001-A')).toBe(false);
    expect(validateCertNo('')).toBe(false);
    expect(validateCertNo('CERT-AQ2026-0007')).toBe(false);
  });

  it('序号递增编号唯一', () => {
    const a = generateCertNo('AQ2026', 1);
    const b = generateCertNo('AQ2026', 2);
    expect(a).not.toBe(b);
    expect(validateCertNo(a)).toBe(true);
    expect(validateCertNo(b)).toBe(true);
  });
});

describe('shouldIssueCert 颁发条件', () => {
  const score = { passed: true, status: 'published', disqualified: false } as ScoreRecord;
  const exam = { certTemplateId: 't1' } as Exam;

  it('CER-T03 及格+已发布+绑定模板 → 颁发', () => {
    expect(shouldIssueCert(score, exam)).toBe(true);
  });

  it('任一条件不满足 → 不颁发', () => {
    expect(shouldIssueCert({ ...score, passed: false }, exam)).toBe(false);
    expect(shouldIssueCert({ ...score, status: 'unpublished' }, exam)).toBe(false);
    expect(shouldIssueCert({ ...score, disqualified: true }, exam)).toBe(false);
    expect(shouldIssueCert(score, { ...exam, certTemplateId: '' })).toBe(false);
  });

  it('已改判（adjusted）且及格也颁发', () => {
    expect(shouldIssueCert({ ...score, status: 'adjusted' }, exam)).toBe(true);
  });
});

describe('renderCertBody 占位符', () => {
  it('CER-T05 全部占位符替换', () => {
    const tpl: CertTemplate = {
      id: 't1',
      name: '通用模板',
      title: '培训合格证书',
      body: '兹证明 {name} 已通过《{exam}》，成绩 {score} 分，特发此证。日期：{date}',
      issuer: '安全生产委员会'
    };
    const text = renderCertBody(tpl, { name: '张三', exam: '安全生产考核', score: 88, date: '2026-11-15' });
    expect(text).toBe('兹证明 张三 已通过《安全生产考核》，成绩 88 分，特发此证。日期：2026-11-15');
  });
});
