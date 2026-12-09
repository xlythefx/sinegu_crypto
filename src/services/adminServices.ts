import { apiFetch } from './api'
import type { AdminServicesData } from '../types/adminServices'

/**
 * Admin → Services — every service on the server, grouped Pixel Alpha /
 * Pixel Pay / shared server. Full admins only, read-only. `fresh` skips the
 * server's 15-second cache (the Refresh button).
 */
export async function getAdminServices(fresh = false): Promise<AdminServicesData> {
  const { success: _ok, ...data } = await apiFetch<{ success: boolean } & AdminServicesData>(
    `/admin/services${fresh ? '?fresh=1' : ''}`,
    { auth: true },
  )
  return data
}
