import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import {
  authApi,
  userApi,
  setTokens,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  UserInfo,
  SendVerificationCodeResult,
  ApiError,
} from '../services/api';

interface AuthContextType {
  isAuthenticated: boolean;
  user: UserInfo | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, verificationCode: string, referralCode?: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  sendVerificationCode: (email: string, purpose?: string) => Promise<SendVerificationCodeResult>;
  verifyCode: (email: string, code: string, purpose?: string) => Promise<boolean>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getEmailFromJwt(token: string | null): string | null {
  if (!token) {
    return null;
  }

  const payloadPart = token.split(".")[1];
  if (!payloadPart) {
    return null;
  }

  try {
    const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const decoded = atob(padded);
    const payload = JSON.parse(decoded) as { email?: string };
    return payload.email || null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check token on mount and restore session
  useEffect(() => {
    const initAuth = async () => {
      const token = getAccessToken();
      if (token) {
        try {
          const userInfo = await userApi.getMe();
          setUser({
            ...userInfo,
            email: userInfo.email || getEmailFromJwt(token) || "",
          });
          setIsAuthenticated(true);
        } catch {
          try {
            const authMe = await authApi.getMe();
            setUser({
              ...authMe,
              email: authMe.email || getEmailFromJwt(token) || "",
            });
            setIsAuthenticated(true);
          } catch (error) {
            if (
              error instanceof ApiError &&
              (error.statusCode === 401 || error.statusCode === 403)
            ) {
              clearTokens();
              setIsAuthenticated(false);
              setUser(null);
            }
          }
        }
      }
      setIsLoading(false);
    };

    initAuth();
  }, []);

  // Send verification code
  const sendVerificationCode = useCallback(async (email: string, purpose?: string) => {
    return await authApi.sendVerificationCode(email, purpose);
  }, []);

  // Verify code
  const verifyCode = useCallback(async (email: string, code: string, purpose?: string) => {
    const result = await authApi.verifyCode(email, code, purpose);
    return result.valid;
  }, []);

  // Login
  const login = useCallback(async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const result = await authApi.login(email, password);

      // Store tokens
      setTokens(result.accessToken, result.refreshToken, result.expiresIn);

      // Hydrate the richer /users/me payload after login
      try {
        const userInfo = await userApi.getMe();
        setUser({
          ...userInfo,
          email: userInfo.email || getEmailFromJwt(result.accessToken) || "",
        });
      } catch {
        setUser(result.user);
      }
      setIsAuthenticated(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Register
  const register = useCallback(async (
    name: string,
    email: string,
    password: string,
    verificationCode: string,
    referralCode?: string
  ) => {
    setIsLoading(true);
    try {
      const result = await authApi.register({
        name,
        email,
        password,
        verificationCode,
        referralCode,
      });

      // Store tokens
      setTokens(result.accessToken, result.refreshToken, result.expiresIn);

      // Hydrate the richer /users/me payload after registration
      try {
        const userInfo = await userApi.getMe();
        setUser({
          ...userInfo,
          email: userInfo.email || getEmailFromJwt(result.accessToken) || "",
        });
      } catch {
        setUser(result.user);
      }
      setIsAuthenticated(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Logout
  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch {
        // Ignore logout errors
      }
    }

    clearTokens();
    setIsAuthenticated(false);
    setUser(null);
  }, []);

  // Delete account
  const deleteAccount = useCallback(async () => {
    await authApi.deleteAccount();
    clearTokens();
    setIsAuthenticated(false);
    setUser(null);
  }, []);

  // Refresh user info
  const refreshUser = useCallback(async () => {
    if (!isAuthenticated) return;

      try {
        const userInfo = await userApi.getMe();
        setUser((currentUser) => {
          if (!currentUser) {
            return {
              ...userInfo,
              email: userInfo.email || getEmailFromJwt(getAccessToken()) || "",
            };
          }

          return {
            ...userInfo,
            email: userInfo.email || currentUser.email || getEmailFromJwt(getAccessToken()) || "",
            name: userInfo.name || currentUser.name,
            avatar: userInfo.avatar || currentUser.avatar,
            bio: userInfo.bio ?? currentUser.bio,
          hasSetupCreatorInfo:
            typeof userInfo.hasSetupCreatorInfo === "boolean"
              ? userInfo.hasSetupCreatorInfo
              : currentUser.hasSetupCreatorInfo,
        };
      });
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.statusCode === 401 || error.statusCode === 403)
      ) {
        await logout();
      }
    }
  }, [isAuthenticated, logout]);

  return (
    <AuthContext.Provider value={{
      isAuthenticated,
      user,
      isLoading,
      login,
      register,
      logout,
      deleteAccount,
      sendVerificationCode,
      verifyCode,
      refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
