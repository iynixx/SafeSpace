# PowerShell Maven Wrapper for SafeSpace
param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$MavenArgs
)

$ErrorActionPreference = 'Stop'
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# Ensure Windows-Root certificate trust store is used to prevent PKIX path errors
if (-not $env:MAVEN_OPTS -or $env:MAVEN_OPTS -notmatch "WINDOWS-ROOT") {
    $env:MAVEN_OPTS = "$env:MAVEN_OPTS -Djavax.net.ssl.trustStoreType=WINDOWS-ROOT"
}

$MavenVersion = "3.9.9"
$MvnHome = Join-Path $env:USERPROFILE ".m2\wrapper\dists\apache-maven-$MavenVersion"
$MvnBin = Join-Path $MvnHome "apache-maven-$MavenVersion\bin\mvn.cmd"

if (-not (Test-Path $MvnBin)) {
    Write-Host "Maven $MavenVersion not found locally. Downloading..." -ForegroundColor Cyan
    $ZipUrl = "https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/$MavenVersion/apache-maven-$MavenVersion-bin.zip"
    $ZipPath = Join-Path $env:TEMP "apache-maven-$MavenVersion-bin.zip"
    
    if (-not (Test-Path $MvnHome)) {
        New-Item -ItemType Directory -Path $MvnHome -Force | Out-Null
    }

    Invoke-WebRequest -Uri $ZipUrl -OutFile $ZipPath
    Expand-Archive -Path $ZipPath -DestinationPath $MvnHome -Force
    Remove-Item -Path $ZipPath -Force -ErrorAction SilentlyContinue
    Write-Host "Maven installed successfully to $MvnHome" -ForegroundColor Green
}

& $MvnBin @MavenArgs
exit $LASTEXITCODE
