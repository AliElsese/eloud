import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { RoleOfSale } from '../users/enums/role-of-sale.enum.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import type { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: {
    findByPhoneWithPassword: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };
  let jwtService: { signAsync: ReturnType<typeof vi.fn> };
  let configService: { get: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    usersService = {
      findByPhoneWithPassword: vi.fn(),
      findOne: vi.fn(),
    };
    jwtService = {
      signAsync: vi.fn().mockResolvedValue('signed-jwt-token'),
    };
    configService = {
      get: vi.fn().mockReturnValue('7d'),
    };

    authService = new AuthService(
      usersService as unknown as UsersService,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
    );
  });

  it('should login with valid phone and password and strip password from response', async () => {
    const hashedPassword = await bcrypt.hash('secret123', 4);
    usersService.findByPhoneWithPassword.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      fullname: 'Ahmed Ali',
      phone: '01012345678',
      salary: 5000,
      role: UserRole.ADMIN,
      roleOfSale: RoleOfSale.WHOLESALE_AND_RETAIL,
      password: hashedPassword,
      avatar: null,
    });

    const result = await authService.login({
      phone: '01012345678',
      password: 'secret123',
    });

    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: '507f1f77bcf86cd799439011',
      phone: '01012345678',
      role: UserRole.ADMIN,
      roleOfSale: RoleOfSale.WHOLESALE_AND_RETAIL,
    });
    expect(result).toEqual({
      accessToken: 'signed-jwt-token',
      tokenType: 'Bearer',
      expiresIn: '7d',
      user: {
        _id: '507f1f77bcf86cd799439011',
        fullname: 'Ahmed Ali',
        phone: '01012345678',
        salary: 5000,
        role: UserRole.ADMIN,
        roleOfSale: RoleOfSale.WHOLESALE_AND_RETAIL,
        avatar: null,
      },
    });
    expect('password' in result.user).toBe(false);
  });

  it('should throw UnauthorizedException when user does not exist', async () => {
    usersService.findByPhoneWithPassword.mockResolvedValue(null);

    await expect(
      authService.login({ phone: '01099999999', password: 'secret123' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should throw UnauthorizedException when password is incorrect', async () => {
    const hashedPassword = await bcrypt.hash('secret123', 4);
    usersService.findByPhoneWithPassword.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      fullname: 'Ahmed Ali',
      phone: '01012345678',
      salary: 5000,
      roleOfSale: RoleOfSale.RETAIL_ONLY,
      password: hashedPassword,
      avatar: null,
    });

    await expect(
      authService.login({ phone: '01012345678', password: 'wrongpassword' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
