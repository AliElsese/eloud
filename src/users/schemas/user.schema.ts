import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { RoleOfSale } from '../enums/role-of-sale.enum.js';
import { UserRole } from '../enums/user-role.enum.js';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, trim: true })
  fullname: string;

  @Prop({ required: true, unique: true, trim: true })
  phone: string;

  @Prop({ type: String, required: false, default: null })
  avatar?: string | null;

  @Prop({ type: Number, required: false, min: 0, default: null })
  salary?: number | null;

  @Prop({ required: true, select: false })
  password: string;

  @Prop({
    type: String,
    enum: Object.values(UserRole),
    required: true,
    default: UserRole.EMPLOYEE,
  })
  role: UserRole;

  @Prop({
    type: String,
    enum: Object.values(RoleOfSale),
    required: true,
  })
  roleOfSale: RoleOfSale;
}

export const UserSchema = SchemaFactory.createForClass(User);
