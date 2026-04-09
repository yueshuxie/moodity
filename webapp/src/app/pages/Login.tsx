import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { motion } from "motion/react";
import { Mail, Lock, User, X, Loader2 } from "lucide-react";

export function Login() {
  const navigate = useNavigate();
  const { login, register, sendVerificationCode } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  
  // 表单字段
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [error, setError] = useState("");
  const [codeMessage, setCodeMessage] = useState("");
  const [devCode, setDevCode] = useState("");
  const submitLockRef = useRef(false);

  const isLogin = mode === "login";

  const handleSendCode = async () => {
    if (!email) {
      setError("请先输入邮箱");
      return;
    }

    setError("");
    setCodeMessage("");
    setDevCode("");
    setSendingCode(true);

    try {
      const result = await sendVerificationCode(email, "register");
      setCodeMessage(result.message || "验证码已发送");
      setDevCode(result.code || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "验证码发送失败，请重试");
    } finally {
      setSendingCode(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || submitLockRef.current) {
      return;
    }
    submitLockRef.current = true;
    setError("");
    setLoading(true);

    try {
      if (isLogin) {
        await login(email, password);
      } else {
        if (!verificationCode.trim()) {
          throw new Error("请输入邮箱验证码");
        }
        await register(name, email, password, verificationCode.trim());
      }
      // 登录成功，返回上一页或首页
      navigate(-1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败，请重试");
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        {/* 关闭按钮 */}
        <button
          onClick={() => navigate(-1)}
          className="absolute top-6 right-6 w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center hover:bg-white/30 transition-colors"
        >
          <X className="w-5 h-5 text-white" />
        </button>

        {/* Logo & Title */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-white rounded-3xl shadow-2xl flex items-center justify-center mx-auto mb-4">
            <span className="text-4xl">🎵</span>
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">
            {isLogin ? "欢迎回来" : "加入我们"}
          </h1>
          <p className="text-white/80">
            {isLogin ? "继续你的音乐创作之旅" : "开始你的情绪音乐创作"}
          </p>
        </div>

        {/* 表单 */}
        <div className="bg-white rounded-3xl shadow-2xl p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* 注册时显示用户名 */}
            {!isLogin && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  用户名
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <User className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="请输入用户名"
                    className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                    required={!isLogin}
                  />
                </div>
              </div>
            )}

            {/* 邮箱 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                邮箱
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="请输入邮箱"
                  className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                  required
                />
              </div>
            </div>

            {/* 注册验证码 */}
            {!isLogin && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  邮箱验证码
                </label>
                <div className="flex gap-3">
                  <input
                    type="text"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    placeholder="请输入验证码"
                    className="flex-1 px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                    required={!isLogin}
                  />
                  <button
                    type="button"
                    onClick={handleSendCode}
                    disabled={sendingCode || !email}
                    className="px-4 py-3 rounded-xl border border-indigo-200 text-indigo-600 font-medium hover:bg-indigo-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {sendingCode ? "发送中..." : "发送验证码"}
                  </button>
                </div>
                {(codeMessage || devCode) && (
                  <div className="mt-2 rounded-xl bg-indigo-50 border border-indigo-100 px-3 py-2 text-sm text-indigo-700">
                    <div>{codeMessage || "验证码已发送"}</div>
                    {devCode && (
                      <div className="mt-1 font-mono">
                        开发模式验证码：{devCode}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 密码 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                密码
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入密码"
                  className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                  required
                />
              </div>
            </div>

            {/* 错误提示 */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm"
              >
                {error}
              </motion.div>
            )}

            {/* 提交按钮 */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-indigo-500 to-purple-500 text-white py-3 rounded-xl font-medium hover:from-indigo-600 hover:to-purple-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>处理中...</span>
                </>
              ) : (
                <span>{isLogin ? "登录" : "注册"}</span>
              )}
            </button>
          </form>

          {/* 切换模式 */}
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              {isLogin ? "还没有账号？" : "已有账号？"}
              <button
                type="button"
                onClick={() => {
                  setMode(isLogin ? "register" : "login");
                  setError("");
                  setCodeMessage("");
                  setDevCode("");
                  setVerificationCode("");
                }}
                className="ml-1 text-indigo-600 font-medium hover:text-indigo-700"
              >
                {isLogin ? "立即注册" : "去登录"}
              </button>
            </p>
          </div>

          {/* 演示提示 */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-xs text-gray-500 text-center">
              {isLogin
                ? "💡 请输入已注册的邮箱和密码登录"
                : "💡 注册前请先发送并填写邮箱验证码"}
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
