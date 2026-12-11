import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

export interface AiHintResponse {
  available: boolean;
  text: string | null;
  cached: boolean;
  elapsedMs: number;
  interests: string[];
  reason?: 'no_interests' | 'unavailable';
  error?: string;
}

interface AiServiceResponse {
  text?: string;
  cached?: boolean;
  elapsed_ms?: number;
  error?: string;
}

const REQUEST_TIMEOUT_MS = 90_000;

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async recommendationHint(userId: string, refresh = false): Promise<AiHintResponse> {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      select: { interests: true },
    });
    const interests = (profile?.interests ?? [])
      .map((item) => item.trim())
      .filter(Boolean);

    if (interests.length === 0) {
      return {
        available: false,
        text: null,
        cached: false,
        elapsedMs: 0,
        interests,
        reason: 'no_interests',
      };
    }

    const baseUrl =
      this.config.get<string>('TVIA_AI_URL') ?? 'http://127.0.0.1:8010';

    try {
      const response = await fetch(`${baseUrl}/recommend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interests: interests.join(', '),
          use_cache: !refresh,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        throw new Error(`AI service returned ${response.status}`);
      }

      const data = (await response.json()) as AiServiceResponse;
      return {
        available: Boolean(data.text),
        text: data.text ?? null,
        cached: Boolean(data.cached),
        elapsedMs: data.elapsed_ms ?? 0,
        interests,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`AI hint unavailable: ${message}`);
      return {
        available: false,
        text: null,
        cached: false,
        elapsedMs: 0,
        interests,
        reason: 'unavailable',
        error: message,
      };
    }
  }
}
