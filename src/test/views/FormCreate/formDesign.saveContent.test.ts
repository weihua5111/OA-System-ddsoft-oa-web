/**
 * 20261013-chenweihua: 保存表单内容封装 —— 两个静默陷阱的回归测试
 *
 * 🔴 本文件锁的是**改「裸 axios → 统一 request」时踩到的两个真实陷阱**，
 *    两者都不抛异常、只在特定操作序列下出问题：
 *
 *    陷阱① repeatSubmit：设计器有 900ms 防抖自动保存，而 `handleRepeatSubmit`
 *      窗口是 5s 且比对 url+data 完全相同 ⇒ 连续微调表单时，
 *      自动保存会被自己的拦截器静默吞掉，表现为「界面显示已保存、
 *      后端内容还是旧的」。单次点击保存测不出来。
 *
 *    陷阱② 数字字符串：全局 Jackson 把数字序列化成字符串，
 *      实测返回 `{version:"1"}`。若不归一，`currentVersion` 变成 `"1"`，
 *      下次 `saveAsNewVersion` 的 `(currentVersion || 0) + 1` 会算出 `"11"`，
 *      版本号直接飞掉。
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveFormContent } from '@/service/api/formDesign';

const mockPost = vi.fn();

// 🔴 必须是具名导出 `{ request }`：`formDesign/index.ts` 用的是
//    `import { request } from '@/service/request'`，不是默认导入。
//    写成 `{ default: ... }` 会让 request 为 undefined，
//    表现为「报 undefined is not a function」而不是清晰的 mock 失败。
vi.mock('@/service/request', () => ({
  request: { post: (...args: unknown[]) => mockPost(...args) }
}));

describe('saveFormContent —— 静默陷阱回归', () => {
  beforeEach(() => {
    mockPost.mockReset();
  });

  it('① 必须显式关闭 repeatSubmit（防抖自动保存会被 5s 窗口吞掉）', async () => {
    mockPost.mockResolvedValue({ version: 1 });
    await saveFormContent({ formId: 6, formVersion: 1, formContent: '{}' });

    expect(mockPost).toHaveBeenCalledTimes(1);
    const [url, data, config] = mockPost.mock.calls[0];
    expect(url).toBe('/admin/formDesign/formContentSave');
    expect(data.formId).toBe(6);
    // 🔴 拦截器读的是 config.headers.repeatSubmit，不是 config.repeatSubmit
    expect(config.headers).toEqual({ repeatSubmit: false });
    // 外层重复写一遍会触发 TS 报错（CustomAxiosRequestConfig 无该字段），
    // 且容易让人误以为生效了 —— 明确断言没写
    expect(config.repeatSubmit).toBeUndefined();
  });

  it('② 后端返回字符串版本号时归一为 number（否则版本号会算出 "11"）', async () => {
    // 直接抄 curl 实测响应
    mockPost.mockResolvedValue({ version: '1' });
    const res = await saveFormContent({ formId: 6, formVersion: 1, formContent: '{}' });

    expect(res.version).toBe(1);
    expect(typeof res.version).toBe('number');
    // 真正的算术必须成立
    expect((res.version as number) + 1).toBe(2);
    expect(typeof ((res.version as number) + 1)).toBe('number');
  });

  it('③ 兼容后端改为返回完整 R 对象的形态（不崩）', async () => {
    mockPost.mockResolvedValue({ code: 200, msg: '保存成功', data: { version: '3' } });
    const res = await saveFormContent({ formId: 6, formVersion: 3, formContent: '{}' });
    expect(res.version).toBe(3);
  });

  it('④ 后端未返回版本号时给 null，由调用方回退（不返回 NaN）', async () => {
    mockPost.mockResolvedValue({});
    const res = await saveFormContent({ formId: 6, formVersion: 1, formContent: '{}' });
    // null ≠ NaN：NaN 会让下游模板插值显示 "NaN"
    expect(res.version).toBeNull();
  });

  it('⑤ 非法版本号归一为 null 而非 NaN', async () => {
    mockPost.mockResolvedValue({ version: 'abc' });
    const res = await saveFormContent({ formId: 6, formVersion: 1, formContent: '{}' });
    expect(res.version).toBeNull();
  });

  it('⑥ 后端失败时错误向上抛出（不静默当成功）', async () => {
    mockPost.mockRejectedValue(new Error('数据正在处理，请勿重复提交'));
    await expect(saveFormContent({ formId: 6, formVersion: 1, formContent: '{}' })).rejects.toThrow(
      '数据正在处理，请勿重复提交'
    );
  });
});
