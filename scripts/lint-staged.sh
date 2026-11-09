#!/usr/bin/env bash
# 仅对本次提交（暂存区）中的源码做 lint，避免全项目约 12 万存量 error 阻塞新代码提交。
# 由 simple-git-hooks 的 pre-commit 调用，替代原先 `eslint .`（全量）的写法。
# 2026-09-04：全项目 eslint 存量技术债达 12 万 error（见 docs/20260904-技术栈升级进度与问题记录.md 9.2），
# 全量 `eslint .` 既不能秒级跑完也无清零可能，故改为只校验增量代码。
# 20260924-chenweihua：暂存触及 Studio 文档/源码时跑 D20.13 落点门禁。
set -euo pipefail

# layout.blank 路由登记门禁（20261109-chenweihua）。
# layout.blank 没有顶部标签栏，菜单「打开方式」配 tab标签页 时会静默失效
# （办公管理、后台服务配置就是踩了这个坑）。这里校验：新增 blank 路由必须登记，
# 双模式名单里的页面必须用 layout.base 承载。失败即阻断提交。
node scripts/check-blank-layout.mjs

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
  BATCH=200
  for ((i = 0; i < ${#FILES[@]}; i += BATCH)); do
    pnpm exec eslint --fix "${FILES[@]:i:BATCH}" || echo "[lint-staged] 检出 lint 问题（含存量技术债），已自动修复可修复项，其余请后续逐步清理"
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
