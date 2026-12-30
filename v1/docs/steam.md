# Steam Windows x64 提交准备

SteamPipe 的 content 只含完整 Windows 运行目录。启动程序选择 BoomWithFriend.exe，工作目录为安装根，目标平台仅 Windows 64 位。APK、安装器、源代码、服务数据库、测试账号和密钥不得放入 Depot。默认依赖 Windows 11、.NET Framework 4.8 与 WebView2 Runtime，需在干净机核验运行库安装方式。

本地先运行 make-vdf.ps1 并传入 Steamworks 后台实际的 AppID 和 DepotID。默认生成 Preview 预演，未配置 SetLive。显式添加 -PrepareUpload 仅生成上传用 VDF。脚本不登录、不调用 SteamCMD、不上传。部署方另行按 Steamworks 权限执行构建和审核。上传前需完成 Steamworks 合作伙伴手续，配置启动选项、支持平台、语言、外部账号说明、隐私说明、内容调查（包括如实披露生成式 AI 辅助情况）与商店资产。不要将测试邮箱或密码写入商店素材。

本版本需要常在线的权威服务，全服 ID 唯一性依赖同一数据库。正式交付前配置自己的 HTTPS、WSS 及 SMTP。在干净工作树中运行 scripts/public-client.ps1 -Origin 并提供实际的 HTTPS 源，先检查服务再生成自动连接包。必须使用新的 content，玩家不需要填地址。向审核人员提供可用的独立测试途径。Steam 下载后由库内启动并连续实玩至少五分钟，确认审核分支与包内的 Depot 配置。未验证这些条件前不宣称已通过商店审核。

## 商店描述草案

爆弹小队是一款支持 2～8 人在线同局的回合制扫雷游戏。和好友创建房间，或带上小队一起匹配。轮到你时，打开一格，把下一步留给别人。踩雷与超时各扣一命，最后站在雷区的人获胜。

地图向四周延伸，数字和已爆雷对所有人公开，旗子只属于自己。追踪上一手留下的鲜亮区域，在奶油岛、星夜航线和经典工坊之间自由搭配。四档共用同一套地图规则，思考时间从 60 秒到 12 秒，玩家出局后节奏继续加快。

需要网络、邮箱注册的独立游戏账号和在线游戏服务。没有单机模式。支持简体中文。

## 官方核对入口

- [SteamPipe 构建及 VDF](https://partner.steamgames.com/doc/sdk/uploading)
- [提交审核及启动测试](https://partner.steamgames.com/doc/store/review_process)
- [商店图与截图](https://partner.steamgames.com/doc/store/assets/standard)
- [库图](https://partner.steamgames.com/doc/store/assets/libraryassets)
- [图标](https://partner.steamgames.com/doc/store/assets/community)
