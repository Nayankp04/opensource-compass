export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidGitHubUsername(username: string): boolean {
  if (!username.trim()) return true;
  return /^[a-zA-Z0-9-]+$/.test(username.trim()) && username.length <= 39;
}

export function isValidUrl(url: string): boolean {
  if (!url.trim()) return true;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}
