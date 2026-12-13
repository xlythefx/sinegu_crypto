/**
 * Admin → Bot Engine → Settings (2026-12-13): what the bot runs with, as the
 * engine reports it (binance_abcd/settings_view.py), plus the API's checks
 * where the website and the bot disagree (App\Services\Admin\EngineSettings).
 * Read-only. A credential is `unit: 'set'` with a true / false value, never
 * the value itself.
 */

export type EngineSettingUnit =
  | 'list'
  | 'bool'
  | 'seconds'
  | 'usd'
  | 'count'
  | 'leverage'
  | 'leverage_list'
  | 'text'
  | 'set'
  | 'rate_map'

export interface EngineSettingItem {
  key: string
  label: string
  value: unknown
  unit: EngineSettingUnit | string
  /** The .env key that sets it; null = fixed in the code. */
  env: string | null
}

export interface EngineSettingGroup {
  id: string
  title: string
  items: EngineSettingItem[]
}

export interface EngineSettingCheck {
  level: 'warning' | 'info'
  key: string
  title: string
  detail: string
}

export interface EngineSettingsData {
  /** False = the engine did not answer; groups and checks are empty. */
  reachable: boolean
  /** When the engine process started (its settings are read at start). */
  started_at: string | null
  groups: EngineSettingGroup[]
  checks: EngineSettingCheck[]
}
