import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import QRCode from "qrcode";
import {
  Shield,
  Lock,
  Check,
  Copy,
  Download,
  ArrowLeft,
  AlertCircle,
  Wallet,
  LoaderCircle,
  FileSignature,
  Smartphone,
  QrCode,
} from "lucide-react";
import { Waveform } from "../components/Waveform";
import { musicApi, copyrightApi } from "../services/api";
import { useWallet } from "../contexts/WalletContext";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import {
  clearCopyrightOwnerDraft,
  COPYRIGHT_OWNER_SCHEMA_VERSION,
  hasActivatedCopyrightOwnerProfile,
  loadCopyrightOwnerDraft,
  loadCopyrightOwnerProfile,
  markCopyrightOwnerProfileActivated,
  saveCopyrightOwnerDraft,
  saveCopyrightOwnerProfile,
  StoredCopyrightOwnerProfile,
} from "../services/copyrightOwner";
import {
  CopyrightDisplayStatus,
  resolveCopyrightDisplayStatus,
} from "../services/copyrightStatus";
import { openOTScanVerifyPage } from "../services/otscan";
import {
  getCopyrightFlowCache,
  setCopyrightFlowCache,
} from "../services/copyrightViewCache";

type Step =
  | "loading"
  | "needsLogin"
  | "intro"
  | "ownerInfo"
  | "chooseSigning"
  | "signingConnect"
  | "processing"
  | "success"
  | "failed";

type SigningMethod = "plugin" | "embedded" | "walletconnect" | null;

export function CopyrightFlow() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const routeState = (location.state ?? {}) as {
    musicTitle?: string;
    prefetchedStatus?: Record<string, any> | null;
  };
  const cachedFlow = id ? getCopyrightFlowCache(id) : null;
  const seededStatus = routeState.prefetchedStatus ?? cachedFlow?.status ?? null;
  const seededMusicTitle =
    routeState.musicTitle || cachedFlow?.musicTitle || "这首歌";
  const cachedResolvedStatus = resolveCopyrightDisplayStatus(seededStatus);
  const hasWarmFlowCache =
    Boolean(seededStatus) &&
    Boolean(seededMusicTitle) &&
    seededMusicTitle !== "这首歌";
  const {
    wallet,
    isWalletAvailable,
    isWalletConnectConfigured,
    walletConnectUri,
    walletConnectError,
    connectPluginWallet,
    connectEmbeddedWallet,
    connectWalletConnect,
    cancelWalletConnect,
    prepareAndSignClaim,
  } =
    useWallet();
  const [step, setStep] = useState<Step>(() => {
    if (!isAuthenticated) return "loading";
    if (hasWarmFlowCache && cachedResolvedStatus === "anchored") return "success";
    if (
      hasWarmFlowCache &&
      (cachedResolvedStatus === "processing" || cachedResolvedStatus === "claimed")
    ) {
      return "processing";
    }
    return "loading";
  });
  const [musicTitle, setMusicTitle] = useState(seededMusicTitle);
  const [jobStatusMessage, setJobStatusMessage] = useState(() => {
    if (cachedResolvedStatus === "anchored") return "版权认证已完成";
    if (cachedResolvedStatus === "claimed") return "已提交声明，等待锚定...";
    if (cachedResolvedStatus === "processing") return "版权声明处理中，请稍候...";
    return "正在准备版权声明...";
  });
  const [certificateId, setCertificateId] = useState<string | null>(
    seededStatus?.certificateId ?? seededStatus?.jobId ?? null,
  );
  const [claimTxHash, setClaimTxHash] = useState<string | null>(
    seededStatus?.claimTxHash ?? seededStatus?.txHash ?? null,
  );
  const [copyrightRuid, setCopyrightRuid] = useState<string | null>(
    seededStatus?.ruid ?? null,
  );
  const [isAnchoredResult, setIsAnchoredResult] = useState(
    cachedResolvedStatus === "anchored",
  );
  const [displayStatus, setDisplayStatus] = useState<CopyrightDisplayStatus>(
    cachedResolvedStatus,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [signingError, setSigningError] = useState<string | null>(null);
  const [autoClaimProfile, setAutoClaimProfile] =
    useState<StoredCopyrightOwnerProfile | null>(null);
  const initialOwnerDraft = loadCopyrightOwnerDraft();
  const initialOwnerProfile = loadCopyrightOwnerProfile();
  const [ownerForm, setOwnerForm] = useState({
    ownerName: initialOwnerDraft?.ownerName || initialOwnerProfile?.ownerName || "",
    ownerRegion:
      initialOwnerDraft?.ownerRegion || initialOwnerProfile?.ownerRegion || "",
    idNumber: initialOwnerDraft?.idNumber || initialOwnerProfile?.idNumber || "",
  });
  const [submittedOwnerName, setSubmittedOwnerName] = useState("");
  const autoStartedRef = useRef(false);
  const embeddedTimerRef = useRef<number | null>(null);
  const [embeddedCountdown, setEmbeddedCountdown] = useState(10);
  const [walletConnectQrUrl, setWalletConnectQrUrl] = useState<string | null>(null);
  const [selectedSigningMethod, setSelectedSigningMethod] =
    useState<SigningMethod>(null);

  const signingConnectLoadingText =
    selectedSigningMethod === "plugin"
      ? `正在连接${wallet.providerName || "第三方钱包"}...`
      : selectedSigningMethod === "embedded"
        ? "正在执行签名..."
        : selectedSigningMethod === "walletconnect"
          ? "正在连接扫码签名..."
          : "正在连接签名方式...";

  const processingTitle =
    jobStatusMessage.includes("初始化内置钱包") || jobStatusMessage.includes("执行签名")
      ? "正在执行签名..."
      : selectedSigningMethod === null &&
          (displayStatus === "processing" || displayStatus === "claimed")
        ? "版权申请进度查询中"
      : "正在提交版权声明...";

  const processingHint =
    jobStatusMessage.includes("初始化内置钱包") || jobStatusMessage.includes("执行签名")
      ? "请稍候，不要离开当前页面"
      : selectedSigningMethod === null &&
          (displayStatus === "processing" || displayStatus === "claimed")
        ? "正在同步链上与锚定状态，请稍候"
      : "正在等待链上确认，请勿关闭页面";

  const handleCopyTaskId = async () => {
    if (!certificateId) return;
    try {
      await navigator.clipboard.writeText(certificateId);
      toast.success("任务编号已复制");
    } catch {
      toast.error("复制失败，请稍后重试");
    }
  };

  const shortHex = (value?: string | null) => {
    if (!value) return "";
    if (value.length <= 12) return value;
    return `${value.slice(0, 7)}...${value.slice(-5)}`;
  };

  const submitClaim = async (
    profile: Pick<StoredCopyrightOwnerProfile, "identityHash" | "schemaVersion" | "ownerName">,
  ) => {
    if (!id) {
      setErrorMessage("缺少音乐信息");
      setSigningError(null);
      setStep("failed");
      return;
    }

    if (!wallet.address) {
      setAutoClaimProfile((current) =>
        current ?? (profile as StoredCopyrightOwnerProfile),
      );
      setSigningError(null);
      setStep("chooseSigning");
      return;
    }

    try {
      setErrorMessage(null);
      setSigningError(null);
      setSubmittedOwnerName(profile.ownerName);
      setDisplayStatus("processing");
      setJobStatusMessage("正在生成链上签名请求...");
      setStep("processing");

      const claim = await prepareAndSignClaim(
        id,
        profile.identityHash,
        profile.schemaVersion,
      );

      setJobStatusMessage("正在提交版权声明...");
      const job = await copyrightApi.submitCopyrightClaim(
        id,
        claim.challengeId,
        claim.walletAddress,
        claim.signature,
        claim.signingMethod,
        claim.providerName,
      );

      let finalStatus = job.status;
      let latestJob = job;

      while (finalStatus === "claim_requested" || finalStatus === "processing") {
        setJobStatusMessage(
          finalStatus === "claim_requested"
            ? "版权声明已提交，等待链上确认..."
            : "正在等待版权声明确认...",
        );
        await new Promise((resolve) => window.setTimeout(resolve, 2500));
        latestJob = await copyrightApi.getCopyrightJob(job.jobId);
        finalStatus = latestJob.status;
      }

      if (finalStatus === "failed") {
        throw new Error(latestJob.errorMessage || latestJob.error || "版权声明失败");
      }

      setCopyrightRuid(latestJob.ruid ?? null);
      setClaimTxHash(latestJob.claimTxHash ?? latestJob.txHash ?? null);
      setCertificateId(latestJob.certificateId ?? latestJob.jobId ?? latestJob.id ?? null);
      setIsAnchoredResult(finalStatus === "anchored");
      setDisplayStatus(
        finalStatus === "anchored"
          ? "anchored"
          : finalStatus === "claimed"
            ? "claimed"
            : "processing",
      );
      if (id) {
        const cacheTitle = musicTitle && musicTitle !== "这首歌" ? musicTitle : "";
        setCopyrightFlowCache(id, cacheTitle, {
          isCertified: finalStatus === "anchored",
          ruid: latestJob.ruid,
          status: latestJob.status,
          claimTxHash: latestJob.claimTxHash ?? latestJob.txHash,
          certificateId: latestJob.certificateId ?? latestJob.jobId ?? latestJob.id,
          createdAt: new Date().toISOString(),
        });
      }
      setJobStatusMessage(
        finalStatus === "anchored"
          ? "版权认证已完成并完成锚定"
          : "版权声明已确认，锚定仍在后台继续",
      );
      clearCopyrightOwnerDraft();
      markCopyrightOwnerProfileActivated();
      setStep("success");
      toast.success("版权声明已提交成功");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "版权声明失败，请稍后重试";
      setErrorMessage(message);
      setSigningError(null);
      setStep("failed");
      toast.error(message);
    }
  };

  const startEmbeddedSigning = async (
    profile: StoredCopyrightOwnerProfile | Pick<StoredCopyrightOwnerProfile, "identityHash" | "schemaVersion" | "ownerName">,
  ) => {
    autoStartedRef.current = false;

    if (walletConnectUri) {
      await cancelWalletConnect();
    }

    setSigningError(null);
    setErrorMessage(null);
    setSelectedSigningMethod("embedded");
    setJobStatusMessage("正在初始化内置钱包...");
    setStep("processing");

    const success = await connectEmbeddedWallet();
    if (!success) {
      const message = "内置钱包初始化失败，请重试";
      setErrorMessage(message);
      setStep("failed");
      toast.error(message);
      return;
    }

    autoStartedRef.current = true;
    setAutoClaimProfile({ ...profile } as StoredCopyrightOwnerProfile);
    setJobStatusMessage("正在生成链上签名请求...");
  };

  useEffect(() => {
    let isMounted = true;

    const bootstrap = async () => {
      if (!id) {
        setErrorMessage("缺少音乐信息");
        setStep("failed");
        return;
      }

      if (!isAuthenticated) {
        setStep("needsLogin");
        return;
      }

      if (!hasWarmFlowCache) {
        setStep("loading");
        setClaimTxHash(null);
        setCertificateId(null);
        setCopyrightRuid(null);
        setIsAnchoredResult(false);
        setDisplayStatus("unclaimed");
        setJobStatusMessage("正在准备版权声明...");
      }

      setErrorMessage(null);
      setSigningError(null);

      let resolvedMusicTitle = seededMusicTitle;

      const [musicResult, statusResult] = await Promise.allSettled([
        musicApi.getMusic(id),
        copyrightApi.getCopyrightStatus(id),
      ]);

      if (musicResult.status === "fulfilled") {
        resolvedMusicTitle = musicResult.value.title;
        if (isMounted) {
          setMusicTitle(musicResult.value.title);
        }
      } else if (isMounted) {
        setMusicTitle(resolvedMusicTitle);
      }

      if (statusResult.status === "fulfilled") {
        const status = statusResult.value;
        setCopyrightFlowCache(id, resolvedMusicTitle, status);
        const resolvedStatus = resolveCopyrightDisplayStatus(status);

        if (resolvedStatus === "anchored") {
          if (!isMounted) return;
          setCopyrightRuid(status.ruid ?? null);
          setClaimTxHash(status.claimTxHash ?? status.txHash ?? null);
          setCertificateId(status.certificateId ?? status.jobId ?? null);
          setIsAnchoredResult(true);
          setDisplayStatus("anchored");
          setJobStatusMessage("版权认证已完成");
          setStep("success");
          return;
        }

        if (resolvedStatus === "processing" || resolvedStatus === "claimed") {
          if (!isMounted) return;
          setCopyrightRuid(status.ruid ?? null);
          setClaimTxHash(status.claimTxHash ?? status.txHash ?? null);
          setCertificateId(status.certificateId ?? status.jobId ?? null);
          setIsAnchoredResult(false);
          setDisplayStatus(resolvedStatus);
          setJobStatusMessage(
            resolvedStatus === "claimed"
              ? "已提交声明，等待锚定..."
              : "版权声明处理中，请稍候...",
          );
          setStep("success");
          return;
        }
      } else {
        // 没有版权记录时继续正常进入声明流程
      }

      const storedProfile = loadCopyrightOwnerProfile();
      const canAutoClaim =
        Boolean(storedProfile?.identityHash) && hasActivatedCopyrightOwnerProfile();

      if (storedProfile && canAutoClaim) {
        setAutoClaimProfile(storedProfile);
        setSelectedSigningMethod(null);
        setSigningError(null);
        setStep("chooseSigning");
        return;
      }

      setAutoClaimProfile(null);
      setSelectedSigningMethod(null);
      setSigningError(null);
      setDisplayStatus("unclaimed");
      setStep("intro");
    };

    void bootstrap();

    return () => {
      isMounted = false;
    };
  }, [id, isAuthenticated, seededMusicTitle]);

  useEffect(() => {
    if (!id || step !== "processing" || !isAuthenticated) {
      return;
    }

    let cancelled = false;

    const refreshStatus = async () => {
      try {
        const status = await copyrightApi.getCopyrightStatus(id);
        if (cancelled) return;

        const resolvedStatus = resolveCopyrightDisplayStatus(status);
        const cacheTitle = musicTitle && musicTitle !== "这首歌" ? musicTitle : "";
        setCopyrightFlowCache(id, cacheTitle, status);

        if (resolvedStatus === "anchored") {
          setCopyrightRuid(status.ruid ?? null);
          setClaimTxHash(status.claimTxHash ?? status.txHash ?? null);
          setCertificateId(status.certificateId ?? status.jobId ?? null);
          setIsAnchoredResult(true);
          setDisplayStatus("anchored");
          setJobStatusMessage("版权认证已完成");
          setStep("success");
          return;
        }

        if (resolvedStatus === "claimed" || resolvedStatus === "processing") {
          setCopyrightRuid(status.ruid ?? null);
          setClaimTxHash(status.claimTxHash ?? status.txHash ?? null);
          setCertificateId(status.certificateId ?? status.jobId ?? null);
          setIsAnchoredResult(false);
          setDisplayStatus(resolvedStatus);
          setJobStatusMessage(
            resolvedStatus === "claimed"
              ? "已提交声明，等待锚定..."
              : "版权声明处理中，请稍候...",
          );
        }
      } catch {
        // Ignore transient polling failures and keep the current processing view.
      }
    };

    void refreshStatus();
    const timer = window.setInterval(() => {
      void refreshStatus();
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [id, isAuthenticated, musicTitle, step]);

  useEffect(() => {
    if (
      step !== "chooseSigning" ||
      isWalletAvailable ||
      wallet.isLoading ||
      walletConnectUri
    ) {
      if (embeddedTimerRef.current) {
        window.clearInterval(embeddedTimerRef.current);
        embeddedTimerRef.current = null;
      }
      setEmbeddedCountdown(10);
      return;
    }

    embeddedTimerRef.current = window.setInterval(() => {
      setEmbeddedCountdown((current) => {
        if (current <= 1) {
          if (embeddedTimerRef.current) {
            window.clearInterval(embeddedTimerRef.current);
            embeddedTimerRef.current = null;
          }
          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => {
      if (embeddedTimerRef.current) {
        window.clearInterval(embeddedTimerRef.current);
        embeddedTimerRef.current = null;
      }
    };
  }, [autoClaimProfile, cancelWalletConnect, connectEmbeddedWallet, isWalletAvailable, step, wallet.isLoading, walletConnectUri]);

  useEffect(() => {
    if (
      step === "chooseSigning" &&
      !isWalletAvailable &&
      !wallet.isLoading &&
      !walletConnectUri &&
      embeddedCountdown === 0 &&
      !autoStartedRef.current
    ) {
      const profile = autoClaimProfile || loadCopyrightOwnerProfile();
      if (profile) {
        autoStartedRef.current = true;
        void startEmbeddedSigning(profile);
      }
    }
  }, [
    autoClaimProfile,
    embeddedCountdown,
    isWalletAvailable,
    step,
    wallet.isLoading,
    walletConnectUri,
  ]);

  useEffect(() => {
    let isMounted = true;

    if (!walletConnectUri) {
      setWalletConnectQrUrl(null);
      return;
    }

    void QRCode.toDataURL(walletConnectUri, {
      width: 220,
      margin: 1,
    }).then((dataUrl) => {
      if (isMounted) {
        setWalletConnectQrUrl(dataUrl);
      }
    }).catch(() => {
      if (isMounted) {
        setWalletConnectQrUrl(null);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [walletConnectUri]);

  useEffect(() => {
    if (
      ownerForm.ownerName.trim() ||
      ownerForm.idNumber.trim() ||
      ownerForm.ownerRegion.trim()
    ) {
      saveCopyrightOwnerDraft(ownerForm);
      return;
    }

    clearCopyrightOwnerDraft();
  }, [ownerForm]);

  useEffect(() => {
    if (
      (step === "chooseSigning" ||
        step === "signingConnect" ||
        (step === "processing" && selectedSigningMethod === "embedded")) &&
      autoStartedRef.current &&
      autoClaimProfile &&
      wallet.address &&
      (selectedSigningMethod !== "embedded" || wallet.account)
    ) {
      autoStartedRef.current = false;
      void submitClaim(autoClaimProfile);
    }
  }, [autoClaimProfile, selectedSigningMethod, step, wallet.account, wallet.address]);

  const handleSubmit = async () => {
    if (!ownerForm.ownerName.trim()) {
      toast.error("请填写真实姓名");
      setStep("ownerInfo");
      setSigningError(null);
      return;
    }

    if (!ownerForm.idNumber.trim()) {
      toast.error("请填写身份证号码");
      setStep("ownerInfo");
      setSigningError(null);
      return;
    }

    if (!ownerForm.ownerRegion.trim()) {
      toast.error("请填写联系地址");
      setStep("ownerInfo");
      setSigningError(null);
      return;
    }

    const savedProfile = await saveCopyrightOwnerProfile({
      ownerName: ownerForm.ownerName,
      idNumber: ownerForm.idNumber,
      ownerRegion: ownerForm.ownerRegion,
    });

    setAutoClaimProfile(savedProfile);
    setSelectedSigningMethod(null);
    setSigningError(null);
    setStep("chooseSigning");
  };

  const handlePluginSigning = async () => {
    const profile = autoClaimProfile || loadCopyrightOwnerProfile();
    if (!profile) {
      toast.error("请先填写版权所有者信息");
      setSigningError(null);
      setStep("ownerInfo");
      return;
    }

    if (walletConnectUri) {
      await cancelWalletConnect();
    }
    setSigningError(null);
    setSelectedSigningMethod("plugin");
    setStep("signingConnect");

    const result = await connectPluginWallet();
    if (!result.ok) {
      setSigningError(result.error);
      toast.error(result.error);
      return;
    }
    autoStartedRef.current = true;
    setAutoClaimProfile({ ...profile });
  };

  const handleEmbeddedSigning = async () => {
    const profile = autoClaimProfile || loadCopyrightOwnerProfile();
    if (!profile) {
      toast.error("请先填写版权所有者信息");
      setSigningError(null);
      setStep("ownerInfo");
      return;
    }

    autoStartedRef.current = false;
    setAutoClaimProfile({ ...profile });
    await startEmbeddedSigning(profile);
  };

  const handleWalletConnectSigning = async () => {
    const profile = autoClaimProfile || loadCopyrightOwnerProfile();
    if (!profile) {
      toast.error("请先填写版权所有者信息");
      setSigningError(null);
      setStep("ownerInfo");
      return;
    }

    if (!isWalletConnectConfigured) {
      const message = "WalletConnect 尚未配置，请先补充项目配置";
      setSigningError(message);
      toast.error(message);
      return;
    }

    if (embeddedTimerRef.current) {
      window.clearInterval(embeddedTimerRef.current);
      embeddedTimerRef.current = null;
    }
    setEmbeddedCountdown(10);
    setSigningError(null);
    setSelectedSigningMethod("walletconnect");
    setStep("signingConnect");

    autoStartedRef.current = true;
    setAutoClaimProfile(profile);

    const result = await connectWalletConnect();
    if (!result.ok) {
      autoStartedRef.current = false;
      setSigningError(result.error);
      toast.error(result.error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <div className="sticky top-0 bg-white z-10 px-6 py-4 flex items-center border-b border-gray-200">
        <button
          onClick={() => navigate(-1)}
          className="p-2 hover:bg-gray-100 rounded-full transition-colors"
        >
          <ArrowLeft className="w-6 h-6 text-gray-900" />
        </button>
        <h1 className="ml-4 text-lg font-semibold text-gray-900">版权认证</h1>
      </div>

      <AnimatePresence mode="wait">
        {step === "loading" && (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="px-6 py-16 flex items-center justify-center min-h-[70vh]"
          >
            <div className="text-center">
              <LoaderCircle className="w-12 h-12 text-indigo-600 animate-spin mx-auto mb-4" />
              <p className="text-gray-600">正在检查版权认证条件...</p>
            </div>
          </motion.div>
        )}

        {step === "needsLogin" && (
          <motion.div
            key="needs-login"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="px-6 py-8"
          >
            <div className="bg-white rounded-2xl p-8 text-center shadow-sm">
              <AlertCircle className="w-14 h-14 text-amber-500 mx-auto mb-5" />
              <h2 className="text-2xl font-bold text-gray-900 mb-3">请先登录</h2>
              <p className="text-gray-600 mb-6">登录后才可以为音乐发起版权声明。</p>
              <button
                onClick={() => navigate("/login")}
                className="w-full py-4 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors"
              >
                去登录
              </button>
            </div>
          </motion.div>
        )}

        {step === "chooseSigning" && (
          <motion.div
            key="choose-signing"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="px-6 py-8"
          >
            <div className="bg-white rounded-2xl p-8 text-center shadow-sm">
              <Wallet className="w-14 h-14 text-indigo-600 mx-auto mb-5" />
              <h2 className="text-2xl font-bold text-gray-900 mb-3">
                {isWalletAvailable ? "选择签名方式" : "准备执行签名"}
              </h2>
              <p className="text-gray-600 mb-6">
                {isWalletAvailable
                  ? "本次版权声明需要一次签名确认。你可以使用钱包 App、内置钱包，或扫码签名。"
                  : "正在初始化内置钱包，准备继续为您的音乐完成签名。"}
              </p>

              {isWalletAvailable ? (
                <div className="space-y-3 mb-3">
                  <button
                    onClick={() => void handlePluginSigning()}
                    disabled={wallet.isLoading}
                    className="w-full rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-4 text-left transition-colors hover:bg-indigo-100 disabled:opacity-60"
                  >
                    <div className="flex items-center gap-3">
                      <Smartphone className="h-6 w-6 text-indigo-600" />
                      <div className="min-w-0">
                        <div className="font-semibold text-gray-900">使用钱包 App</div>
                        <div className="text-sm text-gray-600">MetaMask、imToken、OKX Wallet 等</div>
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => void handleEmbeddedSigning()}
                    disabled={wallet.isLoading}
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-4 text-left transition-colors hover:bg-gray-100 disabled:opacity-60"
                  >
                    <div className="flex items-center gap-3">
                      <Wallet className="h-6 w-6 text-gray-700" />
                      <div className="min-w-0">
                        <div className="font-semibold text-gray-900">使用内置钱包</div>
                        <div className="text-sm text-gray-600">在当前设备中快速完成签名</div>
                      </div>
                    </div>
                  </button>
                </div>
              ) : (
                <div className="mb-5 flex flex-col items-center">
                  <LoaderCircle className="w-10 h-10 text-indigo-600 animate-spin mb-3" />
                  <p className="text-sm text-gray-500">正在准备内置钱包...</p>
                </div>
              )}

              <div className="mt-2 flex items-center justify-center gap-6">
                {isWalletConnectConfigured ? (
                  <button
                    onClick={() => void handleWalletConnectSigning()}
                    className="flex items-center gap-2 py-2 text-sm text-gray-400 transition-colors hover:text-gray-600"
                  >
                    <QrCode className="h-4 w-4" />
                    扫码签名
                  </button>
                ) : (
                  <div className="py-2 text-sm text-gray-300">
                    {isWalletAvailable ? "扫码签名暂未启用" : ""}
                  </div>
                )}

                <button
                  onClick={() => void (async () => {
                    if (embeddedTimerRef.current) {
                      window.clearInterval(embeddedTimerRef.current);
                      embeddedTimerRef.current = null;
                    }
                    await cancelWalletConnect();
                    setSigningError(null);

                    if (autoClaimProfile) {
                      navigate(-1);
                      return;
                    }

                    setStep("ownerInfo");
                  })()}
                  className="py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
                >
                  {autoClaimProfile ? "取消签名" : "返回版权所有者信息"}
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {step === "signingConnect" && (
          <motion.div
            key="signing-connect"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="px-6 py-8"
          >
            <div className="bg-white rounded-2xl p-8 text-center shadow-sm">
              {selectedSigningMethod === "plugin" && (
                <>
                  <Smartphone className="w-14 h-14 text-indigo-600 mx-auto mb-5" />
                  <h2 className="text-2xl font-bold text-gray-900 mb-3">
                    连接{wallet.providerName || "钱包 App"}
                  </h2>
                  <p className="text-gray-600 mb-6">
                    请在钱包 App 中确认连接，并完成本次签名。
                  </p>
                </>
              )}

              {selectedSigningMethod === "embedded" && (
                <>
                  <Wallet className="w-14 h-14 text-indigo-600 mx-auto mb-5" />
                  <h2 className="text-2xl font-bold text-gray-900 mb-3">正在签名中</h2>
                  <p className="text-gray-600 mb-6">
                    正在为您的音乐生成版权声明并完成签名，请稍候。
                  </p>
                </>
              )}

              {selectedSigningMethod === "walletconnect" && (
                <>
                  <QrCode className="w-14 h-14 text-indigo-600 mx-auto mb-5" />
                  <h2 className="text-2xl font-bold text-gray-900 mb-3">扫码签名</h2>
                  <p className="text-gray-600 mb-6">
                    请使用支持 WalletConnect 的钱包扫码，并在钱包中确认连接与签名。
                  </p>
                </>
              )}

              {!walletConnectUri && !signingError && !walletConnectError && (
                <div className="mb-6 flex flex-col items-center">
                  <LoaderCircle className="w-10 h-10 text-indigo-600 animate-spin mb-3" />
                  <p className="text-sm text-gray-500">{signingConnectLoadingText}</p>
                </div>
              )}

              {selectedSigningMethod === "walletconnect" && walletConnectUri && (
                <div className="mt-2 rounded-2xl border border-gray-200 bg-gray-50 p-5">
                  <div className="mx-auto flex w-fit items-center justify-center rounded-2xl bg-white p-3 shadow-sm">
                    {walletConnectQrUrl ? (
                      <img
                        src={walletConnectQrUrl}
                        alt="WalletConnect QR"
                        className="h-52 w-52 rounded-xl"
                      />
                    ) : (
                      <div className="flex h-52 w-52 items-center justify-center rounded-xl bg-gray-100 text-sm text-gray-500">
                        正在生成二维码...
                      </div>
                    )}
                  </div>
                </div>
              )}

              {(signingError || walletConnectError) && (
                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm leading-6 text-amber-800">
                  <div className="font-medium">签名连接失败</div>
                  <div>{signingError || walletConnectError}</div>
                </div>
              )}

              <div className="mt-6 space-y-3">
                {(signingError || walletConnectError) && (
                  <button
                    onClick={() => void (
                      selectedSigningMethod === "walletconnect"
                        ? handleWalletConnectSigning()
                        : selectedSigningMethod === "embedded"
                          ? handleEmbeddedSigning()
                          : handlePluginSigning()
                    )}
                    className="w-full rounded-xl bg-indigo-600 py-3 text-white font-semibold hover:bg-indigo-700 transition-colors"
                  >
                    重试
                  </button>
                )}

                {selectedSigningMethod !== "embedded" && (
                  <button
                    onClick={() => void (async () => {
                      if (embeddedTimerRef.current) {
                        window.clearInterval(embeddedTimerRef.current);
                        embeddedTimerRef.current = null;
                      }
                      await cancelWalletConnect();
                      autoStartedRef.current = false;
                      setSigningError(null);
                      setSelectedSigningMethod(null);
                      setStep("chooseSigning");
                    })()}
                    className="w-full py-3 text-gray-600 hover:text-gray-900 transition-colors"
                  >
                    {selectedSigningMethod === "walletconnect" ? "取消扫码" : "返回签名方式"}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {step === "intro" && (
          <motion.div
            key="intro"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="px-6 py-8"
          >
            <div className="bg-white rounded-2xl p-8 text-center shadow-sm">
              <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <Shield className="w-10 h-10 text-indigo-600" />
              </div>

              <h2 className="text-2xl font-bold text-gray-900 mb-4">
                版权保护声明
              </h2>

              <div className="space-y-3 text-left mb-8">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Check className="w-4 h-4 text-green-600" />
                  </div>
                  <p className="text-gray-700">将会提取音乐和所有者指纹，生成可追溯的版权声明指纹，将该指纹提交到区块链，留下不可篡改的时间戳记录。</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Check className="w-4 h-4 text-green-600" />
                  </div>
                  <p className="text-gray-700">下一步需要填写版权所有者信息</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Check className="w-4 h-4 text-green-600" />
                  </div>
                  <p className="text-gray-700">提交时会通过您的签名确认</p>
                </div>
              </div>

              <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 mb-8">
                <div className="flex items-start gap-2 mb-3">
                  <Lock className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-indigo-900 text-left">
                    请确认当前作品确实属于你或你所代表的版权所有者，再继续下一步：
                  </p>
                </div>
                <p className="text-left text-sm text-indigo-900">声明一旦上链，就会留下清晰的时间记录。</p>
              </div>

              <button
                onClick={() => setStep("ownerInfo")}
                className="w-full py-4 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors"
              >
                我知道了，继续
              </button>
              <button
                onClick={() => navigate(-1)}
                className="w-full py-3 text-gray-600 hover:text-gray-900 transition-colors mt-2"
              >
                稍后再说
              </button>
            </div>
          </motion.div>
        )}

        {step === "ownerInfo" && (
          <motion.div
            key="owner-info"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="px-6 py-8"
          >
            <div className="bg-white rounded-2xl p-8 shadow-sm">
              <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <FileSignature className="w-8 h-8 text-indigo-600" />
              </div>

              <h2 className="text-2xl font-bold text-gray-900 text-center mb-2">
                版权所有者信息
              </h2>
              <p className="text-gray-600 mb-6">
                以下信息仅用于提取身份指纹，在您的手机本地保存，不会公开到网络上，请另行备份，以备确权时之用。
              </p>

              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-sm text-gray-500 mb-2">
                    真实姓名
                  </label>
                  <input
                    type="text"
                    value={ownerForm.ownerName}
                    onChange={(e) =>
                      setOwnerForm((current) => ({
                        ...current,
                        ownerName: e.target.value,
                      }))
                    }
                    placeholder="请输入真实姓名"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-500 mb-2">
                    身份证号码
                  </label>
                  <input
                    type="text"
                    value={ownerForm.idNumber}
                    onChange={(e) =>
                      setOwnerForm((current) => ({
                        ...current,
                        idNumber: e.target.value,
                      }))
                    }
                    placeholder="请输入身份证号码"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-500 mb-2">
                    联系地址
                  </label>
                  <input
                    type="text"
                    value={ownerForm.ownerRegion}
                    onChange={(e) =>
                      setOwnerForm((current) => ({
                        ...current,
                        ownerRegion: e.target.value,
                      }))
                    }
                    placeholder="请输入联系地址"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
              </div>

              <button
                onClick={() => void handleSubmit()}
                className="w-full py-4 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors"
              >
                确认并提交版权声明
              </button>
              <button
                onClick={() => setStep("intro")}
                className="w-full py-3 text-gray-600 hover:text-gray-900 transition-colors mt-2"
              >
                返回说明
              </button>
            </div>
          </motion.div>
        )}

        {step === "processing" && (
          <motion.div
            key="processing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="px-6 py-8 flex items-center justify-center min-h-[70vh]"
          >
            <div className="text-center">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="mb-6 inline-block"
              >
                <Shield className="w-16 h-16 text-indigo-600" />
              </motion.div>

              <div className="mb-6">
                <Waveform isPlaying={true} color="bg-indigo-600" size="md" />
              </div>

              <h3 className="text-xl font-bold text-gray-900 mb-2">
                {processingTitle}
              </h3>
              <p className="text-gray-600 mb-6">
                {jobStatusMessage}
              </p>

              <div className="w-64 h-2 bg-gray-200 rounded-full overflow-hidden mx-auto">
                <motion.div
                  className="h-full bg-indigo-600"
                  initial={{ width: "0%" }}
                  animate={{ width: "100%" }}
                  transition={{ duration: 2.6, ease: "easeInOut" }}
                />
              </div>

              <p className="text-xs text-gray-500 mt-4">
                {processingHint}
              </p>
            </div>
          </motion.div>
        )}

        {/* Step 4: Success */}
        {step === "success" && (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="px-6 py-8"
          >
            <div className="bg-white rounded-2xl p-8 text-center shadow-sm mb-6">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: "spring" }}
                className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6"
              >
                <Check className="w-10 h-10 text-green-600" />
              </motion.div>

              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                {displayStatus === "anchored"
                  ? "已完成版权认证"
                  : displayStatus === "claimed"
                    ? "已提交声明，等待锚定"
                    : displayStatus === "processing"
                      ? "版权声明处理中"
                      : "版权声明已提交成功"}
              </h2>
              <p className="text-gray-600 mb-8">
                {jobStatusMessage}
              </p>

              {/* Certificate */}
              <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border-2 border-indigo-200 rounded-2xl p-6 mb-6">
                <div className="flex items-center justify-center gap-2 mb-4">
                  <Shield className="w-6 h-6 text-indigo-600" />
                  <h3 className="text-lg font-bold text-gray-900">
                    版权声明回执
                  </h3>
                </div>

                <div className="bg-white/60 rounded-xl p-4 mb-4">
                  <Waveform isPlaying={false} color="bg-indigo-600" size="sm" />
                </div>

                <div className="text-left space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">作品名称：</span>
                    <span className="font-medium text-gray-900">{musicTitle}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">创作者：</span>
                    <span className="font-medium text-gray-900">
                      {submittedOwnerName || ownerForm.ownerName}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">提交时间：</span>
                    <span className="font-medium text-gray-900">
                      {new Date().toLocaleDateString("zh-CN")}
                    </span>
                  </div>
                  {claimTxHash && (
                    <div className="flex justify-between gap-4">
                      <span className="text-gray-600">交易哈希：</span>
                      <span className="font-medium text-gray-900">{shortHex(claimTxHash)}</span>
                    </div>
                  )}
                  {copyrightRuid && (
                    <div className="flex justify-between gap-4">
                      <span className="text-gray-600">RUID：</span>
                      <span className="font-medium text-gray-900">{shortHex(copyrightRuid)}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-4 border-t border-indigo-200">
                  <p className="text-xs text-gray-600 mb-2">任务编号：</p>
                  <div className="flex items-center gap-2 bg-white/80 rounded-lg px-3 py-2">
                    <code className="text-xs text-gray-800 flex-1 overflow-hidden text-ellipsis">
                      {certificateId}
                    </code>
                    <button className="p-1 hover:bg-gray-100 rounded transition-colors">
                      <Copy className="w-4 h-4 text-gray-600" />
                    </button>
                  </div>
                </div>
              </div>

              <div className={`grid gap-3 mb-4 ${isAnchoredResult && copyrightRuid ? "grid-cols-2" : "grid-cols-1"}`}>
                {isAnchoredResult && copyrightRuid ? (
                  <button
                    onClick={() => {
                      if (!openOTScanVerifyPage(copyrightRuid)) {
                        toast.error("证书链接暂不可用");
                      }
                    }}
                    className="flex items-center justify-center gap-2 py-3 px-4 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    查看证书
                  </button>
                ) : null}
                <button
                  onClick={() => void handleCopyTaskId()}
                  className="flex items-center justify-center gap-2 py-3 px-4 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors"
                >
                  <Copy className="w-4 h-4" />
                  复制任务编号
                </button>
              </div>

              <button
                onClick={() => navigate(`/profile/copyright`)}
                className="w-full py-4 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors"
              >
                返回版权管理
              </button>
            </div>

            {/* Tips */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
              <p className="text-sm text-yellow-900 mb-2 font-medium">
                💡 温馨提示
              </p>
              <p className="text-xs text-yellow-800">
                如果你对版权有更高要求，可以在"我的 → 版权管理"中导出版权密钥，
                导入到专业版权管理工具进行更安全的保存。
              </p>
            </div>
          </motion.div>
        )}

        {step === "failed" && (
          <motion.div
            key="failed"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="px-6 py-8"
          >
            <div className="bg-white rounded-2xl p-8 text-center shadow-sm">
              <AlertCircle className="w-14 h-14 text-red-500 mx-auto mb-5" />
              <h2 className="text-2xl font-bold text-gray-900 mb-3">版权声明失败</h2>
              <p className="text-gray-600 mb-6">
                {errorMessage || "提交失败，请稍后重试"}
              </p>
              <button
                onClick={() => setStep("ownerInfo")}
                className="w-full py-4 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors"
              >
                重新尝试
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
