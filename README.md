# 乡味地图 (Xiangwei Map) · 本地文旅微信小程序

[简体中文](README.md) | [English](README.en.md)

一个基于**微信小程序原生框架 + 云开发**的本地文旅导览与预约小程序，附带两个可选的管理后台（原生 Node 服务端 / Vue 3 + Vite 前端）。

小程序端面向游客，提供景点导览、特色路线、预约报名、评价反馈等功能；管理端面向运营，提供内容维护、预约审核、数据统计等能力。

## 功能一览

### 游客端

| 模块                      | 说明                                       |
| ------------------------- | ------------------------------------------ |
| 首页 `pages/home`         | 轮播、推荐内容、快捷入口                   |
| 地图 `pages/map`          | 基于 `map` 组件展示本地点位                |
| 路线 `pages/routes`       | 特色游览路线列表与详情                     |
| 分类 `pages/category`     | 按类型浏览美食 / 产品 / 设施 / 壁画        |
| 详情 `pages/detail`       | 内容详情、收藏、评价                       |
| 活动 `pages/activity`     | 活动列表与报名入口                         |
| 预约 `pages/booking-form` | 提交预约单                                 |
| 我的 `pages/profile`      | 登录、我的预约 / 收藏 / 评价 / 问卷 / 反馈 |

### 管理端（小程序内）

`admin-panel`、`admin-bookings`、`admin-reviews`、`admin-feedback`、`admin-content`、`admin-accounts`、`live-manage`、`live-form`、`survey-*` 等页面，覆盖预约审核、评价与反馈处理、内容增删改查、管理员账号管理、直播配置、问卷编辑与统计。

### Web 管理后台（可选）

- `web-admin/`：Node 原生 http 服务 + 单页 HTML，作为云函数 `adminWeb` 的本地代理
- `vue-admin/`：Vue 3 + Vite 版本的管理界面，通过 Vite 中间件代理请求微信接口

## 目录结构

```
xiangwei-map/
├── app.js / app.json / app.wxss      小程序入口与全局配置
├── pages/                            小程序页面（每个页面含 .js/.json/.wxml/.wxss）
├── utils/                            公共模块
│   ├── cloud-db.js                   云数据库访问封装
│   ├── app-config.js                 AppID 与云环境 ID（唯一来源）
│   └── admin-config.js               管理员默认账号/密码集中配置
├── cloudfunctions/                   云函数
│   ├── getOpenid/                    获取用户 openid
│   ├── addBooking/                   新增预约
│   ├── addReview/                    新增评价
│   ├── submitFeedback/               提交反馈
│   ├── adminManage/                  管理端特权操作（校验管理员密码）
│   ├── adminWeb/                     Web 后台调用的 HTTP 云函数
│   ├── initContentData/              初始化内容数据
│   └── migrateActivitiesToMurals/    历史数据迁移脚本
├── assets/                           图标与图片资源
├── tools/                            本地调试与校验脚本
├── web-admin/                        Node 版管理后台
├── vue-admin/                        Vue 3 + Vite 版管理后台
├── 云开发集成方案.md                  云开发开通与部署步骤记录
└── .prettierrc.json                  代码格式化配置
```

## 快速开始

### 1. 导入项目

用微信开发者工具「导入项目」，目录选择本仓库根目录。`project.config.json` 中的 `appid` 请改成你自己的小程序 AppID。

### 2. 开通云开发

开发者工具顶部「云开发」→ 开通 → 记下环境 ID，然后替换 `app.js` 中 `wx.cloud.init({ env: '...' })` 的环境 ID。

### 3. 部署云函数

在开发者工具左侧文件树中，对 `cloudfunctions/` 下每个云函数右键 →「上传并部署：云端安装依赖」。

| 云函数                      | 用途                                    |
| --------------------------- | --------------------------------------- |
| `getOpenid`                 | 获取当前用户 openid，用于绑定预约与评价 |
| `addBooking`                | 写入预约单                              |
| `addReview`                 | 写入评价                                |
| `submitFeedback`            | 写入用户反馈                            |
| `adminManage`               | 管理员特权操作，密码校验在服务端完成    |
| `adminWeb`                  | Web 后台使用的 HTTP 触发函数            |
| `initContentData`           | 初始化演示内容数据                      |
| `migrateActivitiesToMurals` | 历史数据迁移（一次性）                  |

### 4. 创建数据库集合

云开发控制台 → 数据库，按需创建以下集合：

```
content_shops       content_products    content_facilities
content_murals      content_routes      content_banners
content_activities  bookings            reviews
feedback            surveys             survey_responses
survey_modal_dismissed
```

### 5. 运行

编译预览即可。首次使用管理功能时，用默认管理员账号登录（见下方「配置项」）。

## 配置项与环境变量

为避免把密钥写进代码库，AppSecret、后台密码等统一通过环境变量注入，未配置时回退到默认值。

| 变量             | 作用                                   | 使用位置                                                                    |
| ---------------- | -------------------------------------- | --------------------------------------------------------------------------- |
| `WX_APPID`       | 小程序 AppID                           | `web-admin/server.js`、`vue-admin/wx-proxy.js`、`tools/cloud-api-helper.js` |
| `WX_APP_SECRET`  | 小程序 AppSecret（**不要提交到仓库**） | `web-admin/server.js`、`tools/cloud-api-helper.js`、`vue-admin/wx-proxy.js` |
| `WX_ENV_ID`      | 云开发环境 ID                          | `web-admin/server.js`、`vue-admin/wx-proxy.js`、`tools/cloud-api-helper.js` |
| `ADMIN_PASSWORD` | 管理端密码，云函数中覆盖默认值         | `cloudfunctions/*`、`web-admin/server.js`                                   |
| `PORT`           | `web-admin` 监听端口，默认 8080        | `web-admin/server.js`                                                       |
| `VITE_ADMIN_PW`  | `vue-admin` 构建时注入的管理密码       | `vue-admin/src/api/cloudbase.js`                                            |

- `web-admin/config.json` 与 `vue-admin/.env.local` 已被 `.gitignore` 忽略。首次运行请复制模板：
  - `web-admin/config.example.json` → `web-admin/config.json`
  - `vue-admin/.env.example` → `vue-admin/.env.local`
- 小程序端（`pages/`）无法读取环境变量，管理员默认账号密码集中在 `utils/admin-config.js`，正式上线前请修改，并优先依赖云函数的服务端校验。

### 启动 Web 管理后台

```bash
# Node 版
cd web-admin
node server.js          # 或双击根目录 start-web-admin.bat

# Vue 版
cd vue-admin
npm install
npm run dev
```

## 代码规范

统一使用 Prettier 格式化（2 空格缩进、单引号、行宽 120、无行尾逗号）：

```bash
npm install       # 安装 prettier
npm run format    # 格式化 js / json / wxss / vue / md
npm run format:check
```

WXML 文件因模板语法特殊，不纳入自动格式化，保持手工对齐。

## 配置基线

全项目统一使用同一套身份配置，改动时按下表逐项核对：

| 配置      | 统一取值                   | 定义位置                                                              |
| --------- | -------------------------- | --------------------------------------------------------------------- |
| AppID     | `wx30f8f01092217324`       | `project.config.json`、`utils/app-config.js`、`vue-admin/wx-proxy.js` |
| 云环境 ID | `cloud1-d3gykjonf1d880e6e` | `utils/app-config.js`（小程序唯一来源）、`vue-admin/wx-proxy.js`      |

- 小程序端的 AppID / 环境 ID 集中定义在 `utils/app-config.js`，`app.js` 引用该常量，不再写死。
- `project.config.json` 的 `appid` 必须与上表一致（JSON 无法引用 JS 常量，需手工同步）。
- `cloudfunctions/adminWeb` 使用 `tcb.SYMBOL_CURRENT_ENV`，自动指向它被部署的环境，无需写死。
- 两个 Web 后台的 AppID / 环境 ID 支持环境变量覆盖（`WX_APPID`、`WX_ENV_ID`），未配置时回退到上表默认值。

## 已知事项

- `tools/validate-miniapp.js` 是早期的自检脚本，其中「routes 页必须记录已用路线」等断言与当前业务不一致，运行会失败，可按需更新或忽略。

## License

[MIT](LICENSE)
