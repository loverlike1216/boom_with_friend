# 爆弹小队 · 公网开通与交接

## 国内小规模测试

先阅读 [阿里云购买与开通手册](aliyun.html)。下载后用浏览器打开。按真实游戏用途确认接入与发布要求后再采购。仅开发者或授权运维人员配置服务。正式运行前确认数据备份、恢复和供应商计费提醒已启用。

使用全新 Ubuntu 常规 Docker 主机时，可用手册第 06 步生成配置代替下方第 2、3 步。单独的 server 压缩包解压到空的 server 目录即可。阿里云预设将验证码申请限制为北京时间每天 100 次、每月 1000 次，先扣额度后发送。到限时新注册无法获取新验证码，已注册玩家仍能登录。通用部署须显式设置 MAIL_DAY_LIMIT 和 MAIL_MONTH_LIMIT，留空不启用对应限制，0 关闭发码。保留持久化数据库及其计数。可在 deploy/public.env 配置 WEBSITE_ICP 填写实际网站备案号，后续按实际批准要求补充公安备案标识和应用内信息。

## 先确定三项外部资源

玩家安装完成后直接看到登录、注册。正式包只连一套 HTTPS 服务，统一邮箱、ID、房间和匹配队列。好友可点网页邀请、扫二维码，或把链接或六位码粘贴到已安装游戏的房间码框。浏览器打开链接后保留目标房间，登录后确认加入。暂未配置系统级链接唤起。原局域网安装包继续保留，无法自动变为正式包。

|提供给开发方的非敏感信息|需要在本人控制台完成|
|---|---|
|主要玩家地区、主机平台、固定游戏域名、部署范围|选定一台不休眠的 Linux 主机及持久存储。分配项目级维护权限或指定已配置的 SSH 别名。开通计费和对外部署需分别授权。|
|发信服务商、SMTP 主机、端口、已验证发件地址|启用事务邮件并按服务商提供的记录验证发信域名。把 SMTP 用户名和专用授权密钥放入服务器私密文件或托管平台密钥库。确认允许向实际玩家邮箱发送。|
|Steam AppID、Windows DepotID、支持联系地址、商店名称和发行主体展示名|本人在 Steamworks 完成协议、身份、税务、收款及应用费手续。仅分配必要的应用权限。上架需另行确认价格、地区、隐私告知、外部账号说明、内容调查、商店素材和发布日期。|

邮件和 Steam 相互独立。先通公网再做 Steam 审核。聊天、仓库和工单内不要填写账号口令、私钥、验证码、税务或银行卡资料。服务器预算与地区由项目所有者决定。未确立容量目标前，首轮可按小规模测试估算 2 核、2 GiB 内存以上，后续通过实测决定规格。单次口令计算约需 128 MiB 内存，同时计算上限为四个。

## 服务器部署路径

以下命令供取得授权的维护人员使用。公网准备包的 server 目录相当于仓库 v1 目录。部署仅需要这部分。发布包没有预装云服务，不要把源代码包交给玩家。

1. 在一台独立 Linux 主机安装 Docker Engine 和 Compose。DNS 的 A 记录指向主机，只有 IPv6 可用时才配置 AAAA。主机应允许 80 和 443 的 TCP 入站以及 SMTP 出站。示例不经过 CDN，由 Caddy 直接接收外部流量并申请 HTTPS 证书。不要把 3210 对外暴露。
2. 在 server 下复制 deploy/public.env.example 为 deploy/public.env。GAME_HOST 只填完整域名。SMTP_HOST 是发信服务器，SMTP_PORT=465 表示直连 TLS，587 表示强制 STARTTLS。SMTP_FROM 填已验证的纯发件邮箱。正式数据库使用空的 players 卷，不导入局域网账号。
3. 用密钥管理工具写入 deploy/private/smtp_user 与 deploy/private/smtp_pass，文件仅存值，末尾可有换行。将私密目录限制为管理员可访问，两个文件需允许容器内 node 用户 UID 1000 读取，避免全局可读。在 rootless 或启用用户映射环境中按实际映射配置。Compose 按文件挂载，目录不进构建上下文。不要将凭据放入 VITE 变量。
4. 从 server 目录执行以下命令。前一条仅校验，后续命令会实际创建公网服务，只能在授权后执行。

```sh
docker compose --env-file deploy/public.env -f deploy/compose.yaml config --quiet
docker compose --env-file deploy/public.env -f deploy/compose.yaml up -d --build
docker compose --env-file deploy/public.env -f deploy/compose.yaml ps
```

游戏进程只在容器网络内提供服务，入口转发由 Caddy 完成。TRUST_PROXY=1 仅适用于后端隔离、单层代理覆盖 X-Forwarded-For 的拓扑。若使用有自己 HTTPS 地址的托管平台，可免自建 Caddy，运行 server 中的 Dockerfile。需提供持久目录 /game/data、单实例、WSS、常驻进程、SMTP 出站、PUBLIC_ORIGIN、REQUIRE_PUBLIC=1、SMTP_HOST、SMTP_FROM、SMTP_PORT 以及 SMTP_USER 和 SMTP_PASS 密钥。先确认代理链，不能直接信任任意来源的转发头。托管平台的 HTTPS 游戏地址可以替代游戏域名，邮件验证按发信方另行处理。

## 外部验收与出包

维护人员在 Windows 的完整 Git 工作树中进入 v1。按 docs/build.md 安装依赖。将下面的地址占位符替换为真实 HTTPS 源，不带路径或末尾斜杠。示例地址无法通过发包检查。

```powershell
node scripts/check-public.mjs https://game.example.org
pwsh -File scripts/public-client.ps1 -Origin https://game.example.org
```

第一条检查受信任的 HTTPS、服务身份、协议版本、正式模式、邮件参数、网页入口及 WSS 登录门禁，不注册账号也不发信。/ready 表示配置已装载，不代表邮箱送达。第二条在新目录从 Git 提交打包并校验目标地址，产物放在 artifacts/public/client-时间戳 下。地址变更需要更新客户端，建议使用长期稳定的域名。测试 APK 使用独立测试签名，切换安装可能需卸载旧测试版；正式发布需稳定发布密钥。Windows 包尚未签名。

请在获得发信授权后以两名测试玩家的可收信邮箱验证。一个设备连固定宽带，另一台使用移动数据。检查新装首次启动没有服务地址输入框、收码时效、错误码拒绝、登录、好友码及链接、跨网匹配、进入棋盘、断线重连、结算与再开。额外复核不同邮箱服务商及垃圾箱投递。通过后再绑定 Steam 构建，Steam 测试分支和安装包均须使用同一正式服务。Steam 上只传 steam/content，不上传源码、密钥或完整压缩包。

## 维护与回滚

关闭入场并等待当前游戏结束再做维护。单实例重启会结束内存中的房间和会话。暂停 game 服务后备份 /game/data 的整个数据库目录，保留加密异机副本并定期复验恢复。保留已知可用的构建及同版配置，不要删除 players 卷或用旧数据覆盖新注册记录。恢复前对当前数据再次快照，单独验证副本。更换发信凭据后重新创建服务，复查 /ready 和真实送达。不要记录验证码、口令或 Socket.IO 身份载荷。

## 参考

- [Caddy 自动 HTTPS](https://caddyserver.com/docs/automatic-https) 与 [代理头处理](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)
- [Compose 密钥文件](https://docs.docker.com/compose/how-tos/use-secrets/) 和 [Nodemailer SMTP](https://nodemailer.com/smtp)
- [Steamworks 入驻](https://partner.steamgames.com/doc/gettingstarted/onboarding)、[上传](https://partner.steamgames.com/doc/sdk/uploading) 和 [审核清单](https://partner.steamgames.com/doc/store/review_process)
