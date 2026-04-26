const NAME_REGEX = /^[\p{L}\p{N}\p{P}\p{Zs}]+$/u;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)\S{8,100}$/;
const VERIFICATION_CODE_REGEX = /^\d{6}$/;
const REFERRAL_CODE_REGEX = /^[A-Z0-9]{8}$/;
const CHINESE_ID_REGEX = /^\d{17}[\dXx]$|^\d{15}$/;
const GENERIC_ID_REGEX = /^[A-Za-z0-9]{6,32}$/;
const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F-\u009F]/g;

export const FORM_LIMITS = {
  usernameMinLength: 2,
  usernameMaxLength: 50,
  passwordMinLength: 8,
  passwordMaxLength: 100,
  verificationCodeLength: 6,
  referralCodeLength: 8,
  creationPromptMaxLength: 1000,
  creatorNameMaxLength: 50,
  creatorBioMaxLength: 500,
  copyrightOwnerNameMaxLength: 50,
  copyrightOwnerRegionMaxLength: 120,
  idNumberMaxLength: 32,
} as const;

type ValidationResult = {
  value: string;
  error: string;
};

type ValidationSuccess = {
  value: string;
  error: null;
};

type ValidationResponse = ValidationResult | ValidationSuccess;

function makeResult(value: string, error?: string): ValidationResponse {
  return {
    value,
    error: error || null,
  };
}

function normalizeLineBreaks(value: string): string {
  return value.replace(/\r\n?/g, "\n");
}

export function normalizeEmail(value: string): string {
  return (value || "").trim().toLowerCase();
}

export function sanitizeSingleLineInput(
  value: string,
  maxLength: number,
): string {
  return value
    .replace(CONTROL_CHAR_REGEX, "")
    .replace(/[\r\n]/g, " ")
    .slice(0, maxLength)
    .trimStart()
    .trimEnd();
}

export function sanitizePromptInput(value: string, maxLength: number): string {
  return normalizeLineBreaks(value)
    .replace(CONTROL_CHAR_REGEX, "")
    .slice(0, maxLength);
}

export function validateEmail(rawEmail: string): ValidationResponse {
  const value = normalizeEmail(rawEmail);
  if (!value) {
    return makeResult(value, "请输入邮箱");
  }
  if (!EMAIL_REGEX.test(value)) {
    return makeResult(value, "请输入有效的邮箱地址");
  }
  return makeResult(value, null);
}

export function validatePassword(rawPassword: string): ValidationResponse {
  const value = (rawPassword || "").trim();
  if (!value) {
    return makeResult(value, "请输入密码");
  }
  if (value.length < FORM_LIMITS.passwordMinLength) {
    return makeResult(value, "密码至少8个字符");
  }
  if (value.length > FORM_LIMITS.passwordMaxLength) {
    return makeResult(value, "密码不能超过100个字符");
  }
  if (!PASSWORD_REGEX.test(value)) {
    return makeResult(value, "密码需包含字母与数字，且不能包含空格");
  }
  return makeResult(value, null);
}

export function validateUsername(rawName: string): ValidationResponse {
  const value = sanitizeSingleLineInput(rawName, FORM_LIMITS.usernameMaxLength);
  if (!value) {
    return makeResult(value, "请输入用户名");
  }
  if (value.length < FORM_LIMITS.usernameMinLength) {
    return makeResult(value, "用户名至少2个字符");
  }
  if (!NAME_REGEX.test(value)) {
    return makeResult(value, "用户名只能包含字母、数字或常见符号");
  }
  return makeResult(value, null);
}

export function validateVerificationCode(rawCode: string): ValidationResponse {
  const value = (rawCode || "").replace(/\s/g, "");
  if (!value) {
    return makeResult(value, "请输入验证码");
  }
  if (!VERIFICATION_CODE_REGEX.test(value)) {
    return makeResult(value, "验证码需为6位数字");
  }
  return makeResult(value, null);
}

export function normalizeReferralCode(rawCode: string): string {
  return (rawCode || "").replace(/\s/g, "").toUpperCase();
}

export function validateReferralCode(rawCode: string): ValidationResponse {
  const value = normalizeReferralCode(rawCode);
  if (!value) {
    return makeResult(value, "请输入推荐码");
  }
  if (!REFERRAL_CODE_REGEX.test(value)) {
    return makeResult(value, "推荐码格式不正确（需为8位字母或数字）");
  }
  return makeResult(value, null);
}

export function validateCreationPrompt(rawPrompt: string): ValidationResponse {
  const value = sanitizePromptInput(
    rawPrompt,
    FORM_LIMITS.creationPromptMaxLength,
  );
  const normalized = value.trim();
  if (normalized.length === 0) {
    return makeResult(value, null);
  }
  if (value.length > FORM_LIMITS.creationPromptMaxLength) {
    return makeResult(value, "描述内容超过1000字");
  }
  return makeResult(value, null);
}

export function validateCreatorName(rawName: string): ValidationResponse {
  const value = sanitizeSingleLineInput(rawName, FORM_LIMITS.creatorNameMaxLength);
  if (!value) {
    return makeResult(value, "昵称不能为空");
  }
  if (value.length > FORM_LIMITS.creatorNameMaxLength) {
    return makeResult(value, "昵称不能超过50个字符");
  }
  return makeResult(value, null);
}

export function validateCreatorBio(rawBio: string): ValidationResponse {
  const value = sanitizeSingleLineInput(rawBio, FORM_LIMITS.creatorBioMaxLength);
  return makeResult(value, null);
}

export function validateCopyrightOwnerName(rawOwnerName: string): ValidationResponse {
  const value = sanitizeSingleLineInput(rawOwnerName, FORM_LIMITS.copyrightOwnerNameMaxLength);
  if (!value) {
    return makeResult(value, "请输入名称");
  }
  if (value.length < 2) {
    return makeResult(value, "名称至少2个字符");
  }
  if (value.length > FORM_LIMITS.copyrightOwnerNameMaxLength) {
    return makeResult(value, "名称不能超过50个字符");
  }
  if (!NAME_REGEX.test(value)) {
    return makeResult(value, "名称包含了不支持的字符");
  }
  return makeResult(value, null);
}

export function validateCopyrightIdNumber(rawIdNumber: string): ValidationResponse {
  const value = sanitizeSingleLineInput(rawIdNumber, FORM_LIMITS.idNumberMaxLength);
  if (!value) {
    return makeResult(value, "请输入身份证明");
  }
  if (
    !(CHINESE_ID_REGEX.test(value) ||
      GENERIC_ID_REGEX.test(value) ||
      EMAIL_REGEX.test(value))
  ) {
    return makeResult(value, "身份证明格式不正确");
  }
  return makeResult(value, null);
}

export function validateCopyrightRegion(rawRegion: string): ValidationResponse {
  const value = sanitizeSingleLineInput(rawRegion, FORM_LIMITS.copyrightOwnerRegionMaxLength);
  if (!value) {
    return makeResult(value, "请输入其他信息");
  }
  if (value.length < 2) {
    return makeResult(value, "其他信息至少2个字符");
  }
  if (value.length > FORM_LIMITS.copyrightOwnerRegionMaxLength) {
    return makeResult(value, "其他信息不能超过120个字符");
  }
  return makeResult(value, null);
}
