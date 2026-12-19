# Prepare an allowlisted source ZIP for Linux App Service remote build.
$ErrorActionPreference = 'Stop'
$api = Join-Path $PSScriptRoot '../backend'
Push-Location $api
try {
    $files = @('package.json', 'package-lock.json', 'tsconfig.json', 'tsconfig.build.json')
    $files += Get-ChildItem -LiteralPath src -File -Filter '*.ts' | ForEach-Object { 'src/' + $_.Name }
    New-Item -ItemType Directory -Path dist -Force | Out-Null
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $target = Join-Path (Get-Location) 'dist/haru-api.zip'
    $stream = [IO.File]::Open($target, [IO.FileMode]::Create)
    try {
        $zip = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create)
        try {
            foreach ($file in $files) {
                $path = (Resolve-Path -LiteralPath $file).Path
                [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $path, $file) | Out-Null
            }
        } finally { $zip.Dispose() }
    } finally { $stream.Dispose() }
    Write-Output $target
} finally { Pop-Location }
