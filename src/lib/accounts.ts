import bcrypt from 'bcryptjs';

type Role = 'admin' | 'demo';

export async function authenticateAccount(email: string, password: string) {
  const adminEmail = process.env.HFME_ADMIN_EMAIL?.trim().toLowerCase();
  const demoEmail = process.env.HFME_DEMO_EMAIL?.trim().toLowerCase();
  // Reject ambiguous configuration so a public demo password can never authenticate a private account.
  if (adminEmail && adminEmail === demoEmail) return null;

  const role: Role | null = email === adminEmail ? 'admin' : email === demoEmail ? 'demo' : null;
  if (!role) return null;

  const hash = role === 'admin' ? process.env.HFME_ADMIN_PASSWORD_HASH : process.env.HFME_DEMO_PASSWORD_HASH;
  if (!hash || !await bcrypt.compare(password, hash)) return null;

  return { id: `hfme-${role}`, email, role, name: role === 'admin' ? 'Administrator' : 'Demo user' };
}
