# Widgeter device battery probe.
# Prints one JSON array of Bluetooth devices that report a battery level to Windows
# (headphones, mice, keyboards, controllers...). Takes a few seconds, so it is polled slowly.
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$BatteryKey   = '{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2'   # DEVPKEY_Bluetooth_Battery
$ConnectedKey = '{83DA6326-97A6-4088-9453-A1923F573B29} 15'  # DEVPKEY_Device_IsConnected

$devices = @(Get-PnpDevice -PresentOnly -Class Bluetooth)
$byId = @{}
foreach ($d in $devices) { $byId[$d.InstanceId] = $d }

$withBattery = @($devices | Get-PnpDeviceProperty -KeyName $BatteryKey | Where-Object { $null -ne $_.Data })
$connected = @{}
if ($withBattery.Count -gt 0) {
    $withBattery | ForEach-Object { $byId[$_.InstanceId] } |
        Get-PnpDeviceProperty -KeyName $ConnectedKey |
        ForEach-Object { $connected[$_.InstanceId] = $_.Data }
}

$out = @()
$seen = @{}
foreach ($p in $withBattery) {
    $d = $byId[$p.InstanceId]
    $name = ($d.FriendlyName -replace '\s*(Hands-Free.*|Avrcp Transport|Stereo|AG Audio)\s*$', '').Trim()
    if (-not $name -or $seen.ContainsKey($name)) { continue }
    $seen[$name] = $true
    $c = $connected[$p.InstanceId]
    $out += [ordered]@{
        name      = $name
        battery   = [int]$p.Data
        connected = if ($null -eq $c) { $true } else { [bool]$c }
    }
}

ConvertTo-Json -InputObject @($out) -Compress -Depth 3
