# Draws desktop\assets\Zuvo.ico (same shape as app\icon.svg). Run only when the icon changes.
Add-Type -AssemblyName System.Drawing
$images = foreach ($size in 16, 24, 32, 48, 64, 256) {
  $bitmap = New-Object Drawing.Bitmap $size, $size
  $g = [Drawing.Graphics]::FromImage($bitmap)
  $g.SmoothingMode = 'AntiAlias'
  $g.ScaleTransform($size / 64, $size / 64)
  $g.FillEllipse((New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#ff8261'))), 2, 2, 60, 60)
  $pen = New-Object Drawing.Pen ([Drawing.ColorTranslator]::FromHtml('#1a1210')), 7
  $pen.StartCap = $pen.EndCap = $pen.LineJoin = 'Round'
  $g.DrawLines($pen, [Drawing.PointF[]]@('21,21', '43,21', '21,43', '43,43' | ForEach-Object { $p = $_ -split ','; New-Object Drawing.PointF $p[0], $p[1] }))
  $stream = New-Object IO.MemoryStream
  $bitmap.Save($stream, [Drawing.Imaging.ImageFormat]::Png)
  [pscustomobject]@{ Size = $size; Bytes = $stream.ToArray() }
}
$out = New-Object IO.BinaryWriter ([IO.File]::Create("$PSScriptRoot\..\desktop\assets\Zuvo.ico"))
$out.Write([uint16]0); $out.Write([uint16]1); $out.Write([uint16]$images.Count)
$offset = 6 + 16 * $images.Count
foreach ($i in $images) {
  $side = [byte]($i.Size % 256)
  $out.Write($side); $out.Write($side); $out.Write([uint16]0); $out.Write([uint16]1); $out.Write([uint16]32)
  $out.Write([uint32]$i.Bytes.Length); $out.Write([uint32]$offset)
  $offset += $i.Bytes.Length
}
foreach ($i in $images) { $out.Write([byte[]]$i.Bytes) }
$out.Close()
