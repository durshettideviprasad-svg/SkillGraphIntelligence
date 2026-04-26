$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$rawDir = Join-Path $root "data\raw"
$stackOverflowDir = Join-Path $rawDir "stack-overflow-2024"
$stackOverflowZip = Join-Path $rawDir "stack-overflow-developer-survey-2024.zip"
$stackOverflowCsv = Join-Path $stackOverflowDir "survey_results_public.csv"
$stackOverflowTrendCsv = Join-Path $rawDir "stackoverflow-trends.csv"
$escoSkillsCsv = Join-Path $rawDir "esco-skills.csv"
$escoRelationsCsv = Join-Path $rawDir "esco-skill-relations.csv"

New-Item -ItemType Directory -Force $rawDir | Out-Null

function Download-File {
  param(
    [string]$Url,
    [string]$OutFile
  )

  if (Test-Path $OutFile) {
    Write-Host "Skipping existing file $OutFile"
    return
  }

  Write-Host "Downloading $Url"
  Invoke-WebRequest -Uri $Url -OutFile $OutFile
}

function Safe-String {
  param([string]$Value)

  if ($null -eq $Value) {
    return ""
  }

  return ($Value -replace '"', '""')
}

function Write-CsvRows {
  param(
    [string]$Path,
    [string[]]$Headers,
    [System.Collections.IEnumerable]$Rows
  )

  $lines = New-Object System.Collections.Generic.List[string]
  $lines.Add(($Headers -join ","))

  foreach ($row in $Rows) {
    $values = foreach ($header in $Headers) {
      '"' + (Safe-String -Value ([string]$row.$header)) + '"'
    }

    $lines.Add(($values -join ","))
  }

  Set-Content -Path $Path -Value $lines -Encoding UTF8
}

function Build-StackOverflowTrends {
  if (Test-Path $stackOverflowTrendCsv) {
    Write-Host "Skipping existing Stack Overflow trends snapshot."
    return
  }

  if (-not (Test-Path $stackOverflowCsv)) {
    Write-Warning "Stack Overflow survey CSV was not found after extraction."
    return
  }

  Write-Host "Building Stack Overflow trends snapshot..."

  $rows = Import-Csv -Path $stackOverflowCsv
  $fields = @(
    "LanguageHaveWorkedWith",
    "LanguageWantToWorkWith",
    "DatabaseHaveWorkedWith",
    "DatabaseWantToWorkWith",
    "PlatformHaveWorkedWith",
    "PlatformWantToWorkWith",
    "ToolsTechHaveWorkedWith",
    "ToolsTechWantToWorkWith",
    "MiscTechHaveWorkedWith",
    "MiscTechWantToWorkWith",
    "WebframeHaveWorkedWith",
    "WebframeWantToWorkWith"
  )

  $haveCounts = @{}
  $wantCounts = @{}
  $respondentCount = [Math]::Max($rows.Count, 1)

  foreach ($row in $rows) {
    foreach ($field in $fields) {
      $isWantField = $field -like "*WantToWorkWith"
      $values = $row.$field

      if ([string]::IsNullOrWhiteSpace($values)) {
        continue
      }

      foreach ($value in ($values -split ";")) {
        $trimmed = $value.Trim()

        if ([string]::IsNullOrWhiteSpace($trimmed)) {
          continue
        }

        if ($isWantField) {
          if (-not $wantCounts.ContainsKey($trimmed)) {
            $wantCounts[$trimmed] = 0
          }

          $wantCounts[$trimmed] += 1
        } else {
          if (-not $haveCounts.ContainsKey($trimmed)) {
            $haveCounts[$trimmed] = 0
          }

          $haveCounts[$trimmed] += 1
        }
      }
    }
  }

  $allKeys = ($haveCounts.Keys + $wantCounts.Keys | Sort-Object -Unique)
  $trendRows = foreach ($key in $allKeys) {
    $have = if ($haveCounts.ContainsKey($key)) { [int]$haveCounts[$key] } else { 0 }
    $want = if ($wantCounts.ContainsKey($key)) { [int]$wantCounts[$key] } else { 0 }
    $trend = [Math]::Round(($want / $respondentCount) * 100, 2)
    $havePct = [Math]::Round(($have / $respondentCount) * 100, 2)

    [PSCustomObject]@{
      skill = $key
      haveCount = $have
      wantCount = $want
      havePercent = $havePct
      desiredPercent = $trend
      trendScore = $trend
    }
  }

  Write-CsvRows -Path $stackOverflowTrendCsv -Headers @("skill", "haveCount", "wantCount", "havePercent", "desiredPercent", "trendScore") -Rows ($trendRows | Sort-Object {[double]$_.trendScore} -Descending)
}

function Get-EscoSkillRows {
  $seedTerms = @(
    "python",
    "sql",
    "statistics",
    "linear algebra",
    "calculus",
    "probability",
    "machine learning",
    "deep learning",
    "nlp",
    "transformers",
    "pytorch",
    "mlops",
    "kubernetes",
    "distributed systems",
    "cloud architecture",
    "system design",
    "vector databases",
    "neo4j",
    "graph databases",
    "data engineering",
    "llm orchestration",
    "prompt engineering",
    "retrieval augmented generation",
    "ai ethics",
    "graphql",
    "rust",
    "product architecture"
  )

  $rows = New-Object System.Collections.Generic.List[object]
  $seen = @{}

  foreach ($term in $seedTerms) {
    $url = "https://ec.europa.eu/esco/api/search?type=skill&text=$([uri]::EscapeDataString($term))&language=en&limit=20&selectedVersion=v1.2.0"
    Write-Host "Fetching ESCO search results for $term"

    try {
      $response = Invoke-RestMethod -Uri $url -Headers @{ Accept = "application/json" }
    } catch {
      Write-Warning "ESCO search request failed for '$term'."
      continue
    }

    $results = @()

    if ($response._embedded -and $response._embedded.results) {
      $results = $response._embedded.results
    } elseif ($response.results) {
      $results = $response.results
    }

    foreach ($result in $results) {
      $uri = if ($result.uri) { $result.uri } elseif ($result._links.self.uri) { $result._links.self.uri } else { $null }

      if ([string]::IsNullOrWhiteSpace($uri) -or $seen.ContainsKey($uri)) {
        continue
      }

      $seen[$uri] = $true
      $title = if ($result.title) { $result.title } else { $result.preferredLabel }
      $altLabels = ""

      if ($result._embedded -and $result._embedded.altLabels) {
        $altLabels = ($result._embedded.altLabels | ForEach-Object { $_.title } | Where-Object { $_ } | Select-Object -Unique) -join "|"
      } elseif ($result.altLabels) {
        $altLabels = ($result.altLabels | Select-Object -Unique) -join "|"
      }

      $description = ""
      if ($result.description) {
        $description = $result.description
      } elseif ($result.shortDescription) {
        $description = $result.shortDescription
      }

      $rows.Add([PSCustomObject]@{
        conceptUri = $uri
        preferredLabel = $title
        description = $description
        altLabels = $altLabels
      })
    }
  }

  return $rows
}

function Write-EscoSnapshot {
  if ((Test-Path $escoSkillsCsv) -and (Test-Path $escoRelationsCsv)) {
    Write-Host "Skipping existing ESCO snapshot."
    return
  }

  Write-Host "Building ESCO skill snapshot from official API..."
  $skillRows = Get-EscoSkillRows

  if ($skillRows.Count -eq 0) {
    Write-Warning "No ESCO rows were retrieved. Creating empty snapshot files."
  }

  Write-CsvRows -Path $escoSkillsCsv -Headers @("conceptUri", "preferredLabel", "description", "altLabels") -Rows $skillRows
  Write-CsvRows -Path $escoRelationsCsv -Headers @("sourceUri", "targetUri", "relationType") -Rows @()
}

Download-File -Url "https://www.onetcenter.org/dl_files/database/db_30_2_text/Occupation%20Data.txt" -OutFile (Join-Path $rawDir "Occupation Data.txt")
Download-File -Url "https://www.onetcenter.org/dl_files/database/db_30_2_text/Skills.txt" -OutFile (Join-Path $rawDir "Skills.txt")
Download-File -Url "https://survey.stackoverflow.co/datasets/stack-overflow-developer-survey-2024.zip" -OutFile $stackOverflowZip

if (-not (Test-Path $stackOverflowCsv)) {
  if (Test-Path $stackOverflowDir) {
    Remove-Item -LiteralPath $stackOverflowDir -Recurse -Force
  }

  Expand-Archive -LiteralPath $stackOverflowZip -DestinationPath $stackOverflowDir -Force
}

Build-StackOverflowTrends
Write-EscoSnapshot

Write-Host "Official raw datasets fetched into data/raw."
