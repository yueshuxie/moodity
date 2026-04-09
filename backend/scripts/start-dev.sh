#!/bin/bash

# Emotion Music Backend 启动脚本

set -e

echo "🚀 启动 Emotion Music Backend..."

# 检查 Docker 是否运行
if ! docker ps > /dev/null 2>&1; then
    echo "⚠️  Docker 未运行，正在启动..."
    # 启动 docker-compose
    docker-compose up -d
else
    echo "✅ Docker 已运行"
fi

# 等待数据库就绪
echo "⏳ 等待数据库就绪..."
sleep 3

# 运行迁移（开发环境使用 synchronize）
echo "📦 检查数据库迁移..."

# 启动应用
echo "🚀 启动应用..."
npm run start:dev
