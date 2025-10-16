# Simple static file server for PowerShell using HttpListener
# Place this file in the site's root and run with PowerShell.
$path = Split-Path -Parent $MyInvocation.MyCommand.Definition
Set-Location $path
$listener = New-Object System.Net.HttpListener
$prefix = "http://127.0.0.1:8000/"
$listener.Prefixes.Add($prefix)
try {
    $listener.Start()
    Write-Output "Serving $path at $prefix"
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $req = $context.Request
        $resp = $context.Response
        try {
            $urlPath = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath.TrimStart('/'))
            if ([string]::IsNullOrEmpty($urlPath)) { $urlPath = 'index.html' }
            $filePath = Join-Path $path $urlPath
            if (Test-Path $filePath -PathType Container) {
                $filePath = Join-Path $filePath 'index.html'
            }
            if (-not (Test-Path $filePath -PathType Leaf)) {
                $resp.StatusCode = 404
                $payload = "404 Not Found"
                $bytes = [System.Text.Encoding]::UTF8.GetBytes($payload)
                $resp.ContentType = 'text/plain'
                $resp.ContentLength64 = $bytes.Length
                $resp.OutputStream.Write($bytes, 0, $bytes.Length)
                $resp.OutputStream.Close()
                continue
            }
            $ext = [System.IO.Path]::GetExtension($filePath).ToLower()
            $mime = switch ($ext) {
                '.html' { 'text/html' }
                '.htm'  { 'text/html' }
                '.css'  { 'text/css' }
                '.js'   { 'application/javascript' }
                '.png'  { 'image/png' }
                '.jpg'  { 'image/jpeg' }
                '.jpeg' { 'image/jpeg' }
                '.gif'  { 'image/gif' }
                '.svg'  { 'image/svg+xml' }
                '.json' { 'application/json' }
                '.txt'  { 'text/plain' }
                default { 'application/octet-stream' }
            }
            $bytes = [System.IO.File]::ReadAllBytes($filePath)
            $resp.ContentType = $mime
            $resp.ContentLength64 = $bytes.Length
            $resp.OutputStream.Write($bytes, 0, $bytes.Length)
            $resp.OutputStream.Close()
        } catch {
            try { $resp.StatusCode = 500 } catch {}
            try { $resp.OutputStream.Close() } catch {}
        }
    }
} catch {
    Write-Error "Failed to start listener: $_"
} finally {
    try { $listener.Stop() } catch {}
}
