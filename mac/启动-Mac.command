#!/bin/bash
# 产品管理 App — Mac 一键启动
# 使用方法：双击本文件（首次可能被系统拦截，右键 → 打开 即可）
# 数据保存在本机浏览器 localStorage，不联网、免登录

cd "$(dirname "$0")/../app" || exit 1

echo "=============================="
echo "  产品管理 App 启动中..."
echo "=============================="

# 1. 检查 Node.js
if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "❌ 未检测到 Node.js，请先安装：https://nodejs.org （LTS 版）"
  read -n 1 -s -r -p "按任意键退出..."
  exit 1
fi
echo "✓ Node.js $(node -v)"

# 2. 首次运行：安装依赖
if [ ! -d node_modules ]; then
  echo ""
  echo "首次运行，正在安装依赖（约 1-3 分钟）..."
  npm install || { echo "❌ 依赖安装失败"; read -n 1 -s -r -p "按任意键退出..."; exit 1; }
fi

# 3. 构建（若无构建产物或源码有更新）
if [ ! -d dist ] || [ "$(find src -newer dist -type f 2>/dev/null | head -1)" ]; then
  echo ""
  echo "正在构建..."
  npm run build || { echo "❌ 构建失败"; read -n 1 -s -r -p "按任意键退出..."; exit 1; }
fi

# 4. 启动本地服务并打开浏览器
PORT=4173
echo ""
echo "✓ 启动完成，浏览器将自动打开 http://localhost:$PORT"
echo "  关闭本窗口即停止运行（数据不会丢失）"
(sleep 2 && open "http://localhost:$PORT") &
npm run preview -- --port "$PORT" --strictPort
