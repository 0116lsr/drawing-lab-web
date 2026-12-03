$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    dotnet build DrawingPractice.csproj -c Release -o package
    if ($LASTEXITCODE) { throw 'Windows application build failed.' }

    $studio = New-Item -Path package/studio -ItemType Directory -Force
    $sw = Get-Content ../sw.js -Raw
    $list = [regex]::Match($sw, '(?s)const assets\s*=\s*\[(.*?)\];')
    if (!$list.Success) { throw 'Missing offline assets in sw.js' }
    $assets = @([regex]::Matches($list.Groups[1].Value, "'([^']+)'") | ForEach-Object { $_.Groups[1].Value }) + 'sw.js'
    foreach ($name in $assets) {
        if ($name -eq './') { continue }
        $dest = Join-Path $studio.FullName $name
        New-Item (Split-Path $dest) -ItemType Directory -Force | Out-Null
        Copy-Item "../$name" $dest
    }
    & "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe" installer.iss
    if ($LASTEXITCODE) { throw 'Installer build failed.' }
} finally { Pop-Location }
