import type { Request } from 'express';
import type { RoleOfSale } from '../../users/enums/role-of-sale.enum.js';
import type { UserRole } from '../../users/enums/user-role.enum.js';

export interface JwtPayload {
  sub: string;
  phone: string;
  role: UserRole;
  roleOfSale: RoleOfSale;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
}
