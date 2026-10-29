/**
 * 上传限制规则 —— 安全口径单测。20261028-chenweihua
 *
 * 依赖：core/specific/uploadRules.ts
 * 被依赖：无（纯测试）
 *
 * 为什么值得单独钉一份：
 *   accept 属性只是文件框的默认过滤，用户可以在对话框里切「所有文件」绕过；
 *   真正的红线是 checkUploadFiles 这第二遍校验。这类清单出错是**静默失效**
 *   （放行一个 exe 不会有任何报错），所以逐条穷举断言，不靠肉眼审代码。
 */

import { describe, expect, it } from 'vitest';
import { type UploadLimits, checkUploadFiles, fileExt, isExecutableName, uploadAcceptAttr } from './uploadRules';

/** 常用基线：50MB / 不限数量 / 不限格式。 */
const BASE: UploadLimits = { maxSizeMB: 50, maxCount: 0, already: 0, format: '' };

/** 便捷构造：只关心校验结果的场景直接拿 names。 */
function pick(names: Array<[string, number]>, limits: Partial<UploadLimits> = {}) {
  return checkUploadFiles(
    names.map(([name, size]) => ({ name, size })),
    { ...BASE, ...limits }
  );
}

describe('uploadRules · 扩展名解析', () => {
  it('取小写后缀，大小写混写一样拦', () => {
    expect(fileExt('Setup.EXE')).toBe('exe');
    expect(fileExt('a.Bz2')).toBe('bz2');
  });

  it('无后缀、点开头隐藏文件、结尾悬空的点都返回空串', () => {
    // 这三种情况若把整名当后缀，`.sh` 这类文件会莫名其妙被黑名单命中或放行。
    expect(fileExt('README')).toBe('');
    expect(fileExt('.gitignore')).toBe('');
    expect(fileExt('archive.')).toBe('');
  });

  it('多点文件名取最后一段', () => {
    expect(fileExt('backup.tar.gz')).toBe('gz');
  });

  it('可执行判定覆盖脚本与安装包，不只是 exe', () => {
    for (const name of ['run.exe', 'setup.msi', 'deploy.bat', 'hack.ps1', 'start.sh', 'app.jar', 'x.html']) {
      expect(isExecutableName(name)).toBe(name !== 'x.html');
    }
  });
});

describe('uploadRules · accept 属性', () => {
  it('不限格式时不写 accept（返回空串，让系统文件框展示全部）', () => {
    expect(uploadAcceptAttr('')).toBe('');
  });

  it('图片预设给出带点的后缀清单', () => {
    const accept = uploadAcceptAttr('image');
    expect(accept.split(',')).toContain('.png');
    expect(accept.startsWith('.')).toBe(true);
  });
});

describe('uploadRules · 文件校验', () => {
  it('全部合规时逐条接纳且顺序不变', () => {
    const r = pick([
      ['a.pdf', 10],
      ['b.docx', 20]
    ]);
    expect(r.names).toEqual(['a.pdf', 'b.docx']);
    expect(r.error).toBe('');
  });

  it('黑名单优先于格式预设：不限格式也拦可执行文件', () => {
    // 用户要求「不预设格式时为所有格式，但排除所有可执行文件格式」，
    // 这条断言就是那句话的落地——就算以后某个预设里混进了 exe 也一样拦掉。
    const r = pick([['evil.exe', 10]]);
    expect(r.names).toEqual([]);
    expect(r.error).toContain('可执行文件');
  });

  it('格式预设不匹配时拒绝，且错误里带上预设名', () => {
    const r = pick([['movie.mp4', 10]], { format: 'image' });
    expect(r.names).toEqual([]);
    expect(r.error).toContain('图片');
  });

  it('单文件超过上限时拒绝，边界值 50MB 整仍算通过', () => {
    const mb = 1024 * 1024;
    expect(pick([['big.zip', 50 * mb]]).names).toEqual(['big.zip']);
    const r = pick([['big.zip', 50 * mb + 1]], { maxSizeMB: 50 });
    expect(r.error).toContain('50MB');
  });

  it('总数上限按「已有 + 本次接纳」计，被拒的文件不占名额', () => {
    // 若把 already 算在循环外，两个坏文件会吃掉名额、把后面的好文件也误拒。
    const r = pick(
      [
        ['evil.exe', 10],
        ['x.mp4', 10],
        ['a.png', 10],
        ['b.png', 10]
      ],
      { maxCount: 2, already: 0, format: 'image' }
    );
    expect(r.names).toEqual(['a.png', 'b.png']);
  });

  /**
   * 20261029-chenweihua：预览态「点附件下载到本地」要拿回原始 File，只能靠这里带回的下标。
   * 同名文件必须各占一个下标 —— 用名字反查会把两条 a.png 都指向同一个 blob，
   * 用户删掉其中一条后，另一条下载到的就是被删的那份。
   */
  it('indexes 与 names 一一对应，且同名文件各自独立', () => {
    const r = pick(
      [
        ['evil.exe', 10],
        ['a.png', 10],
        ['a.png', 10],
        ['clip.mp4', 10]
      ],
      { format: 'image' }
    );
    expect(r.names).toEqual(['a.png', 'a.png']);
    expect(r.indexes).toEqual([1, 2]);
  });

  it('超出数量上限只拒绝超出的部分，并给出可理解的提示', () => {
    const r = pick(
      [
        ['a.png', 10],
        ['b.png', 10],
        ['c.png', 10]
      ],
      { maxCount: 2, already: 1 }
    );
    expect(r.names).toEqual(['a.png']);
    expect(r.error).toContain('最多上传 2 个');
  });

  it('只报第一条原因：上传区高度有限，长文案会把控件撑破', () => {
    const r = pick([
      ['a.exe', 10],
      ['b.exe', 10]
    ]);
    expect(r.error.includes('a.exe')).toBe(true);
    expect(r.error.includes('b.exe')).toBe(false);
  });

  it('空数组不报错（用户点了取消，不是校验失败）', () => {
    const r = pick([]);
    expect(r.names).toEqual([]);
    expect(r.error).toBe('');
  });

  it('无后缀文件在不限格式下放行', () => {
    expect(pick([['LICENSE', 10]]).names).toEqual(['LICENSE']);
  });
});
