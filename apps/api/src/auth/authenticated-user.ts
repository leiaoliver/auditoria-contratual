import type { Role } from '../generated/prisma/client.js';

/** Identidade que vem do token assinado. A regional nunca vem do request. */
export interface AuthenticatedUser {
  id: string;
  name: string;
  role: Role;
  regional: string;
}

export interface TokenPayload {
  sub: string;
  name: string;
  role: Role;
  regional: string;
}
