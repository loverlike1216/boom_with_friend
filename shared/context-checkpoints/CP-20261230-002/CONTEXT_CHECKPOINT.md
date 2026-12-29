# CP-20261230-002 · 公网接入准备

v1 ACTIVE，开发分支 dev/v1。当前产品提交 04bee4e，打包演练修复 8da3e23，检查点生成前核对远端开发分支 03b4195 和 main 89b5b84。实际归档提交见包中 SOURCE_COMMIT。

本地验收 ACCEPT WITH LIMITATIONS。用户要求安装后由统一服务完成账号、邀请和匹配。旧局域网安装器与新公网代码分开保留。仅使用本地 TLS 和 SMTP 接收器验证过注册、重登及对局，未接通公网。证据见 v1/docs/public-validation.md 和 v1/artifacts/public。

恢复前先核对 Git、远端和工作区。取得可用托管环境、游戏地址、发信服务并确认上线范围后按 v1/docs/public.md 继续。禁止将演练包交给玩家，禁止提交凭据或自动部署、扣费、合并、上传。
