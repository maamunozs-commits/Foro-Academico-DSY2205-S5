$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/cargar-entorno.ps1"
$archivoAplicacion = Join-Path (Split-Path -Parent $PSScriptRoot) 'servicio-moderacion/target/servicio-moderacion-1.0.0.jar'
& "$env:JAVA_HOME/bin/java.exe" -jar $archivoAplicacion --server.address=127.0.0.1
exit $LASTEXITCODE
