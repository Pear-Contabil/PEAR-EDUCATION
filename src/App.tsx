/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { AuthMode, AuthView } from './components/AuthView';
import { LandingPage } from './components/LandingPage';
import { PearAdmin } from './components/admin/PearAdmin';
import { DedicatedPortalShell } from './components/school/DedicatedPortalShell';
import { SchoolDashboard } from './components/school/SchoolDashboard';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { auth, db, googleProvider, testConnection } from './lib/firebase';
import {
  createSchoolWithTrial,
  ensureUserProfile,
  getPlatformSettings,
  getSchool,
  logAudit,
} from './lib/firestoreApi';
import { friendlyAuthError, signInWithSchoolCode } from './lib/institutionalAuth';
import {
  PEAR_DEFAULTS,
  PlatformSettings,
  SUPERADMIN_EMAIL,
  School,
  UserProfile,
} from './types/pear';

type RouteView = 'landing' | 'login' | 'trial' | 'create-school' | 'verify-email' | 'admin' | 'school' | 'portal';

function isInstitutionalEmail(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase().endsWith('.pear.local'));
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pear_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<PlatformSettings>(PEAR_DEFAULTS);
  const [activeSchool, setActiveSchool] = useState<School | null>(null);
  const [view, setView] = useState<RouteView>('landing');
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Sync Tailwind v4 class-based dark mode
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('pear_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Startup connectivity check + load public commercial settings
  useEffect(() => {
    testConnection();
    getPlatformSettings().then(setSettings);
  }, []);

  const hydrateUser = useCallback(async (user: User) => {
    setFirebaseUser(user);
    const institutional = isInstitutionalEmail(user.email);

    // Require email verification for standard email/password accounts (never for Google or admin-provisioned institutional accounts)
    if (!institutional && !user.emailVerified) {
      setProfile(null);
      setActiveSchool(null);
      setView('verify-email');
      setAuthReady(true);
      return;
    }

    try {
      const userProf = await ensureUserProfile(
        user.uid,
        user.email || '',
        user.displayName || user.email?.split('@')[0] || 'Usuário'
      );
      let isAddedSuper = false;
      if (!institutional && user.emailVerified) {
        try {
          const saSnap = await getDoc(doc(db, 'superadmins', user.uid));
          isAddedSuper = saSnap.exists();
        } catch {
          isAddedSuper = false;
        }
      }
      const isSuper =
        !institutional &&
        ((user.email || '').toLowerCase() === SUPERADMIN_EMAIL.toLowerCase() || isAddedSuper);
      const effectiveProfile: UserProfile = isSuper ? { ...userProf, role: 'superadmin' } : userProf;
      setProfile(effectiveProfile);

      if (isSuper) {
        setView((prev) =>
          prev === 'landing' || prev === 'login' || prev === 'trial' || prev === 'verify-email' ? 'admin' : prev
        );
      } else if (userProf.schoolId) {
        const sch = await getSchool(userProf.schoolId);
        if (sch) {
          setActiveSchool(sch);
          if (userProf.role === 'student' || userProf.role === 'guardian') {
            setView('portal');
          } else {
            setView('school');
          }
        } else {
          setView(institutional ? 'login' : 'create-school');
          if (institutional) {
            setAuthError('Sua escola não está disponível no momento. Procure a secretaria.');
          }
        }
      } else if (institutional) {
        setView('login');
        setAuthError('Sua conta escolar ainda não foi vinculada a uma instituição. Procure a secretaria.');
      } else {
        setView('create-school');
      }
    } catch (err) {
      console.error('Auth hydration error:', err);
      setAuthError('Não foi possível carregar seu perfil. Verifique sua conexão e tente novamente.');
    } finally {
      setAuthReady(true);
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setFirebaseUser(null);
        setProfile(null);
        setActiveSchool(null);
        setAuthReady(true);
        return;
      }
      await hydrateUser(user);
    });
    return () => unsub();
  }, [hydrateUser]);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error(err);
      setAuthError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleInstitutionalSignIn = async (schoolCode: string, username: string, password: string) => {
    setBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await signInWithSchoolCode(schoolCode, username, password);
    } catch (err) {
      console.error(err);
      setAuthError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      console.error(err);
      setAuthError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSignUp = async (displayName: string, email: string, password: string) => {
    setBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName });
      await sendEmailVerification(cred.user);
      setAuthNotice('Conta criada! Enviamos um link de confirmação para o seu e-mail.');
    } catch (err) {
      console.error(err);
      setAuthError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    setBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthNotice(`Enviamos um link de redefinição de senha para ${email}.`);
    } catch (err) {
      console.error(err);
      setAuthError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setAuthNotice('Novo link de confirmação enviado! Verifique sua caixa de entrada e spam.');
    } catch (err) {
      console.error(err);
      setAuthError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!auth.currentUser) return;
    setBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        await hydrateUser(auth.currentUser);
      } else {
        setAuthError('Seu e-mail ainda não foi confirmado. Clique no link enviado para sua caixa de entrada.');
      }
    } catch (err) {
      console.error(err);
      setAuthError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSchoolTrial = async (data: Partial<School>) => {
    if (!firebaseUser || !profile) return;
    setBusy(true);
    setAuthError(null);
    try {
      const created = await createSchoolWithTrial(data, firebaseUser.uid, settings.trialDays);
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        schoolId: created.id,
        role: 'school_admin',
        updatedAt: new Date().toISOString(),
      });
      setProfile({ ...profile, schoolId: created.id, role: 'school_admin' });
      setActiveSchool(created);
      setView('school');
    } catch (err) {
      console.error(err);
      setAuthError('Erro ao criar ambiente da escola. Tente novamente.');
    } finally {
      setBusy(false);
    }
  };

  const handleEnterSchoolFromAdmin = async (school: School) => {
    setActiveSchool(school);
    setView('school');
    await logAudit({
      schoolId: school.id,
      actorRole: 'superadmin',
      action: 'Acessou ambiente da escola (modo auditoria)',
      entityType: 'school',
      entityId: school.id,
      details: school.name,
    });
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveSchool(null);
    setProfile(null);
    setAuthError(null);
    setAuthNotice(null);
    setView('landing');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-sm font-medium">
        Carregando PEAR EDUCATION...
      </div>
    );
  }

  const isAuthView = view === 'login' || view === 'trial' || view === 'create-school' || view === 'verify-email';
  const authMode: AuthMode =
    view === 'verify-email'
      ? 'verify-email'
      : view === 'create-school'
      ? 'create-school'
      : view === 'trial'
      ? 'trial'
      : 'login';

  return (
    <ErrorBoundary>
      {view === 'landing' ? (
        <LandingPage
          settings={settings}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onStartTrial={() => {
            setAuthError(null);
            setAuthNotice(null);
            if (firebaseUser && profile) {
              setView(
                profile.role === 'superadmin'
                  ? 'admin'
                  : activeSchool
                  ? profile.role === 'student' || profile.role === 'guardian'
                    ? 'portal'
                    : 'school'
                  : 'create-school'
              );
            } else {
              setView('trial');
            }
          }}
          onLogin={() => {
            setAuthError(null);
            setAuthNotice(null);
            if (firebaseUser && profile) {
              setView(
                profile.role === 'superadmin'
                  ? 'admin'
                  : activeSchool
                  ? profile.role === 'student' || profile.role === 'guardian'
                    ? 'portal'
                    : 'school'
                  : 'create-school'
              );
            } else {
              setView('login');
            }
          }}
        />
      ) : null}

      {isAuthView ? (
        <AuthView
          settings={settings}
          mode={authMode}
          currentUserEmail={firebaseUser?.email}
          profile={profile}
          busy={busy}
          error={authError}
          notice={authNotice}
          onGoogleSignIn={handleGoogleSignIn}
          onInstitutionalSignIn={handleInstitutionalSignIn}
          onEmailSignIn={handleEmailSignIn}
          onEmailSignUp={handleEmailSignUp}
          onResetPassword={handleResetPassword}
          onResendVerification={handleResendVerification}
          onCheckVerification={handleCheckVerification}
          onSignOut={handleSignOut}
          onCreateSchoolTrial={handleCreateSchoolTrial}
          onBack={() => {
            setAuthError(null);
            setAuthNotice(null);
            setView('landing');
          }}
        />
      ) : null}

      {view === 'admin' && profile && profile.role === 'superadmin' ? (
        <PearAdmin
          profile={profile}
          settings={settings}
          onSettingsUpdated={setSettings}
          onEnterSchool={handleEnterSchoolFromAdmin}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onSignOut={handleSignOut}
        />
      ) : null}

      {view === 'portal' && profile && activeSchool ? (
        <DedicatedPortalShell
          school={activeSchool}
          profile={profile}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onSignOut={handleSignOut}
        />
      ) : null}

      {view === 'school' && profile && activeSchool ? (
        <SchoolDashboard
          school={activeSchool}
          profile={profile}
          settings={settings}
          isSuperAdminViewing={profile.role === 'superadmin'}
          onBackToAdmin={() => setView('admin')}
          onSchoolUpdated={setActiveSchool}
          initialTab={profile.role === 'teacher' ? 'teacher_portal' : 'dashboard'}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onSignOut={handleSignOut}
        />
      ) : null}
    </ErrorBoundary>
  );
}
