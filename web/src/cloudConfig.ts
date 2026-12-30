/**
 * Where the encrypted copy lives.
 *
 * The key below is the project's anonymous key. It is public by design — it
 * ships in every copy of the app and anybody can read it. It gets nobody in:
 * the table itself has every grant revoked (reading it answers "permission
 * denied"), and the only six functions it may call each require something that
 * exists solely on her phone — the token derived from her password, or the one
 * derived from her recovery code. A copy of this file is not a way in.
 *
 * The role it signs as is `anon`, which is the role the functions were tested
 * under. The newer `sb_publishable_…` key stands for the same role; the older
 * JWT is used here because every Supabase data endpoint accepts it, including
 * ones that predate publishable keys.
 */
export const CLOUD = {
  url: 'https://ymkeuxgiktvpdahvmczy.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlta2V1eGdpa3R2cGRhaHZtY3p5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2MjY2MTYsImV4cCI6MjExMTIwMjYxNn0.cc2FknSQWUK32x0kwdpkREWQxKSIYTxMKCatqG644tE',
} as const;

/** The row is keyed by the username she types, tidied but not hashed. */
export function normaliseUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '.');
}
