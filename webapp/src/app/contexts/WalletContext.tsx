import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { Account } from 'viem';
import {
  detectPluginWalletAvailability,
  getPluginWalletName,
  isWalletConnectConfigured as isWalletConnectConfiguredInService,
  getWalletConnectFriendlyError,
  requestPluginWalletAccounts,
  signWithPluginWallet,
  signTypedDataWithWallet,
  signWithWalletConnect,
  connectWalletConnect as connectWalletConnectSession,
  disconnectWalletConnect as disconnectWalletConnectSession,
  initializeEmbeddedWallet,
  initializeWallet,
  loadWalletFromCache,
  saveWalletToCache,
  reencryptWallet,
  clearWalletCache,
  clearEmbeddedWalletCache,
  EIP712Challenge,
} from '../services/wallet';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

export type WalletSource = 'plugin' | 'embedded' | 'walletconnect' | 'generated' | null;

export interface WalletState {
  address: string | null;
  account: Account | null;
  source: WalletSource;
  isBound: boolean;
  isLoading: boolean;
  providerName: string | null;
}

interface WalletContextType {
  wallet: WalletState;
  isWalletAvailable: boolean;
  isWalletConnectConfigured: boolean;
  walletConnectUri: string | null;
  walletConnectError: string | null;
  connectPluginWallet: () => Promise<{ ok: true } | { ok: false; error: string }>;
  connectEmbeddedWallet: () => Promise<boolean>;
  connectWalletConnect: () => Promise<{ ok: true } | { ok: false; error: string }>;
  cancelWalletConnect: () => Promise<void>;
  disconnectWallet: () => void;
  unlockWallet: (password: string) => Promise<boolean>;
  reencryptWithNewPassword: (oldPassword: string, newPassword: string) => Promise<boolean>;
  signTypedData: (challenge: EIP712Challenge) => Promise<string>;
  prepareAndSignClaim: (
    musicId: string,
    puid?: string,
    schemaVersion?: string,
  ) => Promise<{
    signature: string;
    challengeId: string;
    walletAddress: string;
    signingMethod: 'plugin' | 'embedded' | 'walletconnect';
    providerName: string;
  }>;
  prepareAndSignPublish: (musicId: string) => Promise<{
    signature: string;
    challengeId: string;
    walletAddress: string;
    signingMethod: 'plugin' | 'embedded' | 'walletconnect';
    providerName: string;
  }>;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

export function WalletProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [isWalletAvailable, setIsWalletAvailable] = useState(false);
  const [wallet, setWallet] = useState<WalletState>({
    address: null,
    account: null,
    source: null,
    isBound: false,
    isLoading: false,
    providerName: null,
  });
  const [walletConnectUri, setWalletConnectUri] = useState<string | null>(null);
  const [walletConnectError, setWalletConnectError] = useState<string | null>(null);

  const isWalletConnectConfigured = isWalletConnectConfiguredInService();

  useEffect(() => {
    let cancelled = false;

    const refreshPluginWalletAvailability = async () => {
      const available = await detectPluginWalletAvailability();
      if (cancelled) return;

      setIsWalletAvailable(available);

      if (!available) {
        setWallet((prev) => {
          if (prev.source !== 'plugin') {
            return prev;
          }

          return {
            ...prev,
            address: null,
            account: null,
            source: null,
            isBound: false,
            isLoading: false,
            providerName: null,
          };
        });
      }
    };

    void refreshPluginWalletAvailability();

    const handleRefresh = () => {
      void refreshPluginWalletAvailability();
    };

    window.addEventListener('focus', handleRefresh);
    document.addEventListener('visibilitychange', handleRefresh);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleRefresh);
      document.removeEventListener('visibilitychange', handleRefresh);
    };
  }, []);

  // Reset ephemeral wallet state on logout
  useEffect(() => {
    if (!isAuthenticated) {
      void disconnectWalletConnectSession();
      setWalletConnectUri(null);
      setWalletConnectError(null);
      setWallet({
        address: null,
        account: null,
        source: null,
        isBound: false,
        isLoading: false,
        providerName: null,
      });
    }
  }, [isAuthenticated]);

  // Connect plugin wallet (MetaMask, etc.)
  const connectPluginWallet = useCallback(async (): Promise<{ ok: true } | { ok: false; error: string }> => {
    const available = await detectPluginWalletAvailability();
    setIsWalletAvailable(available);

    if (!available) {
      return { ok: false, error: '当前环境未检测到钱包 App' };
    }

    const providerName = getPluginWalletName();
    setWallet(prev => ({ ...prev, isLoading: true, providerName }));

    try {
      const accounts = await requestPluginWalletAccounts();
      if (accounts.length === 0) {
        setWallet(prev => ({ ...prev, isLoading: false }));
        return { ok: false, error: '钱包未返回可用地址，请完成授权后重试' };
      }

      const address = accounts[0].toLowerCase();

      setWallet({
        address,
        account: null, // Plugin wallet doesn't expose private key
        source: 'plugin',
        isBound: true,
        isLoading: false,
        providerName,
      });
      setIsWalletAvailable(true);

      return { ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : '钱包连接失败，请重试';
      console.error('Failed to connect plugin wallet:', error);
      setWallet(prev => ({ ...prev, isLoading: false, providerName }));
      return { ok: false, error: message };
    }
  }, [isWalletAvailable]);

  const connectEmbeddedWallet = useCallback(async (): Promise<boolean> => {
    setWallet(prev => ({ ...prev, isLoading: true }));

    try {
      const embeddedWallet = await initializeEmbeddedWallet();
      setWallet({
        address: embeddedWallet.address,
        account: embeddedWallet.account,
        source: 'embedded',
        isBound: true,
        isLoading: false,
        providerName: '内置钱包',
      });
      return true;
    } catch (error) {
      console.error('Failed to initialize embedded wallet:', error);
      setWallet(prev => ({ ...prev, isLoading: false }));
      return false;
    }
  }, []);

  const connectWalletConnect = useCallback(async (): Promise<{ ok: true } | { ok: false; error: string }> => {
    if (!isWalletConnectConfigured) {
      return { ok: false, error: 'WalletConnect 尚未配置，请先补充 Project ID。' };
    }

    setWalletConnectUri(null);
    setWalletConnectError(null);
    setWallet(prev => ({ ...prev, isLoading: true }));

    try {
      const { address, providerName } = await connectWalletConnectSession(
        (uri) => {
          setWalletConnectUri(uri);
        },
        (message) => {
          setWalletConnectError(message);
        },
      );

      setWallet({
        address,
        account: null,
        source: 'walletconnect',
        isBound: true,
        isLoading: false,
        providerName,
      });
      setWalletConnectUri(null);
      return { ok: true };
    } catch (error) {
      const message = getWalletConnectFriendlyError(error);
      setWalletConnectUri(null);
      setWalletConnectError(message);
      setWallet(prev => ({ ...prev, isLoading: false }));
      return { ok: false, error: message };
    }
  }, [isWalletConnectConfigured]);

  const cancelWalletConnect = useCallback(async (): Promise<void> => {
    await disconnectWalletConnectSession();
    setWalletConnectUri(null);
    setWalletConnectError(null);
    setWallet((prev) => ({
      ...prev,
      isLoading: false,
      address: prev.source === 'walletconnect' ? null : prev.address,
      account: prev.source === 'walletconnect' ? null : prev.account,
      source: prev.source === 'walletconnect' ? null : prev.source,
      isBound: prev.source === 'walletconnect' ? false : prev.isBound,
      providerName: prev.source === 'walletconnect' ? null : prev.providerName,
    }));
  }, []);

  // Unlock generated wallet (from local cache or server vault)
  const unlockWallet = useCallback(async (password: string): Promise<boolean> => {
    setWallet(prev => ({ ...prev, isLoading: true }));

    try {
      const walletInfo = await loadWalletFromCache(password);

      if (walletInfo) {
        setWallet({
          address: walletInfo.address,
          account: walletInfo.account,
          source: 'embedded',
          isBound: true,
          isLoading: false,
          providerName: '内置钱包',
        });
        return true;
      }

      // Try to initialize from server vault
      const initialized = await initializeWallet(password, false);
      if (initialized) {
        setWallet({
          address: initialized.address,
          account: initialized.account,
          source: 'embedded',
          isBound: true,
          isLoading: false,
          providerName: '内置钱包',
        });
        return true;
      }

      setWallet(prev => ({ ...prev, isLoading: false }));
      return false;
    } catch (error) {
      console.error('Failed to unlock wallet:', error);
      setWallet(prev => ({ ...prev, isLoading: false }));
      return false;
    }
  }, []);

  // Disconnect wallet
  const disconnectWallet = useCallback(() => {
    clearWalletCache();
    clearEmbeddedWalletCache();
    void disconnectWalletConnectSession();
    setWalletConnectUri(null);
    setWalletConnectError(null);
    setWallet({
      address: null,
      account: null,
      source: null,
      isBound: false,
      isLoading: false,
      providerName: null,
    });
  }, []);

  // Re-encrypt wallet with new password
  const reencryptWithNewPassword = useCallback(async (
    oldPassword: string,
    newPassword: string
  ): Promise<boolean> => {
    return await reencryptWallet(oldPassword, newPassword);
  }, []);

  // Sign typed data
  const signTypedData = useCallback(async (challenge: EIP712Challenge): Promise<string> => {
    if (!wallet.address) {
      throw new Error('No wallet connected');
    }

    if (wallet.source === 'plugin') {
      // Use plugin wallet
      return await signWithPluginWallet(wallet.address, challenge);
    }

    if (wallet.source === 'walletconnect') {
      return await signWithWalletConnect(wallet.address, challenge);
    }

    if ((wallet.source === 'generated' || wallet.source === 'embedded') && wallet.account) {
      return signTypedDataWithWallet({
        address: wallet.address,
        account: wallet.account,
        createdAt: new Date().toISOString(),
      }, challenge);
    }

    throw new Error('Wallet not properly initialized');
  }, [wallet]);

  // Prepare and sign copyright claim
  const prepareAndSignClaim = useCallback(async (
    musicId: string,
    puid?: string,
    schemaVersion?: string,
  ): Promise<{
    signature: string;
    challengeId: string;
    walletAddress: string;
    signingMethod: 'plugin' | 'embedded' | 'walletconnect';
    providerName: string;
  }> => {
    if (!wallet.address) throw new Error('No wallet connected');
    const challenge = await api.copyright.prepareCopyrightClaim(
      musicId,
      wallet.address,
      puid,
      schemaVersion,
    );
    const signature = await signTypedData(challenge);
    return {
      signature,
      challengeId: challenge.challengeId,
      walletAddress: wallet.address,
      signingMethod:
        wallet.source === 'plugin'
          ? 'plugin'
          : wallet.source === 'walletconnect'
            ? 'walletconnect'
            : 'embedded',
      providerName:
        wallet.providerName ||
        (wallet.source === 'plugin'
          ? 'Wallet App'
          : wallet.source === 'walletconnect'
            ? 'WalletConnect'
            : '内置钱包'),
    };
  }, [signTypedData, wallet.address, wallet.providerName, wallet.source]);

  // Prepare and sign copyright publish
  const prepareAndSignPublish = useCallback(async (
    musicId: string
  ): Promise<{
    signature: string;
    challengeId: string;
    walletAddress: string;
    signingMethod: 'plugin' | 'embedded' | 'walletconnect';
    providerName: string;
  }> => {
    if (!wallet.address) throw new Error('No wallet connected');
    const challenge = await api.copyright.prepareCopyrightPublish(musicId, wallet.address);
    const signature = await signTypedData(challenge);
    return {
      signature,
      challengeId: challenge.challengeId,
      walletAddress: wallet.address,
      signingMethod:
        wallet.source === 'plugin'
          ? 'plugin'
          : wallet.source === 'walletconnect'
            ? 'walletconnect'
            : 'embedded',
      providerName:
        wallet.providerName ||
        (wallet.source === 'plugin'
          ? 'Wallet App'
          : wallet.source === 'walletconnect'
            ? 'WalletConnect'
            : '内置钱包'),
    };
  }, [signTypedData, wallet.address, wallet.providerName, wallet.source]);

  return (
    <WalletContext.Provider value={{
      wallet,
      isWalletAvailable,
      isWalletConnectConfigured,
      walletConnectUri,
      walletConnectError,
      connectPluginWallet,
      connectEmbeddedWallet,
      connectWalletConnect,
      cancelWalletConnect,
      disconnectWallet,
      unlockWallet,
      reencryptWithNewPassword,
      signTypedData,
      prepareAndSignClaim,
      prepareAndSignPublish,
    }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (context === undefined) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
}
