/**
 * 20261126-chenweihua：前端上传安全守卫 —— 全系统禁止上传可执行/脚本类文件。
 *
 * <p>背景：后端统一入口 /admin/file_upload/direct 虽有危险后缀校验，但前端还存在
 * 多个直传通道（OSS 回落、分片上传、各业务 FormData 直传），必须在所有上传
 * choke point（service 层发请求前）统一拦截，做到"任何附件上传入口都传不上去"。</p>
 *
 * <p>用法：发请求前调用 {@link assertUploadableFile}（单文件）或
 * {@link assertUploadableFormData}（整个表单里的所有 File 字段），命中黑名单即
 * throw 中文错误，由各上传链路既有的失败提示（createUploadRequest / onError /
 * 页面 catch）展示给用户，本模块不重复弹提示。</p>
 */

/**
 * 可执行/脚本类扩展名黑名单（小写，不含点）。
 * 覆盖：Windows PE/安装器/控制台、各类 shell 与脚本解释器、Java/Android 包、
 * 服务端脚本（php/asp/jsp 等落到静态目录即可被解析执行）、快捷方式/注册表等。
 */
const EXECUTABLE_EXTENSIONS = new Set([
  // Windows 可执行 / 库 / 安装器 / 控制台
  'exe', 'dll', 'sys', 'drv', 'ocx', 'msi', 'msp', 'msu', 'scr', 'cpl', 'com', 'pif', 'msc',
  // Windows 脚本 / 宿主
  'bat', 'cmd', 'ps1', 'ps1xml', 'ps2', 'psc1', 'psc2', 'psm1', 'psm2',
  'vbs', 'vbe', 'js', 'jse', 'wsf', 'wsh', 'ws', 'msh', 'msh1', 'msh2', 'mshxml', 'msh1xml', 'msh2xml',
  'hta', 'scf', 'lnk', 'inf', 'reg', 'gadget', 'application', 'appref-ms', 'desktop',
  // Unix / 跨平台脚本与二进制
  'sh', 'bash', 'zsh', 'csh', 'ksh', 'tcsh', 'command', 'action', 'run', 'bin', 'elf', 'so', 'dylib',
  'py', 'pyw', 'pl', 'rb', 'lua',
  // Java / Android / macOS 包
  'jar', 'war', 'ear', 'class', 'apk', 'apks', 'xapk', 'app', 'dmg', 'pkg', 'deb', 'rpm',
  // 服务端脚本（上传到静态目录可能被解析执行）
  'php', 'php3', 'php4', 'php5', 'phtml', 'asp', 'aspx', 'asa', 'cer', 'jsp', 'jspx', 'cgi'
]);

/**
 * 判断文件名是否为可执行/脚本类文件。
 *
 * 归一化口径（防绕过）：
 * 1. 去掉路径部分（文件夹上传可能带相对路径）；
 * 2. 转小写（EXE / Exe 同样拦截）；
 * 3. 截掉 NTFS ADS 后缀（如 a.exe::$DATA）；
 * 4. 去掉 Windows 会自动忽略的尾部点与空格（如 a.exe. / a.exe␣）；
 * 5. 取最后一个扩展名（双扩展名 a.jpg.exe 按 exe 拦截）。
 */
export function isExecutableFileName(fileName: string): boolean {
  let name = String(fileName || '').split(/[\\/]/).pop() || '';
  name = name.toLowerCase().split(':')[0].replace(/[. ]+$/g, '');
  const dot = name.lastIndexOf('.');
  // 无扩展名（dot<0）或点开头隐藏文件（dot===0，如 .gitignore）不按可执行拦截
  if (dot <= 0) return false;
  return EXECUTABLE_EXTENSIONS.has(name.slice(dot + 1));
}

/** 单文件守卫：命中黑名单立即 throw，阻止后续任何上传请求发出 */
export function assertUploadableFile(file: File | { name: string }): void {
  if (isExecutableFileName(file?.name || '')) {
    throw new Error(`禁止上传可执行文件：${file.name}`);
  }
}

/** FormData 守卫：检查表单里所有 File 字段（兼容 upfile/file 等多字段提交口径） */
export function assertUploadableFormData(formData: FormData): void {
  formData.forEach(value => {
    if (value instanceof File) {
      assertUploadableFile(value);
    }
  });
}

/**
 * 组件 before-upload 钩子守卫（NUpload / ElUpload 通用）。
 *
 * <p>与 assert 系列的区别：before-upload 返回 false 时组件按自身语义移除文件、
 * 不发请求、也不走 onError 提示链路，所以这里必须自己弹一次错误提示。</p>
 *
 * 用法：
 * - ElUpload：{@code :before-upload="beforeUploadGuard"}（钩子直接收 File）
 * - NUpload：{@code :before-upload="({ file }) => beforeUploadGuard(file)"}（file 为 UploadFileInfo，含 name）
 * - 已有 before-upload 钩子的：在钩子开头加 {@code if (!beforeUploadGuard(file)) return false;}
 */
export function beforeUploadGuard(file: { name: string }): boolean {
  if (isExecutableFileName(file?.name || '')) {
    window.$message?.error(`禁止上传可执行文件：${file.name}`);
    return false;
  }
  return true;
}
