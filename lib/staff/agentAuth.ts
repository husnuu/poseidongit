import { getAuthToken, isAgentEmailAllowed } from '@/lib/adminAuth'
import { verifyAgentSessionToken } from '@/lib/agentSession'
import { isStaffTokenStillValid } from '@/lib/staff/staffUsers'

export type AgentIdentity = {
  /** staff_users.id — eski env girişinde null. */
  agentId: string | null
  name: string
  email: string
}

function nameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? email
  return local.charAt(0).toLocaleUpperCase('tr-TR') + local.slice(1)
}

/**
 * İstekteki biletçi oturumu (Bearer JWT). Personel tablosundan gelen hesaplarda
 * her istekte hesabın hâlâ aktif olduğu kontrol edilir.
 */
export async function getAgentFromRequest(request: Request): Promise<AgentIdentity | null> {
  const token = getAuthToken(request)
  if (!token) return null
  const session = await verifyAgentSessionToken(token)
  if (!session) return null
  if (session.agentId) {
    const user = await isStaffTokenStillValid(session.agentId, 'ticketer', session.issuedAt)
    if (!user) return null
    return { agentId: user.id, name: user.name, email: user.email }
  }
  if (!isAgentEmailAllowed(session.email)) return null
  return { agentId: null, name: session.name ?? nameFromEmail(session.email), email: session.email }
}
