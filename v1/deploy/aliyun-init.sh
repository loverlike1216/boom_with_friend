#!/usr/bin/env bash
# Generate configuration for a fresh Aliyun host. Never deploy or alter the firewall.
set +x
set -eu
umask 077
cd -- "$(dirname -- "$0")"
mode=${1:-}
root=${2:-}
if [[ $mode != --preview && $mode != --write ]]; then
  echo '用法 bash deploy/aliyun-init.sh --preview 你的英文主域名，确认后在服务器以 --write 运行' >&2
  exit 2
fi
if [[ ! $root =~ ^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.cn$ ]] || [[ $root == example.cn ]]; then
  echo '请提供自有的普通英文 .cn 主域名，不含 https、www、路径或空格' >&2
  exit 2
fi
public_config() {
  printf '%s\n' "GAME_HOST=play.$root" 'SMTP_HOST=smtpdm.aliyun.com' 'SMTP_PORT=465' \
    "SMTP_FROM=noreply@dm.$root" 'MAIL_DAY_LIMIT=100' 'MAIL_MONTH_LIMIT=1000'
}
if [[ $mode == --preview ]]; then
  public_config
  exit 0
fi
if [[ $EUID != 0 || ! -t 0 ]]; then
  echo '请在 Linux 云服务器的交互终端内使用 sudo bash 调用' >&2
  exit 2
fi
if [[ -e public.env || -L public.env || -e private || -L private ]]; then
  echo '已有配置或私密目录，已停止以保护原件' >&2
  exit 1
fi
public_config
read -r -s -p '在此输入阿里云发信地址专用 SMTP 密码（隐藏） ' pass
printf '\n'
read -r -s -p '再次输入 ' again
printf '\n'
if [[ -z $pass || $pass != "$again" ]]; then
  echo '输入为空或不一致，未写入' >&2
  exit 2
fi
mkdir -m 700 private
printf '%s' "$pass" > private/smtp_pass
unset pass again
printf 'noreply@dm.%s' "$root" > private/smtp_user
chown 1000:1000 private/smtp_user private/smtp_pass
chmod 400 private/smtp_user private/smtp_pass
public_config > public.env
echo '本机变量和私密文件已生成。请核对文件访问权限。尚未启动、部署或修改防火墙。'
