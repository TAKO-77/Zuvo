// Runs the updater inside the compiled Zuvo.exe, without opening a window, using the network or installing anything.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..'), { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const asset = {
  name: 'ZuvoSetup.exe', state: 'uploaded', size: 128, digest: 'sha256:' + '0'.repeat(64),
  browser_download_url: 'https://github.com/TAKO-77/Zuvo/releases/download/v9.0.0/ZuvoSetup.exe',
}
const release = { tag_name: 'v9.0.0', draft: false, prerelease: false, assets: [asset] }
const withAsset = change => ({ ...release, assets: [{ ...asset, ...change }] })
const url = asset.browser_download_url
const releases = [
  ['newer version', release, '9.0.0'],
  ['other assets are skipped', { ...release, assets: [null, { name: 'Source.zip' }, asset] }, '9.0.0'],
  ['same version', release, 'none', '9.0.0'],
  ['no downgrade', release, 'none', '10.0.0'],
  ['two and three part versions are equal', { ...release, tag_name: 'v9.0' }, 'none', '9.0.0'],
  ['compared as numbers', { ...release, tag_name: 'v0.9.0' }, 'none', '0.10.0'],
  ['draft', { ...release, draft: true }, 'none'],
  ['prerelease', { ...release, prerelease: true }, 'none'],
  ['no assets', { ...release, assets: [] }, 'error'],
  ['null assets', { ...release, assets: null }, 'error'],
  ['no tag', { assets: [asset] }, 'error'],
  ['tag that is not a version', { ...release, tag_name: 'v9.0.0/../../evil' }, 'error'],
  ['installer still uploading', withAsset({ state: 'new' }), 'error'],
  ['no digest', withAsset({ digest: null }), 'error'],
  ['weak digest', withAsset({ digest: 'md5:' + '0'.repeat(32) }), 'error'],
  ['empty installer', withAsset({ size: 0 }), 'error'],
  ['another site', withAsset({ browser_download_url: 'https://example.com/ZuvoSetup.exe' }), 'error'],
  ['another repository', withAsset({ browser_download_url: url.replace('/Zuvo/', '/Other/') }), 'error'],
  ['without HTTPS', withAsset({ browser_download_url: url.replace('https', 'http') }), 'error'],
  ['installer of another version', withAsset({ browser_download_url: url.replace('v9', 'v8') }), 'error'],
].map(([name, data, expected, current = version]) => ({ name, json: JSON.stringify(data), expected, current }))
releases.push({ name: 'malformed answer', json: '{', expected: 'error', current: version })

const folder = mkdtempSync(join(tmpdir(), 'zuvo-updater-test-'))
try {
  const content = Buffer.from('MZ test'), path = join(folder, 'setup.exe'), digest = 'sha256:' + createHash('sha256').update(content).digest('hex')
  writeFileSync(path, content)
  const files = [
    { name: 'matching download', size: content.length, digest, expected: 'ok' },
    { name: 'truncated download', size: content.length + 1, digest, expected: 'error' },
    { name: 'changed download', size: content.length, digest: asset.digest, expected: 'error' },
  ]
  writeFileSync(join(folder, 'cases.json'), JSON.stringify({ releases, files, path }))
  const script = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Web.Extensions
$assembly = [Reflection.Assembly]::LoadFrom($env:ZUVO_EXE)
if ($assembly.GetName().Version.ToString(3) -ne $env:ZUVO_VERSION) { throw 'Zuvo.exe and package.json have different versions' }
$type = $assembly.GetType('Updater', $true)
$flags = [Reflection.BindingFlags]'NonPublic,Static'
$parse = $type.GetMethod('Parse', $flags); $validate = $type.GetMethod('Validate', $flags)
$cases = Get-Content -LiteralPath $env:ZUVO_CASES -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($case in $cases.releases) {
  try { $update = $parse.Invoke($null, [object[]]@([string]$case.json, [string]$case.current)); $result = if ($null -eq $update) { 'none' } else { $update.GetType().GetField('Version').GetValue($update).ToString() } } catch { $result = 'error' }
  if ($result -ne $case.expected) { throw ($case.name + ': expected ' + $case.expected + ', got ' + $result) }
}
foreach ($case in $cases.files) {
  try { [void]$validate.Invoke($null, [object[]]@([string]$cases.path, [long]$case.size, [string]$case.digest)); $result = 'ok' } catch { $result = 'error' }
  if ($result -ne $case.expected) { throw ($case.name + ': expected ' + $case.expected + ', got ' + $result) }
}
Write-Output ('' + ($cases.releases.Count + $cases.files.Count) + ' updater checks passed')`
  const { status, stdout, stderr } = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], {
    encoding: 'utf8', windowsHide: true,
    env: { ...process.env, ZUVO_EXE: join(root, 'dist/windows/Zuvo.exe'), ZUVO_VERSION: version, ZUVO_CASES: join(folder, 'cases.json') },
  })
  process.stdout.write(stdout ?? '')
  if (status !== 0) { process.stderr.write(stderr ?? ''); process.exitCode = 1 }
} finally {
  rmSync(folder, { recursive: true, force: true })
}
