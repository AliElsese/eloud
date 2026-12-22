import { type ExecutionContext, ForbiddenException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { RoleOfSale } from '../../users/enums/role-of-sale.enum.js';
import { UserRole } from '../../users/enums/user-role.enum.js';
import type { AuthenticatedRequest } from '../interfaces/jwt-payload.interface.js';
import { RolesGuard } from './roles.guard.js';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: { getAllAndOverride: ReturnType<typeof vi.fn> };

  const createContext = (role?: UserRole) =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: (): Partial<AuthenticatedRequest> => ({
          user: role
            ? {
                sub: '507f1f77bcf86cd799439011',
                phone: '01012345678',
                role,
                roleOfSale: RoleOfSale.RETAIL_ONLY,
              }
            : undefined,
        }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    reflector = { getAllAndOverride: vi.fn() };
    guard = new RolesGuard(reflector as unknown as Reflector);
  });

  it('should allow access when no @Roles metadata is set', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(createContext(UserRole.EMPLOYEE))).toBe(true);
  });

  it('should allow admin on admin-only route', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);
    expect(guard.canActivate(createContext(UserRole.ADMIN))).toBe(true);
  });

  it('should block employee on admin-only route with ForbiddenException', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);
    expect(() => guard.canActivate(createContext(UserRole.EMPLOYEE))).toThrow(
      new ForbiddenException(
        'You do not have permission to access this resource',
      ),
    );
  });

  it('should allow employee when both admin and employee are permitted', () => {
    reflector.getAllAndOverride.mockReturnValue([
      UserRole.ADMIN,
      UserRole.EMPLOYEE,
    ]);
    expect(guard.canActivate(createContext(UserRole.EMPLOYEE))).toBe(true);
  });
});
