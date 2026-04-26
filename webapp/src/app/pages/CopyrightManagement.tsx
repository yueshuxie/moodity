import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import {
  ArrowLeft,
  Shield,
  CheckCircle,
  AlertCircle,
  Search,
  Filter,
  FileSignature,
  X,
  Save,
} from "lucide-react";
import { FrontendMusic, adaptMusic } from "../config/adapters";
import { musicApi, copyrightApi, MusicCopyrightStatus } from "../services/api";
import {
  loadCopyrightOwnerProfile,
  saveCopyrightOwnerProfile,
} from "../services/copyrightOwner";
import { toast } from "sonner";
import {
  FORM_LIMITS,
  sanitizeSingleLineInput,
  validateCopyrightOwnerName,
  validateCopyrightIdNumber,
  validateCopyrightRegion,
} from "../services/formValidation";
import {
  getCopyrightStatusMeta,
  resolveCopyrightDisplayStatus,
} from "../services/copyrightStatus";
import {
  getCopyrightManagementCache,
  mergeCopyrightManagementStatusCache,
  setCopyrightManagementCache,
} from "../services/copyrightViewCache";

type CopyrightStatus = "all" | "anchored" | "pending" | "unclaimed";

function truncateDisplayText(value: string | undefined | null, maxLength: number) {
  const text = (value || "").trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
}

function shortHex(value?: string | null) {
  if (!value) return "";
  if (value.length <= 12) return value;
  return `${value.slice(0, 7)}...${value.slice(-5)}`;
}

export function CopyrightManagement() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const cachedManagement = getCopyrightManagementCache(user?.id);
  const [activeTab, setActiveTab] = useState<CopyrightStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [musicList, setMusicList] = useState<FrontendMusic[]>(
    () => cachedManagement?.musicList || [],
  );
  const [copyrightStatusMap, setCopyrightStatusMap] = useState<Record<string, MusicCopyrightStatus | null>>(
    () => cachedManagement?.statusMap || {},
  );
  const [showOwnerModal, setShowOwnerModal] = useState(false);
  const [storedOwnerProfile, setStoredOwnerProfile] = useState(() =>
    loadCopyrightOwnerProfile(),
  );
  const [isSavingOwnerProfile, setIsSavingOwnerProfile] = useState(false);
  const [ownerForm, setOwnerForm] = useState({
    ownerName: "",
    idNumber: "",
    ownerRegion: "",
  });

  const getDefaultOwnerProfile = () => {
    return {
      ownerName: sanitizeSingleLineInput(
        user?.name || "",
        FORM_LIMITS.copyrightOwnerNameMaxLength,
      ),
      idNumber: sanitizeSingleLineInput(
        user?.email || "",
        FORM_LIMITS.idNumberMaxLength,
      ),
      ownerRegion: "GM·共鸣",
    };
  };

  useEffect(() => {
    if (cachedManagement?.musicList?.length) {
      setMusicList(cachedManagement.musicList);
      setCopyrightStatusMap(cachedManagement.statusMap);
    }

    musicApi.listMusic({ type: 'my' }).then((result) => {
      const nextMusicList = result.items.map(adaptMusic);
      setMusicList(nextMusicList);
      setCopyrightManagementCache(
        nextMusicList,
        cachedManagement?.statusMap || {},
        user?.id,
      );
    }).catch(() => {
      if (!cachedManagement?.musicList?.length) {
        setMusicList([]);
      }
    });
  }, [user?.id]);

  useEffect(() => {
    if (musicList.length === 0) {
      setCopyrightStatusMap({});
      return;
    }

    let cancelled = false;

    void (async () => {
      const nextStatusMap: Record<string, MusicCopyrightStatus | null> = {};

      for (const music of musicList) {
        if (cancelled) return;

        try {
          nextStatusMap[music.id] = await copyrightApi.getCopyrightStatus(music.id);
        } catch {
          nextStatusMap[music.id] = null;
        }

        if (!cancelled) {
          const merged = { ...nextStatusMap };
          setCopyrightStatusMap((current) => ({ ...current, ...merged }));
          mergeCopyrightManagementStatusCache(merged, user?.id);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [musicList]);

  useEffect(() => {
    if (!showOwnerModal) {
      return;
    }

    const currentProfile = loadCopyrightOwnerProfile();
    setStoredOwnerProfile(currentProfile);
    const defaults = getDefaultOwnerProfile();
    setOwnerForm({
      ownerName: sanitizeSingleLineInput(
        currentProfile?.ownerName || defaults.ownerName,
        FORM_LIMITS.copyrightOwnerNameMaxLength,
      ),
      idNumber: sanitizeSingleLineInput(
        currentProfile?.idNumber || defaults.idNumber,
        FORM_LIMITS.idNumberMaxLength,
      ),
      ownerRegion: sanitizeSingleLineInput(
        currentProfile?.ownerRegion || defaults.ownerRegion,
        FORM_LIMITS.copyrightOwnerRegionMaxLength,
      ),
    });
  }, [showOwnerModal, user?.name, user?.email]);

  const getResolvedStatus = (music: FrontendMusic) =>
    resolveCopyrightDisplayStatus(
      copyrightStatusMap[music.id] ?? {
        isCertified: music.isCertified,
        status: music.copyrightStatus,
      },
    );

  // 过滤音乐列表
  const filteredMusic = musicList.filter((music) => {
    const status = getResolvedStatus(music);

    // 根据Tab过滤
    if (activeTab === "anchored" && status !== "anchored") return false;
    if (activeTab === "unclaimed" && status !== "unclaimed") return false;
    if (activeTab === "pending" && status !== "processing" && status !== "claimed") return false;

    // 根据搜索词过滤
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        music.title.toLowerCase().includes(query) ||
        (music.description || "").toLowerCase().includes(query)
      );
    }

    return true;
  });

  const certifiedCount = musicList.filter((m) => getResolvedStatus(m) === "anchored").length;
  const pendingCount = musicList.filter((m) => {
    const status = getResolvedStatus(m);
    return status === "processing" || status === "claimed";
  }).length;
  const uncertifiedCount = musicList.filter((m) => getResolvedStatus(m) === "unclaimed").length;
  const hasStoredOwnerProfile = Boolean(storedOwnerProfile?.identityHash);

  const ownerInfoChanged =
    hasStoredOwnerProfile &&
    (ownerForm.ownerName.trim() !==
      sanitizeSingleLineInput(storedOwnerProfile?.ownerName || "", FORM_LIMITS.copyrightOwnerNameMaxLength) ||
      ownerForm.idNumber.trim() !==
        sanitizeSingleLineInput(storedOwnerProfile?.idNumber || "", FORM_LIMITS.idNumberMaxLength) ||
      ownerForm.ownerRegion.trim() !==
        sanitizeSingleLineInput(
          storedOwnerProfile?.ownerRegion || "",
          FORM_LIMITS.copyrightOwnerRegionMaxLength,
        ));

  const handleSaveOwnerProfile = async () => {
    if (isSavingOwnerProfile) {
      return;
    }

    const ownerNameValidation = validateCopyrightOwnerName(ownerForm.ownerName);
    if (ownerNameValidation.error) {
      toast.error(ownerNameValidation.error);
      return;
    }

    const ownerIdValidation = validateCopyrightIdNumber(ownerForm.idNumber);
    if (ownerIdValidation.error) {
      toast.error(ownerIdValidation.error);
      return;
    }

    const ownerRegionValidation = validateCopyrightRegion(ownerForm.ownerRegion);
    if (ownerRegionValidation.error) {
      toast.error(ownerRegionValidation.error);
      return;
    }

    setIsSavingOwnerProfile(true);
    try {
      const savedProfile = await saveCopyrightOwnerProfile({
        ownerName: ownerNameValidation.value,
        idNumber: ownerIdValidation.value,
        ownerRegion: ownerRegionValidation.value,
      });
      setStoredOwnerProfile(savedProfile);
      setShowOwnerModal(false);
      toast.success("版权所有者信息已保存在当前设备");
    } catch (error) {
      toast.error((error as Error)?.message || "保存失败，请稍后重试");
    } finally {
      setIsSavingOwnerProfile(false);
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
          <h1 className="text-xl font-semibold">版权管理</h1>
          <div className="w-10" />
        </div>
      </div>

      <div className="p-4 pb-24 space-y-4">
        {/* 统计卡片 */}
        <div className="bg-gradient-to-r from-indigo-500 to-purple-600 rounded-2xl p-6 text-white relative overflow-hidden">
          <button
            onClick={() => setShowOwnerModal(true)}
            className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-white/16 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/24"
          >
            <FileSignature className="w-3.5 h-3.5" />
            <span>所有者信息</span>
          </button>

          <div className="flex items-center gap-3 mb-4 pr-28">
            <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold">版权保护中心</h2>
              <p className="text-sm text-white/90">区块链技术保护您的原创</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/20">
            <div>
              <p className="text-white/70 text-xs mb-1">已认证</p>
              <p className="text-2xl font-bold">{certifiedCount}</p>
            </div>
            <div>
              <p className="text-white/70 text-xs mb-1">处理中</p>
              <p className="text-2xl font-bold">{pendingCount}</p>
            </div>
            <div>
              <p className="text-white/70 text-xs mb-1">未声明</p>
              <p className="text-2xl font-bold">{uncertifiedCount}</p>
            </div>
          </div>
        </div>

        {/* 搜索栏 */}
        <div className="bg-white rounded-xl p-3">
          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2">
              <Search className="w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="搜索音乐标题或描述"
                value={searchQuery}
                onChange={(e) =>
                  setSearchQuery(
                    sanitizeSingleLineInput(e.target.value, 100),
                  )
                }
                className="flex-1 bg-transparent text-sm outline-none"
              />
            </div>
            <button className="w-10 h-10 bg-gray-50 rounded-lg flex items-center justify-center hover:bg-gray-100">
              <Filter className="w-5 h-5 text-gray-600" />
            </button>
          </div>
        </div>

        {/* 状态Tabs */}
        <div className="bg-white rounded-xl p-2">
          <div className="grid grid-cols-4 gap-2">
            <button
              onClick={() => setActiveTab("all")}
              className={`py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                activeTab === "all"
                  ? "bg-indigo-600 text-white"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              全部
            </button>
            <button
              onClick={() => setActiveTab("anchored")}
              className={`py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                activeTab === "anchored"
                  ? "bg-green-600 text-white"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              已认证
            </button>
            <button
              onClick={() => setActiveTab("pending")}
              className={`py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                activeTab === "pending"
                  ? "bg-orange-600 text-white"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              处理中
            </button>
            <button
              onClick={() => setActiveTab("unclaimed")}
              className={`py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                activeTab === "unclaimed"
                  ? "bg-gray-600 text-white"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              未声明
            </button>
          </div>
        </div>

        {/* 音乐列表 */}
        <div className="space-y-3">
          {filteredMusic.length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center">
              <p className="text-gray-400">暂无相关音乐</p>
            </div>
          ) : (
            filteredMusic.map((music) => (
              (() => {
                const status = getResolvedStatus(music);
                const statusMeta = getCopyrightStatusMeta(status);
                const statusInfo = copyrightStatusMap[music.id];

                return (
                  <div
                    key={music.id}
                    className="bg-white rounded-xl p-4 hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="text-base font-semibold text-gray-900">
                            {truncateDisplayText(music.title, 9)}
                          </h3>
                          <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full ${statusMeta.badgeClass}`}>
                            {status === "anchored" ? (
                              <CheckCircle className="w-3 h-3" />
                            ) : (
                              <AlertCircle className="w-3 h-3" />
                            )}
                            <span className="text-xs font-medium">
                              {statusMeta.shortLabel}
                            </span>
                          </div>
                        </div>
                        <p className="text-sm text-gray-600 line-clamp-1">
                          {music.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        <span>
                          {new Date(music.createdAt).toLocaleDateString("zh-CN")}
                        </span>
                        <span>{music.duration}秒</span>
                        <span>❤️ {music.resonanceCount}</span>
                      </div>

                      {status === "unclaimed" ? (
                        <button
                          onClick={() => navigate(`/copyright/${music.id}`, {
                            state: {
                              musicTitle: music.title,
                              prefetchedStatus: statusInfo ?? null,
                            },
                          })}
                          className="px-4 py-1.5 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors"
                        >
                          立即保护
                        </button>
                      ) : (
                        <button
                          onClick={() => navigate(`/copyright/${music.id}`, {
                            state: {
                              musicTitle: music.title,
                              prefetchedStatus: statusInfo ?? null,
                            },
                          })}
                          className="text-sm text-indigo-600 hover:text-indigo-700 font-medium"
                        >
                          {statusMeta.actionLabel}
                        </button>
                      )}
                    </div>

                    {status !== "unclaimed" && (
                      <div className="mt-3 pt-3 border-t border-gray-100">
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <p className="text-gray-500 mb-0.5">
                              {status === "anchored" ? "证书编号" : "当前状态"}
                            </p>
                            <p className="text-gray-900 font-medium break-all">
                              {status === "anchored"
                                ? statusInfo?.certificateId || "已生成版权证明"
                                : statusMeta.label}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-500 mb-0.5">
                              {statusInfo?.claimTxHash || statusInfo?.txHash ? "链上交易" : "提交时间"}
                            </p>
                            <p className="text-gray-900 break-all">
                              {statusInfo?.claimTxHash || statusInfo?.txHash
                                ? shortHex(statusInfo?.claimTxHash || statusInfo?.txHash)
                                : new Date(statusInfo?.createdAt || music.createdAt).toLocaleDateString("zh-CN")}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            ))
          )}
        </div>

        {/* 说明卡片 */}
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-4 border border-blue-100">
          <h3 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-2">
            <Shield className="w-4 h-4 text-indigo-600" />
            什么是原创保护？
          </h3>
          <div className="space-y-2 text-sm text-gray-700">
            <p>
              • <span className="font-medium">区块链存证：</span>
              您的音乐作品将被加密上传到区块链，生成唯一的版权凭证
            </p>
            <p>
              • <span className="font-medium">时间戳认证：</span>
              精确记录创作时间，作为版权纠纷的法律证据
            </p>
            <p>
              • <span className="font-medium">永久保护：</span>
              区块链数据不可篡改，您的版权将被永久记录
            </p>
            <p className="text-xs text-gray-500 pt-2 border-t border-gray-200">
              ⚡️ 版权保护服务免费，为创作者提供最大程度的权益保障
            </p>
          </div>
        </div>

        {/* 批量操作按钮 */}
        {uncertifiedCount > 0 && (
          <button className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-medium hover:shadow-lg transition-all">
            一键保护全部未声明作品 ({uncertifiedCount}首)
          </button>
        )}
      </div>

      {showOwnerModal && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/45 p-4 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] sm:items-center sm:pb-4">
          <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">版权所有者信息</h3>
                <p className="mt-1 text-sm text-gray-500">
                  {hasStoredOwnerProfile ? "查看或修改当前设备已保存的信息" : "当前尚未填写，可立即保存"}
                </p>
              </div>
              <button
                onClick={() => setShowOwnerModal(false)}
                className="rounded-full p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 px-5 py-5">
              {hasStoredOwnerProfile && (
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3">
                  <p className="text-sm text-indigo-900">
                    当前设备已保存版权所有者信息，可直接查看或修改后重新保存。
                  </p>
                </div>
              )}

              {ownerInfoChanged && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
                  <p className="text-sm text-amber-900">
                    如需修改，请自行记录之前相关音乐所填写的版权信息主体，否则可能导致之前的版权所有者信息丢失，无法找回证明。
                  </p>
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm text-gray-500">名称</label>
                <input
                  type="text"
                  value={ownerForm.ownerName}
                  onChange={(e) =>
                    setOwnerForm((current) => ({
                      ...current,
                      ownerName: sanitizeSingleLineInput(
                        e.target.value,
                        FORM_LIMITS.copyrightOwnerNameMaxLength,
                      ),
                    }))
                  }
                  placeholder="请输入名称"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none transition-all focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-500">身份证明</label>
                <input
                  type="text"
                  value={ownerForm.idNumber}
                  onChange={(e) =>
                    setOwnerForm((current) => ({
                      ...current,
                      idNumber: sanitizeSingleLineInput(
                        e.target.value,
                        FORM_LIMITS.idNumberMaxLength,
                      ),
                    }))
                  }
                  placeholder="请输入身份证明"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none transition-all focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-500">其他信息</label>
                <input
                  type="text"
                  value={ownerForm.ownerRegion}
                  onChange={(e) =>
                    setOwnerForm((current) => ({
                      ...current,
                      ownerRegion: sanitizeSingleLineInput(
                        e.target.value,
                        FORM_LIMITS.copyrightOwnerRegionMaxLength,
                      ),
                    }))
                  }
                  placeholder="请输入其他信息"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none transition-all focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>

            <div className="flex gap-3 border-t border-gray-100 px-5 py-4">
              <button
                onClick={() => setShowOwnerModal(false)}
                className="flex-1 rounded-xl bg-gray-100 px-4 py-3 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
              >
                取消
              </button>
              <button
                onClick={() => void handleSaveOwnerProfile()}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
                disabled={isSavingOwnerProfile}
                aria-busy={isSavingOwnerProfile}
              >
                <Save className="w-4 h-4" />
                <span>{hasStoredOwnerProfile ? "保存修改" : "立刻填写"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
