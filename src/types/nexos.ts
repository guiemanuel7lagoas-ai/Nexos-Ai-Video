export type VideoPlatform = 'TikTok' | 'Instagram Reels' | 'YouTube Shorts';

export type VideoAspectRatio = '9:16';

export type PipelineStage =
  | 'idea'
  | 'script'
  | 'storyboard'
  | 'media'
  | 'narration'
  | 'subtitles'
  | 'editing'
  | 'export';

export type ProcessingStatus =
  | 'idle'
  | 'generating_script'
  | 'ready'
  | 'error';

export type SceneMediaStatus =
  | 'pending'
  | 'prompt_ready'
  | 'imported'
  | 'generated';

export type SceneMediaType = 'none' | 'image' | 'video';

export interface ScriptData {
  optimizedTitle: string;
  hooks: [string, string, string];
  selectedHookIndex: number;
  fullScript: string;
  narrationPtBr: string;
  callToAction: string;
  publishCaption: string;
  hashtags: string[];
  retentionNotes: string;
}

export interface StoryboardScene {
  id: string;
  projectId: string;
  ownerId: string;
  order: number;
  title: string;
  durationSec: number;
  narration: string;
  visualDescription: string;
  mediaPrompt: string;
  onScreenText: string;
  transition: string;
  mediaStatus: SceneMediaStatus;
  mediaAssetName: string;
  mediaAssetType: SceneMediaType;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VideoProject {
  id: string;
  ownerId: string;
  title: string;
  topic: string;
  platform: VideoPlatform;
  targetDurationSec: number;
  aspectRatio: VideoAspectRatio;
  tone: string;
  targetAudience: string;
  pipelineStage: PipelineStage;
  processingStatus: ProcessingStatus;
  lastError?: string | null;
  script?: ScriptData | null;
  scenesCount: number;
  estimatedTotalSec: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  defaultPlatform: VideoPlatform;
  defaultDurationSec: number;
  defaultTone: string;
  defaultNiche: string;
  scriptsGeneratedCount: number;
  totalScenesCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GenerateScriptInput {
  topic: string;
  platform: VideoPlatform;
  targetDurationSec: number;
  tone: string;
  targetAudience: string;
  objective?: string;
}

export interface GeneratedSceneDraft {
  order: number;
  title: string;
  durationSec: number;
  narration: string;
  visualDescription: string;
  mediaPrompt: string;
  onScreenText: string;
  transition: string;
}

export interface GenerateScriptResult {
  script: ScriptData;
  scenes: GeneratedSceneDraft[];
  estimatedTotalSec: number;
}
