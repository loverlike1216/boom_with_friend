#requires -Version 7.0
param([string]$Caddy, [int]$Port=39443)
. "$PSScriptRoot/env.ps1"
if(!$Caddy){$Caddy="$PWD/.tools/caddy/caddy.exe"}
if(!(Test-Path $Caddy)){throw '请指定本地 Caddy 2 程序路径'}
$env:CADDY_EXE=(Resolve-Path $Caddy).Path
$run=Get-Date -Format yyyyMMdd-HHmmss
$work="$PWD/.cache/edge-$run"
New-Item -ItemType Directory -Path $work -ErrorAction Stop|Out-Null
$env:EDGE_ROOT=$work
$env:EDGE_PORT=$Port
$previous=$env:VITE_PUBLIC_ORIGIN
$previousCA=$env:NODE_EXTRA_CA_CERTS
$rsa=[Security.Cryptography.RSA]::Create(2048)
try{
 $req=[Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=game.boom.test',$rsa,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
 $names=[Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
 $names.AddDnsName('game.boom.test')
 $names.AddDnsName('localhost')
 $names.AddIpAddress([ipaddress]::Loopback)
 $req.CertificateExtensions.Add($names.Build())
 $cert=$req.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-5),[DateTimeOffset]::UtcNow.AddHours(1))
 $cert.ExportCertificatePem() | Set-Content "$work/edge.pem" -Encoding ascii
 $rsa.ExportPkcs8PrivateKeyPem() | Set-Content "$work/edge.key" -Encoding ascii
 $env:NODE_EXTRA_CA_CERTS="$work/edge.pem"
 $env:VITE_PUBLIC_ORIGIN=''
 npm run build
 $env:VITE_PUBLIC_ORIGIN="https://game.boom.test:$Port"
 & ./node_modules/.bin/vite.cmd build apps/client --outDir "$work/web"
 node tests/public.mjs
}finally{
 $env:VITE_PUBLIC_ORIGIN=$previous
 $env:NODE_EXTRA_CA_CERTS=$previousCA
 $rsa.Dispose()
 if(Test-Path "$work/edge.key"){Remove-Item -LiteralPath "$work/edge.key"}
}
