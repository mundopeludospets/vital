Add-Type -AssemblyName System.Drawing

$inputPath = "g:\KEFIR\KEFIR\software\vitaliapedidos2-main (1)\vitaliapedidos2-main\client\public\logo.png"
$outputPath = "g:\KEFIR\KEFIR\software\vitaliapedidos2-main (1)\vitaliapedidos2-main\client\public\logo_clean.png"

$bmp = [System.Drawing.Bitmap]::FromFile($inputPath)

$minX = $bmp.Width
$maxX = 0
$minY = $bmp.Height
$maxY = 0

for ($y = 0; $y -lt $bmp.Height; $y = $y + 1) {
    for ($x = 0; $x -lt $bmp.Width; $x = $x + 1) {
        $c = $bmp.GetPixel($x, $y)
        if ($c.A -gt 15) {
            if ($x -lt $minX) { $minX = $x }
            if ($x -gt $maxX) { $maxX = $x }
            if ($y -lt $minY) { $minY = $y }
            if ($y -gt $maxY) { $maxY = $y }
        }
    }
}

Write-Output "Bounds: minX=$minX, maxX=$maxX, minY=$minY, maxY=$maxY"
$width = $maxX - $minX + 1
$height = $maxY - $minY + 1
Write-Output "Cropped dimensions: $width x $height"

$cropped = New-Object System.Drawing.Bitmap $width, $height
$g = [System.Drawing.Graphics]::FromImage($cropped)
$rectDest = New-Object System.Drawing.Rectangle 0, 0, $width, $height
$rectSrc = New-Object System.Drawing.Rectangle $minX, $minY, $width, $height
$g.DrawImage($bmp, $rectDest, $rectSrc, [System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose()
$bmp.Dispose()

$cropped.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
$cropped.Dispose()
Write-Output "SUCCESS"
