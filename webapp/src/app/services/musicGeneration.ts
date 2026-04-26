import { musicApi, CreateMusicGenerationRequest } from './api';
import { FrontendMusic, adaptMusic } from '../config/adapters';

export interface GenerationPollOptions {
  intervalMs?: number;
  maxAttempts?: number;
  maxTransientErrorRetries?: number;
  signal?: AbortSignal;
}

interface RawGenerationError {
  statusCode?: number;
}

const DEFAULT_GENERATION_POLL_OPTIONS: Required<Omit<GenerationPollOptions, never>> = {
  intervalMs: 2000,
  maxAttempts: 90,
  maxTransientErrorRetries: 5,
};

function createAbortError(): Error {
  const error = new Error('Generation polling aborted');
  error.name = 'AbortError';
  return error;
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }

    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', handleAbort);
      resolve();
    }, ms);

    const handleAbort = () => {
      window.clearTimeout(timer);
      reject(createAbortError());
    };

    signal?.addEventListener('abort', handleAbort, { once: true });
  });

function isTransientGenerationNetworkError(error: unknown): boolean {
  const statusCode =
    typeof (error as RawGenerationError)?.statusCode === 'number'
      ? (error as RawGenerationError).statusCode
      : undefined;

  return statusCode === 0 || statusCode === 408;
}

function isGenerationSucceeded(status: string): boolean {
  return status === 'succeeded' || status === 'completed';
}

export function extractRequestedDurationSeconds(text: string): number | null {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return null;

  const minuteMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(分钟|分|minutes?|mins?)/i);
  if (minuteMatch) {
    const minutes = Number(minuteMatch[1]);
    if (Number.isFinite(minutes) && minutes > 0) {
      return Math.max(30, Math.min(240, Math.round(minutes * 60)));
    }
  }

  const secondMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(秒|seconds?|secs?)/i);
  if (secondMatch) {
    const seconds = Number(secondMatch[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.max(30, Math.min(240, Math.round(seconds)));
    }
  }

  return null;
}

export async function waitForGeneratedMusic(
  jobId: string,
  options: GenerationPollOptions = {},
): Promise<FrontendMusic | null> {
  const { intervalMs, maxAttempts, maxTransientErrorRetries } = {
    ...DEFAULT_GENERATION_POLL_OPTIONS,
    ...options,
  };
  const { signal } = options;

  let transientErrorCount = 0;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (signal?.aborted) {
      throw createAbortError();
    }

    let job;

    try {
      job = await musicApi.getGenerationJob(jobId);
      transientErrorCount = 0;
    } catch (error) {
      if (isTransientGenerationNetworkError(error) && transientErrorCount < maxTransientErrorRetries) {
        transientErrorCount += 1;
        await sleep(intervalMs, signal);
        continue;
      }

      throw error;
    }

    if (isGenerationSucceeded(job.status) && job.music) {
      try {
        const fullMusic = await musicApi.getMusic(job.music.id);
        return adaptMusic(fullMusic);
      } catch (error) {
        console.error("Failed to fetch full generated music metadata:", error);
        return adaptMusic(job.music);
      }
    }

    if (job.status === 'failed') {
      throw new Error(job.errorMessage || '音乐生成失败');
    }

    await sleep(intervalMs, signal);
  }

  throw new Error('生成超时');
}

export async function createMusicAndWaitForCompletion(
  payload: CreateMusicGenerationRequest,
  options: GenerationPollOptions = {},
): Promise<FrontendMusic | null> {
  const job = await musicApi.createGeneration(payload);
  return waitForGeneratedMusic(job.jobId, options);
}

export async function startMusicGeneration(
  payload: CreateMusicGenerationRequest,
): Promise<string> {
  const job = await musicApi.createGeneration(payload);
  return job.jobId;
}

export async function fetchRecentMyMusicForGenerationFallback(pageSize = 10): Promise<FrontendMusic[]> {
  const result = await musicApi.listMusic({
    type: 'my',
    sort: 'latest',
    pageSize,
  });

  return result.items.map(adaptMusic);
}
