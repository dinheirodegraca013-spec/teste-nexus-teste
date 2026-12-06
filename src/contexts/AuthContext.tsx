import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { User, Session, AuthError } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured, supabaseUrl } from '../lib/supabase';
import { Organization, Profile, UserRole, AppModule, UserModulePermission } from '../types';
import { organizationsService, profilesService, permissionsService, isValidUUID } from '../services';

function summarizeAuthError(error: unknown) {
  const candidate = error && typeof error === 'object' ? error as Record<string, unknown> : {};
  const safeToken = (value: unknown) => {
    if (typeof value !== 'string') return undefined;
    const normalized = value.trim();
    return /^[A-Za-z0-9_.:-]{1,64}$/.test(normalized) ? normalized : undefined;
  };
  return {
    errorName: safeToken(candidate.name) || 'UnknownError',
    message: 'redacted',
    code: safeToken(candidate.code),
    status: typeof candidate.status === 'number' ? candidate.status : undefined,
  };
}

interface SignUpParams {
  name: string;
  email: string;
  password?: string;
  organizationName?: string;
  role?: UserRole;
  organizationId?: string;
  leaderId?: string;
  coordinatorId?: string;
}

interface SignUpResult {
  error: AuthError | Error | null;
  requiresConfirmation?: boolean;
  user?: User | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  organization: Organization | null;
  organizations: Organization[];
  permissions: UserModulePermission[];
  isLoading: boolean;
  isConfigured: boolean;
  profileError: string | null;
  initializationError: string | null;
  signIn: (email: string, password: string) => Promise<{ error: AuthError | Error | null; defaultRoute?: string }>;
  signUp: (params: SignUpParams) => Promise<SignUpResult>;
  signOut: () => Promise<{ error: AuthError | Error | null }>;
  resetPassword: (email: string) => Promise<{ error: AuthError | Error | null }>;
  updatePassword: (password: string) => Promise<{ error: AuthError | Error | null }>;
  updateProfile: (data: Partial<Profile>) => Promise<{ error: Error | null }>;
  switchOrganization: (orgId: string) => Promise<void>;
  hasPermission: (module: AppModule, action?: 'view' | 'create' | 'edit' | 'delete') => boolean;
  getDefaultRoute: () => string;
  refreshUserData: () => Promise<void>;
}

function withTimeout<T>(promise: PromiseLike<T>, timeoutMs: number, errorMessage: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(errorMessage);
      err.name = 'TimeoutError';
      (err as any).status = 408;
      reject(err);
    }, timeoutMs);
  });
  return Promise.race([Promise.resolve(promise), timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export function normalizeRole(role: unknown): string {
  if (!role) return '';
  const clean = String(role).toLowerCase().replace(/[\s_-]/g, '');
  if (clean === 'superadmin' || clean === 'superadministrador') return 'superadmin';
  if (clean === 'admin' || clean === 'administrador' || clean === 'adm') return 'admin';
  if (clean === 'coordinator' || clean === 'coordenador') return 'coordinator';
  if (clean === 'controller' || clean === 'controlador') return 'controller';
  if (clean === 'leader' || clean === 'lider' || clean === 'lideranca') return 'leader';
  if (clean === 'manager' || clean === 'gerente') return 'manager';
  if (clean === 'operator' || clean === 'operador') return 'operator';
  if (clean === 'viewer' || clean === 'visualizador') return 'viewer';
  return clean;
}

export function checkUserPermission(
  userProfile: Profile | null,
  perms: UserModulePermission[],
  module: AppModule,
  action: 'view' | 'create' | 'edit' | 'delete' = 'view'
): boolean {
  if (!userProfile || userProfile.is_blocked) return false;

  const normRole = normalizeRole(userProfile.role);
  if (normRole === 'superadmin' || normRole === 'admin') return true;

  // Operational table writes currently require private.nexus_is_admin()
  // in PostgreSQL. Even a stored permission must not advertise a write
  // which the server will refuse. Never trust frontend UI as a security gate.
  if (action !== 'view') return false;
  // Administrative configuration and RBAC management are never delegated
  // through ordinary module grants, including stale grants from invitations.
  if (module === 'users' || module === 'settings' || module === 'organizations') return false;

  // Every non-admin must have an EXPLICIT saved module grant. The role
  // does not silently add or remove modules after an administrator saves
  // the grant. The server's RLS is the final enforcement boundary.
  const saved = perms.find((p) => p.module === module);
  return Boolean(saved?.can_view);
}

const adminOnlyRoutes = new Set(['/app/onboarding', '/app/planos']);

/**
 * Routes that do not map to a persisted module still need an explicit
 * authorization decision. Database RLS remains the final enforcement layer.
 */
export function canAccessPrivilegedRoute(userProfile: Profile | null, route: string): boolean {
  if (!adminOnlyRoutes.has(route)) return true;
  if (!userProfile || userProfile.is_blocked) return false;
  const role = normalizeRole(userProfile.role);
  return role === 'admin' || role === 'superadmin';
}

export function getDefaultRouteForUser(userProfile: Profile | null, perms: UserModulePermission[]): string {
  if (userProfile?.is_blocked) return '/403';
  if (!userProfile) return '/app/dashboard';
  const hasPerm = (mod: AppModule, act: 'view' | 'create' | 'edit' | 'delete' = 'view') =>
    checkUserPermission(userProfile, perms, mod, act);
  const normRole = normalizeRole(userProfile.role);
  if (normRole === 'superadmin' || normRole === 'admin') return '/app/dashboard';
  if (normRole === 'leader') {
    if (hasPerm('crm', 'view')) return '/app/crm';
    if (hasPerm('presence', 'view')) return '/app/presenca';
  }

  const candidateModules: Array<{ module: AppModule; route: string }> = [
    { module: 'dashboard', route: '/app/dashboard' },
    { module: 'coordinators', route: '/app/coordenadores' },
    { module: 'leaders', route: '/app/liderancas' },
    { module: 'crm', route: '/app/crm' },
    { module: 'goals', route: '/app/metas' },
    { module: 'field', route: '/app/campo' },
    { module: 'events', route: '/app/eventos' },
    { module: 'meetings', route: '/app/reunioes' },
    { module: 'presence', route: '/app/presenca' },
    { module: 'materials', route: '/app/materiais' },
    { module: 'stickers', route: '/app/adesivos' },
    { module: 'reports', route: '/app/relatorios' },
    { module: 'intelligence', route: '/app/inteligencia' },
    { module: 'users', route: '/app/usuarios' },
    { module: 'organizations', route: '/app/organizacoes' },
    { module: 'settings', route: '/app/configuracoes' },
  ];
  for (const candidate of candidateModules) {
    if (hasPerm(candidate.module, 'view')) return candidate.route;
  }
  return '/403';
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const logoutVersionRef = useRef(0);
  const signInAttemptRef = useRef<symbol | null>(null);
  const pendingSignOutsRef = useRef(0);
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [permissions, setPermissions] = useState<UserModulePermission[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [initializationError, setInitializationError] = useState<string | null>(null);

  const loadUserData = useCallback(async (authUser: User, isCurrent = () => true): Promise<{
    profile: Profile | null;
    organization: Organization | null;
    permissions: UserModulePermission[];
  }> => {
    const empty = { profile: null, organization: null, permissions: [] };
    setProfileError(null);
    let activeProfile: Profile | null = null;
    try {
      try {
        const { data: userProfile, error: profileErr } = await withTimeout(
          profilesService.getById(authUser.id),
          7000,
          'Tempo limite excedido ao consultar public.profiles'
        );
        if (!isCurrent()) return empty;
        if (profileErr) throw profileErr;
        activeProfile = userProfile;
      } catch (profEx: any) {
        if (!isCurrent()) return empty;
        console.error('[NEXUS AUTH] profile:error', summarizeAuthError(profEx));
        throw profEx;
      }

      if (activeProfile) {
        console.log('[NEXUS AUTH] profile:success', { role: activeProfile.role });
      } else {
        const metadata = authUser.user_metadata || {};
        const metadataRole = normalizeRole(metadata.role);
        const hasInvitedOrganization = isValidUUID(metadata.organization_id);
        const isInvitedRole = ['coordinator', 'controller', 'leader', 'manager', 'operator', 'viewer'].includes(metadataRole);

        // A missing profile for an invited account must never trigger creation of a new tenant.
        // The existing provision_new_user RPC always creates a new organization and an admin profile.
        if (hasInvitedOrganization || isInvitedRole) {
          // A preapproved member must have a confirmed email and an active
          // coordinator/leader record. The DB RPC derives the tenant and role
          // from that verified email; it does not trust the URL or metadata.
          // Attempt the claim whenever an invitation tenant is present, even
          // if older confirmation links lost the role metadata in transit.
          try {
            const { data: claimed, error: claimError } = await withTimeout(
              Promise.resolve(supabase.rpc('nexus_claim_preapproved_team_membership')),
              8000,
              'Tempo limite ao vincular membro pré-aprovado'
            );
            if (!isCurrent()) return empty;
            if (!claimError && claimed === true) {
              const { data: claimedProfile, error: claimedProfileError } = await withTimeout(
                profilesService.getById(authUser.id),
                8000,
                'Tempo limite ao consultar perfil após vínculo por convite'
              );
              if (!isCurrent()) return empty;
              if (!claimedProfileError && claimedProfile) {
                activeProfile = claimedProfile;
              }
            }
          } catch (claimError) {
            if (!isCurrent()) return empty;
            console.error('[NEXUS AUTH] preapproved-claim:error', summarizeAuthError(claimError));
          }
          if (!activeProfile) {
          const errMsg = 'Esta conta foi cadastrada por convite, mas o perfil ainda não foi provisionado na organização correta. O acesso foi bloqueado para evitar criar uma organização indevida. Solicite ao administrador que conclua o provisionamento.';
          setProfile(null);
          setOrganization(null);
          setPermissions([]);
          setProfileError(errMsg);
          setInitializationError(errMsg);
          return { profile: null, organization: null, permissions: [] };
          }
        }

        if (!activeProfile) {
        const profileName = metadata.full_name || metadata.name || authUser.email?.split('@')[0] || 'Usuário';
        const orgName = metadata.organization_name || `Campanha de ${profileName.split(' ')[0]}`;
        const orgSlug = orgName.toLowerCase().replace(/[^a-z0-9]/g, '-');
        try {
          const { data: rpcOrgId, error: rpcErr } = await withTimeout<any>(
            Promise.resolve(supabase.rpc('provision_new_user', {
              p_org_name: orgName,
              p_org_slug: orgSlug,
              p_campaign_type: 'DEPUTADO_FEDERAL',
              p_profile_name: profileName,
            })),
            8000,
            'Tempo limite ao provisionar usuário via RPC'
          );
          if (!isCurrent()) return empty;
          if (rpcErr || !isValidUUID(rpcOrgId)) {
            const errMsg = `Falha no provisionamento do usuário (RPC): ${rpcErr?.message || 'a organização não foi confirmada pelo banco.'}`;
            setProfileError(errMsg);
            setInitializationError(errMsg);
            return { profile: null, organization: null, permissions: [] };
          }
          console.log('[NEXUS PROVISION] RPC provision_new_user concluída com sucesso:', { rpcOrgId });
          const { data: createdProfile, error: reloadErr } = await withTimeout(
            profilesService.getById(authUser.id),
            6000,
            'Tempo limite ao carregar perfil recém-provisionado'
          );
          if (!isCurrent()) return empty;
          if (reloadErr || !createdProfile) {
            const errMsg = reloadErr?.message || 'Perfil de usuário não encontrado após provisionamento.';
            setProfileError(errMsg);
            setInitializationError(errMsg);
            return { profile: null, organization: null, permissions: [] };
          }
          activeProfile = createdProfile;
        } catch (rpcEx: any) {
          if (!isCurrent()) return empty;
          const errMsg = rpcEx?.message || 'Erro inesperado durante provisionamento via RPC.';
          setProfileError(errMsg);
          setInitializationError(errMsg);
          return { profile: null, organization: null, permissions: [] };
        }
        }
      }

      let loadedOrg: Organization | null = null;
      if (activeProfile?.organization_id) {
        try {
          const { data: orgData, error: orgErr } = await withTimeout(
            organizationsService.getById(activeProfile.organization_id),
            6000,
            'Tempo limite ao carregar organização ativa'
          );
          if (!isCurrent()) return empty;
          if (orgErr) throw orgErr;
          if (!orgData) throw new Error('Organização ativa não encontrada.');
          loadedOrg = orgData;
        } catch (orgEx) {
          if (!isCurrent()) return empty;
          console.warn('[NEXUS AUTH] organization:warn', summarizeAuthError(orgEx));
          throw orgEx;
        }
      }
      setProfile(activeProfile || null);
      setOrganization(loadedOrg);

      try {
        const { data: allOrgs } = await withTimeout(
          organizationsService.getAll(),
          5000,
          'Tempo limite ao listar organizações'
        );
        if (!isCurrent()) return empty;
        setOrganizations(allOrgs || (loadedOrg ? [loadedOrg] : []));
      } catch {
        if (!isCurrent()) return empty;
        setOrganizations(loadedOrg ? [loadedOrg] : []);
      }

      let loadedPerms: UserModulePermission[] = [];
      if (activeProfile?.id) {
        try {
          const { data: perms, error: permsErr } = await withTimeout(
            permissionsService.getByUserId(activeProfile.id),
            7000,
            'Tempo limite excedido ao consultar user_module_permissions'
          );
          if (!isCurrent()) return empty;
          if (!permsErr) loadedPerms = perms || [];
        } catch (permsEx: any) {
          if (!isCurrent()) return empty;
          console.error('[NEXUS AUTH] permissions:error', summarizeAuthError(permsEx));
        }
      }
      setPermissions(loadedPerms);

      return { profile: activeProfile || null, organization: loadedOrg, permissions: loadedPerms };
    } catch (err: any) {
      if (!isCurrent()) return empty;
      // Clear access when the profile or its active organization could not be loaded.
      setProfile(null);
      setOrganization(null);
      setOrganizations([]);
      setPermissions([]);
      setProfileError(err?.message || 'Erro inesperado ao carregar perfil.');
      setInitializationError(err?.message || 'Erro inesperado ao carregar sessão.');
      return { profile: null, organization: null, permissions: [] };
    }
  }, []);

  const loadGenerationRef = useRef(0);
  const inFlightPromiseRef = useRef<{
    userId: string;
    promise: ReturnType<typeof loadUserData>;
  } | null>(null);

  const invalidateUserData = () => {
    loadGenerationRef.current++;
    inFlightPromiseRef.current = null;
    setProfile(null);
    setOrganization(null);
    setOrganizations([]);
    setPermissions([]);
  };

  const clearAuthenticatedState = async () => {
    pendingSignOutsRef.current++;
    invalidateUserData();
    setUser(null);
    setSession(null);
    try {
      const { error } = await withTimeout(
        supabase.auth.signOut(),
        8000,
        'Tempo limite ao encerrar a sessão inválida',
      );
      if (error) logAuthError('clearAuthenticatedState:signOut', error);
    } catch (err: any) {
      logAuthError('clearAuthenticatedState:signOut', err);
    } finally {
      pendingSignOutsRef.current--;
    }
  };

  const loadUserDataSafe = useCallback(async (authUser: User) => {
    const pending = inFlightPromiseRef.current;
    if (pending?.userId === authUser.id) return pending.promise;
    invalidateUserData();
    const generation = loadGenerationRef.current;
    const promise = loadUserData(authUser, () => generation === loadGenerationRef.current).finally(() => {
      if (generation === loadGenerationRef.current) inFlightPromiseRef.current = null;
    });
    inFlightPromiseRef.current = { userId: authUser.id, promise };
    return promise;
  }, [loadUserData]);

  useEffect(() => {
    let isMounted = true;
    let authEventVersion = 0;
    let generation = loadGenerationRef.current;
    const isInitializationCurrent = () => isMounted && authEventVersion === 0 && generation === loadGenerationRef.current;
    const watchdogError = 'Tempo limite excedido ao sincronizar com o banco de dados. Verifique sua conexão e tente novamente.';
    const watchdog = setTimeout(() => {
      if (isInitializationCurrent()) {
        setIsLoading(false);
        setInitializationError(watchdogError);
      }
    }, 10000);

    async function initAuth() {
      if (!isSupabaseConfigured) {
        clearTimeout(watchdog);
        if (isMounted) setIsLoading(false);
        return;
      }
      try {
        const { data, error } = await withTimeout(supabase.auth.getSession(), 7000, 'Tempo limite excedido ao recuperar sessão do Supabase');
        if (!isInitializationCurrent()) return;
        if (error) throw error;
        if (isMounted) {
          const currentSession = data?.session || null;
          setSession(currentSession);
          setUser(currentSession?.user || null);
          if (currentSession?.user) {
            const loading = loadUserDataSafe(currentSession.user);
            generation = loadGenerationRef.current;
            await loading;
          }
          if (isInitializationCurrent()) {
            setInitializationError(current => current === watchdogError ? null : current);
          }
        }
      } catch (err: any) {
        if (isInitializationCurrent()) setInitializationError(err?.message || 'Falha ao inicializar a autenticação.');
      } finally {
        clearTimeout(watchdog);
        if (isInitializationCurrent()) setIsLoading(false);
      }
    }

    initAuth();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      // The initial snapshot is handled by initAuth, including recovery errors.
      if (!isMounted || event === 'INITIAL_SESSION') return;
      if (newSession && pendingSignOutsRef.current > 0) return;
      const eventVersion = ++authEventVersion;
      clearTimeout(watchdog);
      if (signInAttemptRef.current) {
        if (newSession?.user) {
          setUser(newSession.user);
          setSession(newSession);
        }
        return;
      }
      let eventGeneration = loadGenerationRef.current;
      const isEventCurrent = () => isMounted && eventVersion === authEventVersion && eventGeneration === loadGenerationRef.current;
      try {
        setSession(newSession);
        setUser(newSession?.user || null);
        setInitializationError(null);
        if (newSession?.user) {
          setIsLoading(true);
          const loading = loadUserDataSafe(newSession.user);
          eventGeneration = loadGenerationRef.current;
          await loading;
        } else {
          invalidateUserData();
          eventGeneration = loadGenerationRef.current;
          setProfileError(null);
        }
      } catch (authChangeErr: any) {
        if (isEventCurrent()) setInitializationError(authChangeErr?.message || 'Erro ao sincronizar sessão.');
      } finally {
        if (isEventCurrent()) setIsLoading(false);
      }
    });

    return () => {
      isMounted = false;
      loadGenerationRef.current++;
      inFlightPromiseRef.current = null;
      clearTimeout(watchdog);
      subscription.unsubscribe();
    };
  }, [loadUserDataSafe]);

  // Permission changes made by an administrator do not trigger an auth event
  // in another user's browser. Refresh grants when the tab regains focus,
  // without clearing the current profile or navigation during the request.
  useEffect(() => {
    if (!user || !profile || profile.id !== user.id || profile.is_blocked) return;
    let active = true;
    let pending = false;
    let lastChecked = 0;
    const refreshGrants = async () => {
      if (!active || pending || document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastChecked < 5000) return;
      lastChecked = now;
      pending = true;
      const generation = loadGenerationRef.current;
      try {
        const { data, error } = await withTimeout(
          permissionsService.getByUserId(user.id),
          7000,
          'Tempo limite ao sincronizar permissões'
        );
        if (active && generation === loadGenerationRef.current && !error && data) setPermissions(data);
        if (error) console.error('[NEXUS AUTH] permission-sync:error', summarizeAuthError(error));
      } catch (error) {
        console.error('[NEXUS AUTH] permission-sync:error', summarizeAuthError(error));
      } finally {
        pending = false;
      }
    };
    const onVisible = () => { if (document.visibilityState === 'visible') void refreshGrants(); };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    void refreshGrants();
    return () => {
      active = false;
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user?.id, profile?.id, profile?.is_blocked]);

  const refreshUserData = async () => {
    if (pendingSignOutsRef.current > 0) return;
    let generation = loadGenerationRef.current;
    const isCurrent = () => generation === loadGenerationRef.current;
    setIsLoading(true);
    setInitializationError(null);
    setProfileError(null);
    try {
      if (user) {
        const loading = loadUserDataSafe(user);
        generation = loadGenerationRef.current;
        await loading;
      } else {
        const { data, error } = await withTimeout(supabase.auth.getSession(), 7000, 'Tempo limite ao recuperar sessão');
        if (!isCurrent()) return;
        if (error) throw error;
        if (data?.session?.user) {
          setUser(data.session.user);
          setSession(data.session);
          const loading = loadUserDataSafe(data.session.user);
          generation = loadGenerationRef.current;
          await loading;
        }
      }
    } catch (err: any) {
      if (isCurrent()) setInitializationError(err?.message || 'Falha ao recarregar dados do usuário.');
    } finally {
      if (isCurrent()) setIsLoading(false);
    }
  };

  const signIn = async (email: string, password: string): Promise<{ error: AuthError | Error | null; defaultRoute?: string }> => {
    if (pendingSignOutsRef.current > 0) {
      return { error: new Error('Aguarde o encerramento da sessão e tente entrar novamente.') };
    }
    const attempt = Symbol();
    signInAttemptRef.current = attempt;
    const isCurrent = () => signInAttemptRef.current === attempt;
    const cancelled = () => ({ error: new Error('Login cancelado. Tente entrar novamente.') });
    setIsLoading(true);
    setInitializationError(null);
    setProfileError(null);
    try {
      const { data, error } = await withTimeout(
        supabase.auth.signInWithPassword({ email: email.trim(), password }),
        8000,
        'Tempo limite ao entrar. Verifique sua conexão e tente novamente.',
      );
      if (!isCurrent()) return cancelled();
      if (error) {
        logAuthError('signIn', error);
        return { error };
      }
      if (!data?.user?.id || data.session?.user?.id !== data.user.id) {
        const sessionError = new Error('Falha na autenticação: o servidor não retornou uma sessão válida.');
        logAuthError('signIn:invalidSession', sessionError);
        if (data?.session) await clearAuthenticatedState();
        return { error: sessionError };
      }
      setUser(data.user);
      setSession(data.session);
      const { profile: loadedProfile, organization: loadedOrg, permissions: loadedPerms } = await loadUserDataSafe(data.user);
      if (!isCurrent()) return cancelled();
      if (!loadedProfile || loadedProfile.is_blocked || !loadedOrg || loadedOrg.id !== loadedProfile.organization_id) {
        await clearAuthenticatedState();
        return { error: new Error('Acesso bloqueado: perfil ou organização inválidos. Solicite ao administrador a regularização da conta.') };
      }
      return { error: null, defaultRoute: getDefaultRouteForUser(loadedProfile, loadedPerms) };
    } catch (err: any) {
      if (!isCurrent()) return cancelled();
      logAuthError('signIn:catch', err);
      return { error: err };
    } finally {
      if (isCurrent()) {
        signInAttemptRef.current = null;
        setIsLoading(false);
      }
    }
  };

  const logAuthError = (operation: string, err: any) => {
    try {
      const parsedHost = supabaseUrl ? new URL(supabaseUrl).hostname : 'configuração-ausente';
      console.error(`[AuthNetworkError][${operation}]`, {
        targetHost: parsedHost,
        ...summarizeAuthError(err),
      });
    } catch {
      console.error(`[AuthNetworkError][${operation}]`, summarizeAuthError(err));
    }
  };

  const signUp = async ({
    name,
    email,
    password,
    organizationName,
    role = 'admin',
    organizationId,
    leaderId,
    coordinatorId,
  }: SignUpParams): Promise<SignUpResult> => {
    if (pendingSignOutsRef.current > 0) {
      return { error: new Error('Aguarde o encerramento da sessão e tente se cadastrar novamente.') };
    }

    if (!isSupabaseConfigured) {
      const configError = new Error('O backend Supabase não está configurado neste ambiente (as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY não foram fornecidas no build da Vercel).');
      logAuthError('signUp:config', configError);
      return { error: configError };
    }

    if (!password || password.length < 8) {
      return { error: new Error('Informe uma senha com pelo menos 8 caracteres para criar sua conta.') };
    }

    if (organizationId && !isValidUUID(organizationId)) {
      return { error: new Error('O convite contém uma organização inválida. Solicite um novo convite ao administrador.') };
    }
    if (leaderId && !isValidUUID(leaderId)) {
      return { error: new Error('O convite contém uma liderança inválida. Solicite um novo convite ao administrador.') };
    }
    if (coordinatorId && !isValidUUID(coordinatorId)) {
      return { error: new Error('O convite contém uma coordenação inválida. Solicite um novo convite ao administrador.') };
    }

    const logoutVersion = logoutVersionRef.current;
    const wasCancelled = () => logoutVersionRef.current !== logoutVersion;
    const cancelled = () => ({ error: new Error('Cadastro cancelado localmente. A conta ainda pode ter sido criada.') });
    try {
      const sanitizedOrgId = organizationId || null;
      const { data, error } = await withTimeout(
        supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              name: name.trim(),
              full_name: name.trim(),
              role,
              organization_id: sanitizedOrgId,
              organization_name: organizationName || null,
              leader_id: (leaderId && isValidUUID(leaderId)) ? leaderId : null,
              coordinator_id: (coordinatorId && isValidUUID(coordinatorId)) ? coordinatorId : null,
            },
          },
        }),
        8000,
        'Tempo limite ao solicitar o cadastro. A conta ainda pode ter sido criada.',
      );

      if (wasCancelled()) return cancelled();
      if (error) {
        logAuthError('signUp:supabaseAuth', error);
        return { error };
      }
      if (!data?.user?.id || (data.session && data.session.user?.id !== data.user.id)) {
        const confirmationError = new Error('O servidor não confirmou a criação da conta. Tente novamente ou contate o suporte.');
        logAuthError('signUp:unconfirmed', confirmationError);
        if (data?.session) await clearAuthenticatedState();
        return { error: confirmationError };
      }
      if (data.user && !data.session) {
        return { error: null, requiresConfirmation: true, user: data.user };
      }
      if (data.user && data.session) {
        setUser(data.user);
        setSession(data.session);
        // Convites já apontam para um tenant existente. Nunca execute a RPC
        // de novo usuário nesse caminho, pois ela cria uma organização nova.
        if (!sanitizedOrgId) {
          const orgName = organizationName?.trim() || `Campanha de ${name.trim().split(' ')[0]}`;
          const orgSlug = orgName.toLowerCase().replace(/[^a-z0-9]/g, '-');
          try {
            const { data: rpcOrgId, error: rpcErr } = await withTimeout(
              supabase.rpc('provision_new_user', {
                p_org_name: orgName,
                p_org_slug: orgSlug,
                p_campaign_type: 'DEPUTADO_FEDERAL',
                p_profile_name: name.trim(),
              }),
              8000,
              'Tempo limite ao provisionar usuário via RPC'
            );
            if (wasCancelled()) return cancelled();
            if (rpcErr || !isValidUUID(rpcOrgId)) {
              console.error('[NEXUS PROVISION] Erro na RPC provision_new_user no signUp:', summarizeAuthError(rpcErr));
              await clearAuthenticatedState();
              return { error: new Error('Conta criada, mas não foi possível configurar a organização. Tente entrar novamente ou contate o suporte.'), user: data.user };
            }
            console.log('[NEXUS PROVISION] RPC provision_new_user bem-sucedida no signUp:', { rpcOrgId });
          } catch (rpcEx) {
            if (wasCancelled()) return cancelled();
            console.error('[NEXUS PROVISION] Exceção na RPC provision_new_user no signUp:', summarizeAuthError(rpcEx));
            await clearAuthenticatedState();
            return { error: new Error('Conta criada, mas houve uma falha ao configurar a organização. Tente entrar novamente ou contate o suporte.'), user: data.user };
          }
        }
        const loaded = await loadUserDataSafe(data.user);
        if (wasCancelled()) return cancelled();
        if (!loaded.profile || !loaded.organization) {
          await clearAuthenticatedState();
          return { error: new Error('Conta criada, mas o perfil ou a organização não está disponível. Tente entrar novamente ou contate o suporte.'), user: data.user };
        }
        if (loaded.profile.is_blocked) {
          const error = new Error('Acesso bloqueado. Contate o administrador.');
          logAuthError('signUp:blockedProfile', error);
          await clearAuthenticatedState();
          return { error, user: data.user };
        }
        if (sanitizedOrgId && loaded.organization.id.toLowerCase() !== sanitizedOrgId.toLowerCase()) {
          const error = new Error('A conta criada não está vinculada à organização do convite. Contate o administrador.');
          logAuthError('signUp:organizationMismatch', error);
          await clearAuthenticatedState();
          return { error, user: data.user };
        }
      }
      return { error: null, requiresConfirmation: false, user: data.user };
    } catch (err: any) {
      if (wasCancelled()) return cancelled();
      logAuthError('signUp:exception', err);
      return { error: err };
    }
  };

  const signOut = async () => {
    logoutVersionRef.current++;
    pendingSignOutsRef.current++;
    signInAttemptRef.current = null;
    invalidateUserData();
    setUser(null);
    setSession(null);
    setIsLoading(false);
    setInitializationError(null);
    try {
      const { error } = await withTimeout(
        supabase.auth.signOut(),
        8000,
        'Tempo limite ao encerrar a sessão',
      );
      return { error: error || null };
    } catch (err: any) {
      logAuthError('signOut', err);
      return { error: err };
    } finally {
      pendingSignOutsRef.current--;
      setUser(null);
      setSession(null);
      setProfile(null);
      setOrganization(null);
      setPermissions([]);
    }
  };

  const resetPassword = async (email: string) => {
    if (pendingSignOutsRef.current > 0) {
      return { error: new Error('Aguarde o encerramento da sessão e solicite a recuperação de senha novamente.') };
    }

    const logoutVersion = logoutVersionRef.current;
    const wasCancelled = () => logoutVersionRef.current !== logoutVersion;
    const cancelled = () => ({
      error: new Error('A sessão foi encerrada durante a solicitação de recuperação de senha. O email ainda pode chegar.'),
    });
    try {
      const { error } = await withTimeout(
        supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/redefinir-senha`,
        }),
        8000,
        'Tempo limite ao solicitar a recuperação de senha. O email ainda pode chegar.',
      );
      if (wasCancelled()) return cancelled();
      if (error) logAuthError('resetPassword', error);
      return { error: error || null };
    } catch (err: any) {
      if (wasCancelled()) return cancelled();
      logAuthError('resetPassword:catch', err);
      return { error: err };
    }
  };

  const updatePassword = async (password: string) => {
    if (pendingSignOutsRef.current > 0) {
      return { error: new Error('Aguarde o encerramento da sessão e tente atualizar a senha novamente.') };
    }

    if (!password || password.length < 8) {
      return { error: new Error('A senha deve possuir pelo menos 8 caracteres.') };
    }

    const logoutVersion = logoutVersionRef.current;
    const wasCancelled = () => logoutVersionRef.current !== logoutVersion;
    const cancelled = () => ({
      error: new Error('A sessão foi encerrada durante a atualização da senha. A alteração ainda pode ter sido concluída.'),
    });
    try {
      const { data, error: providerError } = await withTimeout(
        supabase.auth.updateUser({ password }),
        8000,
        'Tempo limite ao atualizar a senha. A alteração ainda pode ser concluída.',
      );
      if (wasCancelled()) return cancelled();
      const error = providerError || (data?.user?.id
        ? null
        : new Error('O servidor não confirmou a atualização da senha. Tente novamente.'));
      if (error) logAuthError('updatePassword', error);
      return { error };
    } catch (err: any) {
      if (wasCancelled()) return cancelled();
      logAuthError('updatePassword:catch', err);
      return { error: err };
    }
  };

  const updateProfile = async (data: Partial<Profile>) => {
    if (!user) return { error: new Error('Usuário não autenticado.') };
    try {
      const { error } = await profilesService.update(user.id, data);
      if (error) return { error: new Error(error.message) };
      await refreshUserData();
      return { error: null };
    } catch (err: any) {
      return { error: err };
    }
  };

  const switchOrganization = async (orgId: string) => {
    if (!user || !isValidUUID(orgId)) return;
    try {
      const { error } = await profilesService.update(user.id, { organization_id: orgId });
      if (error) throw error;
      await refreshUserData();
    } catch (err: any) {
      setProfileError(err?.message || 'Falha ao alterar organização.');
    }
  };

  const hasPermission = (module: AppModule, action: 'view' | 'create' | 'edit' | 'delete' = 'view') =>
    checkUserPermission(profile, permissions, module, action);

  const getDefaultRoute = () => getDefaultRouteForUser(profile, permissions);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        organization,
        organizations,
        permissions,
        isLoading,
        isConfigured: isSupabaseConfigured,
        profileError,
        initializationError,
        signIn,
        signUp,
        signOut,
        resetPassword,
        updatePassword,
        updateProfile,
        switchOrganization,
        hasPermission,
        getDefaultRoute,
        refreshUserData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return context;
};


