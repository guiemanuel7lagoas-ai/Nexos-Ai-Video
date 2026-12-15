import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  GenerateScriptResult,
  PipelineStage,
  ProcessingStatus,
  ScriptData,
  StoryboardScene,
  UserProfile,
  VideoPlatform,
  VideoProject,
} from '../types/nexos';

function generateSafeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${randomPart}`;
}

export function timestampToMillis(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    const secs = Number((ts as { seconds: number }).seconds);
    return Number.isFinite(secs) ? secs * 1000 : 0;
  }
  return 0;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const newProfile: UserProfile = {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Criador').slice(0, 100),
      email: (user.email || '').slice(0, 200),
      photoURL: (user.photoURL || '').slice(0, 500),
      defaultPlatform: 'TikTok',
      defaultDurationSec: 45,
      defaultTone: 'Direto e envolvente',
      defaultNiche: 'Educação e Tecnologia',
      scriptsGeneratedCount: 0,
      totalScenesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, newProfile);
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function updateUserPreferences(
  uid: string,
  updates: {
    displayName: string;
    defaultPlatform: VideoPlatform;
    defaultDurationSec: number;
    defaultTone: string;
    defaultNiche: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim().slice(0, 100) || 'Criador',
      defaultPlatform: updates.defaultPlatform,
      defaultDurationSec: Math.min(120, Math.max(15, Math.round(updates.defaultDurationSec))),
      defaultTone: updates.defaultTone.trim().slice(0, 60) || 'Direto e envolvente',
      defaultNiche: updates.defaultNiche.trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserProjects(
  uid: string,
  onData: (projects: VideoProject[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'projects';
  const q = query(
    collection(db, 'projects'),
    where('ownerId', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as VideoProject);
      items.sort((a, b) => timestampToMillis(b.updatedAt) - timestampToMillis(a.updatedAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createProject(
  uid: string,
  input: {
    title: string;
    topic: string;
    platform: VideoPlatform;
    targetDurationSec: number;
    tone: string;
    targetAudience: string;
  }
): Promise<VideoProject> {
  const id = generateSafeId('proj');
  const path = `projects/${id}`;
  const project: VideoProject = {
    id,
    ownerId: uid,
    title: input.title.trim().slice(0, 160) || input.topic.trim().slice(0, 160),
    topic: input.topic.trim().slice(0, 600),
    platform: input.platform,
    targetDurationSec: Math.min(120, Math.max(15, Math.round(input.targetDurationSec))),
    aspectRatio: '9:16',
    tone: input.tone.trim().slice(0, 80) || 'Direto e envolvente',
    targetAudience: input.targetAudience.trim().slice(0, 160),
    pipelineStage: 'idea',
    processingStatus: 'idle',
    lastError: null,
    script: null,
    scenesCount: 0,
    estimatedTotalSec: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'projects', id), project);
    return project;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProjectProcessingState(
  projectId: string,
  processingStatus: ProcessingStatus,
  lastError: string | null = null
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      processingStatus,
      lastError: lastError ? lastError.slice(0, 500) : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateProjectMetadata(
  projectId: string,
  updates: {
    title: string;
    topic: string;
    platform: VideoPlatform;
    targetDurationSec: number;
    tone: string;
    targetAudience: string;
  }
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      title: updates.title.trim().slice(0, 160),
      topic: updates.topic.trim().slice(0, 600),
      platform: updates.platform,
      targetDurationSec: Math.min(120, Math.max(15, Math.round(updates.targetDurationSec))),
      tone: updates.tone.trim().slice(0, 80),
      targetAudience: updates.targetAudience.trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveGeneratedScriptAndScenes(
  uid: string,
  projectId: string,
  result: GenerateScriptResult
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const scenesCol = collection(db, 'projects', projectId, 'scenes');
    const existingSnap = await getDocs(
      query(scenesCol, where('ownerId', '==', uid), limit(50))
    );

    const batch = writeBatch(db);

    existingSnap.docs.forEach((sceneDoc) => {
      batch.delete(sceneDoc.ref);
    });

    result.scenes.forEach((draft, index) => {
      const sceneId = generateSafeId(`sc${index + 1}`);
      const sceneRef = doc(db, 'projects', projectId, 'scenes', sceneId);
      const sceneData: StoryboardScene = {
        id: sceneId,
        projectId,
        ownerId: uid,
        order: index + 1,
        title: draft.title.slice(0, 140),
        durationSec: Math.min(60, Math.max(1, Math.round(draft.durationSec))),
        narration: draft.narration.slice(0, 2000),
        visualDescription: draft.visualDescription.slice(0, 2000),
        mediaPrompt: draft.mediaPrompt.slice(0, 2000),
        onScreenText: draft.onScreenText.slice(0, 300),
        transition: draft.transition.slice(0, 80),
        mediaStatus: draft.mediaPrompt ? 'prompt_ready' : 'pending',
        mediaAssetName: '',
        mediaAssetType: 'none',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(sceneRef, sceneData);
    });

    const sanitizedScript: ScriptData = {
      optimizedTitle: result.script.optimizedTitle.slice(0, 200),
      hooks: [
        result.script.hooks[0].slice(0, 350),
        result.script.hooks[1].slice(0, 350),
        result.script.hooks[2].slice(0, 350),
      ],
      selectedHookIndex: Math.min(2, Math.max(0, result.script.selectedHookIndex)),
      fullScript: result.script.fullScript.slice(0, 12000),
      narrationPtBr: result.script.narrationPtBr.slice(0, 12000),
      callToAction: result.script.callToAction.slice(0, 400),
      publishCaption: result.script.publishCaption.slice(0, 2200),
      hashtags: result.script.hashtags.slice(0, 20).map((t) => t.slice(0, 80)),
      retentionNotes: result.script.retentionNotes.slice(0, 1000),
    };

    batch.update(doc(db, 'projects', projectId), {
      title: sanitizedScript.optimizedTitle.slice(0, 160),
      pipelineStage: 'storyboard' as PipelineStage,
      processingStatus: 'ready' as ProcessingStatus,
      lastError: null,
      script: sanitizedScript,
      scenesCount: result.scenes.length,
      estimatedTotalSec: result.estimatedTotalSec,
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', uid), {
      scriptsGeneratedCount: increment(1),
      totalScenesCount: increment(result.scenes.length),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateProjectScript(
  projectId: string,
  title: string,
  script: ScriptData,
  pipelineStage: PipelineStage = 'script'
): Promise<void> {
  const path = `projects/${projectId}`;
  const sanitizedScript: ScriptData = {
    optimizedTitle: script.optimizedTitle.trim().slice(0, 200) || title.slice(0, 200),
    hooks: [
      (script.hooks[0] || '').slice(0, 350),
      (script.hooks[1] || '').slice(0, 350),
      (script.hooks[2] || '').slice(0, 350),
    ],
    selectedHookIndex: Math.min(2, Math.max(0, Math.round(script.selectedHookIndex))),
    fullScript: script.fullScript.slice(0, 12000),
    narrationPtBr: script.narrationPtBr.slice(0, 12000),
    callToAction: script.callToAction.slice(0, 400),
    publishCaption: script.publishCaption.slice(0, 2200),
    hashtags: script.hashtags.slice(0, 20).map((t) => t.slice(0, 80)),
    retentionNotes: script.retentionNotes.slice(0, 1000),
  };
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      title: (title.trim() || sanitizedScript.optimizedTitle).slice(0, 160),
      script: sanitizedScript,
      pipelineStage,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectWithScenes(
  uid: string,
  projectId: string
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const scenesSnap = await getDocs(
      query(collection(db, 'projects', projectId, 'scenes'), where('ownerId', '==', uid), limit(50))
    );
    const batch = writeBatch(db);
    scenesSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'projects', projectId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeProjectScenes(
  uid: string,
  projectId: string,
  onData: (scenes: StoryboardScene[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `projects/${projectId}/scenes`;
  const q = query(
    collection(db, 'projects', projectId, 'scenes'),
    where('ownerId', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as StoryboardScene);
      items.sort((a, b) => a.order - b.order);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function updateSingleScene(
  projectId: string,
  sceneId: string,
  patch: Partial<
    Pick<
      StoryboardScene,
      | 'title'
      | 'durationSec'
      | 'narration'
      | 'visualDescription'
      | 'mediaPrompt'
      | 'onScreenText'
      | 'transition'
      | 'mediaStatus'
      | 'mediaAssetName'
      | 'mediaAssetType'
    >
  >,
  allScenesAfterPatch: StoryboardScene[]
): Promise<void> {
  const path = `projects/${projectId}/scenes/${sceneId}`;
  try {
    const batch = writeBatch(db);
    const cleanPatch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.title !== undefined) cleanPatch.title = patch.title.trim().slice(0, 140) || 'Cena';
    if (patch.durationSec !== undefined)
      cleanPatch.durationSec = Math.min(60, Math.max(1, Math.round(patch.durationSec)));
    if (patch.narration !== undefined) cleanPatch.narration = patch.narration.slice(0, 2000);
    if (patch.visualDescription !== undefined)
      cleanPatch.visualDescription = patch.visualDescription.slice(0, 2000);
    if (patch.mediaPrompt !== undefined) {
      cleanPatch.mediaPrompt = patch.mediaPrompt.slice(0, 2000);
      if (patch.mediaStatus === undefined) {
        cleanPatch.mediaStatus = patch.mediaPrompt.trim() ? 'prompt_ready' : 'pending';
      }
    }
    if (patch.onScreenText !== undefined)
      cleanPatch.onScreenText = patch.onScreenText.slice(0, 300);
    if (patch.transition !== undefined) cleanPatch.transition = patch.transition.slice(0, 80);
    if (patch.mediaStatus !== undefined) cleanPatch.mediaStatus = patch.mediaStatus;
    if (patch.mediaAssetName !== undefined)
      cleanPatch.mediaAssetName = patch.mediaAssetName.slice(0, 200);
    if (patch.mediaAssetType !== undefined) cleanPatch.mediaAssetType = patch.mediaAssetType;

    batch.update(doc(db, 'projects', projectId, 'scenes', sceneId), cleanPatch);

    const estimatedTotalSec = allScenesAfterPatch.reduce((acc, s) => acc + s.durationSec, 0);
    batch.update(doc(db, 'projects', projectId), {
      scenesCount: allScenesAfterPatch.length,
      estimatedTotalSec,
      pipelineStage: 'storyboard',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addSceneToProject(
  uid: string,
  projectId: string,
  existingScenes: StoryboardScene[]
): Promise<void> {
  const newOrder = existingScenes.length + 1;
  const sceneId = generateSafeId(`sc${newOrder}`);
  const path = `projects/${projectId}/scenes/${sceneId}`;
  try {
    const batch = writeBatch(db);
    const newScene: StoryboardScene = {
      id: sceneId,
      projectId,
      ownerId: uid,
      order: newOrder,
      title: `Cena ${newOrder}`,
      durationSec: 5,
      narration: '',
      visualDescription: '',
      mediaPrompt: '',
      onScreenText: '',
      transition: 'Corte seco',
      mediaStatus: 'pending',
      mediaAssetName: '',
      mediaAssetType: 'none',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'projects', projectId, 'scenes', sceneId), newScene);

    const estimatedTotalSec =
      existingScenes.reduce((acc, s) => acc + s.durationSec, 0) + newScene.durationSec;
    batch.update(doc(db, 'projects', projectId), {
      scenesCount: existingScenes.length + 1,
      estimatedTotalSec,
      pipelineStage: 'storyboard',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function duplicateSceneInProject(
  uid: string,
  projectId: string,
  targetScene: StoryboardScene,
  existingScenes: StoryboardScene[]
): Promise<void> {
  const newId = generateSafeId('scdup');
  const path = `projects/${projectId}/scenes/${newId}`;
  try {
    const batch = writeBatch(db);
    const idx = existingScenes.findIndex((s) => s.id === targetScene.id);
    const insertIndex = idx === -1 ? existingScenes.length : idx + 1;

    const duplicated: StoryboardScene = {
      id: newId,
      projectId,
      ownerId: uid,
      order: insertIndex + 1,
      title: `${targetScene.title} (Cópia)`.slice(0, 140),
      durationSec: targetScene.durationSec,
      narration: targetScene.narration,
      visualDescription: targetScene.visualDescription,
      mediaPrompt: targetScene.mediaPrompt,
      onScreenText: targetScene.onScreenText,
      transition: targetScene.transition,
      mediaStatus: targetScene.mediaStatus,
      mediaAssetName: targetScene.mediaAssetName,
      mediaAssetType: targetScene.mediaAssetType,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    batch.set(doc(db, 'projects', projectId, 'scenes', newId), duplicated);

    for (let i = insertIndex; i < existingScenes.length; i++) {
      const s = existingScenes[i];
      batch.update(doc(db, 'projects', projectId, 'scenes', s.id), {
        order: i + 2,
        updatedAt: serverTimestamp(),
      });
    }

    const estimatedTotalSec =
      existingScenes.reduce((acc, s) => acc + s.durationSec, 0) + duplicated.durationSec;
    batch.update(doc(db, 'projects', projectId), {
      scenesCount: existingScenes.length + 1,
      estimatedTotalSec,
      pipelineStage: 'storyboard',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSceneFromProject(
  projectId: string,
  sceneId: string,
  existingScenes: StoryboardScene[]
): Promise<void> {
  const path = `projects/${projectId}/scenes/${sceneId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'projects', projectId, 'scenes', sceneId));

    const remaining = existingScenes.filter((s) => s.id !== sceneId);
    remaining.forEach((s, idx) => {
      if (s.order !== idx + 1) {
        batch.update(doc(db, 'projects', projectId, 'scenes', s.id), {
          order: idx + 1,
          updatedAt: serverTimestamp(),
        });
      }
    });

    const estimatedTotalSec = remaining.reduce((acc, s) => acc + s.durationSec, 0);
    batch.update(doc(db, 'projects', projectId), {
      scenesCount: remaining.length,
      estimatedTotalSec,
      pipelineStage: 'storyboard',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reorderProjectScenes(
  projectId: string,
  reorderedScenes: StoryboardScene[]
): Promise<void> {
  const path = `projects/${projectId}/scenes`;
  try {
    const batch = writeBatch(db);
    reorderedScenes.forEach((scene, index) => {
      const nextOrder = index + 1;
      if (scene.order !== nextOrder) {
        batch.update(doc(db, 'projects', projectId, 'scenes', scene.id), {
          order: nextOrder,
          updatedAt: serverTimestamp(),
        });
      }
    });
    batch.update(doc(db, 'projects', projectId), {
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
