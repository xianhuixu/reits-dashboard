#!/bin/bash
# 同步站点到 Cloudflare Pages（国内访问更快的镜像）
# 用法：bash deploy_cf.sh   （在仓库根目录执行）
set -e
cd "$(dirname "$0")"
# 部署前自检：派生文件与源数据脱节时自动重建，避免把过期数据推上线
python3 scripts/rebuild_derived.py
rm -rf .cf-deploy
mkdir .cf-deploy
cp index.html app.js styles.css research-layout.css workspace.css workspace.js tender-feed.js allocation-tools.js ui-utils.js data-status.js page-agent-loader.js fonts.css _headers .cf-deploy/
cp tenders.json tenders-search.json data.json data_research.json market-series.json news.json corp_actions.json projects.json reits_snapshot.json advice.json data_panel_l1l7.json .cf-deploy/
# 懒加载入口（withScript 实际拉 .json；保留 .js 便于直链与兼容）
cp advice.js news.js corp_actions.js projects.js data_panel.js .cf-deploy/ 2>/dev/null || true
cp 6015e57c6c228145fd65bb64b909526d.txt .cf-deploy/
cp -r lib icons research geography fonts .cf-deploy/
npx wrangler pages deploy .cf-deploy --project-name=reits-dashboard --branch=main --commit-dirty=true
