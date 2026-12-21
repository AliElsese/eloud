import { SetMetadata } from '@nestjs/common';
import type { RoleOfSale } from '../../users/enums/role-of-sale.enum.js';

export const ROLES_KEY = 'roles';

export const Roles = (...roles: RoleOfSale[]) => SetMetadata(ROLES_KEY, roles);
