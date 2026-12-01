const FORBIDDEN_KEYS = new Set([
  'session_key',
  'raw_session_key',
  'slot_key',
  'token',
  'bearer_token',
  'secret',
  'proxy_secret',
  'transcript',
  'messages',
  'source_code',
  'file_content',
  'env',
  'environment',
])

const SENSITIVE_PATTERNS: RegExp[] = [
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
  /\bBearer\s+[A-Za-z0-9._~+/-]{8,}=*/i,
  /[?&](?:token|secret|api_key|key)=[^&\s]+/i,
  /"?(?:token|secret|password|passwd|api[_-]?key|session[_-]?key|x-app-secret)"?\s*[:=]\s*"?[^\s"',;}{]+/i,
  /\bsess_[A-Za-z0-9-]{8,}\b/,
]

export function findForbiddenPayloadViolations(payload: unknown, path = ''): string[] {
  const violations: string[] = []
  if (Array.isArray(payload)) {
    payload.forEach((item, idx) => {
      violations.push(...findForbiddenPayloadViolations(item, `${path}[${idx}]`))
    })
    return violations
  }
  if (payload !== null && typeof payload === 'object') {
    for (const [key, value] of Object.entries(payload)) {
      const current = path ? `${path}.${key}` : key
      if (FORBIDDEN_KEYS.has(key.toLowerCase()) && value !== null && value !== '' && !(Array.isArray(value) && value.length === 0)) {
        violations.push(current)
      } else {
        violations.push(...findForbiddenPayloadViolations(value, current))
      }
    }
    return violations
  }
  if (typeof payload === 'string') {
    for (const pattern of SENSITIVE_PATTERNS) {
      if (pattern.test(payload)) {
        violations.push(`${path || '<value>'}:sensitive_pattern`)
        break
      }
    }
  }
  return violations
}
