#!/usr/bin/env bash
# ينشر الكود على GitHub Pages. محتاج GH_TOKEN (personal access token) و GH_USER.
set -euo pipefail
: "${GH_TOKEN:?missing GH_TOKEN}"
: "${GH_USER:?missing GH_USER}"
REPO="${REPO:-souq-albayt}"
API="https://api.github.com"

# 1) أنشئ الريبو لو مش موجود
curl -s -o /tmp/repo.json -w '%{http_code}' -X POST "$API/user/repos" \
  -H "Authorization: Bearer $GH_TOKEN" -H "Accept: application/vnd.github+json" \
  -d "{\"name\":\"$REPO\",\"description\":\"سوق البيت — نظام إدارة سوبر ماركت (متجر أونلاين + لوحة تحكم)\",\"private\":false,\"has_issues\":true}" > /tmp/code
echo "create repo http $(cat /tmp/code)"

# 2) ادفع الكود
git remote remove origin 2>/dev/null || true
git remote add origin "https://$GH_USER:$GH_TOKEN@github.com/$GH_USER/$REPO.git"
git branch -M main
git push -u origin main --force

# 3) فعّل GitHub Pages على main / root
curl -s -X POST "$API/repos/$GH_USER/$REPO/pages" \
  -H "Authorization: Bearer $GH_TOKEN" -H "Accept: application/vnd.github+json" \
  -d '{"source":{"branch":"main","path":"/"}}' | head -c 300
echo
echo "https://$GH_USER.github.io/$REPO/"
