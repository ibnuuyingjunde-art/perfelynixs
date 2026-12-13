import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GithubAuthProvider,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { resolveFirebaseAuthDomain } from './perplexity-utils';
import type {
  ArtifactItem,
  AutomationItem,
  PlanTier,
  ProjectItem,
  SessionMessage,
  SessionThread,
  TeammateItem,
} from '../types/perplexity';

const resolvedFirebaseConfig = {
  ...firebaseConfig,
  authDomain: resolveFirebaseAuthDomain(
    typeof window !== 'undefined' ? window.location.hostname : '',
    firebaseConfig.authDomain
  ),
};

const app = initializeApp(resolvedFirebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const githubProvider = new GithubAuthProvider();
githubProvider.addScope('user:email');

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export async function signInWithGooglePopup() {
  return signInWithPopup(auth, googleProvider);
}

export async function signInWithGitHubPopup() {
  return signInWithPopup(auth, githubProvider);
}

export async function signInWithEmailFirebase(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signUpWithEmailFirebase(
  email: string,
  password: string,
  displayName?: string
) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  const cleanName = (displayName || '').trim();
  if (cleanName && cred.user) {
    await updateProfile(cred.user, { displayName: cleanName.slice(0, 120) }).catch(() => {});
  }
  if (cred.user && !cred.user.emailVerified) {
    sendEmailVerification(cred.user).catch(() => {});
  }
  return cred;
}

export async function resetPasswordWithEmailFirebase(email: string) {
  return sendPasswordResetEmail(auth, email);
}

export function detectFirebaseProvider(
  fbUser: { providerData?: Array<{ providerId?: string | null }> } | null | undefined
): 'google' | 'github' | 'email' {
  const ids = (fbUser?.providerData || []).map((p) => (p?.providerId || '').toLowerCase());
  if (ids.includes('github.com')) return 'github';
  if (ids.includes('password')) return 'email';
  return 'google';
}

export async function signOutFirebase() {
  return firebaseSignOut(auth);
}

function safeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string,
  photoURL?: string
): Promise<PlanTier> {
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      await updateDoc(ref, {
        displayName: displayName.slice(0, 120),
        photoURL: (photoURL || '').slice(0, 512),
        updatedAt: serverTimestamp(),
      });
      return (data.plan as PlanTier) || 'free';
    }
    await setDoc(ref, {
      uid,
      email: email.slice(0, 254),
      displayName: displayName.slice(0, 120),
      photoURL: (photoURL || '').slice(0, 512),
      plan: 'free',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return 'free';
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateUserPlanInFirestore(uid: string, plan: PlanTier): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      plan,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function loadUserWorkspace(uid: string): Promise<{
  sessions: SessionThread[];
  projects: ProjectItem[];
  teammates: TeammateItem[];
  automations: AutomationItem[];
  artifacts: ArtifactItem[];
}> {
  const sessionsPath = `users/${uid}/sessions`;
  const projectsPath = `users/${uid}/projects`;
  const teammatesPath = `users/${uid}/teammates`;
  const automationsPath = `users/${uid}/automations`;
  const artifactsPath = `users/${uid}/artifacts`;

  const listCollection = async (colPath: string, orderField: 'updatedAt' | 'createdAt') => {
    try {
      return await getDocs(
        query(collection(db, colPath), orderBy(orderField, 'desc'), limit(50))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  };

  try {
    const [sessionsSnap, projectsSnap, teammatesSnap, automationsSnap, artifactsSnap] =
      await Promise.all([
        listCollection(sessionsPath, 'updatedAt'),
        listCollection(projectsPath, 'createdAt'),
        listCollection(teammatesPath, 'createdAt'),
        listCollection(automationsPath, 'createdAt'),
        listCollection(artifactsPath, 'createdAt'),
      ]);

    const sessions: SessionThread[] = await Promise.all(
      sessionsSnap.docs.map(async (sDoc) => {
        const sData = sDoc.data();
        const messagesPath = `${sessionsPath}/${sDoc.id}/messages`;
        let msgsSnap;
        try {
          msgsSnap = await getDocs(
            query(collection(db, messagesPath), orderBy('createdAt', 'asc'), limit(100))
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.LIST, messagesPath);
        }
        const messages: SessionMessage[] = msgsSnap.docs.map((mDoc) => {
          const m = mDoc.data();
          return {
            id: m.id,
            sessionId: m.sessionId,
            query: m.query,
            answer: m.answer,
            ...(m.thoughts ? { thoughts: m.thoughts } : {}),
            mode: m.mode,
            model: m.model,
            ...(m.capability ? { capability: m.capability } : {}),
            ...(m.modelUsed ? { modelUsed: m.modelUsed } : {}),
            ...(m.providerUsed ? { providerUsed: m.providerUsed } : {}),
            connector: m.connector,
            durationMs: m.durationMs,
            feedback: m.feedback || 'none',
            sources: safeParseJson(m.sourcesJson, []),
            relatedQuestions: safeParseJson(m.relatedJson, []),
            ...(m.publicActivitiesJson ? { publicActivities: safeParseJson(m.publicActivitiesJson, []) } : {}),
            ...(m.searchPlanJson ? { searchPlan: safeParseJson(m.searchPlanJson, undefined) } : {}),
            ...(m.webImagesJson ? { webImages: safeParseJson(m.webImagesJson, []) } : {}),
            ...(m.workspaceJson ? { workspaceActions: safeParseJson(m.workspaceJson, []) } : {}),
            ...(m.mediaJson ? { generatedMedia: safeParseJson(m.mediaJson, []) } : {}),
            ...(m.richBlocksJson ? { richBlocks: safeParseJson(m.richBlocksJson, []) } : {}),
            diagramSvg: m.diagramSvg,
            createdAt: m.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
          };
        });
        return {
          id: sData.id,
          title: sData.title,
          mode: sData.mode,
          model: sData.model,
          ...(sData.capability ? { capability: sData.capability } : {}),
          projectId: sData.projectId,
          isPinned: Boolean(sData.isPinned),
          messages,
          createdAt: sData.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
          updatedAt: sData.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        };
      })
    );

    const projects: ProjectItem[] = projectsSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: x.id,
        name: x.name,
        description: x.description || '',
        systemPrompt: x.systemPrompt || '',
        pinned: Boolean(x.pinned),
        archived: Boolean(x.archived),
        ...(x.filesJson ? { files: safeParseJson(x.filesJson, []) } : {}),
        createdAt: x.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        updatedAt: x.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });

    const teammates: TeammateItem[] = teammatesSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: x.id,
        name: x.name,
        role: x.role,
        instructions: x.instructions,
        active: Boolean(x.active),
        ...(typeof x.avatarType === 'string' ? { avatarType: x.avatarType } : {}),
        ...(typeof x.avatarSeed === 'number' ? { avatarSeed: x.avatarSeed } : {}),
        ...(typeof x.accentColor === 'string' ? { accentColor: x.accentColor } : {}),
        ...(typeof x.avatarImageUrl === 'string' ? { avatarImageUrl: x.avatarImageUrl } : {}),
        ...(typeof x.category === 'string' ? { category: x.category } : {}),
        ...(typeof x.tagline === 'string' ? { tagline: x.tagline } : {}),
        ...(Array.isArray(x.starterPrompts) ? { starterPrompts: x.starterPrompts.slice(0, 6) } : {}),
        ...(typeof x.templateId === 'string' ? { templateId: x.templateId } : {}),
        createdAt: x.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        updatedAt: x.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });

    const automations: AutomationItem[] = automationsSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: x.id,
        title: x.title,
        prompt: x.prompt,
        cadence: x.cadence,
        enabled: Boolean(x.enabled),
        lastOutput: x.lastOutput,
        createdAt: x.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        updatedAt: x.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });

    const artifacts: ArtifactItem[] = artifactsSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: x.id,
        title: x.title,
        kind: x.kind,
        content: x.content,
        sessionId: x.sessionId,
        ...(x.commentsJson ? { comments: safeParseJson(x.commentsJson, []) } : {}),
        ...(typeof x.lastOpenedAt === 'string' ? { lastOpenedAt: x.lastOpenedAt } : {}),
        createdAt: x.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        updatedAt: x.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });

    return { sessions, projects, teammates, automations, artifacts };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, sessionsPath);
  }
}

export async function saveSessionAndMessageToFirestore(
  uid: string,
  session: SessionThread,
  message: SessionMessage
): Promise<void> {
  const sid = safeId(session.id);
  const mid = safeId(message.id);
  const sessionPath = `users/${uid}/sessions/${sid}`;
  const msgPath = `${sessionPath}/messages/${mid}`;

  try {
    const safeTitle = (session.title?.trim() || 'New Thread').slice(0, 240);
    const safeModel = String(session.model || 'best').slice(0, 80);
    const safeMode = session.mode === 'computer' ? 'computer' : 'search';

    const sRef = doc(db, 'users', uid, 'sessions', sid);
    const existingSnap = await getDoc(sRef);
    if (!existingSnap.exists()) {
      await setDoc(sRef, {
        id: sid,
        userId: uid,
        title: safeTitle,
        mode: safeMode,
        model: safeModel,
        ...(session.capability ? { capability: String(session.capability).slice(0, 40) } : {}),
        ...(session.projectId ? { projectId: safeId(session.projectId) } : {}),
        isPinned: Boolean(session.isPinned),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(sRef, {
        title: safeTitle,
        mode: safeMode,
        model: safeModel,
        ...(session.capability ? { capability: String(session.capability).slice(0, 40) } : {}),
        isPinned: Boolean(session.isPinned),
        updatedAt: serverTimestamp(),
      });
    }

    const searchPlanJson = message.searchPlan
      ? JSON.stringify(message.searchPlan).slice(0, 4000)
      : undefined;
    const webImagesJson = message.webImages?.length
      ? JSON.stringify(message.webImages.slice(0, 8)).slice(0, 32000)
      : undefined;
    const workspaceJson = message.workspaceActions?.length
      ? JSON.stringify(message.workspaceActions.slice(0, 20)).slice(0, 30000)
      : undefined;
    let mediaJson: string | undefined;
    if (message.generatedMedia?.length) {
      const compactMedia = message.generatedMedia.map((item) => ({
        ...item,
        dataUrl: item.dataUrl && item.dataUrl.length <= 120000 ? item.dataUrl : undefined,
      }));
      const rawMedia = JSON.stringify(compactMedia);
      if (rawMedia.length <= 150000) {
        mediaJson = rawMedia;
      }
    }
    const publicActivitiesJson = message.publicActivities?.length
      ? JSON.stringify(message.publicActivities.slice(-24)).slice(0, 16000)
      : undefined;
    let richBlocksJson: string | undefined;
    if (message.richBlocks?.length) {
      const trimmedBlocks = [...message.richBlocks];
      while (trimmedBlocks.length > 0) {
        const candidate = JSON.stringify(trimmedBlocks);
        if (candidate.length <= 60000) {
          richBlocksJson = candidate;
          break;
        }
        trimmedBlocks.pop();
      }
    }

    const msgRef = doc(db, 'users', uid, 'sessions', sid, 'messages', mid);
    const safeQuery = (message.query?.trim() || 'Attachment').slice(0, 4000);
    const safeAnswer = (message.answer || '').slice(0, 60000);
    const safeMsgModel = String(message.model || safeModel || 'best').slice(0, 80);
    const safeMsgMode = message.mode === 'computer' ? 'computer' : 'search';
    const clampedDuration =
      typeof message.durationMs === 'number' && Number.isFinite(message.durationMs)
        ? Math.min(3600000, Math.max(0, Math.round(message.durationMs)))
        : undefined;

    const existingMsgSnap = await getDoc(msgRef);
    if (!existingMsgSnap.exists()) {
      await setDoc(msgRef, {
        id: mid,
        userId: uid,
        sessionId: sid,
        query: safeQuery,
        answer: safeAnswer,
        mode: safeMsgMode,
        model: safeMsgModel,
        ...(message.capability ? { capability: String(message.capability).slice(0, 40) } : {}),
        ...(message.modelUsed ? { modelUsed: message.modelUsed.slice(0, 120) } : {}),
        ...(message.providerUsed ? { providerUsed: message.providerUsed.slice(0, 80) } : {}),
        ...(message.connector ? { connector: String(message.connector).slice(0, 64) } : {}),
        ...(clampedDuration !== undefined ? { durationMs: clampedDuration } : {}),
        feedback: message.feedback || 'none',
        sourcesJson: JSON.stringify(message.sources || []).slice(0, 32000),
        relatedJson: JSON.stringify(message.relatedQuestions || []).slice(0, 4000),
        ...(publicActivitiesJson ? { publicActivitiesJson } : {}),
        ...(searchPlanJson ? { searchPlanJson } : {}),
        ...(webImagesJson ? { webImagesJson } : {}),
        ...(workspaceJson ? { workspaceJson } : {}),
        ...(mediaJson ? { mediaJson } : {}),
        ...(richBlocksJson ? { richBlocksJson } : {}),
        ...(message.diagramSvg ? { diagramSvg: message.diagramSvg.slice(0, 60000) } : {}),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(msgRef, {
        answer: safeAnswer,
        ...(message.modelUsed ? { modelUsed: message.modelUsed.slice(0, 120) } : {}),
        ...(message.providerUsed ? { providerUsed: message.providerUsed.slice(0, 80) } : {}),
        ...(clampedDuration !== undefined ? { durationMs: clampedDuration } : {}),
        feedback: message.feedback || 'none',
        sourcesJson: JSON.stringify(message.sources || []).slice(0, 32000),
        relatedJson: JSON.stringify(message.relatedQuestions || []).slice(0, 4000),
        ...(publicActivitiesJson ? { publicActivitiesJson } : {}),
        ...(searchPlanJson ? { searchPlanJson } : {}),
        ...(webImagesJson ? { webImagesJson } : {}),
        ...(workspaceJson ? { workspaceJson } : {}),
        ...(mediaJson ? { mediaJson } : {}),
        ...(richBlocksJson ? { richBlocksJson } : {}),
        ...(message.diagramSvg ? { diagramSvg: message.diagramSvg.slice(0, 60000) } : {}),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, msgPath);
  }
}

export async function updateMessageFeedbackInFirestore(
  uid: string,
  sessionId: string,
  messageId: string,
  feedback: 'none' | 'up' | 'down'
): Promise<void> {
  const sid = safeId(sessionId);
  const mid = safeId(messageId);
  const path = `users/${uid}/sessions/${sid}/messages/${mid}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'sessions', sid, 'messages', mid), { feedback });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSessionInFirestore(uid: string, sessionId: string): Promise<void> {
  const sid = safeId(sessionId);
  const path = `users/${uid}/sessions/${sid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'sessions', sid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleSessionPinInFirestore(
  uid: string,
  sessionId: string,
  isPinned: boolean
): Promise<void> {
  const sid = safeId(sessionId);
  const path = `users/${uid}/sessions/${sid}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'sessions', sid), {
      isPinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveProjectToFirestore(uid: string, project: ProjectItem): Promise<void> {
  const pid = safeId(project.id);
  const path = `users/${uid}/projects/${pid}`;
  const ref = doc(db, 'users', uid, 'projects', pid);
  const safeName = (project.name?.trim() || 'Untitled Space').slice(0, 120);
  const filesJson = Array.isArray(project.files)
    ? JSON.stringify(project.files.slice(0, 30)).slice(0, 60000)
    : undefined;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: safeName,
        description: (project.description || '').slice(0, 600),
        systemPrompt: (project.systemPrompt || '').slice(0, 4000),
        pinned: Boolean(project.pinned),
        archived: Boolean(project.archived),
        ...(filesJson !== undefined ? { filesJson } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: pid,
        userId: uid,
        name: safeName,
        description: (project.description || '').slice(0, 600),
        systemPrompt: (project.systemPrompt || '').slice(0, 4000),
        pinned: Boolean(project.pinned),
        archived: Boolean(project.archived),
        ...(filesJson !== undefined ? { filesJson } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProjectInFirestore(uid: string, projectId: string): Promise<void> {
  const pid = safeId(projectId);
  const path = `users/${uid}/projects/${pid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', pid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveTeammateToFirestore(uid: string, teammate: TeammateItem): Promise<void> {
  const tid = safeId(teammate.id);
  const path = `users/${uid}/teammates/${tid}`;
  const ref = doc(db, 'users', uid, 'teammates', tid);
  const safeName = (teammate.name?.trim() || 'Teammate').slice(0, 100);
  const safeRole = (teammate.role?.trim() || 'Specialist').slice(0, 160);
  const safeInstructions = (teammate.instructions?.trim() || 'Assist with tasks.').slice(0, 4000);
  const safeStarterPrompts = Array.isArray(teammate.starterPrompts)
    ? teammate.starterPrompts
        .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
        .map((p) => p.trim().slice(0, 240))
        .slice(0, 6)
    : undefined;
  const optionalFields = {
    ...(teammate.avatarType ? { avatarType: String(teammate.avatarType).slice(0, 32) } : {}),
    ...(typeof teammate.avatarSeed === 'number' && Number.isFinite(teammate.avatarSeed)
      ? { avatarSeed: Math.min(10000, Math.max(0, Math.round(teammate.avatarSeed))) }
      : {}),
    ...(teammate.accentColor ? { accentColor: String(teammate.accentColor).slice(0, 24) } : {}),
    ...(teammate.avatarImageUrl ? { avatarImageUrl: String(teammate.avatarImageUrl).slice(0, 120000) } : {}),
    ...(teammate.category ? { category: String(teammate.category).slice(0, 40) } : {}),
    ...(teammate.tagline ? { tagline: String(teammate.tagline).slice(0, 160) } : {}),
    ...(safeStarterPrompts ? { starterPrompts: safeStarterPrompts } : {}),
    ...(teammate.templateId ? { templateId: String(teammate.templateId).slice(0, 64) } : {}),
  };
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: safeName,
        role: safeRole,
        instructions: safeInstructions,
        active: Boolean(teammate.active),
        ...optionalFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: tid,
        userId: uid,
        name: safeName,
        role: safeRole,
        instructions: safeInstructions,
        active: Boolean(teammate.active),
        ...optionalFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTeammateInFirestore(uid: string, teammateId: string): Promise<void> {
  const tid = safeId(teammateId);
  const path = `users/${uid}/teammates/${tid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'teammates', tid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAutomationToFirestore(
  uid: string,
  automation: AutomationItem
): Promise<void> {
  const aid = safeId(automation.id);
  const path = `users/${uid}/automations/${aid}`;
  const ref = doc(db, 'users', uid, 'automations', aid);
  const safeTitle = (automation.title?.trim() || 'Automation').slice(0, 160);
  const safePrompt = (automation.prompt?.trim() || 'Run daily brief').slice(0, 2000);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        title: safeTitle,
        prompt: safePrompt,
        cadence: automation.cadence,
        enabled: Boolean(automation.enabled),
        ...(automation.lastOutput ? { lastOutput: automation.lastOutput.slice(0, 30000) } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: aid,
        userId: uid,
        title: safeTitle,
        prompt: safePrompt,
        cadence: automation.cadence,
        enabled: Boolean(automation.enabled),
        ...(automation.lastOutput ? { lastOutput: automation.lastOutput.slice(0, 30000) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveArtifactToFirestore(uid: string, artifact: ArtifactItem): Promise<void> {
  const arid = safeId(artifact.id);
  const path = `users/${uid}/artifacts/${arid}`;
  const ref = doc(db, 'users', uid, 'artifacts', arid);
  const safeTitle = (artifact.title?.trim() || 'Artifact').slice(0, 180);
  const safeContent = (artifact.content || 'Empty').slice(0, 80000);
  const commentsJson = Array.isArray(artifact.comments)
    ? JSON.stringify(artifact.comments.slice(0, 60)).slice(0, 24000)
    : undefined;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        title: safeTitle,
        kind: artifact.kind,
        content: safeContent,
        ...(commentsJson !== undefined ? { commentsJson } : {}),
        ...(artifact.lastOpenedAt ? { lastOpenedAt: artifact.lastOpenedAt } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: arid,
        userId: uid,
        title: safeTitle,
        kind: artifact.kind,
        content: safeContent,
        ...(artifact.sessionId ? { sessionId: safeId(artifact.sessionId) } : {}),
        ...(commentsJson !== undefined ? { commentsJson } : {}),
        ...(artifact.lastOpenedAt ? { lastOpenedAt: artifact.lastOpenedAt } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteArtifactInFirestore(uid: string, artifactId: string): Promise<void> {
  const arid = safeId(artifactId);
  const path = `users/${uid}/artifacts/${arid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'artifacts', arid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSharedSnapshotInFirestore(
  uid: string,
  shareId: string,
  message: SessionMessage
): Promise<string> {
  const sid = safeId(shareId);
  const path = `sharedSessions/${sid}`;
  const safeQuery = (message.query?.trim() || 'Shared Thread').slice(0, 4000);
  const safeTitle = (message.query?.trim() || 'Shared Thread').slice(0, 240);
  const safeAnswer = (message.answer?.trim() || 'No response body.').slice(0, 60000);
  try {
    await setDoc(doc(db, 'sharedSessions', sid), {
      id: sid,
      ownerId: uid,
      title: safeTitle,
      query: safeQuery,
      answer: safeAnswer,
      sourcesJson: JSON.stringify(message.sources || []).slice(0, 32000),
      createdAt: serverTimestamp(),
    });
    return sid;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadSharedSnapshotFromFirestore(
  shareId: string
): Promise<SessionMessage | null> {
  const sid = safeId(shareId);
  const path = `sharedSessions/${sid}`;
  try {
    const snap = await getDoc(doc(db, 'sharedSessions', sid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: `shared-${sid}`,
      sessionId: `shared-${sid}`,
      query: d.query || d.title || '',
      answer: d.answer || '',
      mode: 'search',
      model: 'best',
      feedback: 'none',
      sources: d.sourcesJson ? JSON.parse(d.sourcesJson) : [],
      relatedQuestions: [],
      createdAt: d.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

