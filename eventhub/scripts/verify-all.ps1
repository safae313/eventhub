$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
& node (Join-Path $scriptRoot 'verify-all.js')
exit $LASTEXITCODE
