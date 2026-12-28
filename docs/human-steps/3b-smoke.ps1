# Live Smoke Test for Task 3b Edge Functions (Windows PowerShell)
# Usage (from d:\interview\aptitude-app):
#   powershell -ExecutionPolicy Bypass -File .\docs\human-steps\3b-smoke.ps1
#
# Reads URL, publishable key, and access token interactively via Read-Host.
# Never prints the access token or publishable key. Respects the 3/min start-session limit.

$ErrorActionPreference = 'Stop'

function ConvertFrom-SecureStringPlain([Security.SecureString]$Secure) {
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

function Invoke-EdgeJson {
  param(
    [string]$Url,
    [hashtable]$Headers,
    [object]$Body
  )
  $jsonBody = $Body | ConvertTo-Json -Compress -Depth 6
  try {
    $resp = Invoke-WebRequest -Uri $Url -Method POST -Headers $Headers -ContentType 'application/json' -Body $jsonBody -UseBasicParsing
    $parsed = if ($resp.Content) { $resp.Content | ConvertFrom-Json } else { $null }
    return @{ Status = [int]$resp.StatusCode; Data = $parsed }
  } catch {
    $httpResp = $_.Exception.Response
    if ($null -eq $httpResp) {
      throw
    }
    $reader = New-Object IO.StreamReader($httpResp.GetResponseStream())
    $rawText = $reader.ReadToEnd()
    $reader.Close()
    $parsed = $null
    try { $parsed = if ($rawText) { $rawText | ConvertFrom-Json } else { $null } } catch { $parsed = $null }
    return @{ Status = [int]$httpResp.StatusCode; Data = $parsed }
  }
}

function Assert-True([bool]$Condition, [string]$Message) {
  if (-not $Condition) {
    throw "FAIL: $Message"
  }
}

$supabaseUrl = (Read-Host 'Supabase Project URL (e.g. https://<ref>.supabase.co)').Trim().TrimEnd('/')
$secureKey = Read-Host 'Supabase Publishable Key' -AsSecureString
$secureToken = Read-Host 'Student Access Token (JWT)' -AsSecureString

$publishableKey = $null
$accessToken = $null
$validMistakeTags = @('wrong_formula', 'calculation_slip', 'misread', 'trap')
$rotation = @('a', 'b', 'c', 'd')

try {
  $publishableKey = (ConvertFrom-SecureStringPlain $secureKey).Trim()
  $accessToken = (ConvertFrom-SecureStringPlain $secureToken).Trim()

  Assert-True (-not [string]::IsNullOrWhiteSpace($supabaseUrl)) 'Project URL is required.'
  Assert-True (-not [string]::IsNullOrWhiteSpace($publishableKey)) 'Publishable key is required.'
  Assert-True (-not [string]::IsNullOrWhiteSpace($accessToken)) 'Access token is required.'

  $anonHeaders = @{
    apikey = $publishableKey
  }
  $authHeaders = @{
    apikey        = $publishableKey
    Authorization = "Bearer $accessToken"
  }

  $startUrl = "$supabaseUrl/functions/v1/start-session"
  $submitUrl = "$supabaseUrl/functions/v1/submit-answer"
  $nextUrl = "$supabaseUrl/functions/v1/next-item"
  $finishUrl = "$supabaseUrl/functions/v1/finish-session"

  # 1. 401 unauthenticated check
  $r401 = Invoke-EdgeJson -Url $startUrl -Headers $anonHeaders -Body @{
    topicSlug = 'percentages'; difficulty = 'easy'; mode = 'practice'; questionCount = 1
  }
  Assert-True ($r401.Status -eq 401) "Expected 401 without Bearer token, got $($r401.Status)."
  Write-Host 'PASS: 401 unauthenticated rejected.' -ForegroundColor Green

  # 2. 400 invalid mode check ('mock' rejected in Task 3b)
  $r400 = Invoke-EdgeJson -Url $startUrl -Headers $authHeaders -Body @{
    topicSlug = 'percentages'; difficulty = 'easy'; mode = 'mock'; questionCount = 1
  }
  Assert-True ($r400.Status -eq 400) "Expected 400 for mode='mock', got $($r400.Status)."
  Write-Host 'PASS: 400 mode=mock rejected.' -ForegroundColor Green

  # 3. Single start-session call (respects 3/min/user limit) with 10 real generated questions.
  $startRes = Invoke-EdgeJson -Url $startUrl -Headers $authHeaders -Body @{
    topicSlug = 'percentages'; difficulty = 'easy'; mode = 'practice'; questionCount = 10
  }
  Assert-True ($startRes.Status -eq 200) "Expected 200 from start-session, got $($startRes.Status)."
  $sessionId = $startRes.Data.sessionId
  $currentItem = $startRes.Data.currentItem
  Assert-True (-not [string]::IsNullOrWhiteSpace($sessionId)) 'Missing sessionId.'
  Assert-True ($null -ne $currentItem -and -not [string]::IsNullOrWhiteSpace($currentItem.itemId)) 'Missing currentItem.'
  foreach ($forbidden in @('correctOptionId', 'explanation', 'mistakeTag', 'mistakeTags', 'seed', 'hash')) {
    Assert-True ($null -eq $currentItem.PSObject.Properties[$forbidden]) "start-session leaked key '$forbidden'."
  }
  Write-Host 'PASS: start-session returned 200 with clean whitelist (10 questions).' -ForegroundColor Green

  # 4. Rotate through options a, b, c, d across all 10 questions; assert valid mistakeTag on every wrong answer.
  $firstItemId = $currentItem.itemId
  $firstSelected = $null
  $verifiedWrong = 0
  $correctCount = 0

  for ($i = 0; $i -lt 10; $i++) {
    $pick = $rotation[$i % 4]
    if ($i -eq 0) { $firstSelected = $pick }

    $subRes = Invoke-EdgeJson -Url $submitUrl -Headers $authHeaders -Body @{
      sessionId        = $sessionId
      itemId           = $currentItem.itemId
      selectedOptionId = $pick
    }
    Assert-True ($subRes.Status -eq 200) "Q$($i+1) submit-answer expected 200, got $($subRes.Status)."
    Assert-True ($subRes.Data.replayed -eq $false) "Q$($i+1) expected replayed=false."

    if ($subRes.Data.isCorrect -eq $true) {
      $correctCount++
      Assert-True ($null -eq $subRes.Data.mistakeTag) "Q$($i+1) correct answer must have null mistakeTag."
    } else {
      $tag = $subRes.Data.mistakeTag
      Assert-True ($validMistakeTags -contains $tag) "Q$($i+1) wrong answer '$pick' returned invalid mistakeTag '$tag'."
      $verifiedWrong++
    }

    if ($i -lt 9) {
      Assert-True ($subRes.Data.hasNextItem -eq $true) "Q$($i+1) expected hasNextItem=true."
      $nextRes = Invoke-EdgeJson -Url $nextUrl -Headers $authHeaders -Body @{ sessionId = $sessionId }
      Assert-True ($nextRes.Status -eq 200) "Q$($i+2) next-item expected 200, got $($nextRes.Status)."
      Assert-True ($null -ne $nextRes.Data.item -and -not [string]::IsNullOrWhiteSpace($nextRes.Data.item.servedAt)) "Q$($i+2) next-item missing servedAt."
      $currentItem = $nextRes.Data.item
    }
  }

  Assert-True ($verifiedWrong -gt 0) 'Expected at least 1 wrong answer across 10 rotating guesses to verify mistakeTag.'
  Write-Host "PASS: Rotating a,b,c,d completed (correct=$correctCount, wrong=$verifiedWrong). Verified wrong answers with valid mistakeTag: $verifiedWrong" -ForegroundColor Green

  # 5. Idempotent replay (same option) -> 200 replayed=true
  $replayRes = Invoke-EdgeJson -Url $submitUrl -Headers $authHeaders -Body @{
    sessionId        = $sessionId
    itemId           = $firstItemId
    selectedOptionId = $firstSelected
  }
  Assert-True ($replayRes.Status -eq 200 -and $replayRes.Data.replayed -eq $true) "Expected 200 replayed=true on same option, got $($replayRes.Status)."
  Write-Host 'PASS: Same-option replay returned 200 replayed=true.' -ForegroundColor Green

  # 6. Different option on same item -> 409
  $otherOption = if ($firstSelected -eq 'a') { 'b' } else { 'a' }
  $conflictRes = Invoke-EdgeJson -Url $submitUrl -Headers $authHeaders -Body @{
    sessionId        = $sessionId
    itemId           = $firstItemId
    selectedOptionId = $otherOption
  }
  Assert-True ($conflictRes.Status -eq 409) "Expected 409 on different option, got $($conflictRes.Status)."
  Write-Host 'PASS: Different option rejected with 409.' -ForegroundColor Green

  # 7. finish-session + idempotency
  $fin1 = Invoke-EdgeJson -Url $finishUrl -Headers $authHeaders -Body @{ sessionId = $sessionId }
  Assert-True ($fin1.Status -eq 200 -and $fin1.Data.status -eq 'finished') "Expected 200 finished summary, got $($fin1.Status)."
  $fin2 = Invoke-EdgeJson -Url $finishUrl -Headers $authHeaders -Body @{ sessionId = $sessionId }
  Assert-True ($fin2.Status -eq 200 -and $fin2.Data.correctCount -eq $fin1.Data.correctCount -and $fin2.Data.wrongCount -eq $fin1.Data.wrongCount) 'finish-session was not idempotent.'
  Write-Host "PASS: finish-session returned 200 and stayed idempotent (correct=$($fin1.Data.correctCount), wrong=$($fin1.Data.wrongCount))." -ForegroundColor Green

  Write-Host ''
  Write-Host "ALL SMOKE CHECKS PASSED. Verified wrong answers with valid mistakeTag: $verifiedWrong" -ForegroundColor Cyan
} finally {
  $publishableKey = $null
  $accessToken = $null
  $authHeaders = $null
  $anonHeaders = $null
}
