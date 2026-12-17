# Widgeter media bridge.
# Reads the current Windows media session (Spotify, browsers, Media Player...) and prints
# JSON lines to stdout. Accepts commands on stdin: toggle | next | prev
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function Await($op, [Type]$type) {
    if ($null -eq $op) { return $null }
    $task = $asTaskGeneric.MakeGenericMethod($type).Invoke($null, @($op))
    if ($task.Wait(4000)) { return $task.Result }
    return $null
}

$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
$MgrT = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]
$PropsT = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]
$StreamT = [Windows.Storage.Streams.IRandomAccessStreamWithContentType]

$mgr = Await ($MgrT::RequestAsync()) $MgrT
if ($null -eq $mgr) {
    [Console]::Out.WriteLine('{"type":"error","message":"media session manager unavailable"}')
    exit 1
}

$AsStreamForRead = [System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsStreamForRead' -and $_.GetParameters().Count -eq 1
} | Select-Object -First 1

function Get-Thumb($ref) {
    try {
        $s = Await ($ref.OpenReadAsync()) $StreamT
        if ($null -eq $s) { return $null }
        # The stream arrives as a raw COM object, so PowerShell's binder can't pick the
        # overload: call the extension method through reflection instead.
        $ns = $AsStreamForRead.Invoke($null, @($s))
        $ms = New-Object System.IO.MemoryStream
        $ns.CopyTo($ms)
        $bytes = $ms.ToArray()
        $ns.Dispose(); $ms.Dispose()
        if ($bytes.Length -lt 64) { return $null }
        $ct = 'image/png'
        if ($bytes[0] -eq 0xFF -and $bytes[1] -eq 0xD8) { $ct = 'image/jpeg' }
        elseif ($bytes[0] -eq 0x52 -and $bytes[8] -eq 0x57) { $ct = 'image/webp' }
        return "data:$ct;base64," + [Convert]::ToBase64String($bytes)
    } catch { return $null }
}

function Send($obj) {
    [Console]::Out.WriteLine(($obj | ConvertTo-Json -Compress -Depth 3))
    [Console]::Out.Flush()
}

# Console.In.ReadLineAsync is synchronous on .NET Framework, so wrap the raw stream instead.
$stdin = New-Object System.IO.StreamReader([Console]::OpenStandardInput())
$readTask = $stdin.ReadLineAsync()
$lastKey = ''
$thumbTries = 0
$hasThumb = $false
$lastLine = ''
$tick = 100

while ($true) {
    if ($readTask.IsCompleted) {
        $cmd = $readTask.Result
        if ($null -eq $cmd) { break }   # parent closed stdin -> exit
        $s = $mgr.GetCurrentSession()
        if ($s) {
            switch ($cmd.Trim()) {
                'toggle' { $null = Await ($s.TryTogglePlayPauseAsync()) ([bool]) }
                'next'   { $null = Await ($s.TrySkipNextAsync()) ([bool]) }
                'prev'   { $null = Await ($s.TrySkipPreviousAsync()) ([bool]) }
            }
        }
        $readTask = $stdin.ReadLineAsync()
        $tick = 2
    }

    if ($tick -ge 4) {
        $tick = 0
        $s = $mgr.GetCurrentSession()
        if ($null -eq $s) {
            $state = [ordered]@{ type = 'state'; active = $false }
            $lastKey = ''
        } else {
            $p = Await ($s.TryGetMediaPropertiesAsync()) $PropsT
            $pb = $s.GetPlaybackInfo()
            $tl = $s.GetTimelineProperties()
            $key = "$($s.SourceAppUserModelId)|$($p.Title)|$($p.Artist)"
            if ($key -ne $lastKey) {
                $lastKey = $key; $thumbTries = 0; $hasThumb = $false
                Send ([ordered]@{ type = 'thumb'; key = $key; data = $null })
            }
            if (-not $hasThumb -and $thumbTries -lt 6 -and $p.Thumbnail) {
                $thumbTries++
                $data = Get-Thumb $p.Thumbnail
                if ($data) {
                    $hasThumb = $true
                    Send ([ordered]@{ type = 'thumb'; key = $key; data = $data })
                }
            }
            $dur = 0; $pos = 0; $upd = 0
            if ($tl) {
                $dur = [math]::Round(($tl.EndTime - $tl.StartTime).TotalSeconds, 1)
                $pos = [math]::Round(($tl.Position - $tl.StartTime).TotalSeconds, 1)
                $upd = $tl.LastUpdatedTime.ToUnixTimeMilliseconds()
            }
            $state = [ordered]@{
                type     = 'state'
                active   = $true
                key      = $key
                app      = $s.SourceAppUserModelId
                title    = $p.Title
                artist   = $p.Artist
                album    = $p.AlbumTitle
                status   = [int]$pb.PlaybackStatus
                position = $pos
                duration = $dur
                updated  = $upd
                canNext  = [bool]$pb.Controls.IsNextEnabled
                canPrev  = [bool]$pb.Controls.IsPreviousEnabled
            }
        }
        $line = ($state | ConvertTo-Json -Compress -Depth 3)
        if ($line -ne $lastLine) {
            $lastLine = $line
            [Console]::Out.WriteLine($line)
            [Console]::Out.Flush()
        }
    }

    Start-Sleep -Milliseconds 250
    $tick++
}
