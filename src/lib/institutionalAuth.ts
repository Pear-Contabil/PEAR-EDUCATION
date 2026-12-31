import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  reauthenticateWithCredential,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from 'firebase/auth';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { UserProfile, UserRole } from '../types/pear';
import { auth, db } from './firebase';

const PROVISIONER_APP_NAME = 'pear-account-provisioner';

function getProvisionerAuth(): Auth {
  const existing = getApps().find((a: FirebaseApp) => a.name === PROVISIONER_APP_NAME);
  const app = existing || initializeApp(firebaseConfig, PROVISIONER_APP_NAME);
  return getAuth(app);
}

/**
 * Normalizes a school code (e.g. "PEAR-2026-482") into a safe DNS-style slug.
 */
export function normalizeSchoolCodeSlug(schoolCode: string): string {
  return (schoolCode || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Normalizes a username (e.g. "caua02") into a safe email local-part.
 */
export function normalizeUsername(username: string): string {
  return (username || '')
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9._-]/g, '');
}

/**
 * Builds the internal Firebase Auth email for institutional login (School Code + Username).
 */
export function buildInstitutionalEmail(schoolCode: string, username: string): string {
  const slug = normalizeSchoolCodeSlug(schoolCode);
  const user = normalizeUsername(username);
  return `${user}@${slug}.pear.local`;
}

/**
 * Ensures passwords passed to Firebase Auth have at least 6 characters.
 */
export function ensureMinPassword(password: string): string {
  let pwd = (password || '').trim();
  while (pwd.length > 0 && pwd.length < 6) {
    pwd += '0';
  }
  return pwd;
}

/**
 * Maps a staff member's department and role title to a platform RBAC role.
 */
export function mapStaffToUserRole(department?: string, roleTitle?: string): UserRole {
  const dept = (department || '').toLowerCase();
  const title = (roleTitle || '').toLowerCase();
  if (title.includes('vice')) return 'vice_director';
  if (title.includes('diretor') || dept.includes('direção') || dept.includes('direcao')) return 'director';
  if (title.includes('coorden') || dept.includes('coordena')) return 'coordinator';
  if (title.includes('secret') || dept.includes('secretaria')) return 'secretary';
  if (title.includes('financ') || dept.includes('financeiro')) return 'financial';
  if (title.includes('biblio') || dept.includes('biblioteca')) return 'librarian';
  if (title.includes('cantin') || dept.includes('cantina')) return 'canteen';
  if (title.includes('port') || dept.includes('portaria') || dept.includes('transporte')) return 'gatehouse';
  if (title.includes('professor') || title.includes('docente') || dept.includes('docência') || dept.includes('docencia')) return 'teacher';
  return 'staff';
}

/**
 * Provisions a real Firebase Auth account using a secondary app instance so the
 * currently logged-in school admin is NOT signed out, and links the new UID in
 * /users/{uid} scoped strictly to the admin's school.
 * NEVER stores plaintext passwords in Firestore.
 */
export async function provisionInstitutionalLogin(params: {
  schoolId: string;
  schoolCode: string;
  displayName: string;
  username: string;
  initialPassword: string;
  role: UserRole;
  linkedStudentIds?: string[];
  allowedModules?: string[];
}): Promise<{
  authUid: string;
  authEmail: string;
  username: string;
  initialPassword: string;
}> {
  const baseUser = normalizeUsername(params.username) || 'usuario';
  const password = ensureMinPassword(params.initialPassword || `${baseUser}01`);
  const secondaryAuth = getProvisionerAuth();

  let chosenUsername = baseUser;
  let chosenEmail = buildInstitutionalEmail(params.schoolCode, chosenUsername);
  let createdUid = '';

  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      const cred = await createUserWithEmailAndPassword(secondaryAuth, chosenEmail, password);
      createdUid = cred.user.uid;
      break;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/email-already-in-use') {
        chosenUsername = `${baseUser}${attempt + 2}`;
        chosenEmail = buildInstitutionalEmail(params.schoolCode, chosenUsername);
        continue;
      }
      await signOut(secondaryAuth).catch(() => undefined);
      throw err;
    }
  }

  await signOut(secondaryAuth).catch(() => undefined);

  if (!createdUid) {
    throw new Error('Não foi possível gerar um login único para este usuário.');
  }

  const now = new Date().toISOString();
  const profileDoc: UserProfile = {
    uid: createdUid,
    email: chosenEmail,
    displayName: params.displayName.trim().slice(0, 160) || chosenUsername,
    role: params.role,
    schoolId: params.schoolId,
    linkedStudentIds: (params.linkedStudentIds || []).slice(0, 10),
    ...(params.allowedModules ? { allowedModules: params.allowedModules.slice(0, 40) } : {}),
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, 'users', createdUid), profileDoc);

  return {
    authUid: createdUid,
    authEmail: chosenEmail,
    username: chosenUsername,
    initialPassword: password,
  };
}

/**
 * Updates the permitted school modules (and optionally RBAC role) for an existing
 * staff user's profile in /users/{uid}. Restricted by Firestore rules to
 * school_admin, director, or superadmin.
 */
export async function updateStaffUserPermissions(
  authUid: string,
  allowedModules: string[],
  role?: UserRole
): Promise<void> {
  if (!authUid) return;
  await updateDoc(doc(db, 'users', authUid), {
    allowedModules: Array.from(new Set(allowedModules)).slice(0, 40),
    ...(role ? { role } : {}),
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Provisions a new PEAR BRASIL admin account via the secondary Auth app without
 * signing out the current master admin, and sends a verification email.
 */
export async function provisionPlatformAdminLogin(params: {
  email: string;
  password: string;
  displayName: string;
}): Promise<{ authUid: string; email: string }> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanPassword = ensureMinPassword(params.password);
  const secondaryAuth = getProvisionerAuth();
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, cleanPassword);
    await sendEmailVerification(cred.user).catch(() => undefined);
    const uid = cred.user.uid;
    await signOut(secondaryAuth).catch(() => undefined);

    const now = new Date().toISOString();
    await setDoc(doc(db, 'users', uid), {
      uid,
      email: cleanEmail,
      displayName: params.displayName.trim().slice(0, 160),
      role: 'superadmin',
      schoolId: '',
      linkedStudentIds: [],
      active: true,
      createdAt: now,
      updatedAt: now,
    });

    return { authUid: uid, email: cleanEmail };
  } catch (err) {
    await signOut(secondaryAuth).catch(() => undefined);
    throw err;
  }
}

/**
 * Signs in a student, teacher, guardian, or staff member using School Code + Username + Password.
 */
export async function signInWithSchoolCode(
  schoolCode: string,
  username: string,
  password: string
): Promise<void> {
  const slug = normalizeSchoolCodeSlug(schoolCode);
  const user = normalizeUsername(username);
  if (!slug || !user || !password) {
    throw new Error('Preencha o código da escola, o usuário e a senha.');
  }
  const email = buildInstitutionalEmail(slug, user);
  await signInWithEmailAndPassword(auth, email, password);
}

/**
 * Changes the currently authenticated user's password via Firebase Auth.
 */
export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Usuário não autenticado.');
  }
  if (newPassword.length < 6) {
    throw new Error('A nova senha deve ter pelo menos 6 caracteres.');
  }
  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
  if (!hasPasswordProvider) {
    throw new Error('Sua conta entra pelo Google. Altere a senha diretamente nas configurações do Google.');
  }
  if (currentPassword) {
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
  }
  await updatePassword(user, newPassword);
}

/**
 * Converts Firebase Auth error codes into clear Portuguese messages.
 */
export function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'O provedor E-mail/Senha ainda não foi ativado no console do Firebase. Ative em Authentication → Sign-in method → E-mail/senha.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Código da escola, usuário/e-mail ou senha inválidos.';
    case 'auth/invalid-email':
      return 'E-mail ou usuário em formato inválido.';
    case 'auth/email-already-in-use':
      return 'Já existe uma conta cadastrada com este e-mail.';
    case 'auth/weak-password':
      return 'A senha deve ter pelo menos 6 caracteres.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.';
    case 'auth/requires-recent-login':
      return 'Por segurança, informe sua senha atual para confirmar a alteração.';
    case 'auth/popup-closed-by-user':
      return 'Login cancelado ou bloqueado pelo navegador. Permita pop-ups e tente novamente.';
    default:
      return err instanceof Error ? err.message : 'Erro ao autenticar. Tente novamente.';
  }
}
