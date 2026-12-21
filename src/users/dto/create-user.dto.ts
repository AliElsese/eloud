import { Type } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { RoleOfSale } from '../enums/role-of-sale.enum.js';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(100)
  fullname: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^[0-9+\-\s]{8,15}$/, {
    message: 'phone must be a valid phone number (8 to 15 characters)',
  })
  phone: string;

  @IsOptional()
  @IsString()
  avatar?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  salary: number;

  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  @MaxLength(64)
  password: string;

  @IsEnum(RoleOfSale, {
    message: `roleOfSale must be one of: ${Object.values(RoleOfSale).join(', ')}`,
  })
  roleOfSale: RoleOfSale;
}
