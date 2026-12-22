import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Reflector } from '@nestjs/core';
import type { JwtService } from '@nestjs/jwt';
import { RoleOfSale } from '../../users/enums/role-of-sale.enum.js';
import { UserRole } from '../../users/enums/user-role.enum.js';
import type { AuthenticatedRequest } from '../interfaces/jwt-payload.interface.js';
import { AuthGuard } from './auth.guard.js';

describe('AuthGuard', () => {
  let guard: AuthGuard;
  let jwtService: { verifyAsync: ReturnType<typeof vi.fn> };
  let reflector: { getAllAndOverride: ReturnType<typeof vi.fn> };
  let configService: { getOrThrow: ReturnType<typeof vi.fn> };

  const createContext = (request: Partial<AuthenticatedRequest>) =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    jwtService = { verifyAsync: vi.fn() };
    reflector = { getAllAndOverride: vi.fn().mockReturnValue(false) };
    configService = { getOrThrow: vi.fn().mockReturnValue('test-secret') };

    guard = new AuthGuard(
      jwtService as unknown as JwtService,
      reflector as unknown as Reflector,
      configService as unknown as ConfigService,
    );
  });

  it('should allow access to @Public() routes without a token', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    const ctx = createContext({ headers: {} });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('should throw UnauthorizedException when Authorization header is missing', async () => {
    const ctx = createContext({ headers: {} });

    await expect(guard.canActivate(ctx)).rejects.toThrow(
      new UnauthorizedException('Authorization token is required'),
    );
  });

  it('should throw UnauthorizedException when Authorization header is not Bearer', async () => {
    const ctx = createContext({ headers: { authorization: 'Basic abc123' } });

    await expect(guard.canActivate(ctx)).rejects.toThrow(
      new UnauthorizedException(
        'Authorization header must use Bearer token format',
      ),
    );
  });

  it('should attach user payload and return true for a valid token', async () => {
    const payload = {
      sub: '507f1f77bcf86cd799439011',
      phone: '01012345678',
      role: UserRole.EMPLOYEE,
      roleOfSale: RoleOfSale.RETAIL_ONLY,
    };
    jwtService.verifyAsync.mockResolvedValue(payload);
    const request: Partial<AuthenticatedRequest> = {
      headers: { authorization: 'Bearer valid-token' },
    };
    const ctx = createContext(request);

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(request.user).toEqual(payload);
  });

  it('should throw UnauthorizedException with expired message on TokenExpiredError', async () => {
    const expiredError = new Error('jwt expired');
    expiredError.name = 'TokenExpiredError';
    jwtService.verifyAsync.mockRejectedValue(expiredError);

    const ctx = createContext({
      headers: { authorization: 'Bearer expired-token' },
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(
      new UnauthorizedException('Token has expired'),
    );
  });
});
