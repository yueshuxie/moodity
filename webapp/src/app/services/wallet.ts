/**
 * Wallet Service - Wallet generation, signing, and vault management
 * Per WALLET_INTEGRATION.md specification
 * Uses viem for wallet operations
 */

import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { Account, Hex, getAddress } from 'viem';
import { encryptWithPassword, decryptWithPassword, EncryptedPayload } from './crypto';
import { api, EIP712Challenge, CreatorIdentityVault } from './api';

// Vault payload structure
export interface VaultPayload {
  // Creator identity info
  creator?: {
    name?: string;
    idNumber?: string;
    phone?: string;
  };
  // Wallet info
  wallet?: {
    address: string;
    encryptedPrivateKey: string; // Additional encryption layer for private key
    createdAt: string;
  };
}

// Wallet info (decrypted in memory)
export interface WalletInfo {
  address: string;
  account: Account;
  createdAt: string;
}

export interface PluginWalletOption {
  id: string;
  name: string;
}

// Storage keys
const WALLET_CACHE_KEY = "gm_wallet_cache";
const EMBEDDED_WALLET_KEY = "gm_embedded_wallet_v1";
const GUEST_WALLET_SCOPE = "guest";
const WALLETCONNECT_PROJECT_ID = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || '';
const WALLETCONNECT_CHAIN_ID = Number(import.meta.env.VITE_WALLETCONNECT_CHAIN_ID || 192);
const REDMANSION_RPC_URL = import.meta.env.VITE_REDMANSION_RPC_URL || 'https://redmansion.io/srpc';
const ARBITRUM_SEPOLIA_RPC_URL = import.meta.env.VITE_ARBITRUM_SEPOLIA_RPC_URL || 'https://sepolia-rollup.arbitrum.io/rpc';
const WALLETCONNECT_CONNECT_TIMEOUT_MS = 12000;
const WALLETCONNECT_MAX_RETRIES = 3;
const PLUGIN_WALLET_CONNECT_TIMEOUT_MS = 45000;
const PLUGIN_WALLET_POLL_INTERVAL_MS = 800;
const PLUGIN_WALLET_DETECT_TIMEOUT_MS = 1500;
const CHAIN_ID_SWITCH_TIMEOUT_MS = 5000;

interface KnownChainMetadata {
  chainName: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: 18;
  };
  rpcUrls: string[];
  blockExplorerUrls?: string[];
}

const KNOWN_PLUGIN_CHAIN_METADATA: Record<number, KnownChainMetadata> = {
  192: {
    chainName: 'RedMansion',
    nativeCurrency: {
      name: 'RMC',
      symbol: 'RMC',
      decimals: 18,
    },
    rpcUrls: [REDMANSION_RPC_URL],
    blockExplorerUrls: ['https://redmansion.io'],
  },
  421614: {
    chainName: 'Arbitrum Sepolia',
    nativeCurrency: {
      name: 'Ether',
      symbol: 'ETH',
      decimals: 18,
    },
    rpcUrls: [ARBITRUM_SEPOLIA_RPC_URL],
    blockExplorerUrls: ['https://sepolia.arbiscan.io'],
  },
};

function getKnownChainMetadata(chainId: number): KnownChainMetadata | null {
  return KNOWN_PLUGIN_CHAIN_METADATA[chainId] || null;
}

function buildAddEthereumChainParams(chainId: number): { chainId: `0x${string}`; chainName: string; nativeCurrency: { name: string; symbol: string; decimals: 18 }; rpcUrls: string[]; blockExplorerUrls?: string[] } {
  const metadata = getKnownChainMetadata(chainId);
  if (!metadata) {
    throw new Error(`chain-${chainId}`);
  }

  const rpcUrls = metadata.rpcUrls.filter(Boolean);
  if (rpcUrls.length === 0) {
    throw new Error(`chain-${chainId}-rpc`);
  }

  return {
    chainId: toHexChainId(chainId),
    chainName: metadata.chainName,
    nativeCurrency: metadata.nativeCurrency,
    rpcUrls,
    ...(metadata.blockExplorerUrls && metadata.blockExplorerUrls.length > 0
      ? { blockExplorerUrls: metadata.blockExplorerUrls.filter(Boolean) }
      : {}),
  };
}

function resolveAddChainErrorMessage(
  chainId: number,
  error: unknown,
): string {
  const metadata = getKnownChainMetadata(chainId);
  const fallbackChain = metadata ? `（${metadata.chainName}）` : '';
  const message = getProviderErrorMessage(error);
  const base = `未识别到链 ${chainId} ${fallbackChain}，请先在钱包中手动添加该网络后重试。`;

  if (isChainAlreadyExistsError(error)) {
    return `链 ${chainId} 已存在于钱包中，但当前切换失败，请在钱包里手动切换后重试。`;
  }

  if (message.includes('4100')) {
    return '钱包授权不足，无法自动添加链，请在钱包设置里允许该站点添加网络。';
  }

  return base;
}

function isChainAlreadyExistsError(error: unknown): boolean {
  const message = getProviderErrorMessage(error).toLowerCase();
  return (
    message.includes('already exists') ||
    message.includes('already added') ||
    message.includes('already installed') ||
    message.includes('already configured')
  );
}

type WalletConnectProvider = {
  accounts: string[];
  session?: any;
  connect: () => Promise<void>;
  enable: () => Promise<string[]>;
  disconnect: () => Promise<void>;
  request: <T = unknown>(args: { method: string; params?: unknown[] }) => Promise<T>;
  on: (event: string, listener: (...args: any[]) => void) => void;
  off: (event: string, listener: (...args: any[]) => void) => void;
  signer?: {
    abortPairingAttempt?: () => Promise<void> | void;
  };
};

let walletConnectProviderPromise: Promise<WalletConnectProvider> | null = null;
let walletConnectCycleId = 0;

interface CachedWallet {
  address: string;
  encryptedPrivateKey: string;
  createdAt: string;
}

interface EmbeddedWalletCache {
  address: string;
  privateKey: Hex;
  createdAt: string;
}

function getWalletScope(userId?: string) {
  return userId || GUEST_WALLET_SCOPE;
}

function getWalletCacheKey(userId?: string) {
  return `${WALLET_CACHE_KEY}:${getWalletScope(userId)}`;
}

function getEmbeddedWalletCacheKey(userId?: string) {
  return `${EMBEDDED_WALLET_KEY}:${getWalletScope(userId)}`;
}

/**
 * Check if plugin wallet (MetaMask, etc.) is available
 */
export function hasPluginWallet(): boolean {
  return typeof window !== 'undefined' &&
    !!(window as any).ethereum;
}

function getRawPluginWalletProviders(): any[] {
  if (!hasPluginWallet()) return [];

  const ethereum = (window as any).ethereum;
  const providers = Array.isArray(ethereum?.providers) && ethereum.providers.length > 0
    ? ethereum.providers
    : [ethereum];

  return providers.filter((provider, index, array) =>
    Boolean(provider) && array.indexOf(provider) === index,
  );
}

function resolvePluginWalletName(provider: any): string {
  if (!provider) return 'Wallet App';
  if (provider.isMetaMask) return 'MetaMask';
  if (provider.isOKXWallet || provider.okxwallet) return 'OKX Wallet';
  if (provider.isRabby) return 'Rabby';
  if (provider.isTokenPocket) return 'TokenPocket';
  if (provider.isImToken) return 'imToken';
  return 'Wallet App';
}

function resolvePluginWalletId(provider: any, index: number): string {
  if (provider?.isMetaMask) return `metamask-${index}`;
  if (provider?.isOKXWallet || provider?.okxwallet) return `okx-${index}`;
  if (provider?.isRabby) return `rabby-${index}`;
  if (provider?.isTokenPocket) return `tokenpocket-${index}`;
  if (provider?.isImToken) return `imtoken-${index}`;
  return `wallet-${index}`;
}

export function listPluginWalletOptions(): PluginWalletOption[] {
  return getRawPluginWalletProviders().map((provider, index) => ({
    id: resolvePluginWalletId(provider, index),
    name: resolvePluginWalletName(provider),
  }));
}

/**
 * Get plugin wallet provider
 */
export function getPluginWalletProvider(providerId?: string): any | null {
  const providers = getRawPluginWalletProviders();
  if (providers.length === 0) return null;

  if (!providerId) {
    return providers[0];
  }

  const matchedIndex = listPluginWalletOptions().findIndex(
    (option) => option.id === providerId,
  );

  return matchedIndex >= 0 ? providers[matchedIndex] : providers[0];
}

export function getPluginWalletName(providerId?: string): string {
  return resolvePluginWalletName(getPluginWalletProvider(providerId));
}

export async function detectPluginWalletAvailability(): Promise<boolean> {
  const provider = getPluginWalletProvider();
  if (!provider || typeof provider.request !== 'function') {
    return false;
  }

  try {
    await Promise.race([
      provider.request({ method: 'eth_accounts' }),
      new Promise((_, reject) => {
        window.setTimeout(() => reject(new Error('Plugin wallet detection timeout')), PLUGIN_WALLET_DETECT_TIMEOUT_MS);
      }),
    ]);
    return true;
  } catch {
    return false;
  }
}

function getProviderErrorCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const candidate = (error as { code?: unknown }).code;
  return typeof candidate === 'number' ? candidate : undefined;
}

function getProviderErrorMessage(error: unknown): string {
  if (error instanceof Error && typeof error.message === 'string') {
    return error.message;
  }

  if (error && typeof error === 'object') {
    const candidate = (error as { message?: unknown }).message;
    if (typeof candidate === 'string') return candidate;
  }

  return String(error || '');
}

function toChainIdNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) {
      return null;
    }

    if (trimmed.startsWith('0x') || trimmed.startsWith('0X')) {
      const parsed = Number.parseInt(trimmed, 16);
      return Number.isFinite(parsed) ? parsed : null;
    }

    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function toHexChainId(chainId: number): `0x${string}` {
  return `0x${chainId.toString(16)}` as `0x${string}`;
}

function isChainMismatchError(error: unknown, currentChainId: number, targetChainId: number): boolean {
  if (currentChainId === targetChainId) return false;

  const message = getProviderErrorMessage(error).toLowerCase();
  const code = getProviderErrorCode(error);
  return (
    code === -32603 ||
    message.includes('provided chainid') ||
    message.includes('chainid') && (message.includes('must match') || message.includes('must be'))
  );
}

function isChainMissingError(error: unknown): boolean {
  const code = getProviderErrorCode(error);
  if (code === 4902) return true;

  const message = getProviderErrorMessage(error).toLowerCase();
  return message.includes('unrecognized chain id') || message.includes('chain id is not available');
}

function isPluginWalletPendingError(error: unknown): boolean {
  const code = getProviderErrorCode(error);
  const message = getProviderErrorMessage(error).toLowerCase();

  return (
    code === -32002 ||
    message.includes('request already pending') ||
    message.includes('already processing') ||
    message.includes('pending') ||
    message.includes('wallet_requestpermissions')
  );
}

function isPluginWalletRejected(error: unknown): boolean {
  const code = getProviderErrorCode(error);
  const message = getProviderErrorMessage(error).toLowerCase();

  return code === 4001 || message.includes('user rejected');
}

function getPluginWalletFriendlyError(error: unknown): string {
  const message = getProviderErrorMessage(error);

  if (isPluginWalletRejected(error)) {
    return '你已取消钱包连接';
  }

  if (isPluginWalletPendingError(error)) {
    return '钱包正在等待解锁或授权，请完成后重试';
  }

  if (message.toLowerCase().includes('invalid input')) {
    return '钱包签名参数无效，请重试';
  }

  const normalized = message.toLowerCase();
  if (normalized.includes('unrecognized chain id') || normalized.includes('chain id is not available')) {
    return '钱包中未添加签名链，请添加对应网络后重试';
  }

  const mismatchMessage = message.toLowerCase();
  if (mismatchMessage.includes('chainid') && mismatchMessage.includes('must match')) {
    return '钱包网络与签名链不一致，请先切换钱包网络后重试';
  }

  return `连接钱包失败：${message || '未知错误'}`;
}

async function ensurePluginWalletChain(provider: any, targetChainId: number): Promise<void> {
  const chainIdRaw = await provider.request({ method: 'eth_chainId' });
  const currentChainId = toChainIdNumber(chainIdRaw);

  if (!Number.isFinite(targetChainId) || targetChainId <= 0) {
    return;
  }

  if (currentChainId === targetChainId) {
    return;
  }

  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: toHexChainId(targetChainId) }],
    });
  } catch (error) {
    if (!isChainMissingError(error)) {
      throw error;
    }

    const chainMetadata = getKnownChainMetadata(targetChainId);
    if (!chainMetadata) {
      throw new Error(`钱包里未识别到链 ${targetChainId}，请在后端确认签名链配置是否与当前钱包网络一致。`);
    }

    try {
      await provider.request({
        method: 'wallet_addEthereumChain',
        params: [buildAddEthereumChainParams(targetChainId)],
      });
    } catch (addError) {
      if (isChainAlreadyExistsError(addError)) {
        // 钱包已存在该网络，继续尝试切换一次目标链。
      } else {
        throw new Error(resolveAddChainErrorMessage(targetChainId, addError));
      }
    }

    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: toHexChainId(targetChainId) }],
    });
  }

  const deadline = Date.now() + CHAIN_ID_SWITCH_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const nextChainRaw = await provider.request({ method: 'eth_chainId' });
    const nextChainId = toChainIdNumber(nextChainRaw);
    if (nextChainId === targetChainId) {
      return;
    }

    await wait(120);
  }

  throw new Error(`请将钱包网络切换到链 ${targetChainId} 后重试`);
}

async function wait(ms: number): Promise<void> {
  await new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function pollPluginWalletAccounts(provider: any): Promise<string[]> {
  const deadline = Date.now() + PLUGIN_WALLET_CONNECT_TIMEOUT_MS;

  while (Date.now() < deadline) {
    try {
      const accounts = await provider.request({ method: 'eth_accounts' });
      const normalized = (accounts as string[]).filter(Boolean);
      if (normalized.length > 0) {
        return normalized;
      }
    } catch {
      // Ignore polling errors and continue waiting for wallet unlock.
    }

    await wait(PLUGIN_WALLET_POLL_INTERVAL_MS);
  }

  return [];
}

function buildRpcTypedData(challenge: EIP712Challenge) {
  const resolvedPrimaryType =
    challenge.primaryType ||
    Object.keys(challenge.types).find((key) => key !== 'EIP712Domain');
  const chainId = toChainIdNumber(challenge.domain.chainId);

  if (chainId === null || chainId <= 0 || !Number.isFinite(chainId)) {
    throw new Error('签名挑战链信息不合法');
  }

  if (!resolvedPrimaryType) {
    throw new Error('签名数据缺少 primaryType，请重新发起版权声明');
  }

  const domainTypes = [
    { name: 'name', type: 'string' },
    { name: 'version', type: 'string' },
    { name: 'chainId', type: 'uint256' },
    { name: 'verifyingContract', type: 'address' },
  ];

  return {
    domain: {
    ...challenge.domain,
      chainId,
      verifyingContract: getAddress(challenge.domain.verifyingContract as `0x${string}`),
    },
    types: challenge.types.EIP712Domain
      ? challenge.types
      : {
          EIP712Domain: domainTypes,
          ...challenge.types,
        },
    primaryType: resolvedPrimaryType,
    message: challenge.value,
  };
}

export function isWalletConnectConfigured(): boolean {
  return Boolean(WALLETCONNECT_PROJECT_ID);
}

export function getWalletConnectFriendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error || '');
  const origin = typeof window !== 'undefined' ? window.location.origin : '当前地址';

  if (!isWalletConnectConfigured()) {
    return 'WalletConnect 尚未配置，请先补充 Project ID。';
  }

  if (message.includes('Connection request reset')) {
    return '扫码签名已取消，请重新发起。';
  }

  if (
    message.toLowerCase().includes('origin not allowed') ||
    message.toLowerCase().includes('unauthorized: origin not allowed') ||
    message.toLowerCase().includes('code: 3000')
  ) {
    return `WalletConnect 已拒绝当前来源 ${origin}，请在 Project Allowlist 中加入该地址，并等待配置生效后再试。`;
  }

  if (
    message.toLowerCase().includes('websocket') ||
    message.toLowerCase().includes('relay.walletconnect.org') ||
    message.toLowerCase().includes('socket') ||
    message.toLowerCase().includes('network')
  ) {
    return `WalletConnect 连接失败，请检查 Project ID 的 Allowlist 是否包含当前地址 ${origin}，并等待配置生效后再试。`;
  }

  if (message.includes('未返回可用钱包地址')) {
    return '钱包已连接，但没有返回可用地址，请检查钱包 App 并重试。';
  }

  return '扫码签名连接失败，请稍后重试。';
}

function isWalletConnectNonRetriableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error || '');
  const normalized = message.toLowerCase();

  return (
    normalized.includes('origin not allowed') ||
    normalized.includes('unauthorized: origin not allowed') ||
    normalized.includes('code: 3000')
  );
}

function resolveWalletConnectMetadata() {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3080';

  return {
    name: 'Emotion Music',
    description: 'Emotion Music copyright signing',
    url: origin,
    icons: [`${origin}/favicon.ico`],
  };
}

async function getWalletConnectProvider(): Promise<WalletConnectProvider> {
  if (!isWalletConnectConfigured()) {
    throw new Error('WalletConnect 未配置 project id');
  }

  if (!walletConnectProviderPromise) {
    walletConnectProviderPromise = (async () => {
      const module = await import('@walletconnect/ethereum-provider');
      const EthereumProvider = module.default;

      return EthereumProvider.init({
        projectId: WALLETCONNECT_PROJECT_ID,
        chains: [WALLETCONNECT_CHAIN_ID],
        showQrModal: false,
        metadata: resolveWalletConnectMetadata(),
        methods: [
          'eth_requestAccounts',
          'eth_accounts',
          'eth_signTypedData_v4',
          'personal_sign',
        ],
        events: ['accountsChanged', 'chainChanged'],
      }) as Promise<WalletConnectProvider>;
    })();
  }

  return walletConnectProviderPromise;
}

async function stopWalletConnectProvider(provider: WalletConnectProvider | null | undefined): Promise<void> {
  if (!provider) return;

  try {
    if (provider.session) {
      await provider.disconnect();
      return;
    }

    await provider.signer?.abortPairingAttempt?.();
  } catch {
    // Best effort cleanup only.
  }
}

function normalizeWalletConnectAccounts(accounts: string[] | undefined): string[] {
  return (accounts || []).map((account) => {
    if (account.includes(':')) {
      return account.split(':').pop()!.toLowerCase();
    }

    return account.toLowerCase();
  });
}

function resolveWalletConnectProviderName(provider: WalletConnectProvider): string {
  const peerName = (provider.session as any)?.peer?.metadata?.name;
  return typeof peerName === 'string' && peerName.trim()
    ? peerName
    : 'WalletConnect';
}

export async function connectWalletConnect(
  onDisplayUri?: (uri: string) => void,
  onAttemptError?: (message: string, attempt: number, maxRetries: number) => void,
): Promise<{ address: string; providerName: string }> {
  const cycleId = ++walletConnectCycleId;
  let lastError: unknown = null;
  const provider = await getWalletConnectProvider();

  for (let attempt = 1; attempt <= WALLETCONNECT_MAX_RETRIES; attempt += 1) {
    if (cycleId !== walletConnectCycleId) {
      throw new Error('扫码签名已取消，请重新发起。');
    }

    const existingAccounts = normalizeWalletConnectAccounts(provider.accounts);
    if (provider.session && existingAccounts.length > 0) {
      return {
        address: existingAccounts[0],
        providerName: resolveWalletConnectProviderName(provider),
      };
    }

    const handleDisplayUri = (uri: string) => {
      onDisplayUri?.(uri);
    };

    provider.on('display_uri', handleDisplayUri);

    try {
      await Promise.race([
        provider.connect(),
        new Promise<never>((_, reject) => {
          window.setTimeout(() => {
            void stopWalletConnectProvider(provider);
            reject(new Error('WalletConnect websocket timeout'));
          }, WALLETCONNECT_CONNECT_TIMEOUT_MS);
        }),
      ]);

      if (cycleId !== walletConnectCycleId) {
        throw new Error('扫码签名已取消，请重新发起。');
      }

      const connectedAccounts = normalizeWalletConnectAccounts(provider.accounts);

      if (connectedAccounts.length === 0) {
        const enabledAccounts = await provider.enable();
        const normalizedEnabled = normalizeWalletConnectAccounts(enabledAccounts);

        if (normalizedEnabled.length === 0) {
          throw new Error('WalletConnect 未返回可用钱包地址');
        }

        return {
          address: normalizedEnabled[0],
          providerName: resolveWalletConnectProviderName(provider),
        };
      }

      return {
        address: connectedAccounts[0],
        providerName: resolveWalletConnectProviderName(provider),
      };
    } catch (error) {
      lastError = error;
      const friendlyMessage = getWalletConnectFriendlyError(error);
      const shouldRetry = !isWalletConnectNonRetriableError(error) && attempt < WALLETCONNECT_MAX_RETRIES;
      await stopWalletConnectProvider(provider);

      if (cycleId !== walletConnectCycleId) {
        throw new Error('扫码签名已取消，请重新发起。');
      }

      onAttemptError?.(
        shouldRetry
          ? `${friendlyMessage}（第 ${attempt} 次失败，正在重试...）`
          : friendlyMessage,
        attempt,
        WALLETCONNECT_MAX_RETRIES,
      );

      if (!shouldRetry) {
        break;
      }
    } finally {
      provider.off('display_uri', handleDisplayUri);
    }
  }

  const friendlyMessage = getWalletConnectFriendlyError(lastError);
  throw new Error(`${friendlyMessage}（已重试 ${WALLETCONNECT_MAX_RETRIES} 次）`);
}

export function getWalletConnectMaxRetries(): number {
  return WALLETCONNECT_MAX_RETRIES;
}

export function getWalletConnectTimeoutMs(): number {
  return WALLETCONNECT_CONNECT_TIMEOUT_MS;
}

export async function disconnectWalletConnect(): Promise<void> {
  walletConnectCycleId += 1;

  if (!walletConnectProviderPromise) return;

  let provider: WalletConnectProvider | null = null;
  try {
    provider = await walletConnectProviderPromise;
  } catch {
    // Best effort cleanup only.
  } finally {
    walletConnectProviderPromise = null;
  }

  await stopWalletConnectProvider(provider);
}

/**
 * Request accounts from plugin wallet
 */
export async function requestPluginWalletAccounts(providerId?: string): Promise<string[]> {
  const provider = getPluginWalletProvider(providerId);
  if (!provider) throw new Error('No plugin wallet found');

  try {
    const accounts = await provider.request({ method: 'eth_requestAccounts' });
    const normalized = (accounts as string[]).filter(Boolean);
    if (normalized.length > 0) {
      return normalized;
    }
  } catch (error) {
    if (isPluginWalletRejected(error)) {
      throw new Error('你已取消钱包连接');
    }

    if (!isPluginWalletPendingError(error)) {
      throw new Error(getPluginWalletFriendlyError(error));
    }
  }

  const polledAccounts = await pollPluginWalletAccounts(provider);
  if (polledAccounts.length > 0) {
    return polledAccounts;
  }

  throw new Error('钱包仍在等待解锁或授权，请完成后重试');
}

/**
 * Sign typed data with plugin wallet
 */
export async function signWithPluginWallet(
  account: string,
  challenge: EIP712Challenge,
  providerId?: string,
): Promise<string> {
  const provider = getPluginWalletProvider(providerId);
  if (!provider) throw new Error('No plugin wallet found');

  try {
    const targetChainId = toChainIdNumber(challenge.domain.chainId);
    if (targetChainId === null) {
      throw new Error('签名挑战链信息不合法');
    }

    await ensurePluginWalletChain(provider, targetChainId);
    const signature = await provider.request({
      method: 'eth_signTypedData_v4',
      params: [getAddress(account as `0x${string}`), JSON.stringify(buildRpcTypedData(challenge))],
    });

    return signature as string;
  } catch (error) {
    if (isPluginWalletRejected(error)) {
      throw new Error('你已取消钱包签名');
    }

    const rawChainId = await provider.request({ method: 'eth_chainId' }).catch(() => null);
    const targetChainId = toChainIdNumber(challenge.domain.chainId);
    if (targetChainId !== null && rawChainId !== null) {
      const currentChainId = toChainIdNumber(rawChainId);
      if (currentChainId !== null && isChainMismatchError(error, currentChainId, targetChainId)) {
        throw new Error(`签名失败：请将钱包切换到链 ${targetChainId}（当前 ${currentChainId}）后重试`);
      }
    }

    if (targetChainId !== null && isChainMissingError(error)) {
      throw new Error(`钱包中未添加链 ${targetChainId}，请先添加该网络后重试`);
    }

    throw new Error(getPluginWalletFriendlyError(error));
  }
}

export async function signWithWalletConnect(
  account: string,
  challenge: EIP712Challenge,
): Promise<string> {
  const provider = await getWalletConnectProvider();
  const targetChainId = toChainIdNumber(challenge.domain.chainId);
  if (targetChainId === null) {
    throw new Error('签名挑战链信息不合法');
  }

  await ensurePluginWalletChain(provider, targetChainId);

  try {
    const signature = await provider.request<string>({
      method: 'eth_signTypedData_v4',
      params: [getAddress(account as `0x${string}`), JSON.stringify(buildRpcTypedData(challenge))],
    });

    return signature;
  } catch (error) {
    const code = getProviderErrorCode(error);
    const message = getProviderErrorMessage(error).toLowerCase();

    if (code === 4001 || message.includes('user rejected')) {
      throw new Error('你已取消钱包签名');
    }

    throw new Error(getWalletConnectFriendlyError(error));
  }
}

/**
 * Generate a new wallet
 */
export function generateWallet(): { privateKey: Hex; address: string } {
  const privateKey = generatePrivateKey();
  const account = privateKeyToAccount(privateKey);
  return {
    privateKey,
    address: account.address,
  };
}

/**
 * Load wallet from private key
 */
export function loadWallet(privateKey: Hex): WalletInfo {
  const account = privateKeyToAccount(privateKey);
  return {
    address: account.address,
    account,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Sign EIP-712 typed data with wallet
 */
export async function signTypedDataWithWallet(
  wallet: WalletInfo,
  challenge: EIP712Challenge
): Promise<string> {
  const resolvedPrimaryType =
    challenge.primaryType ||
    Object.keys(challenge.types).find((key) => key !== 'EIP712Domain');

  if (!resolvedPrimaryType) {
    throw new Error('签名数据缺少 primaryType，请重新发起版权声明');
  }

  return wallet.account.signTypedData({
    domain: challenge.domain,
    types: challenge.types,
    primaryType: resolvedPrimaryType as keyof typeof challenge.types,
    message: challenge.value as Record<string, unknown>,
  });
}

/**
 * Create encrypted vault payload
 */
export async function createVaultPayload(
  vaultData: VaultPayload,
  password: string
): Promise<{ encryptedPayload: EncryptedPayload; identityHash?: string }> {
  const plaintext = JSON.stringify(vaultData);
  const encryptedPayload = await encryptWithPassword(plaintext, password);

  // Calculate identity hash from creator info if available
  let identityHash: string | undefined;
  if (vaultData.creator) {
    // Simple hash of creator data - in production would use proper hashing
    const encoder = new TextEncoder();
    const data = encoder.encode(JSON.stringify(vaultData.creator));
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    identityHash = '0x' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  return { encryptedPayload, identityHash };
}

/**
 * Decrypt vault payload
 */
export async function decryptVaultPayload(
  encryptedPayload: EncryptedPayload,
  password: string
): Promise<VaultPayload> {
  const plaintext = await decryptWithPassword(encryptedPayload, password);
  return JSON.parse(plaintext) as VaultPayload;
}

/**
 * Save wallet to local cache (encrypted)
 */
export async function saveWalletToCache(
  wallet: WalletInfo,
  password: string,
  userId?: string,
): Promise<void> {
  // Double encrypt the private key for local storage
  const encryptedPrivateKey = await encryptWithPassword(wallet.account.privateKey, password);

  const cached: CachedWallet = {
    address: wallet.address,
    encryptedPrivateKey: JSON.stringify(encryptedPrivateKey),
    createdAt: wallet.createdAt,
  };

  localStorage.setItem(getWalletCacheKey(userId), JSON.stringify(cached));
}

/**
 * Load wallet from local cache
 */
export async function loadWalletFromCache(
  password: string,
  userId?: string,
): Promise<WalletInfo | null> {
  const cachedStr = localStorage.getItem(getWalletCacheKey(userId));
  if (!cachedStr) return null;

  try {
    const cached: CachedWallet = JSON.parse(cachedStr);
    const encryptedPrivateKey: EncryptedPayload = JSON.parse(cached.encryptedPrivateKey);

    const privateKey = await decryptWithPassword(encryptedPrivateKey, password);
    const account = privateKeyToAccount(privateKey as Hex);

    return {
      address: cached.address,
      account,
      createdAt: cached.createdAt,
    };
  } catch {
    // Decryption failed - wrong password or corrupted data
    return null;
  }
}

/**
 * Clear wallet cache
 */
export function clearWalletCache(userId?: string): void {
  localStorage.removeItem(getWalletCacheKey(userId));
}

export function hasEmbeddedWalletInCache(userId?: string): boolean {
  return !!localStorage.getItem(getEmbeddedWalletCacheKey(userId));
}

export function clearEmbeddedWalletCache(userId?: string): void {
  localStorage.removeItem(getEmbeddedWalletCacheKey(userId));
}

export async function initializeEmbeddedWallet(
  userId?: string,
): Promise<WalletInfo> {
  const cached = localStorage.getItem(getEmbeddedWalletCacheKey(userId));

  if (cached) {
    const parsed = JSON.parse(cached) as EmbeddedWalletCache;
    const account = privateKeyToAccount(parsed.privateKey);
    return {
      address: parsed.address,
      account,
      createdAt: parsed.createdAt,
    };
  }

  const privateKey = generatePrivateKey();
  const account = privateKeyToAccount(privateKey);
  const createdAt = new Date().toISOString();

  const payload: EmbeddedWalletCache = {
    address: account.address,
    privateKey,
    createdAt,
  };

  localStorage.setItem(getEmbeddedWalletCacheKey(userId), JSON.stringify(payload));

  return {
    address: account.address,
    account,
    createdAt,
  };
}

/**
 * Check if wallet exists in cache
 */
export function hasWalletInCache(userId?: string): boolean {
  return !!localStorage.getItem(getWalletCacheKey(userId));
}

// ==================== Vault API Integration ====================

/**
 * Upload vault to server
 */
export async function uploadVault(
  vaultData: VaultPayload,
  password: string
): Promise<void> {
  const { encryptedPayload, identityHash } = await createVaultPayload(vaultData, password);

  const payloadChecksum = encryptedPayload.checksum;

  await api.user.upsertCreatorIdentityVault({
    schemaVersion: 'v2',
    identityHash,
    payloadChecksum,
    encryptedPayload: JSON.stringify(encryptedPayload),
  });
}

/**
 * Download and decrypt vault from server
 */
export async function downloadVault(password: string): Promise<VaultPayload | null> {
  try {
    const recoverData = await api.user.recoverCreatorIdentityVault();
    if (!recoverData.encryptedPayload) return null;

    const encryptedPayload: EncryptedPayload = JSON.parse(recoverData.encryptedPayload);
    return await decryptVaultPayload(encryptedPayload, password);
  } catch {
    return null;
  }
}

/**
 * Check if vault exists on server
 */
export async function checkVaultStatus(): Promise<boolean> {
  try {
    const status = await api.user.getCreatorIdentityVault();
    return status.enabled;
  } catch {
    return false;
  }
}

// ==================== Auto Wallet Setup ====================

/**
 * Auto-generate wallet for new user
 * Called after registration when first signature is needed
 */
export async function autoGenerateWallet(
  password: string,
  userId?: string,
): Promise<WalletInfo> {
  const { privateKey, address } = generateWallet();
  const wallet = loadWallet(privateKey);

  // Save to local cache
  await saveWalletToCache(wallet, password, userId);

  // Create vault payload with wallet
  const vaultData: VaultPayload = {
    wallet: {
      address,
      encryptedPrivateKey: JSON.stringify(await encryptWithPassword(privateKey, password)),
      createdAt: wallet.createdAt,
    },
  };

  // Upload to server
  await uploadVault(vaultData, password);

  return wallet;
}

/**
 * Initialize or recover wallet on login
 * - If local cache exists: try to decrypt
 * - If no cache but server vault exists: download and cache
 * - If neither: auto-generate (on first signature need)
 */
export async function initializeWallet(
  password: string,
  autoGenerate: boolean = false,
  userId?: string,
): Promise<WalletInfo | null> {
  // Try local cache first
  const cachedWallet = await loadWalletFromCache(password, userId);
  if (cachedWallet) return cachedWallet;

  // Try server vault
  const serverVault = await downloadVault(password);
  if (serverVault?.wallet) {
    const encryptedPrivateKey: EncryptedPayload = JSON.parse(serverVault.wallet.encryptedPrivateKey);
    const privateKey = await decryptWithPassword(encryptedPrivateKey, password);
    const wallet = loadWallet(privateKey as Hex);
    await saveWalletToCache(wallet, password, userId);
    return wallet;
  }

  // Auto-generate if requested
  if (autoGenerate) {
    return await autoGenerateWallet(password, userId);
  }

  return null;
}

/**
 * Re-encrypt wallet with new password
 * Called when user changes login password
 */
export async function reencryptWallet(
  oldPassword: string,
  newPassword: string,
  userId?: string,
): Promise<boolean> {
  // Load with old password
  const wallet = await loadWalletFromCache(oldPassword, userId);
  if (!wallet) return false;

  // Re-encrypt with new password
  await saveWalletToCache(wallet, newPassword, userId);

  // Update server vault if exists
  const serverVault = await downloadVault(oldPassword);
  if (serverVault) {
    await uploadVault(serverVault, newPassword);
  }

  return true;
}
