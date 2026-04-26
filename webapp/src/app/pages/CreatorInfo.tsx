import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, Camera, Save, Mail } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { UserAvatar } from "../components/UserAvatar";
import { toast } from "sonner";
import { ApiError, uploadFile, userApi, getAccessToken } from "../services/api";
import {
  FORM_LIMITS,
  sanitizeSingleLineInput,
  validateCreatorBio,
  validateCreatorName,
} from "../services/formValidation";

const CREATOR_PROFILE_DRAFT_KEY = 'gm_creator_profile_draft_v1';
const MAX_AVATAR_FILE_SIZE_BYTES = 100 * 1024;
const MAX_AVATAR_FILE_SIZE_LABEL = '100KB';
const MAX_AVATAR_DIMENSION = 1024;
const MIN_AVATAR_DIMENSION = 120;

interface CreatorProfileDraft {
  name: string;
  bio: string;
}

function base64UrlDecode(raw: string): string | null {
  if (!raw) {
    return null;
  }

  try {
    const normalized = raw.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    return atob(padded);
  } catch {
    return null;
  }
}

function getCreatorScope(): string {
  const token = getAccessToken();
  if (!token) {
    return "guest";
  }

  const parts = token.split(".");
  if (parts.length < 2) {
    return "guest";
  }

  const payloadRaw = base64UrlDecode(parts[1]);
  if (!payloadRaw) {
    return "guest";
  }

  try {
    const payload = JSON.parse(payloadRaw) as {
      sub?: string;
      userId?: string;
      id?: string;
      uid?: string;
      email?: string;
    };
    const rawScope =
      payload.sub ||
      payload.userId ||
      payload.id ||
      payload.uid ||
      payload.email ||
      "guest";
    return rawScope.trim().replace(/[^a-zA-Z0-9_.-]/g, "_") || "guest";
  } catch {
    return "guest";
  }
}

function getCreatorProfileDraftStorageKey() {
  return `${CREATOR_PROFILE_DRAFT_KEY}_${getCreatorScope()}`;
}

function loadCreatorProfileDraft(): CreatorProfileDraft | null {
  const raw = localStorage.getItem(getCreatorProfileDraftStorageKey());
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as CreatorProfileDraft;
    return {
      name: parsed.name || "",
      bio: parsed.bio || "",
    };
  } catch {
    return null;
  }
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const imageUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(imageUrl);
      resolve(image);
    };
    image.onerror = (error) => {
      URL.revokeObjectURL(imageUrl);
      reject(error);
    };

    image.src = imageUrl;
  });
}

function createBlobFromCanvas(
  canvas: HTMLCanvasElement,
  quality: number,
  type: string,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("压缩失败：无法生成图片文件"));
          return;
        }

        resolve(blob);
      },
      type,
      quality,
    );
  });
}

async function compressImageToTarget(
  file: File,
  maxBytes: number,
): Promise<{ file: File; compressed: boolean }> {
  if (!file.type.startsWith("image/")) {
    throw new Error("仅支持图片文件");
  }

  if (file.size <= maxBytes) {
    return { file, compressed: false };
  }

  const image = await loadImage(file);
  const targetType = "image/jpeg";
  const basename = file.name ? file.name.replace(/\.[^.]+$/, "") : "avatar";

  let width = image.width;
  let height = image.height;
  const ratio = Math.min(
    1,
    MAX_AVATAR_DIMENSION / Math.max(width, height),
  );

  width = Math.max(1, Math.round(width * ratio));
  height = Math.max(1, Math.round(height * ratio));

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("压缩失败：不支持 Canvas");
  }

  let quality = 0.92;
  let lastBlob: Blob | null = null;

  for (let attempt = 0; attempt < 12; attempt += 1) {
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(image, 0, 0, width, height);

    const blob = await createBlobFromCanvas(canvas, quality, targetType);
    if (blob.size <= maxBytes) {
      return {
        file: new File([blob], `${basename}.jpg`, {
          type: targetType,
        }),
        compressed: true,
      };
    }

    lastBlob = blob;
    if (quality > 0.45) {
      quality = Math.max(0.35, quality - 0.12);
      continue;
    }

    const nextWidth = Math.max(MIN_AVATAR_DIMENSION, Math.floor(width * 0.85));
    const nextHeight = Math.max(MIN_AVATAR_DIMENSION, Math.floor(height * 0.85));
    if (nextWidth === width && nextHeight === height) {
      break;
    }

    width = nextWidth;
    height = nextHeight;
    width = Math.max(MIN_AVATAR_DIMENSION, width);
    height = Math.max(MIN_AVATAR_DIMENSION, height);
    quality = 0.82;
  }

  if (!lastBlob) {
    throw new Error("压缩失败：图片数据不可用");
  }

  const finalSize = (lastBlob?.size || 0);
  if (finalSize <= maxBytes) {
    return {
      file: new File([lastBlob], `${basename}.jpg`, { type: targetType }),
      compressed: true,
    };
  }

  throw new Error(
    `图片压缩后仍大于${MAX_AVATAR_FILE_SIZE_LABEL}，请先选取更小体积的图片`,
  );
}

function getEmailFromToken(): string {
  const token = getAccessToken();
  if (!token) {
    return "";
  }

  const payloadPart = token.split(".")[1];
  if (!payloadPart) {
    return "";
  }

  try {
    const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const decoded = atob(padded);
    const payload = JSON.parse(decoded) as { email?: string };
    return payload.email || "";
  } catch {
    return "";
  }
}

export function CreatorInfo() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading, refreshUser } = useAuth();
  const initialProfileDraft = useMemo(() => loadCreatorProfileDraft(), []);
  const [isEditing, setIsEditing] = useState(false);
  const [resolvedEmail, setResolvedEmail] = useState<string>("");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar || "");
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [formData, setFormData] = useState<CreatorProfileDraft>({
    name: sanitizeSingleLineInput(
      initialProfileDraft?.name || user?.name || "",
      FORM_LIMITS.creatorNameMaxLength,
    ),
    bio: sanitizeSingleLineInput(
      initialProfileDraft?.bio || user?.bio || "",
      FORM_LIMITS.creatorBioMaxLength,
    ),
  });
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isAuthenticated || isLoading) {
      setResolvedEmail("");
      return;
    }

    if (user?.email) {
      setResolvedEmail(user.email);
      return;
    }

    if (getEmailFromToken()) {
      setResolvedEmail(getEmailFromToken());
      return;
    }

    if (!resolvedEmail) {
      void refreshUser();
    }
  }, [isAuthenticated, isLoading, resolvedEmail, refreshUser, user?.email]);

  useEffect(() => {
    let cancelled = false;

    if (!isAuthenticated || resolvedEmail) {
      return;
    }

    void userApi.getMe().then((freshUser) => {
      if (cancelled) return;
      if (freshUser.email) {
        setResolvedEmail(freshUser.email);
      }
    }).catch(() => {
      // Keep fallback text only.
    });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, resolvedEmail, user?.email]);

  useEffect(() => {
    setAvatarUrl(user?.avatar || "");
    setFormData({
      name: sanitizeSingleLineInput(
        initialProfileDraft?.name || user?.name || "",
        FORM_LIMITS.creatorNameMaxLength,
      ),
      bio: sanitizeSingleLineInput(
        initialProfileDraft?.bio || user?.bio || "",
        FORM_LIMITS.creatorBioMaxLength,
      ),
    });
  }, [initialProfileDraft, user?.avatar, user?.bio, user?.name]);

  const handleAvatarButtonClick = () => {
    if (!isAuthenticated || isLoading || isUploadingAvatar) {
      return;
    }
    if (!isEditing) {
      setIsEditing(true);
    }
    avatarInputRef.current?.click();
  };

  const handleAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      toast.error("请上传图片文件");
      return;
    }

    let uploadImage = file;

    if (file.size > MAX_AVATAR_FILE_SIZE_BYTES) {
      try {
        const { file: compressedFile, compressed } = await compressImageToTarget(file, MAX_AVATAR_FILE_SIZE_BYTES);
        uploadImage = compressedFile;
        if (compressed) {
          toast.success(`图片体积较大，已自动压缩到小于${MAX_AVATAR_FILE_SIZE_LABEL}`);
        }
      } catch (compressError) {
        toast.error((compressError as Error)?.message || "图片压缩失败");
        return;
      }
    }

    setIsUploadingAvatar(true);
    try {
      const uploadResult = await uploadFile(uploadImage);
      const nextAvatarUrl = uploadResult.cdnUrl || uploadResult.url;
      const updated = await userApi.updateProfile({ avatar: nextAvatarUrl });
      setAvatarUrl(updated.avatar || nextAvatarUrl);
      await refreshUser();
      toast.success("头像更新成功");
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 401) {
        toast.error("更新失败：登录状态异常，请重新登录");
      } else if (
        error instanceof ApiError &&
        (error.statusCode === 404 ||
          error.statusCode === 405 ||
          /账号未登录或状态异常/i.test(error.message || ""))
      ) {
        toast.error(
          "更新失败：当前后端未提供用户资料更新接口，请检查服务端版本是否支持该功能（需要支持 PUT /users/me）",
        );
      } else {
        toast.error((error as Error)?.message || "头像更新失败");
      }
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSave = async () => {
    if (isSavingProfile) {
      return;
    }

    const nameValidation = validateCreatorName(formData.name);
    if (nameValidation.error) {
      toast.error(nameValidation.error);
      return;
    }

    const bioValidation = validateCreatorBio(formData.bio);
    if (bioValidation.error) {
      toast.error(bioValidation.error);
      return;
    }

    setIsSavingProfile(true);
    try {
      const normalizedProfile = {
        name: nameValidation.value,
        bio: bioValidation.value,
      };

      await userApi.updateProfile(normalizedProfile);
      await refreshUser();
      localStorage.setItem(
        getCreatorProfileDraftStorageKey(),
        JSON.stringify(normalizedProfile),
      );
      setFormData(normalizedProfile);
      setIsEditing(false);
      toast.success("资料已更新");
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.statusCode === 404 || error.statusCode === 405 || /未支持|不支持|缺少/.test(error.message || ""))
      ) {
        localStorage.setItem(
          getCreatorProfileDraftStorageKey(),
          JSON.stringify({
            name: nameValidation.value,
            bio: bioValidation.value,
          }),
        );
        setFormData({
          name: nameValidation.value,
          bio: bioValidation.value,
        });
        setIsEditing(false);
        toast.success("后端未提供资料更新能力，已本地保存当前信息");
        return;
      }

      toast.error((error as Error)?.message || "资料保存失败");
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white sticky top-0 z-10 shadow-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-xl font-semibold">创作者信息</h1>
          {isEditing ? (
              <button
              onClick={handleSave}
              disabled={isSavingProfile}
              aria-busy={isSavingProfile}
              className="flex items-center gap-1 text-indigo-600 hover:text-indigo-700 font-medium"
            >
              <Save className="w-5 h-5" />
              保存
            </button>
          ) : (
            <button
              onClick={() => setIsEditing(true)}
              className="text-indigo-600 hover:text-indigo-700 font-medium"
            >
              编辑
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* 公开信息 */}
        <div className="bg-white rounded-2xl p-4">
          <h3 className="text-base font-semibold text-gray-900 mb-4">公开信息</h3>
          
          {/* 头像 */}
          <div className="flex items-center gap-4 mb-4">
            <div className="relative">
              <UserAvatar
                src={avatarUrl || user?.avatar}
                name={user?.name}
                className="w-20 h-20"
              />
              <button
                type="button"
                onClick={handleAvatarButtonClick}
                disabled={isUploadingAvatar || isLoading}
                aria-label="更新头像"
                className={`absolute bottom-0 right-0 w-7 h-7 rounded-full flex items-center justify-center text-white shadow-lg ${isUploadingAvatar || isLoading ? "bg-indigo-400 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700"} disabled:opacity-70`}
              >
                <Camera className="w-4 h-4" />
              </button>
              <input
                type="file"
                ref={avatarInputRef}
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
            </div>
            <div className="flex-1">
              <p className="text-sm text-gray-500 mb-1">头像</p>
              <p className="text-sm text-gray-900">当前沿用账号头像</p>
            </div>
          </div>

          {/* 昵称 */}
          <div className="mb-4">
            <label className="block text-sm text-gray-500 mb-2">昵称</label>
            {isEditing ? (
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      name: sanitizeSingleLineInput(
                        e.target.value,
                        FORM_LIMITS.creatorNameMaxLength,
                      ),
                    })
                  }
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
            ) : (
              <p className="text-base text-gray-900">{formData.name}</p>
            )}
          </div>

          {/* 个人简介 */}
          <div>
            <label className="block text-sm text-gray-500 mb-2">个人简介</label>
            {isEditing ? (
                <textarea
                  value={formData.bio}
                  onChange={(e) =>
                  setFormData({
                    ...formData,
                    bio: sanitizeSingleLineInput(
                      e.target.value,
                      FORM_LIMITS.creatorBioMaxLength,
                    ),
                  })
                  }
                  rows={3}
                placeholder="介绍一下自己吧..."
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 resize-none"
              />
            ) : (
              <p className="text-base text-gray-900">{formData.bio || "未填写"}</p>
            )}
          </div>
        </div>

        {/* 账号信息 */}
        <div className="bg-white rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-4">
            <Mail className="w-4 h-4 text-indigo-600" />
            <h3 className="text-base font-semibold text-gray-900">账号信息</h3>
          </div>
          <div className="rounded-xl bg-gray-50 px-4 py-3">
            <p className="text-sm text-gray-500 mb-1">邮箱</p>
            <p className="text-base text-gray-900 break-all">
              {isLoading
                ? "正在读取用户信息"
                : isAuthenticated
                ? resolvedEmail || user?.email || getEmailFromToken() || "邮箱信息同步中"
                : "未登录"}
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
