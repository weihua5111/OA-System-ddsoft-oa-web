#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""版权头工具（DDSoft 2.2）。

用法：
  python scripts/copyright-header.py --dry-run          # 只统计，不改文件
  python scripts/copyright-header.py --apply            # 写入（仅建议用于自有目录）
  python scripts/copyright-header.py --check --only-changed   # CI 门禁：只校验本次变更文件

设计原则：
  1. 幂等：已含 SPDX 头的文件不再处理；
  2. 不碰第三方：命中上游标记（RuoYi / xlsea / Apache / OnlyOffice / kkfileview 等）直接跳过；
  3. 不碰生成物与二进制：target、dist、out、node_modules、public/vendor 等默认排除；
  4. .vue 默认跳过：SFC 顶层注释在个别编译链下会报错，改用构建 banner 覆盖；
  5. --only-changed 依赖 git，取 HEAD 相对工作区的变更文件，避免全量回填。
"""
import argparse
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

COPYRIGHT = "Copyright (c) 2026 广东思软信息科技有限公司"
SPDX = "LicenseRef-SiRuan-Open-1.0"

LINE_STYLE = {
    ".java": "//", ".kt": "//", ".ts": "//", ".tsx": "//", ".js": "//", ".jsx": "//",
    ".mjs": "//", ".cjs": "//", ".scss": "/*", ".css": "/*", ".less": "/*",
    ".sql": "--",
}

EXCLUDE_DIRS = {
    ".git", "node_modules", "dist", "out", "target", "build", "coverage", ".vite",
    ".idea", ".venv", "__pycache__", "vendor", "kkfileview", "third_party", "third-party",
    "docs", "backup", "backups", ".ui-audit-backup", "public/vendor", "resources/static",
}
UPSTREAM_MARKERS = re.compile(
    r"(RuoYi|ruoyi|xlsea|OnlyOffice|onlyoffice|kkfileview|kkFileView|umoteam|Umodoc|"
    r"electron-vite|Apache Software Foundation|Licensed under the Apache License)",
)
SKIP_FILE_PATTERNS = re.compile(r"(\.min\.(js|css)|\.d\.ts|pnpm-lock|package-lock|yarn\.lock|\.map)$")


def header_for(ext, style):
    return [f"{style} SPDX-License-Identifier: {SPDX}", f"{style} {COPYRIGHT}"]


def has_header(text):
    head = "\n".join(text.splitlines()[:6])
    return SPDX in head or COPYRIGHT in head


def iter_targets(paths):
    for p in paths:
        full = os.path.join(ROOT, p)
        if os.path.isfile(full):
            yield full
            continue
        for dirpath, dirnames, filenames in os.walk(full):
            dirnames[:] = [d for d in dirnames if d not in EXCLUDE_DIRS]
            for name in filenames:
                if SKIP_FILE_PATTERNS.search(name):
                    continue
                ext = os.path.splitext(name)[1].lower()
                if ext in LINE_STYLE:
                    yield os.path.join(dirpath, name)


def insert_header(path):
    ext = os.path.splitext(path)[1].lower()
    style = LINE_STYLE[ext]
    with open(path, "r", encoding="utf-8", newline="") as f:
        text = f.read()
    crlf = "\r\n" in text
    text = text.replace("\r\n", "\n")
    if has_header(text):
        return "skip:已含头"
    head_sample = "\n".join(text.splitlines()[:20])
    if UPSTREAM_MARKERS.search(head_sample):
        return "skip:上游文件"
    lines = header_for(ext, style)
    body = text.split("\n")
    idx = 0
    if body and body[0].startswith("#!"):
        idx = 1
    if ext == ".java":
        # 版权头放在 package / import 之前；若首行已有注释块也放在最前
        idx = 0
    new = lines + [""] + body[idx:]
    out = "\n".join(new).replace("\n", "\r\n") if crlf else "\n".join(new)
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(out)
    return "written"


def check(path):
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        return has_header("\n".join(f.readlines()[:6]))


def changed_files():
    try:
        out = subprocess.run(["git", "diff", "--name-only", "--diff-filter=ACMR", "HEAD"],
                             cwd=ROOT, capture_output=True, text=True, check=True).stdout
    except subprocess.CalledProcessError:
        return []
    return [line.strip() for line in out.splitlines() if line.strip()]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--only-changed", action="store_true")
    ap.add_argument("--paths", nargs="*", default=["."])
    args = ap.parse_args()

    paths = args.paths
    if args.only_changed:
        paths = [f for f in changed_files() if os.path.splitext(f)[1].lower() in LINE_STYLE] or ["."]
        if not paths:
            print("[OK] 本次变更无需要校验的代码文件")
            return 0

    files = list(iter_targets(paths))
    if args.check:
        missing = [f for f in files if not check(f)]
        for f in missing:
            print(f"[MISSING] {os.path.relpath(f, ROOT)}")
        if missing:
            print(f"[FAIL] {len(missing)} 个变更文件缺少版权头（LicenseRef-SiRuan-Open-1.0）")
            return 1
        print(f"[OK] {len(files)} 个文件均含版权头")
        return 0

    stats = {"written": 0, "skip": 0}
    for f in files:
        rel = os.path.relpath(f, ROOT)
        if args.apply:
            r = insert_header(f)
            if r == "written":
                stats["written"] += 1
        else:
            with open(f, "r", encoding="utf-8", errors="ignore") as fh:
                head = "\n".join(fh.readlines()[:20])
            if SPDX in "\n".join(head.splitlines()[:6]) or COPYRIGHT in "\n".join(head.splitlines()[:6]):
                stats["skip"] += 1
            elif UPSTREAM_MARKERS.search(head):
                stats["skip"] += 1
            else:
                stats["written"] += 1
    if args.apply:
        print(f"[OK] 写入 {stats['written']} 个文件（跳过 {stats['skip']}）")
    else:
        print(f"[DRY-RUN] 可写入 {stats['written']} 个文件（跳过 {stats['skip']} 个：已含头或上游文件）")
        print("提示：仅建议对自有核心目录执行 --apply；前端 .vue 交由构建 banner 覆盖。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
