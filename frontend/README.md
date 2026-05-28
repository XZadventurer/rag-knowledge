# RAG Knowledge Frontend

一个基于 React + TypeScript 的 RAG（检索增强生成）知识库管理前端应用，提供文档上传、向量化处理、智能检索等功能。

## 功能特性

### 📚 知识库管理
- **文档上传**：支持多种格式（txt, md, json, pdf, doc, docx, jpg, jpeg, png, wav）
- **文档列表**：展示所有已上传文档，包含状态、大小、分块数等信息
- **实时状态**：自动轮询更新文档处理状态（等待中、处理中、已完成、失败）
- **文档删除**：支持删除不需要的文档
- **标签管理**：为文档添加标签，便于分类管理

### 🔍 智能检索
- **多模态检索**：支持文本、图片、音频文件检索
- **检索策略**：
  - 相似度召回（Similarity）
  - 关键词召回（Keyword）
  - 智能混合召回（Hybrid）
- **查询优化**：自动查询改写和同义词扩展
- **敏感词过滤**：自动检测和过滤敏感内容
- **结果排序**：支持按相关度或时间排序
- **反馈机制**：对检索结果进行强相关/弱相关反馈

### ⚙️ 系统设置
- **策略管理**：配置检索策略、分块大小、Top-K 等参数
- **查询拓展**：管理同义词对，支持批量导入
- **敏感词管理**：维护敏感词库，支持批量导入
- **检索历史**：查看历史检索记录和评分

### 📄 文档详情
- **分块查看**：查看文档的所有向量化分块
- **分块内容**：展示每个分块的具体内容和索引
- **分页浏览**：支持分页查看大量分块数据

## 技术栈

- **框架**: React 19 + TypeScript
- **构建工具**: Vite 8
- **路由**: React Router v7
- **UI 组件**: Ant Design 6
- **图标**: Lucide React
- **样式**: CSS Modules

## 项目结构

```
rag-knowledge-frontend/
├── src/
│   ├── pages/
│   │   └── Knowledge/
│   │       ├── Knowledge.tsx          # 知识库主页面
│   │       ├── Detail.tsx             # 文档详情页面
│   │       ├── SearchModal.tsx        # 检索弹窗
│   │       ├── SettingsModal.tsx      # 设置弹窗
│   │       ├── types.ts               # TypeScript 类型定义
│   │       ├── Knowledge.module.css   # 主页面样式
│   │       ├── Detail.module.css      # 详情页样式
│   │       └── modal.module.css       # 弹窗样式
│   ├── services/
│   │   └── api.ts                     # API 客户端
│   ├── config/
│   │   └── index.ts                   # 配置管理
│   ├── App.tsx                        # 应用入口
│   └── main.tsx                       # React 入口
├── package.json
├── vite.config.ts
└── tsconfig.json
```

## 快速开始

### 环境要求

- Node.js >= 18
- npm >= 9

### 安装依赖

```bash
npm install
```

### 配置环境变量

创建 `.env` 文件（可选，也可以在运行时通过 UI 配置）：

```env
# RAG API 配置
VITE_RAG_URL=http://your-rag-api-url
VITE_RAG_API_KEY=your-api-key

# 调试模式
VITE_DEBUG=false
```

### 启动开发服务器

```bash
npm run dev
```

应用将在 `http://localhost:5173` 启动。

### 构建生产版本

```bash
npm run build
```

构建产物将输出到 `dist/` 目录。

### 预览生产构建

```bash
npm run preview
```

## 配置说明

### 运行时配置

应用支持三种配置优先级（从高到低）：

1. **localStorage**：用户在应用内设置的配置
2. **window.__ENV__**：运行时注入的环境变量（适用于容器化部署）
3. **import.meta.env**：构建时的环境变量

### RAG API 配置

在应用首次运行时，如果未配置 RAG API，需要在设置中配置：

- **RAG URL**：RAG 服务的 API 地址
- **API Key**：访问 RAG 服务的认证密钥

配置会自动保存到 localStorage，下次访问时自动加载。

### 检索策略配置

在"设置 > 策略管理"中可以配置：

- **检索策略**：similarity（相似度）/ keyword（关键词）/ hybrid（混合）
- **分块大小**：文档切分的块大小（字符数）
- **Top-K**：返回的最大结果数
- **自动优化**：是否启用查询改写和同义词扩展

## API 接口

应用依赖以下 RAG API 端点：

### 文档管理
- `POST /rag/documents/upload` - 上传文档
- `GET /rag/documents` - 获取文档列表
- `DELETE /rag/documents/:id` - 删除文档
- `GET /rag/documents/:id/chunks` - 获取文档分块

### 检索
- `POST /rag/search/file` - 执行检索
- `POST /rag/search/feedback` - 提交检索反馈

### 配置管理
- `GET /rag/configs` - 获取配置
- `PUT /rag/configs/:key` - 更新配置

### 标签管理
- `GET /rag/labels` - 获取标签列表
- `POST /rag/labels` - 创建标签
- `DELETE /rag/labels/:id` - 删除标签

### 同义词管理
- `GET /rag/synonyms` - 获取同义词列表
- `POST /rag/synonyms` - 创建同义词对
- `PUT /rag/synonyms/:id` - 更新同义词对
- `DELETE /rag/synonyms/:id` - 删除同义词对
- `POST /rag/synonyms/upload` - 批量导入同义词

### 敏感词管理
- `GET /rag/sensitive-words` - 获取敏感词列表
- `POST /rag/sensitive-words` - 创建敏感词
- `PUT /rag/sensitive-words/:id` - 更新敏感词
- `DELETE /rag/sensitive-words/:id` - 删除敏感词
- `POST /rag/sensitive-words/upload` - 批量导入敏感词

### 检索历史
- `GET /rag/search-strategy-caches` - 获取检索历史

## 开发指南

### 代码规范

项目使用 ESLint 进行代码检查：

```bash
npm run lint
```

### 样式约定

- 使用 CSS Modules 避免样式冲突
- 采用深色主题设计（背景 #0A0A0A）
- 遵循 12px 网格系统

### 组件开发

- 使用函数式组件 + Hooks
- TypeScript 严格模式
- Props 类型必须明确定义

## 部署

### Docker 部署

创建 `Dockerfile`：

```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

创建 `nginx.conf`：

```nginx
server {
    listen 80;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://rag-api:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

构建和运行：

```bash
docker build -t rag-knowledge-frontend .
docker run -p 80:80 rag-knowledge-frontend
```

### 环境变量注入

对于容器化部署，可以在启动时注入环境变量：

```bash
docker run -p 80:80 \
  -e VITE_RAG_URL=http://rag-api:8000 \
  -e VITE_RAG_API_KEY=your-secret-key \
  rag-knowledge-frontend
```

## 常见问题

### Q: 上传文档后一直显示"处理中"？
A: 检查 RAG 后端服务是否正常运行，查看后端日志确认向量化任务是否执行。

### Q: 检索没有结果？
A: 确保文档已完成向量化处理（状态为"已完成"），并且检索策略配置正确。

### Q: 如何批量导入同义词/敏感词？
A: 在"设置"中下载 Excel 模板，填写后通过"导入"按钮上传。

### Q: 配置保存在哪里？
A: 配置保存在浏览器的 localStorage 中，清除浏览器数据会丢失配置。

## 许可证

MIT License

## 联系方式

如有问题或建议，请提交 Issue。
