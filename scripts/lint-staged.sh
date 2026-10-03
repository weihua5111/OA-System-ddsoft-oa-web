#!/usr/bin/env bash
# 仅对本次提交（暂存区）中的源码做 lint，避免全项目约 12 万存量 error 阻塞新代码提交。
# 由 simple-git-hooks 的 pre-commit 调用，替代原先 `eslint .`（全量）的写法。
# 2026-09-04：全项目 eslint 存量技术债达 12 万 error（见 docs/20260904-技术栈升级进度与问题记录.md 9.2），
# 全量 `eslint .` 既不能秒级跑完也无清零可能，故改为只校验增量代码。
# 20260924-chenweihua：暂存触及 Studio 文档/源码时跑 D20.13 落点门禁。
set -euo pipefail

mapfile -t FILES < <(git diff --cached --name-only --diff-filter=d -- \
  '*.ts' '*.tsx' '*.js' '*.jsx' '*.vue' || true)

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
  BATCH=200
  for ((i = 0; i < ${#FILES[@]}; i += BATCH)); do
    pnpm exec eslint --fix "${FILES[@]:i:BATCH}" || echo "[lint-staged] 检出 lint 问题（含存量技术债），已自动修复可修复项，其余请后续逐步清理"
  done

  # 将 --fix 产生的修正重新纳入暂存区，使提交内容包含已格式化的版本。
  # 同样分批 add，规避超大参数列表。
  for ((i = 0; i < ${#FILES[@]}; i += BATCH)); do
    git add "${FILES[@]:i:BATCH}"
  done
fi

# D20.13：改 Studio 文档或 studio 源码时校验权威台账落点。失败则阻断提交。
mapfile -t STUDIO_TOUCH < <(git diff --cached --name-only --diff-filter=d -- \
  'docs/Studio/*' 'src/views/studio/*' || true)

if [ "${#STUDIO_TOUCH[@]}" -gt 0 ]; then
  echo "[lint-staged] Studio 相关变更，运行 check:studio-docs…"
  pnpm check:studio-docs
fi
