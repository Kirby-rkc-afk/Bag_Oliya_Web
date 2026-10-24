<#
.SYNOPSIS
Builds a source-only BAG'Oliya handoff ZIP without runtime/private data.
.DESCRIPTION
Run from any directory with PowerShell 5.1 or later. -DryRun reads the source
allowlist and returns a hashed manifest without creating directories or files.
Normal execution creates unique staging, ZIP and manifest paths under this
repository's artifacts directory. It leaves staging in place and never deletes,
moves, resets a database, installs dependencies or starts an application.
The host must permit running local PowerShell scripts; this helper does not
change execution policy or enable a permission bypass.
.EXAMPLE
powershell -NoProfile -File scripts/package-project.ps1 -DryRun
.EXAMPLE
powershell -NoProfile -File scripts/package-project.ps1
#>
[CmdletBinding()]
param([switch]$DryRun)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\', '/')
$artifactRoot = [IO.Path]::GetFullPath((Join-Path $projectRoot 'artifacts'))

function Assert-ContainedPath {
    param([string]$Candidate, [string]$Boundary, [switch]$AllowBoundary)
    $fullCandidate = [IO.Path]::GetFullPath($Candidate)
    $fullBoundary = [IO.Path]::GetFullPath($Boundary).TrimEnd('\', '/')
    $prefix = $fullBoundary + [IO.Path]::DirectorySeparatorChar
    $isBoundary = $fullCandidate.Equals($fullBoundary, [StringComparison]::OrdinalIgnoreCase)
    if ((-not ($AllowBoundary -and $isBoundary)) -and
        (-not $fullCandidate.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase))) {
        throw "Path is outside the permitted directory: $fullCandidate"
    }
}

function Assert-NoReparsePoint {
    param([string]$Path)
    if (Test-Path -LiteralPath $Path) {
        $pathItem = Get-Item -LiteralPath $Path -Force
        if (($pathItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
            throw "Packaging refuses symbolic links/junctions: $Path"
        }
    }
}

function Assert-SafeArtifactTarget {
    param([string]$Path, [switch]$AllowArtifactRoot)
    Assert-ContainedPath -Candidate $Path -Boundary $artifactRoot -AllowBoundary:$AllowArtifactRoot
    # Reject an existing reparse point at every ancestor between target and repo.
    $ancestorPath = [IO.Path]::GetFullPath($Path)
    while (-not $ancestorPath.Equals($projectRoot, [StringComparison]::OrdinalIgnoreCase)) {
        Assert-ContainedPath -Candidate $ancestorPath -Boundary $projectRoot
        Assert-NoReparsePoint -Path $ancestorPath
        $ancestorPath = [IO.Path]::GetDirectoryName($ancestorPath)
    }
    Assert-NoReparsePoint -Path $projectRoot
}

$canonicalPages = @(
    'index.php', 'catalog.php', 'product.php', 'makers.php', 'maker.php',
    'our-story.php', 'login.php', 'register.php', 'access-denied.php',
    'ui-preview.php', 'account.php', 'delivery.php', 'settings.php',
    'wishlist.php', 'orders.php', 'seller-application.php', 'cart.php',
    'checkout.php', 'confirmation.php', 'seller.php', 'admin.php'
)
$rootFiles = $canonicalPages + @(
    'legacy.php', 'router.php', '.htaccess', 'README.md',
    'package.json', 'playwright.config.js', '.gitignore'
)
$sourceDirectories = @('api', 'assets', 'includes', 'database', 'docs', 'scripts', 'tests')
$specialFiles = @('config/example.php', 'storage/.htaccess')
$allowedRootFiles = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
foreach ($rootFile in $rootFiles) { [void]$allowedRootFiles.Add($rootFile) }
if (Test-Path -LiteralPath (Join-Path $projectRoot 'package-lock.json') -PathType Leaf) {
    [void]$allowedRootFiles.Add('package-lock.json')
}
$excludedSegments = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
foreach ($excludedSegment in @(
    '.git', '.agents', '.codex', '.worktrees', '.superpowers', '.aws', '.gemini',
    '.vscode', '.idea', '.auth', 'browser-profiles', 'node_modules', 'artifacts', 'test-results',
    'playwright-report', 'coverage', 'sessions', 'sessions-testing',
    'uploads', 'proofs', 'private-proofs', 'privateproof', '__pycache__'
)) { [void]$excludedSegments.Add($excludedSegment) }

function Test-PackageExclusion {
    param([string]$RelativePath)
    $segments = $RelativePath.Replace('\', '/').Split('/')
    foreach ($segment in $segments) {
        if ($excludedSegments.Contains($segment)) { return $true }
    }
    $fileName = $segments[-1]
    if ($fileName -ieq 'local.php' -or $fileName -like '.env*' -or
        $fileName -in @('auth-state.json', 'storage-state.json') -or
        $fileName -match '(?i)\.(log|zip|har|bak|tmp|pyc|sqlite|sqlite3|db|pem|key)$' -or
        $fileName -match '(?i)^(?:id_rsa|id_ed25519)(?:\.|$)' -or
        ($fileName -match '(?i)\.(sql|sql\.gz)$' -and $RelativePath -ine 'database/schema.sql')) {
        return $true
    }
    return $false
}

function Assert-AllowlistedRelativePath {
    param([string]$RelativePath)
    if ([string]::IsNullOrWhiteSpace($RelativePath) -or
        $RelativePath.Contains('\') -or $RelativePath.StartsWith('/') -or
        $RelativePath.Contains(':') -or $RelativePath.Split('/') -contains '..' -or
        $RelativePath.Split('/') -contains '.' -or (Test-PackageExclusion $RelativePath)) {
        throw "Excluded or unsafe package entry: $RelativePath"
    }
    if ($allowedRootFiles.Contains($RelativePath) -or $specialFiles -contains $RelativePath) { return }
    $relativeSegments = $RelativePath.Split('/')
    if ($relativeSegments.Length -gt 1 -and $sourceDirectories -contains $relativeSegments[0]) { return }
    throw "Entry is outside the source allowlist: $RelativePath"
}

function Get-RelativeSourcePath {
    param([string]$Path)
    Assert-ContainedPath -Candidate $Path -Boundary $projectRoot
    return [IO.Path]::GetFullPath($Path).Substring($projectRoot.Length + 1).Replace('\', '/')
}

$sourceFiles = [Collections.Generic.Dictionary[string, string]]::new([StringComparer]::OrdinalIgnoreCase)
function Add-SourceFile {
    param([string]$Path)
    $relativePath = Get-RelativeSourcePath $Path
    Assert-AllowlistedRelativePath $relativePath
    Assert-NoReparsePoint $Path
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { throw "Required source file is missing: $relativePath" }
    if ($sourceFiles.ContainsKey($relativePath)) { throw "Duplicate source entry: $relativePath" }
    $sourceFiles.Add($relativePath, [IO.Path]::GetFullPath($Path))
}

Assert-NoReparsePoint $projectRoot
Assert-ContainedPath -Candidate $artifactRoot -Boundary $projectRoot
$registryPath = Join-Path $projectRoot 'includes/pages.php'
Assert-NoReparsePoint (Split-Path -Parent $registryPath)
Assert-NoReparsePoint $registryPath
$pageRegistryText = Get-Content -LiteralPath $registryPath -Raw
$registryMatches = [regex]::Matches($pageRegistryText, "'([a-z-]+\.php)'\s*=>")
$registeredPages = @($registryMatches | ForEach-Object { $_.Groups[1].Value })
if ($registeredPages.Count -ne 21 -or
    @(Compare-Object -ReferenceObject $canonicalPages -DifferenceObject $registeredPages).Count -ne 0) {
    throw 'The canonical PHP page registry changed. Review the explicit package page allowlist before packaging.'
}
foreach ($rootFile in $allowedRootFiles) { Add-SourceFile (Join-Path $projectRoot $rootFile) }
foreach ($specialFile in $specialFiles) {
    Assert-NoReparsePoint (Split-Path -Parent (Join-Path $projectRoot $specialFile))
    Add-SourceFile (Join-Path $projectRoot $specialFile)
}

# Walk each allowed directory ourselves so links are rejected before traversal.
foreach ($sourceDirectory in $sourceDirectories) {
    $directoryPath = Join-Path $projectRoot $sourceDirectory
    if (-not (Test-Path -LiteralPath $directoryPath -PathType Container)) {
        throw "Required source directory is missing: $sourceDirectory"
    }
    Assert-NoReparsePoint $directoryPath
    $pendingDirectories = [Collections.Generic.Queue[string]]::new()
    $pendingDirectories.Enqueue($directoryPath)
    while ($pendingDirectories.Count -gt 0) {
        $currentDirectory = $pendingDirectories.Dequeue()
        foreach ($child in Get-ChildItem -LiteralPath $currentDirectory -Force) {
            $childRelative = Get-RelativeSourcePath $child.FullName
            if (Test-PackageExclusion $childRelative) { continue }
            Assert-NoReparsePoint $child.FullName
            if ($child.PSIsContainer) { $pendingDirectories.Enqueue($child.FullName) }
            else { Add-SourceFile $child.FullName }
        }
    }
}

$manifestEntries = @(
    foreach ($relativePath in ($sourceFiles.Keys | Sort-Object)) {
        $sourceItem = Get-Item -LiteralPath $sourceFiles[$relativePath]
        [pscustomobject]@{
            path = $relativePath
            bytes = $sourceItem.Length
            sha256 = (Get-FileHash -LiteralPath $sourceItem.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
        }
    }
)
$totalBytes = ($manifestEntries | Measure-Object -Property bytes -Sum).Sum
$manifest = [ordered]@{
    format = 'bagoliya-source-package-v1'
    createdUtc = [DateTime]::UtcNow.ToString('o')
    canonicalPhpPages = $canonicalPages.Count
    fileCount = $manifestEntries.Count
    totalBytes = $totalBytes
    databaseContents = 'Bundled schema and illustrative seed only; no runtime database export.'
    entries = $manifestEntries
}

if ($DryRun) {
    [pscustomobject]@{ mode = 'DryRun'; writesPerformed = $false; manifest = $manifest } |
        ConvertTo-Json -Depth 7
    return
}

$packageId = 'bagoliya-source-' + [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss') + '-' + [Guid]::NewGuid().ToString('N')
$stagingPath = Join-Path $artifactRoot $packageId
$archivePath = Join-Path $artifactRoot ($packageId + '.zip')
$manifestPath = Join-Path $artifactRoot ($packageId + '.manifest.json')
Assert-SafeArtifactTarget -Path $artifactRoot -AllowArtifactRoot
Assert-SafeArtifactTarget $stagingPath
Assert-SafeArtifactTarget $archivePath
Assert-SafeArtifactTarget $manifestPath
if ((Test-Path -LiteralPath $stagingPath) -or (Test-Path -LiteralPath $archivePath) -or
    (Test-Path -LiteralPath $manifestPath)) { throw 'Unique output path unexpectedly already exists.' }

[void][IO.Directory]::CreateDirectory($artifactRoot)
[void][IO.Directory]::CreateDirectory($stagingPath)
foreach ($entry in $manifestEntries) {
    $stagedFile = Join-Path $stagingPath $entry.path.Replace('/', [IO.Path]::DirectorySeparatorChar)
    Assert-SafeArtifactTarget $stagedFile
    $stagedParent = Split-Path -Parent $stagedFile
    Assert-SafeArtifactTarget $stagedParent
    [void][IO.Directory]::CreateDirectory($stagedParent)
    Copy-Item -LiteralPath $sourceFiles[$entry.path] -Destination $stagedFile -ErrorAction Stop
    if ((Get-FileHash -LiteralPath $stagedFile -Algorithm SHA256).Hash.ToLowerInvariant() -ne $entry.sha256) {
        throw "Source changed during staging: $($entry.path). Staging is retained; rerun after edits stop."
    }
}

# .NET ZIP APIs include dotfiles such as .htaccess, unlike Compress-Archive.
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
Assert-SafeArtifactTarget $archivePath
$zipOutput = [IO.File]::Open($archivePath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
try {
    $zip = [IO.Compression.ZipArchive]::new($zipOutput, [IO.Compression.ZipArchiveMode]::Create, $true)
    try {
        foreach ($entry in $manifestEntries) {
            Assert-AllowlistedRelativePath $entry.path
            $stagedFile = Join-Path $stagingPath $entry.path.Replace('/', [IO.Path]::DirectorySeparatorChar)
            Assert-SafeArtifactTarget $stagedFile
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $zip, $stagedFile, $entry.path, [IO.Compression.CompressionLevel]::Optimal)
        }
    } finally { $zip.Dispose() }
} finally { $zipOutput.Dispose() }

$expectedEntries = [Collections.Generic.Dictionary[string, object]]::new([StringComparer]::OrdinalIgnoreCase)
foreach ($entry in $manifestEntries) { $expectedEntries.Add($entry.path, $entry) }
$seenEntries = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
$verificationZip = [IO.Compression.ZipFile]::OpenRead($archivePath)
try {
    if ($verificationZip.Entries.Count -ne $manifestEntries.Count) { throw 'ZIP entry count differs from the source manifest.' }
    foreach ($zipEntry in $verificationZip.Entries) {
        Assert-AllowlistedRelativePath $zipEntry.FullName
        if (-not $seenEntries.Add($zipEntry.FullName) -or -not $expectedEntries.ContainsKey($zipEntry.FullName)) {
            throw "Unexpected or duplicate ZIP entry: $($zipEntry.FullName)"
        }
        $expectedEntry = $expectedEntries[$zipEntry.FullName]
        if ($zipEntry.Length -ne $expectedEntry.bytes) { throw "ZIP length differs: $($zipEntry.FullName)" }
        $entryStream = $zipEntry.Open()
        $hasher = [Security.Cryptography.SHA256]::Create()
        try { $archiveHash = [BitConverter]::ToString($hasher.ComputeHash($entryStream)).Replace('-', '').ToLowerInvariant() }
        finally { $hasher.Dispose(); $entryStream.Dispose() }
        if ($archiveHash -ne $expectedEntry.sha256) { throw "ZIP hash differs: $($zipEntry.FullName)" }
    }
} finally { $verificationZip.Dispose() }

Assert-SafeArtifactTarget $manifestPath
$manifestJson = $manifest | ConvertTo-Json -Depth 7
$manifestBytes = [Text.UTF8Encoding]::new($false).GetBytes($manifestJson + [Environment]::NewLine)
$manifestOutput = [IO.File]::Open($manifestPath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
try { $manifestOutput.Write($manifestBytes, 0, $manifestBytes.Length) }
finally { $manifestOutput.Dispose() }

[pscustomobject]@{
    mode = 'Packaged'
    archive = $archivePath
    staging = $stagingPath
    manifest = $manifestPath
    archiveSha256 = (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash.ToLowerInvariant()
    fileCount = $manifestEntries.Count
    canonicalPhpPages = $canonicalPages.Count
    entriesAndHashesVerified = $true
    databaseExported = $false
    stagingRetained = $true
} | ConvertTo-Json -Depth 4
