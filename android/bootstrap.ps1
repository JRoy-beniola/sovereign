$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$version = '8.13'
$base = "https://services.gradle.org/distributions/gradle-$version-bin.zip"
$root = Join-Path $env:LOCALAPPDATA 'SovereignGradle'
New-Item -ItemType Directory -Force $root | Out-Null
$zip = Join-Path $root "gradle-$version-bin.zip"
$dir = Join-Path $root "gradle-$version"
if (!(Test-Path $zip)) { Invoke-WebRequest $base -OutFile $zip }
$expected = (Invoke-RestMethod "$base.sha256").Trim()
$actual = (Get-FileHash $zip -Algorithm SHA256).Hash
if ($actual -ne $expected) { throw 'Gradle distribution checksum mismatch' }
if (!(Test-Path "$dir\bin\gradle.bat")) { Expand-Archive $zip -DestinationPath $root -Force }
if (!$env:JAVA_HOME) {
    $jbr = Join-Path $env:ProgramFiles 'Android\Android Studio\jbr'
    if (Test-Path "$jbr\bin\java.exe") { $env:JAVA_HOME = $jbr }
}
if (!$env:JAVA_HOME) { throw 'Set JAVA_HOME to a compatible JDK (17 recommended)' }
& "$dir\bin\gradle.bat" wrapper --gradle-version $version --distribution-type bin --gradle-distribution-sha256-sum $expected
if ($LASTEXITCODE -ne 0) { throw 'Gradle wrapper setup failed' }
