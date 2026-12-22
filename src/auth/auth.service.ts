import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UserRole } from '../users/enums/user-role.enum.js';
import { UsersService } from '../users/users.service.js';
import type { LoginDto } from './dto/login.dto.js';
import type { JwtPayload } from './interfaces/jwt-payload.interface.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(loginDto: LoginDto) {
    const user = await this.usersService.findByPhoneWithPassword(
      loginDto.phone,
    );

    if (!user) {
      throw new UnauthorizedException('Invalid phone or password');
    }

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid phone or password');
    }

    const payload: JwtPayload = {
      sub: user._id.toString(),
      phone: user.phone,
      role: user.role ?? UserRole.EMPLOYEE,
      roleOfSale: user.roleOfSale,
    };

    const accessToken = await this.jwtService.signAsync(payload);
    const expiresIn = this.configService.get<string>('JWT_EXPIRES_IN') ?? '7d';
    const { password: _password, ...safeUser } = user;

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn,
      user: safeUser,
    };
  }

  async getProfile(userId: string) {
    return this.usersService.findOne(userId);
  }
}
