import type { AppConfig } from '../types';
import { AIBrain, type AiFallbackHandler } from './AIBrain';
import { DemoBrain } from './DemoBrain';
import type { InterviewBrain } from './types';

export function createBrain(
  config: AppConfig,
  options?: {
    smartFollowUpsEnabled?: boolean;
    onFallback?: AiFallbackHandler;
  }
): InterviewBrain {
  if (config.mode === 'full' && config.aiFeatures && options?.smartFollowUpsEnabled !== false) {
    return new AIBrain(options?.onFallback);
  }
  return new DemoBrain();
}
