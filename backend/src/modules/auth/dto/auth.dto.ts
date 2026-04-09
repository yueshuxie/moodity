import { IsEmail, IsString, MinLength, MaxLength, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { Matches } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: '张三', description: '用户名，长度2-50个字符' })
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  @Matches(/\S/, { message: '用户名不能全部是空格' })
  name: string;

  @ApiProperty({ example: 'user@example.com', description: '邮箱地址' })
  @IsEmail()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  email: string;

  @ApiProperty({
    example: 'Password123!',
    description: '密码，最少8个字符，最多100个字符',
    minLength: 8,
    maxLength: 100
  })
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  @Matches(/^(?=.*[a-zA-Z])(?=.*\d)[^\s]{8,100}$/, {
    message: '密码需包含字母与数字，且长度在8-100位',
  })
  password: string;

  @ApiProperty({
    example: '123456',
    description: '邮箱验证码（6位数字，注册必填）'
  })
  @IsString()
  @Matches(/^\d{6}$/, { message: '验证码必须是6位数字' })
  verificationCode: string;

  @ApiPropertyOptional({
    example: 'MU2K9X7P',
    description: '推荐码（可选，输入可获得额外10个灵感值）'
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z0-9]{8}$/, {
    message: '推荐码格式不正确，需为8位字母或数字',
  })
  referralCode?: string;
}

export class LoginDto {
  @ApiProperty({ example: 'user@example.com', description: '邮箱地址' })
  @IsEmail()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  email: string;

  @ApiProperty({ example: 'Password123!', description: '密码' })
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  @Matches(/^(?=.*[a-zA-Z])(?=.*\d)[^\s]{8,100}$/, {
    message: '密码需包含字母与数字，且长度在8-100位',
  })
  password: string;
}

export class RefreshTokenDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '刷新令牌'
  })
  @IsString()
  refreshToken: string;
}

export class SendVerificationCodeDto {
  @ApiProperty({
    example: 'user@example.com',
    description: '邮箱地址'
  })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({
    enum: ['register', 'reset_password', 'change_email'],
    example: 'register',
    description: '验证码用途：register-注册，reset_password-重置密码，change_email-更换邮箱'
  })
  @IsOptional()
  @IsEnum(['register', 'reset_password', 'change_email'])
  purpose?: 'register' | 'reset_password' | 'change_email';
}

export class VerifyCodeDto {
  @ApiProperty({
    example: 'user@example.com',
    description: '邮箱地址'
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    example: '123456',
    description: '6位数字验证码'
  })
  @IsString()
  code: string;

  @ApiPropertyOptional({
    enum: ['register', 'reset_password', 'change_email'],
    example: 'register',
    description: '验证码用途：register-注册，reset_password-重置密码，change_email-更换邮箱'
  })
  @IsOptional()
  @IsEnum(['register', 'reset_password', 'change_email'])
  purpose?: 'register' | 'reset_password' | 'change_email';
}

export class UpdateCreatorInfoStorageDto {
  @ApiProperty({
    enum: ['local_only', 'server_encrypted'],
    example: 'server_encrypted',
    description: '实名信息保存策略：local_only-仅保存在本地，server_encrypted-加密存储在服务器'
  })
  @IsString()
  storageMode: 'local_only' | 'server_encrypted';
}
