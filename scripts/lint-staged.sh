#!/usr/bin/env bash
# 仅对本次提交（暂存区）中的源码做 lint，避免全项目约 12 万存量 error 阻塞新代码提交。
# 由 simple-git-hooks 的 pre-commit 调用，替代原先 `eslint .`（全量）的写法。
# 2026-09-04：全项目 eslint 存量技术债达 12 万 error（见 docs/20260904-技术栈升级进度与问题记录.md 9.2），
# 全量 `eslint .` 既不能秒级跑完也无清零可能，故改为只校验增量代码。
# 20260924-chenweihua：暂存触及 Studio 文档/源码时跑 D20.13 落点门禁。
set -euo pipefail

# 20261110-chenweihua：Git for Windows 下从 IDE 触发提交时，钩子进程的标准输出可能是
# MSYS bash 无法写入的句柄 —— 内置 echo 会直接报 `write error: Bad file descriptor`，
# 在 set -e 下把一次正常的提交打成 exit 1（源码与 lint 结果都没问题）。
# stderr 始终可写（bash 的报错本身就是写 stderr 出来的），故把本脚本的 stdout 并入 stderr。
# 本脚本的输出全是给人看的提示，不参与任何构建产物，合并后语义不变。
exec 1>&2

# layout.blank 路由登记门禁（20261109-chenweihua）。
# layout.blank 没有顶部标签栏，菜单「打开方式」配 tab标签页 时会静默失效
# （办公管理、后台服务配置就是踩了这个坑）。这里校验：新增 blank 路由必须登记，
# 双模式名单里的页面必须用 layout.base 承载。失败即阻断提交。
node scripts/check-blank-layout.mjs

# 20261226-chenweihua：审计侧栏导航结构门禁（AUDIT_CATEGORIES 完整且唯一覆盖全部分组，icon/path 有效）。
node scripts/check-audit-nav.mjs

# 20261226-chenweihua：AI 产出门禁（规范 §6.1 / §8.2 L1）——只扫暂存区新增行，拦跳过测试/占位/调试残留/超限新文件。
pnpm check:ai-gate:cached

# 20261226-chenweihua：AI 交付证据门禁（规范 §8.5）——暂存触及 docs/ai-native/evidence/ 时校验全部任务证据包。
if git diff --cached --name-only --diff-filter=d -- 'docs/ai-native/evidence/*' | grep -q .; then
  node scripts/check-ai-delivery.mjs --all
fi

# 密钥扫描门禁（20261114-开源前独立安全审计 M6）。
# 为什么独立一道：eslint 不认密钥，人工 review 挡不住第二次「把 .env 提交上去」。
# 只扫暂存区（--staged），不做全量：存量历史问题由 B1–B3 单独清理，门禁一上来就
# 全红只会被 --no-verify 绕过；全量验收用 `pnpm check:secrets`。
# 命中即非零退出，阻断提交；不打印密钥原文，只报 文件:行号 + 规则名。
node scripts/check-secrets.mjs --staged

mapfile -t FILES < <(git diff --cached --name-only --diff-filter=d -- \
  '*.ts' '*.tsx' '*.js' '*.jsx' '*.vue' || true)

# SFC 语法门禁。必须放在 eslint --fix 之后、git add 之前：
# --fix 的 vue/attributes-order + prettier/prettier 对多行模板属性表达式的重排
# 结果本身就可能是非法模板（属性值里析出裸露的 ']'），即它是损坏的来源之一。
# 校验 --fix 的产出才能真正兜住；放在它之前查，坏内容会在提交瞬间才生成。
# 该门禁零误报、失败即阻断，与「存量 lint 债不阻断提交」的约定不冲突：
# 语法错误不是技术债，是会让 vue-tsc 提前退出、后续文件全部漏检的硬故障。
mapfile -t VUE_FILES < <(printf '%s\n' "${FILES[@]}" | grep -E '\.vue$' || true)

if [ "${#FILES[@]}" -eq 0 ]; then
  echo "[lint-staged] 暂存区无源码文件，跳过 lint。"
else
  # --fix 自动修复可修复项。剩余 error（多为历史存量技术债，非本次增量引入）
  # 不再阻断提交，符合项目约定「全量 lint 存量债不阻塞提交」；
  # 增量代码问题主要靠 --fix 自动修复 + 开发者自检保证。
  # 必须用 `pnpm exec` 解析本地 node_modules/.bin/eslint：钩子经
  # `pnpm typecheck && bash scripts/lint-staged.sh` 调用，pnpm 对 PATH 的修改
  # 不会泄漏到这个独立的 bash 子进程，直接写 `eslint` 会报 command not found。
  # 20261003-chenweihua：整体收口提交（数千文件）时单次传参超 Windows ARG_MAX
  # 导致 "Argument list too long"，改为分批执行，语义不变（仍全量 lint 暂存区源码）。
  # 20261110-chenweihua：失败分支不能再用 echo 输出提示。
  # 原因：Windows + Git Bash 下 pnpm（实际是 pnpm.CMD，经 cmd.exe 中转）子进程结束后，
  # 钩子进程的 stdout 会偶发变成无效描述符，紧接着的 echo 报
  # `write error: Bad file descriptor`；脚本开头是 set -euo pipefail，
  # 于是「一条纯提示信息」把整个提交打成 exit 1（源码没有任何问题）。
  # 这里只保留 `|| true`：lint 结论已经由 eslint 自己打到 stderr，不丢信息。
  BATCH=200
  for ((i = 0; i < ${#FILES[@]}; i += BATCH)); do
    pnpm exec eslint --fix "${FILES[@]:i:BATCH}" || true
  done

  # 将 --fix 产生的修正重新纳入暂存区，使提交内容包含已格式化的版本。
  # 同样分批 add，规避超大参数列表。
  for ((i = 0; i < ${#FILES[@]}; i += BATCH)); do
    git add "${FILES[@]:i:BATCH}"
  done

  # --fix 之后再查 SFC 语法：--fix 自己就可能把模板改坏，必须校验它的产出。
  # 同样分批，避免整体收口提交时参数超 Windows ARG_MAX。
  if [ "${#VUE_FILES[@]}" -gt 0 ]; then
    VBATCH=200
    for ((i = 0; i < ${#VUE_FILES[@]}; i += VBATCH)); do
      node scripts/check-sfc-syntax.mjs "${VUE_FILES[@]:i:VBATCH}"
    done
  fi

  # 按钮权限门禁（见 docs/20261015-按钮权限开发规范.md §6）。
  # 为什么必须单独一道：上面的 eslint 调用带 `|| echo`，lint 错误**不阻断提交**，
  # 所以「禁止权限码字面量」的规则只起编辑器提示作用，挡不住人。
  # 这道脚本对暂存区文件做同类检查并以非零退出码阻断，且额外校验命名规范与归属健全性。
  # 放在 SFC 语法校验之后：语法坏掉的模板不必再报权限问题，避免噪声掩盖真故障。
  node scripts/check-perms-sync.mjs --staged
fi

# D20.13：改 Studio 文档或 studio 源码时校验权威台账落点。失败则阻断提交。
mapfile -t STUDIO_TOUCH < <(git diff --cached --name-only --diff-filter=d -- \
  'docs/Studio/*' 'src/views/studio/*' || true)

if [ "${#STUDIO_TOUCH[@]}" -gt 0 ]; then
  echo "[lint-staged] Studio 相关变更，运行 check:studio-docs…"
  pnpm check:studio-docs
fi
