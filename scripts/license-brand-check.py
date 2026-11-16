#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""DDSoft 许可与品牌基线校验。

用法：python scripts/license-brand-check.py
退出码 0 表示基线完好；非 0 表示许可文件缺失、条款被删改或品牌标识被移除。
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE_PATH = os.path.join(ROOT, "license-brand-baseline.json")
IGNORE_DIRS = {".git", "node_modules", "dist", "out", "target", "build", "coverage",
               ".vite", ".idea", ".venv", "__pycache__", "vendor_bak"}
EXTS = {".md", ".json", ".yml", ".yaml", ".xml", ".java", ".ts", ".js", ".vue", ".html", ".txt", ".py"}


def load_baseline():
    with open(BASE_PATH, encoding="utf-8") as f:
        return json.load(f)


def iter_files(prefix):
    p = os.path.join(ROOT, prefix)
    if os.path.isfile(p):
        yield p
        return
    for dirpath, dirnames, filenames in os.walk(p):
        dirnames[:] = [d for d in dirnames if d not in IGNORE_DIRS]
        for name in filenames:
            if os.path.splitext(name)[1].lower() in EXTS:
                yield os.path.join(dirpath, name)


def main():
    base = load_baseline()
    errors = []
    warns = []

    for f in base.get("required_files", []):
        p = os.path.join(ROOT, f)
        if not os.path.isfile(p):
            errors.append(f"缺少必需文件：{f}")

    for rule in base.get("patterns", []):
        need = rule.get("min", 1)
        hits = 0
        for prefix in rule.get("paths", ["."]):
            for path in iter_files(prefix):
                try:
                    with open(path, encoding="utf-8", errors="ignore") as fh:
                        hits += len(re.findall(rule["pattern"], fh.read()))
                except OSError:
                    continue
        if hits < need:
            errors.append(f"品牌/条款基线不足：{rule['pattern']}（命中 {hits}，要求 ≥{need}）")

    for rule in base.get("forbidden", []):
        for prefix in rule.get("paths", ["."]):
            for path in iter_files(prefix):
                try:
                    with open(path, encoding="utf-8", errors="ignore") as fh:
                        if re.search(rule["pattern"], fh.read()):
                            errors.append(f"出现禁止内容：{rule['pattern']} @ {os.path.relpath(path, ROOT)}")
                            break
                except OSError:
                    continue

    for w in base.get("warnings", []):
        warns.append(w)

    for w in warns:
        print(f"[WARN] {w}")
    if errors:
        for e in errors:
            print(f"[FAIL] {e}")
        sys.exit(1)
    print(f"[OK] 许可与品牌基线校验通过：{base.get('name', '')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
