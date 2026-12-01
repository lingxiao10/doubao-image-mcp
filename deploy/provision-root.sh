#!/usr/bin/env bash
# 一次性（root 执行）：建 tu.xfeixie.com 站点并签 HTTPS 证书（acme.sh 自动续期），再把微信支付入口挂到 ai.xfeixie.com。
# 用法：sudo bash /home/claudeuser/projects/doubao-image/deploy/provision-root.sh
set -euo pipefail
D=tu.xfeixie.com
SRC=/home/claudeuser/projects/doubao-image/deploy/tu.nginx.conf
VHOST=/www/server/panel/vhost/nginx/$D.conf
CERT=/www/server/panel/vhost/cert/$D
NGX=/www/server/nginx/sbin/nginx
[ "$(id -u)" = 0 ] || { echo '请用 root 运行'; exit 1; }
if [ -e "$VHOST" ] && grep -q ssl_certificate "$VHOST" && [ -s "$CERT/fullchain.pem" ]; then
  echo "站点已配置过：$VHOST"
else
  mkdir -p /www/wwwroot/$D/acme "$CERT"
  sed -n '1,/^}/p' "$SRC" > "$VHOST"
  $NGX -t && $NGX -s reload
  /root/.acme.sh/acme.sh --issue -d $D -w /www/wwwroot/$D/acme --keylength ec-256 --server letsencrypt || [ $? = 2 ]
  /root/.acme.sh/acme.sh --install-cert -d $D --ecc \
    --fullchain-file "$CERT/fullchain.pem" --key-file "$CERT/privkey.pem" --reloadcmd "$NGX -s reload"
  chmod 600 "$CERT/privkey.pem"
  cp "$SRC" "$VHOST"
  $NGX -t && $NGX -s reload
fi
# 微信支付入口（先备份、语法检查失败自动回滚）
CONF=/www/server/panel/vhost/nginx/ai.xfeixie.com.conf
INC=/www/server/nginx/conf/tu-wechat-entry.conf
cp /home/claudeuser/projects/doubao-image/deploy/tu-wechat-entry.nginx.conf "$INC"
if ! grep -q 'tu-wechat-entry.conf' "$CONF"; then
  cp "$CONF" "$CONF.bak-tu-$(date +%s)"
  sed -i "s#^\(\s*\)include /www/server/nginx/conf/jiaoren-wechat-entry.conf;#&\n\1include $INC;#" "$CONF"
fi
if $NGX -t; then $NGX -s reload; else B=$(ls -t "$CONF".bak-tu-* | head -1); cp "$B" "$CONF"; $NGX -s reload; echo 'nginx -t 失败，已回滚支付入口'; exit 1; fi
grep -c 'tu-wechat-entry' "$CONF"
echo "完成：https://$D/"
