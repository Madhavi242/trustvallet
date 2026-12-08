import bcrypt from "bcryptjs";

const COST = 12;

// A real bcrypt hash of a random string. Used when the email does not exist,
// so a failed login takes the same time whether or not the account exists.
const DUMMY_HASH = "$2b$12$T1nxAknX84uSbc2WHnz7VOig3v17ozgX8S.Po9M7e9hT0znxeKvxa";

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COST);
}

export async function checkPassword(password: string, hash: string | null): Promise<boolean> {
  if (!hash) {
    await bcrypt.compare(password, DUMMY_HASH);
    return false;
  }
  return bcrypt.compare(password, hash);
}
