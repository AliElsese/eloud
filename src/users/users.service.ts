import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { isValidObjectId, type Model } from 'mongoose';
import { removeUploadedFile } from '../common/multer/file-cleanup.js';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import { RoleOfSale } from './enums/role-of-sale.enum.js';
import { UserRole } from './enums/user-role.enum.js';
import { User, type UserDocument } from './schemas/user.schema.js';

const SALT_ROUNDS = 10;

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async create(createUserDto: CreateUserDto, avatarFile?: Express.Multer.File) {
    const uploadedPath = avatarFile
      ? `/uploads/users/${avatarFile.filename}`
      : undefined;

    try {
      const existing = await this.userModel
        .findOne({ phone: createUserDto.phone })
        .lean()
        .exec();

      if (existing) {
        throw new ConflictException('A user with this phone already exists');
      }

      const hashedPassword = await bcrypt.hash(
        createUserDto.password,
        SALT_ROUNDS,
      );

      const roleOfSale =
        createUserDto.role === UserRole.ADMIN
          ? RoleOfSale.WHOLESALE_AND_RETAIL
          : createUserDto.roleOfSale!;

      const createdUser = await this.userModel.create({
        fullname: createUserDto.fullname,
        phone: createUserDto.phone,
        salary: createUserDto.salary ?? null,
        role: createUserDto.role,
        roleOfSale,
        password: hashedPassword,
        avatar: uploadedPath ?? createUserDto.avatar ?? null,
      });

      const userObject = createdUser.toObject();
      const { password: _password, ...safeUser } = userObject;
      return safeUser;
    } catch (error) {
      if (uploadedPath) {
        await removeUploadedFile(uploadedPath);
      }
      throw error;
    }
  }

  async findAll() {
    return this.userModel.find().sort({ createdAt: -1 }).lean().exec();
  }

  async findOne(id: string) {
    this.ensureValidId(id);

    const user = await this.userModel.findById(id).lean().exec();
    if (!user) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }
    return user;
  }

  async findByPhoneWithPassword(phone: string) {
    return this.userModel
      .findOne({ phone: phone.trim() })
      .select('+password')
      .lean()
      .exec();
  }

  async update(
    id: string,
    updateUserDto: UpdateUserDto,
    avatarFile?: Express.Multer.File,
  ) {
    const uploadedPath = avatarFile
      ? `/uploads/users/${avatarFile.filename}`
      : undefined;

    try {
      this.ensureValidId(id);

      const existingUser = await this.userModel.findById(id).lean().exec();
      if (!existingUser) {
        throw new NotFoundException(`User with ID "${id}" not found`);
      }

      if (updateUserDto.phone && updateUserDto.phone !== existingUser.phone) {
        const phoneOwner = await this.userModel
          .findOne({ phone: updateUserDto.phone })
          .lean()
          .exec();
        if (phoneOwner) {
          throw new ConflictException('A user with this phone already exists');
        }
      }

      const updatePayload: Partial<User> = {};

      if (updateUserDto.fullname !== undefined) {
        updatePayload.fullname = updateUserDto.fullname;
      }
      if (updateUserDto.phone !== undefined) {
        updatePayload.phone = updateUserDto.phone;
      }
      const effectiveRole = updateUserDto.role ?? existingUser.role;
      if (updateUserDto.role !== undefined) {
        updatePayload.role = updateUserDto.role;
      }

      if (effectiveRole === UserRole.ADMIN) {
        updatePayload.roleOfSale = RoleOfSale.WHOLESALE_AND_RETAIL;
        if (updateUserDto.salary !== undefined) {
          updatePayload.salary = updateUserDto.salary;
        }
      } else {
        if (updateUserDto.roleOfSale !== undefined) {
          updatePayload.roleOfSale = updateUserDto.roleOfSale;
        }
        if (updateUserDto.salary !== undefined) {
          updatePayload.salary = updateUserDto.salary;
        } else if (
          existingUser.salary === null ||
          existingUser.salary === undefined
        ) {
          throw new BadRequestException('salary is required for employee role');
        }
      }
      if (updateUserDto.avatar !== undefined) {
        updatePayload.avatar = updateUserDto.avatar;
      }

      if (updateUserDto.password) {
        updatePayload.password = await bcrypt.hash(
          updateUserDto.password,
          SALT_ROUNDS,
        );
      }

      if (uploadedPath) {
        updatePayload.avatar = uploadedPath;
      }

      const updatedUser = await this.userModel
        .findByIdAndUpdate(id, updatePayload, {
          new: true,
          runValidators: true,
        })
        .lean()
        .exec();

      if (uploadedPath && existingUser.avatar) {
        await removeUploadedFile(existingUser.avatar);
      }

      return updatedUser;
    } catch (error) {
      if (uploadedPath) {
        await removeUploadedFile(uploadedPath);
      }
      throw error;
    }
  }

  async remove(id: string) {
    this.ensureValidId(id);

    const deletedUser = await this.userModel
      .findByIdAndDelete(id)
      .lean()
      .exec();

    if (!deletedUser) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }

    if (deletedUser.avatar) {
      await removeUploadedFile(deletedUser.avatar);
    }

    return { message: 'User deleted successfully' };
  }

  private ensureValidId(id: string) {
    if (!isValidObjectId(id)) {
      throw new BadRequestException(`Invalid user ID: "${id}"`);
    }
  }
}
