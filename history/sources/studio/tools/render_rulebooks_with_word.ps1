$ErrorActionPreference = 'Stop'
$workspace = Split-Path -Parent $PSScriptRoot
$sourceDir = (Get-ChildItem -LiteralPath $workspace -Directory | Where-Object {
    (Get-ChildItem -LiteralPath $_.FullName -Filter '*.docx' -File).Count -eq 2
} | Select-Object -First 1).FullName
$outputDir = Join-Path $workspace '.docx_qa\word_pdf'
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
try {
    Get-ChildItem -LiteralPath $sourceDir -Filter '*.docx' | ForEach-Object {
        $document = $word.Documents.Open($_.FullName, $false, $true)
        try {
            $pdfPath = Join-Path $outputDir ($_.BaseName + '.pdf')
            $document.ExportAsFixedFormat($pdfPath, 17)
            Write-Output $pdfPath
        }
        finally {
            $document.Close($false)
        }
    }
}
finally {
    $word.Quit()
}
