const normalize = (name: string) =>
  name
    .toLowerCase()
    .replace(/\.(exe|app)$/, '')
    .replace(/\s+/g, '');

export function suspiciousApp(
  type: string,
  detail: unknown,
  allowedApps: unknown,
): string | null {
  if (type !== 'app_focus' && type !== 'app_launch') {
    return null;
  }

  const { processName } = (detail ?? {}) as { processName?: unknown };
  if (typeof processName !== 'string') {
    return null;
  }

  const allowed = Array.isArray(allowedApps)
    ? allowedApps.map((app) => normalize(String(app)))
    : [];
  return allowed.includes(normalize(processName)) ? null : processName;
}
