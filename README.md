# Vercel Functions Reverse Proxy

这是一个基于 **Vercel Functions** 的反向代理示例，可将所有进入站点的请求转发到你配置的上游站点（类似 Cloudflare Workers 反向代理的核心效果）。

## 功能

- 支持任意路径透传（`/:path*`）
- 支持任意查询参数透传
- 支持 GET / POST / PUT / PATCH / DELETE / HEAD 等方法
- 透传大部分请求头与响应头（自动过滤 hop-by-hop 头）
- 支持上游 `set-cookie` 返回

## 项目结构

- `api/proxy.js`：核心代理逻辑
- `vercel.json`：将所有路径重写到代理函数

## 使用方式

1. 安装 Vercel CLI（可选）并登录
2. 在 Vercel 项目环境变量中配置：

   - `PROXY_TARGET`：你的上游地址（例如 `https://example.com`）

3. 部署：

   ```bash
   vercel --prod
   ```

部署完成后，访问你自己的域名，即会被转发到 `PROXY_TARGET`。

## 本地调试

```bash
vercel dev
```

然后访问：

- `http://localhost:3000/anything?a=1`

会代理到：

- `https://<PROXY_TARGET>/anything?a=1`

## 注意事项

- WebSocket 协议升级通常需要额外处理（此示例主要面向 HTTP/HTTPS 请求）。
- 如上游站点有严格的防盗链、IP 白名单、TLS 或 WAF 限制，可能会影响代理效果。
- 建议配合你自己的鉴权策略使用，避免成为公开代理。
