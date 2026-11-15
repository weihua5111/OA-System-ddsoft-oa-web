#!/usr/bin/env bash
# ============================================================
# 开源前 git 历史密钥清理（审计 P1）—— 由仓库所有者执行
#
# 【为什么必须做】演示 RSA 私钥曾随 .env 提交入库（27500e1c 才移除追踪），
# 完整私钥仍可从历史还原。开源 = 公开全部历史，密钥必须从历史中抹掉，
# 且前后端整对轮换（后端 oa-service application.yml 的 api-decrypt 同步换）。
#
# 【破坏性警示】filter-repo 重写全部提交哈希：
#   - 所有协作者必须重新 clone（旧 clone 不可再 push）
#   - 所有开放 PR 失效需重开
#   - 远端需 force-push（本脚本不代执行 push）
#
# 【用法】
#   1. pip install git-filter-repo   （或 brew install git-filter-repo）
#   2. 在干净目录执行本脚本：<repo-url> 为待开源的远端地址
#      bash deploy/purge-secret-history.sh git@github.com:llm52283/oa-pc.git
#   3. 脚本只在「镜像克隆」上操作，绝不碰你的工作仓库
#   4. 验证通过后，由所有者自行执行末尾提示的 force-push
# ============================================================
set -euo pipefail

REPO_URL="${1:?用法: bash deploy/purge-secret-history.sh <repo-url>}"
WORKDIR="$(mktemp -d)/oa-web-purge"
# 历史取证用的特征串：默认按「.env 中的私钥变量名」检索，避免在脚本里再留
# 私钥 base64 片段（会被密钥扫描器报出）。也可用环境变量覆盖为更精确的片段。
KEY_SIG="${KEY_SIG:-VITE_APP_RSA_PRIVATE_KEY}"

command -v git-filter-repo >/dev/null 2>&1 || {
  echo "缺 git-filter-repo：pip install git-filter-repo"; exit 2;
}

echo "[1/5] 镜像克隆到 $WORKDIR（不动工作仓库）"
git clone --mirror "$REPO_URL" "$WORKDIR"
cd "$WORKDIR"

echo "[2/5] 清理前取证：含密钥签名的提交与文件"
git log --all --oneline -S "$KEY_SIG" | head -20
git log --all --name-only --format= -S "$KEY_SIG" | sort -u

echo "[3/5] 从全部历史移除 .env / .env.prod（密钥唯一载体，已取证确认）"
git filter-repo --invert-paths --path .env --path .env.prod --force

echo "[4/5] 验证：历史中不再含密钥签名"
if git log --all --oneline -S "$KEY_SIG" | grep -q .; then
  echo "!! 仍有命中，检查是否有其它载体（如 docs 历史版本），勿推送"; exit 1
fi
echo "OK：历史已无该密钥材料"

echo "[5/5] 完成。后续由所有者执行："
cat <<EOF
  cd $WORKDIR
  git remote add origin $REPO_URL   # filter-repo 会移除 remote
  git push --force --mirror origin  # ⚠️ 不可逆，确认协作者已知晓
  之后：通知全部协作者重新 clone；前后端整对轮换 RSA 密钥；
  旧 clone 一律废弃（含本地分支的旧哈希会把密钥带回远端）。
EOF