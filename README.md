# 垃圾回收管理系统（Node.js + Vue）

一个小体量的前后端分离示例项目，不使用数据库，使用本地 `JSON` 文件持久化数据。

## 功能

- 住户管理：新增住户、查看住户列表
- 投放记录：按住户登记垃圾分类与重量
- 回收任务：创建任务、更新任务状态
- 统计看板：住户数、投放次数、总回收重量、分类重量、待处理任务数

## 技术栈

- 后端：Node.js + Express
- 前端：Vue 3 + Vite
- 存储：`backend/data.json`

## 启动方式

### 1) 启动后端

```bash
cd backend
npm install
npm start
```

后端地址：`http://localhost:3001`

### 2) 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端默认地址：`http://localhost:5173`

## API 概览

- `GET /api/households`
- `POST /api/households`
- `GET /api/dropoffs`
- `POST /api/dropoffs`
- `GET /api/tasks`
- `POST /api/tasks`
- `PATCH /api/tasks/:id/status`
- `GET /api/stats`
