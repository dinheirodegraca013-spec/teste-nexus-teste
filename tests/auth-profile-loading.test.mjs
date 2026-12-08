import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// Exercise AuthProvider's actual loading callback with isolated hooks and services.
// No Supabase client, browser session, credentials or network are used.
const result = await build({
  stdin: { contents: "export { AuthProvider } from './src/contexts/AuthContext'; export { callbacks, states, effects } from 'react';", resolveDir: process.cwd() },
  bundle: true, write: false,
  platform: 'node', format: 'esm', jsx: 'transform',
  plugins: [{ name: 'isolated-auth', setup(build) {
    build.onResolve({ filter: /^(react(?:\/jsx-runtime)?|\.\.\/lib\/supabase|\.\.\/services)$/ }, args => ({ path: args.path, namespace: 'mock' }));
    build.onLoad({ filter: /.*/, namespace: 'mock' }, args => ({ contents:
      args.path === 'react/jsx-runtime' ? 'export const jsx = (_type, props) => { if (props.value) globalThis.__authContext = props.value; return null; }, jsxs = jsx;' : args.path === 'react' ? `
        export const callbacks = [], states = [], effects = [];
        export const createContext = () => ({ Provider: {} });
        export const useContext = () => null;
        export const useEffect = fn => { effects.push(fn); };
        export const useCallback = fn => { callbacks.push(fn); return fn; };
        export const useRef = value => ({ current: value });
        export const useState = value => {
          const index = states.length;
          value = globalThis.__authProfileTest.initialStates?.[index] ?? value;
          states.push(value);
          return [value, next => { states[index] = typeof next === 'function' ? next(states[index]) : next; }];
        };
        export default { useRef, createElement: (_type, props) => { if (props.value) globalThis.__authContext = props.value; return null; } };
      ` : args.path.endsWith('/supabase') ? `
        export const supabase = { auth: { signUp: (...args) => globalThis.__authProfileTest.signUp(...args), signInWithPassword: (...args) => globalThis.__authProfileTest.signIn(...args), updateUser: (...args) => globalThis.__authProfileTest.updateUser(...args), resetPasswordForEmail: (...args) => globalThis.__authProfileTest.resetPassword(...args), signOut: async () => globalThis.__authProfileTest.signOut?.() ?? { error: null }, getSession: () => globalThis.__authProfileTest.session(), onAuthStateChange: callback => { globalThis.__authProfileTest.onChange = callback; return { data: { subscription: { unsubscribe() {} } } }; } }, rpc: (...args) => globalThis.__authProfileTest.rpc(...args) };
        export const isSupabaseConfigured = true, supabaseUrl = '';
      ` : `
        export const profilesService = { getById: (...args) => globalThis.__authProfileTest.lookup(...args) };
        export const organizationsService = {
          getById: async id => globalThis.__authProfileTest.organization ? globalThis.__authProfileTest.organization(id) : ({ data: { id }, error: null }),
          getAll: async () => ({ data: [], error: null }),
        }, permissionsService = { getByUserId: async id => globalThis.__authProfileTest.permissions ? globalThis.__authProfileTest.permissions(id) : ({ data: [{ user_id: id, module: 'crm', can_view: true }], error: null }) };
        export const isValidUUID = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
      `,
    }));
  } }],
});
const bundled = result.outputFiles[0].text;
const { AuthProvider, callbacks, states, effects } = await import(`data:text/javascript;base64,${Buffer.from(bundled).toString('base64')}`);

for (const kind of ['returned error', 'rejected request', 'timeout']) {
  test(`profile ${kind} clears cached access without provisioning`, async () => {
    const failure = new Error('Profile lookup unavailable');
    if (kind === 'timeout') failure.name = 'TimeoutError';
    let rpcCalls = 0;
    globalThis.__authProfileTest = {
      lookup: async () => {
        if (kind !== 'returned error') throw failure;
        return { data: null, error: failure };
      },
      rpc: () => { rpcCalls++; throw new Error('Provisioning must not run'); },
    };
    callbacks.length = 0;
    states.length = 0;
    AuthProvider({ children: null });
    // Model a previously loaded administrator and tenant before a refresh fails.
    states[2] = { role: 'admin' };
    states[3] = { id: 'old-tenant' };
    states[4] = [{ id: 'old-tenant' }];
    states[5] = [{ module: 'crm', can_view: true }];
    const loaded = await callbacks[0]({ id: 'synthetic-user', user_metadata: {} });
    assert.deepEqual(loaded, { profile: null, organization: null, permissions: [] });
    assert.equal(rpcCalls, 0);
    assert.equal(states[2], null);
    assert.equal(states[3], null);
    assert.deepEqual(states[4], []);
    assert.deepEqual(states[5], []);
    assert.equal(states[7], failure.message);
    assert.equal(states[8], failure.message);
    delete globalThis.__authProfileTest;
  });
}

test('confirmed missing profile still reaches existing provisioning flow', async () => {
  let rpcCalls = 0;
  globalThis.__authProfileTest = {
    lookup: async () => ({ data: null, error: null }),
    rpc: async () => { rpcCalls++; return { data: null, error: new Error('Synthetic provisioning stop') }; },
  };
  callbacks.length = 0;
  states.length = 0;
  AuthProvider({ children: null });
  await callbacks[0]({ id: 'synthetic-user', user_metadata: {} });
  assert.equal(rpcCalls, 1);
  assert.match(states[7], /Synthetic provisioning stop/);
  delete globalThis.__authProfileTest;
});

test('invited tenant attempts safe claim even when role metadata is missing', async () => {
  let rpcCalls = 0;
  globalThis.__authProfileTest = {
    lookup: async () => ({ data: null, error: null }),
    rpc: async name => {
      assert.equal(name, 'nexus_claim_preapproved_team_membership');
      rpcCalls++;
      return { data: false, error: null };
    },
  };
  callbacks.length = 0;
  states.length = 0;
  AuthProvider({ children: null });
  await callbacks[0]({
    id: 'synthetic-invite-user',
    user_metadata: { organization_id: '10000000-0000-4000-8000-000000000001' },
  });
  assert.equal(rpcCalls, 1);
  assert.match(states[7], /perfil ainda não foi provisionado/);
  delete globalThis.__authProfileTest;
});
for (const staleOutcome of ['profile', 'missing', 'error']) {
  test(`session B does not reuse session A or accept its late ${staleOutcome}`, async () => {
    let releaseA;
    const pendingA = new Promise(resolve => { releaseA = resolve; });
    const lookups = [];
    let rpcCalls = 0;
    globalThis.__authProfileTest = {
      lookup: id => {
        lookups.push(id);
        return id === 'user-a' ? pendingA : Promise.resolve({ data: { id, organization_id: 'tenant-b', role: 'viewer' }, error: null });
      },
      rpc: async () => { rpcCalls++; return { error: new Error('Unexpected provisioning') }; },
    };
    callbacks.length = 0;
    states.length = 0;
    AuthProvider({ children: null });
    const load = callbacks[1];
    const first = load({ id: 'user-a' });
    const duplicate = load({ id: 'user-a' });
    const second = load({ id: 'user-b' });
    // Release after B has had the opportunity to query, without hanging on a broken deduplicator.
    await new Promise(resolve => setImmediate(resolve));
    releaseA(staleOutcome === 'error'
      ? { data: null, error: new Error('Stale error') }
      : { data: staleOutcome === 'missing' ? null : { id: 'user-a', organization_id: 'tenant-a', role: 'admin' }, error: null });
    const [, , loadedB] = await Promise.all([first, duplicate, second]);
    assert.deepEqual(lookups, ['user-a', 'user-b']);
    assert.equal(loadedB.profile.id, 'user-b');
    assert.equal(states[2].id, 'user-b');
    assert.equal(states[3].id, 'tenant-b');
    assert.equal(states[5][0].user_id, 'user-b');
    assert.equal(states[7], null);
    assert.equal(rpcCalls, 0);
    delete globalThis.__authProfileTest;
  });
}

for (const stage of ['profile', 'organization']) {
  test(`logout discards a late ${stage} response`, async () => {
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    globalThis.__authProfileTest = {
      lookup: async () => stage === 'profile' ? pending : ({ data: { id: 'user-a', organization_id: 'tenant-a', role: 'admin' }, error: null }),
      organization: () => pending,
      rpc: () => { throw new Error('Unexpected provisioning'); },
    };
    callbacks.length = 0;
    states.length = 0;
    AuthProvider({ children: null });
    const loading = callbacks[1]({ id: 'user-a' });
    await new Promise(resolve => setImmediate(resolve));
    await globalThis.__authContext.signOut();
    release({ data: stage === 'profile' ? { id: 'user-a', role: 'admin' } : { id: 'tenant-a' }, error: null });
    const loaded = await loading;
    assert.equal(loaded.profile, null);
    assert.equal(states[2], null);
    assert.equal(states[3], null);
    assert.deepEqual(states[4], []);
    assert.deepEqual(states[5], []);
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  });
}

for (const event of ['SIGNED_OUT', 'SIGNED_IN']) {
  for (const outcome of ['session', 'error', 'rejection']) {
    test(`initial getSession late ${outcome} cannot override ${event}`, async () => {
      let releaseSession, rejectSession;
      const pendingSession = new Promise((resolve, reject) => { releaseSession = resolve; rejectSession = reject; });
      const lookups = [];
      globalThis.__authProfileTest = {
        session: () => pendingSession,
        lookup: async id => {
          lookups.push(id);
          return { data: { id, organization_id: 'tenant-b', role: 'viewer' }, error: null };
        },
        rpc: () => { throw new Error('Unexpected provisioning'); },
      };
      callbacks.length = states.length = effects.length = 0;
      AuthProvider({ children: null });
      const cleanup = effects[0]();
      try {
        const nextSession = event === 'SIGNED_OUT' ? null : { user: { id: 'user-b' } };
        await globalThis.__authProfileTest.onChange(event, nextSession);
        if (outcome === 'rejection') rejectSession(new Error('Stale session rejection'));
        else releaseSession(outcome === 'error'
          ? { data: null, error: new Error('Stale session failure') }
          : { data: { session: { user: { id: 'user-a' } } }, error: null });
        await new Promise(resolve => setImmediate(resolve));
        assert.deepEqual(lookups, event === 'SIGNED_OUT' ? [] : ['user-b']);
        assert.deepEqual(states[0], nextSession?.user || null);
        assert.deepEqual(states[1], nextSession);
        assert.equal(states[2]?.id || null, nextSession?.user.id || null);
        assert.equal(states[3]?.id || null, nextSession ? 'tenant-b' : null);
        assert.equal(states[8], null);
      } finally {
        cleanup();
        delete globalThis.__authProfileTest;
        delete globalThis.__authContext;
      }
    });
  }
}

test('a stale auth event cannot end loading for the current session', async () => {
  let resolveOldProfile, resolveCurrentProfile;
  const oldProfile = new Promise(resolve => { resolveOldProfile = resolve; });
  const currentProfile = new Promise(resolve => { resolveCurrentProfile = resolve; });
  globalThis.__authProfileTest = {
    session: async () => ({ data: { session: null }, error: null }),
    lookup: id => id === 'user-a' ? oldProfile : currentProfile,
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[0]();
  try {
    await new Promise(resolve => setImmediate(resolve));
    const { onChange } = globalThis.__authProfileTest;
    const oldEvent = onChange('SIGNED_IN', { user: { id: 'user-a' } });
    const currentEvent = onChange('SIGNED_IN', { user: { id: 'user-b' } });
    resolveOldProfile({ data: null, error: null });
    await oldEvent;

    assert.equal(states[0]?.id, 'user-b');
    assert.equal(states[6], true);

    resolveCurrentProfile({
      data: { id: 'user-b', organization_id: 'tenant-b', role: 'viewer' },
      error: null,
    });
    await currentEvent;
    assert.equal(states[2]?.id, 'user-b');
    assert.equal(states[6], false);
  } finally {
    cleanup();
    resolveCurrentProfile({ data: null, error: null });
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('initial session error prevents loading the returned session', async () => {
  const lookups = [];
  globalThis.__authProfileTest = {
    session: async () => ({
      data: { session: { user: { id: 'user-a' } } },
      error: new Error('Session recovery failed'),
    }),
    lookup: async id => {
      lookups.push(id);
      return { data: { id, organization_id: 'tenant-a', role: 'viewer' }, error: null };
    },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[0]();
  try {
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(lookups, []);
    assert.equal(states[0], null);
    assert.equal(states[1], null);
    assert.equal(states[6], false);
    assert.equal(states[8], 'Session recovery failed');
  } finally {
    cleanup();
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('initial session event cannot restore access when session recovery fails', async () => {
  const lookups = [];
  globalThis.__authProfileTest = {
    session: async () => ({
      data: { session: { user: { id: 'user-a' } } },
      error: new Error('Session recovery failed'),
    }),
    lookup: async id => {
      lookups.push(id);
      return { data: { id, organization_id: 'tenant-a', role: 'viewer' }, error: null };
    },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[0]();
  try {
    await globalThis.__authProfileTest.onChange('INITIAL_SESSION', { user: { id: 'user-a' } });
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(lookups, []);
    assert.equal(states[0], null);
    assert.equal(states[1], null);
    assert.equal(states[6], false);
    assert.equal(states[8], 'Session recovery failed');
  } finally {
    cleanup();
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('sign-in clears a previous session recovery error', async () => {
  const lookups = [];
  globalThis.__authProfileTest = {
    session: async () => ({
      data: { session: { user: { id: 'user-a' } } },
      error: new Error('Session recovery failed'),
    }),
    lookup: async id => {
      lookups.push(id);
      return { data: { id, organization_id: 'tenant-a', role: 'viewer' }, error: null };
    },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[0]();
  try {
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(states[8], 'Session recovery failed');
    await globalThis.__authProfileTest.onChange('SIGNED_IN', { user: { id: 'user-a' } });
    assert.deepEqual(lookups, ['user-a']);
    assert.equal(states[0]?.id, 'user-a');
    assert.equal(states[6], false);
    assert.equal(states[8], null);
  } finally {
    cleanup();
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('initial session without a newer event still loads access', async () => {
  globalThis.__authProfileTest = {
    session: async () => ({ data: { session: { user: { id: 'user-a' } } }, error: null }),
    lookup: async id => ({ data: { id, organization_id: 'tenant-a', role: 'viewer' }, error: null }),
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[0]();
  try {
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(states[0].id, 'user-a');
    assert.equal(states[2].id, 'user-a');
    assert.equal(states[3].id, 'tenant-a');
    assert.equal(states[5][0].user_id, 'user-a');
    assert.equal(states[6], false);
    assert.equal(states[8], null);
  } finally {
    cleanup();
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

for (const event of ['SIGNED_OUT', 'SIGNED_IN']) {
  for (const outcome of ['session', 'error', 'rejection']) {
    test(`refresh getSession late ${outcome} cannot override ${event}`, async () => {
      let release, reject;
      const pending = new Promise((resolve, fail) => { release = resolve; reject = fail; });
      let sessionCalls = 0;
      const lookups = [];
      globalThis.__authProfileTest = {
        session: () => ++sessionCalls === 1
          ? Promise.resolve({ data: { session: null }, error: null }) : pending,
        lookup: async id => {
          lookups.push(id);
          return { data: { id, organization_id: 'tenant-b', role: 'viewer' }, error: null };
        },
      };
      callbacks.length = states.length = effects.length = 0;
      AuthProvider({ children: null });
      const cleanup = effects[0]();
      try {
        await new Promise(resolve => setImmediate(resolve));
        const refreshing = globalThis.__authContext.refreshUserData();
        const nextSession = event === 'SIGNED_OUT' ? null : { user: { id: 'user-b' } };
        await globalThis.__authProfileTest.onChange(event, nextSession);
        if (outcome === 'rejection') reject(new Error('Stale refresh rejection'));
        else release(outcome === 'error'
          ? { data: null, error: new Error('Stale refresh failure') }
          : { data: { session: { user: { id: 'user-a' } } }, error: null });
        await refreshing;
        assert.deepEqual(lookups, event === 'SIGNED_OUT' ? [] : ['user-b']);
        assert.deepEqual(states[0], nextSession?.user || null);
        assert.deepEqual(states[1], nextSession);
        assert.equal(states[2]?.id || null, nextSession?.user.id || null);
        assert.equal(states[3]?.id || null, nextSession ? 'tenant-b' : null);
        assert.equal(states[8], null);
      } finally {
        cleanup();
        delete globalThis.__authProfileTest;
        delete globalThis.__authContext;
      }
    });
  }
}

test('refresh without a newer event loads the recovered session', async () => {
  globalThis.__authProfileTest = {
    session: async () => ({ data: { session: { user: { id: 'user-a' } } }, error: null }),
    lookup: async id => ({ data: { id, organization_id: 'tenant-a', role: 'viewer' }, error: null }),
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  await globalThis.__authContext.refreshUserData();
  assert.equal(states[0].id, 'user-a');
  assert.equal(states[2].id, 'user-a');
  assert.equal(states[5][0].user_id, 'user-a');
  assert.equal(states[6], false);
  delete globalThis.__authProfileTest;
  delete globalThis.__authContext;
});

for (const hasSession of [false, true]) {
  test(`refresh reports returned session error (session present: ${hasSession})`, async () => {
    const failure = new Error('Synthetic session recovery failure');
    let lookups = 0;
    globalThis.__authProfileTest = {
      session: async () => ({
        data: { session: hasSession ? { user: { id: 'user-a' } } : null },
        error: failure,
      }),
      lookup: async () => {
        lookups++;
        return { data: { id: 'user-a', organization_id: 'tenant-a', role: 'viewer' }, error: null };
      },
    };
    callbacks.length = states.length = effects.length = 0;
    AuthProvider({ children: null });
    try {
      await globalThis.__authContext.refreshUserData();
      assert.equal(states[8], failure.message);
      assert.equal(states[6], false);
      assert.equal(lookups, 0);
      assert.equal(states[0], null);
      assert.equal(states[1], null);
      assert.equal(states[2], null);
      assert.equal(states[3], null);
      assert.deepEqual(states[5], []);
    } finally {
      delete globalThis.__authProfileTest;
      delete globalThis.__authContext;
    }
  });
}


test('password recovery targets the existing reset page on the current origin', async () => {
  const previousWindow = globalThis.window;
  globalThis.window = { location: { origin: 'https://nexus-test.invalid' } };
  let received;
  globalThis.__authProfileTest = {
    resetPassword: async (...args) => { received = args; return { error: null }; },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  try {
    assert.deepEqual(await globalThis.__authContext.resetPassword(' test@example.invalid '), { error: null });
    assert.deepEqual(received, ['test@example.invalid', {
      redirectTo: 'https://nexus-test.invalid/redefinir-senha',
    }]);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('password update requires Auth to return the updated user', async () => {
  const providerError = new Error('Synthetic provider failure');
  let response;
  globalThis.__authProfileTest = {
    updateUser: async payload => {
      assert.deepEqual(payload, { password: 'synthetic-password' });
      return response;
    },
  };
  try {
    AuthProvider({ children: null });
    const { updatePassword } = globalThis.__authContext;
    response = { data: { user: null }, error: null };
    assert.match((await updatePassword('synthetic-password')).error?.message ?? '', /não confirmou/);

    response = { data: { user: {} }, error: null };
    assert.match((await updatePassword('synthetic-password')).error?.message ?? '', /não confirmou/);

    response = { data: { user: { id: 'synthetic-user' } }, error: null };
    assert.equal((await updatePassword('synthetic-password')).error, null);

    response = { data: { user: null }, error: providerError };
    assert.equal((await updatePassword('synthetic-password')).error, providerError);
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('logout clears local access state when Auth throws', async () => {
  const providerError = new Error('Synthetic logout failure');
  globalThis.__authProfileTest = {
    signOut: () => { throw providerError; },
  };
  callbacks.length = states.length = effects.length = 0;
  try {
    AuthProvider({ children: null });
    for (const index of [0, 1, 2, 3]) states[index] = { id: 'synthetic' };
    states[5] = [{ user_id: 'synthetic' }];

    assert.equal((await globalThis.__authContext.signOut()).error, providerError);
    assert.deepEqual(states.slice(0, 4), [null, null, null, null]);
    assert.deepEqual(states[5], []);
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('login rejects a session for a different user before loading a profile', async () => {
  const user = { id: '11111111-1111-4111-8111-111111111111' };
  const sessionUser = { id: '22222222-2222-4222-8222-222222222222' };
  let lookups = 0;
  let logouts = 0;
  globalThis.__authProfileTest = {
    signIn: async () => ({ data: { user, session: { user: sessionUser } }, error: null }),
    lookup: async () => {
      lookups++;
      return { data: null, error: null };
    },
    signOut: async () => {
      logouts++;
      return { error: null };
    },
  };
  callbacks.length = states.length = effects.length = 0;
  try {
    AuthProvider({ children: null });
    const result = await globalThis.__authContext.signIn('test@example.invalid', 'synthetic-password');
    assert.equal(lookups, 0);
    assert.match(result.error?.message, /sessão válida/);
    assert.equal(logouts, 1);
    assert.deepEqual(states.slice(0, 4), [null, null, null, null]);
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('rejected login clears local session when provider logout throws', async () => {
  const user = { id: '11111111-1111-4111-8111-111111111111', user_metadata: {} };
  const providerError = new Error('Synthetic logout failure');
  globalThis.__authProfileTest = {
    signIn: async () => ({ data: { user, session: { user } }, error: null }),
    lookup: async () => ({ data: null, error: new Error('Synthetic profile lookup failure') }),
    signOut: () => { throw providerError; },
  };
  callbacks.length = states.length = effects.length = 0;
  try {
    AuthProvider({ children: null });
    const { error } = await globalThis.__authContext.signIn('test@example.invalid', 'synthetic-password');
    assert.deepEqual(states.slice(0, 4), [null, null, null, null]);
    assert.deepEqual(states[4], []);
    assert.deepEqual(states[5], []);
    assert.match(error.message, /Acesso bloqueado/);
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('invited signup confirms the invited organization before reporting success', async () => {
  const user = { id: '11111111-1111-4111-8111-111111111111', user_metadata: {} };
  const invitedOrgId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const otherOrgId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  let profileOrgId = otherOrgId;
  let signOuts = 0;
  let blocked = false;
  globalThis.__authProfileTest = {
    signUp: async () => ({ data: { user, session: { user } }, error: null }),
    lookup: async () => ({ data: { id: user.id, organization_id: profileOrgId, role: 'viewer', is_blocked: blocked }, error: null }),
    signOut: () => { signOuts++; },
    rpc: () => assert.fail('Invited signup must not provision an organization'),
  };
  callbacks.length = states.length = effects.length = 0;
  try {
    AuthProvider({ children: null });
    const { signUp } = globalThis.__authContext;
    const params = {
      name: 'Synthetic User',
      email: 'test@example.invalid',
      password: 'synthetic-password',
      organizationId: invitedOrgId.toUpperCase(),
    };
    const rejected = await signUp(params);
    assert.match(rejected.error?.message ?? '', /organização do convite/);
    assert.deepEqual(states.slice(0, 4), [null, null, null, null]);
    assert.deepEqual(states[5], []);
    assert.equal(signOuts, 1);

    profileOrgId = invitedOrgId;
    assert.deepEqual(await signUp(params), { error: null, requiresConfirmation: false, user });
    assert.equal(signOuts, 1);

    blocked = true;
    const blockedSignup = await signUp(params);
    assert.match(blockedSignup.error?.message ?? '', /bloqueado/);
    assert.deepEqual(states.slice(0, 4), [null, null, null, null]);
    assert.deepEqual(states[5], []);
    assert.equal(signOuts, 2);
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('signup requires a user ID consistent with any returned session', async () => {
  const user = { id: '11111111-1111-4111-8111-111111111111' };
  let returnedUser = {};
  let session = null;
  let signOuts = 0;
  let provisioningCalls = 0;
  globalThis.__authProfileTest = {
    signUp: async () => ({ data: { user: returnedUser, session }, error: null }),
    signOut: () => { signOuts++; },
    rpc: async () => { provisioningCalls++; return { data: null, error: null }; },
  };
  callbacks.length = states.length = effects.length = 0;
  try {
    AuthProvider({ children: null });
    const { signUp } = globalThis.__authContext;
    const params = {
      name: 'Synthetic User',
      email: 'test@example.invalid',
      password: 'synthetic-password',
    };

    const rejected = await signUp(params);
    assert.match(rejected.error?.message ?? '', /não confirmou a criação da conta/);
    assert.equal(rejected.requiresConfirmation, undefined);

    session = { user };
    const rejectedWithSession = await signUp(params);
    assert.match(rejectedWithSession.error?.message ?? '', /não confirmou a criação da conta/);
    assert.equal(signOuts, 1);
    assert.deepEqual(states.slice(0, 4), [null, null, null, null]);

    returnedUser = { id: '22222222-2222-4222-8222-222222222222' };
    const rejectedMismatch = await signUp(params);
    assert.equal(provisioningCalls, 0);
    assert.match(rejectedMismatch.error?.message ?? '', /não confirmou a criação da conta/);
    assert.equal(signOuts, 2);
    assert.deepEqual(states.slice(0, 4), [null, null, null, null]);

    session = null;
    returnedUser = user;
    assert.deepEqual(await signUp(params), { error: null, requiresConfirmation: true, user });
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

for (const [outcome, error] of [
  ['successful', null],
  ['failed', new Error('Profile lookup unavailable')],
]) {
  test(`late session restoration with a ${outcome} profile lookup clears only the watchdog error`, async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let resolveSession, resolveProfile;
    const session = new Promise(resolve => { resolveSession = resolve; });
    const profile = new Promise(resolve => { resolveProfile = resolve; });
    const user = { id: 'user-a' };
    globalThis.__authProfileTest = { session: () => session, lookup: () => profile };
    callbacks.length = states.length = effects.length = 0;
    AuthProvider({ children: null });
    const cleanup = effects[0]();
    try {
      t.mock.timers.tick(6000);
      resolveSession({ data: { session: { user } }, error: null });
      await new Promise(resolve => setImmediate(resolve));

      t.mock.timers.tick(4000);
      assert.match(states[8], /Tempo limite excedido/);

      resolveProfile({
        data: error ? null : { id: user.id, organization_id: 'tenant-a', role: 'viewer' },
        error,
      });
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(states[2]?.id, error ? undefined : user.id);
      assert.equal(states[6], false);
      assert.equal(states[8], error?.message ?? null);
    } finally {
      cleanup();
      delete globalThis.__authProfileTest;
      delete globalThis.__authContext;
    }
  });
}

test('a late invitation claim failure does not overwrite a newer session', async () => {
  let rejectClaim;
  const claim = new Promise((_, reject) => { rejectClaim = reject; });
  const invitedUser = { id: 'user-a', user_metadata: { role: 'viewer' } };
  const activeUser = { id: 'user-b' };
  const lookups = [];
  globalThis.__authProfileTest = {
    session: async () => ({ data: { session: { user: invitedUser } }, error: null }),
    lookup: async id => {
      lookups.push(id);
      return { data: id === activeUser.id ? { id, organization_id: 'tenant-b', role: 'viewer' } : null, error: null };
    },
    rpc: name => {
      assert.equal(name, 'nexus_claim_preapproved_team_membership');
      return claim;
    },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[0]();
  try {
    await new Promise(resolve => setImmediate(resolve));
    await globalThis.__authProfileTest.onChange('SIGNED_IN', { user: activeUser });
    rejectClaim(new Error('Invitation claim unavailable'));
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(lookups, ['user-a', 'user-b']);
    assert.equal(states[0]?.id, 'user-b');
    assert.equal(states[2]?.id, 'user-b');
    assert.equal(states[3]?.id, 'tenant-b');
    assert.equal(states[8], null);
  } finally {
    cleanup();
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('an invited account stops loading when the claimed profile lookup stalls', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const user = { id: 'user-a', user_metadata: { role: 'viewer' } };
  let lookups = 0;
  globalThis.__authProfileTest = {
    session: async () => ({ data: { session: null }, error: null }),
    lookup: async () => {
      lookups++;
      if (lookups === 2) await new Promise(() => {});
      return { data: null, error: null };
    },
    rpc: async () => ({ data: true, error: null }),
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[0]();
  try {
    await new Promise(resolve => setImmediate(resolve));
    const loading = globalThis.__authProfileTest.onChange('SIGNED_IN', { user });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(lookups, 2);
    assert.equal(states[6], true);

    t.mock.timers.tick(8000);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(states[6], false);
    assert.match(states[8], /perfil ainda não foi provisionado/);
    await loading;
  } finally {
    cleanup();
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

for (const outcome of ['missing', 'error']) {
  test(`session restoration blocks access when the active organization lookup returns ${outcome}`, async () => {
    const user = { id: 'user-a' };
    const error = outcome === 'error' ? new Error('Organization lookup unavailable') : null;
    globalThis.__authProfileTest = {
      session: async () => ({ data: { session: { user } }, error: null }),
      lookup: async () => ({ data: { id: user.id, organization_id: 'tenant-a', role: 'viewer' }, error: null }),
      organization: async () => ({ data: null, error }),
    };
    callbacks.length = states.length = effects.length = 0;
    AuthProvider({ children: null });
    const cleanup = effects[0]();
    try {
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(states[6], false);
      assert.equal(states[2], null);
      assert.equal(states[3], null);
      assert.deepEqual(states[5], []);
      assert.equal(states[8], error?.message ?? 'Organização ativa não encontrada.');
    } finally {
      cleanup();
      delete globalThis.__authProfileTest;
      delete globalThis.__authContext;
    }
  });
}

test('permission synchronization retries on focus after a stalled request', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 10000 });
  const user = { id: 'user-a' };
  const revoked = [];
  let calls = 0;
  let focus;
  let release;
  const stalled = new Promise(resolve => { release = resolve; });
  globalThis.__authProfileTest = {
    initialStates: [user, null, { id: user.id, role: 'viewer' }],
    permissions: async () => ++calls === 1 ? stalled : { data: revoked, error: null },
  };
  globalThis.window = {
    addEventListener: (_event, listener) => { focus = listener; },
    removeEventListener() {},
  };
  globalThis.document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[1]();
  try {
    assert.equal(calls, 1);
    t.mock.timers.tick(7000);
    await new Promise(resolve => setImmediate(resolve));
    focus();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(calls, 2);
    assert.equal(states[5], revoked);
    release({ data: [{ user_id: user.id, module: 'crm', can_view: true }], error: null });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(states[5], revoked);
  } finally {
    cleanup();
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('signup with an immediate session stops waiting for stalled organization provisioning', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const user = { id: 'user-a' };
  let result;
  let signOutCalls = 0;
  globalThis.__authProfileTest = {
    signUp: async () => ({ data: { user, session: { user } }, error: null }),
    rpc: () => new Promise(() => {}),
    signOut: async () => { signOutCalls++; return { error: null }; },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  try {
    void globalThis.__authContext.signUp({
      name: 'Synthetic User',
      email: 'test@example.invalid',
      password: 'synthetic-password',
    }).then(value => { result = value; });
    await new Promise(resolve => setImmediate(resolve));

    t.mock.timers.tick(8000);
    await new Promise(resolve => setImmediate(resolve));
    assert.match(result?.error?.message ?? '', /falha ao configurar a organização/);
    assert.equal(signOutCalls, 1);
    assert.equal(states[0], null);
    assert.equal(states[1], null);
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('login returns an error when cleanup of an invalid session stalls', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let result;
  globalThis.__authProfileTest = {
    signIn: async () => ({ data: { user: { id: 'user-a' }, session: { user: { id: 'user-b' } } }, error: null }),
    signOut: () => new Promise(() => {}),
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  try {
    void globalThis.__authContext.signIn('test@example.invalid', 'synthetic-password')
      .then(value => { result = value; });
    await new Promise(resolve => setImmediate(resolve));

    t.mock.timers.tick(8000);
    await new Promise(resolve => setImmediate(resolve));
    assert.match(result?.error?.message ?? '', /sessão válida/);
    assert.equal(states[0], null);
    assert.equal(states[1], null);
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('logout clears local access before the provider responds', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.__authProfileTest = {
    signOut: () => new Promise(() => {}),
  };
  callbacks.length = states.length = effects.length = 0;
  try {
    AuthProvider({ children: null });
    for (const index of [0, 1, 2, 3]) states[index] = { id: 'synthetic' };
    states[5] = [{ user_id: 'synthetic' }];
    states[8] = 'Falha sintética ao inicializar a sessão';

    let result;
    void globalThis.__authContext.signOut().then(value => { result = value; });
    assert.deepEqual(states.slice(0, 4), [null, null, null, null]);
    assert.deepEqual(states[5], []);
    assert.equal(states[8], null);

    t.mock.timers.tick(8000);
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(result?.error?.name, 'TimeoutError');
    assert.deepEqual(states.slice(0, 4), [null, null, null, null]);
    assert.deepEqual(states[5], []);
    assert.equal(states[8], null);
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('password recovery releases the form when the provider stays pending', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const previousWindow = globalThis.window;
  globalThis.window = { location: { origin: 'https://nexus-test.invalid' } };
  globalThis.__authProfileTest = { resetPassword: () => new Promise(() => {}) };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  try {
    let result;
    const recovery = globalThis.__authContext.resetPassword('test@example.invalid');
    void recovery.then((value) => { result = value; });
    t.mock.timers.tick(8000);
    await new Promise(setImmediate);
    assert.equal(result?.error?.name, 'TimeoutError');
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('password update returns a timeout when the provider stays pending', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.__authProfileTest = { updateUser: () => new Promise(() => {}) };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  try {
    let result;
    const update = globalThis.__authContext.updatePassword('synthetic-password');
    void update.then((value) => { result = value; });
    t.mock.timers.tick(8000);
    await new Promise(setImmediate);
    assert.equal(result?.error?.name, 'TimeoutError');
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('permission synchronization discards a response after local sign-out', async () => {
  const user = { id: 'user-a' };
  let releasePermissions;
  let releaseSignOut;
  globalThis.__authProfileTest = {
    initialStates: [user, null, { id: user.id, role: 'viewer' }],
    permissions: () => new Promise(resolve => { releasePermissions = resolve; }),
    signOut: () => new Promise(resolve => { releaseSignOut = resolve; }),
  };
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  globalThis.document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[1]();
  const signOut = globalThis.__authContext.signOut();
  try {
    assert.deepEqual(states[5], []);
    releasePermissions({ data: [{ user_id: user.id, module: 'crm', can_view: true }], error: null });
    await new Promise(setImmediate);
    assert.deepEqual(states[5], []);
  } finally {
    releaseSignOut({ error: null });
    await signOut;
    cleanup();
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('initial session snapshot cannot restore local access after logout starts', async () => {
  let releaseSession, releaseSignOut;
  const lookups = [];
  globalThis.__authProfileTest = {
    session: () => new Promise(resolve => { releaseSession = resolve; }),
    signOut: () => new Promise(resolve => { releaseSignOut = resolve; }),
    lookup: async id => {
      lookups.push(id);
      return { data: { id, role: 'viewer', organization_id: 'synthetic-tenant' }, error: null };
    },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[0]();
  const signOut = globalThis.__authContext.signOut();
  try {
    assert.equal(states[6], false, 'logout must end local loading immediately');
    releaseSession({ data: { session: { user: { id: 'synthetic-user' } } }, error: null });
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(lookups, []);
    assert.deepEqual(states.slice(0, 4), [null, null, null, null]);
    assert.equal(states[6], false);
  } finally {
    releaseSession({ data: { session: null }, error: null });
    releaseSignOut({ error: null });
    await signOut;
    cleanup();
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('token refresh cannot restore local access while logout is pending', async () => {
  let releaseSignOut;
  const lookups = [];
  const user = { id: 'synthetic-user' };
  globalThis.__authProfileTest = {
    session: async () => ({ data: { session: null }, error: null }),
    signOut: () => new Promise(resolve => { releaseSignOut = resolve; }),
    lookup: async id => {
      lookups.push(id);
      return { data: { id, role: 'viewer', organization_id: 'synthetic-tenant' }, error: null };
    },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[0]();
  await new Promise(setImmediate);
  const signOut = globalThis.__authContext.signOut();
  try {
    await globalThis.__authProfileTest.onChange('TOKEN_REFRESHED', { user });
    assert.deepEqual(lookups, []);
    assert.deepEqual(states.slice(0, 4), [null, null, null, null]);
  } finally {
    releaseSignOut({ error: null });
    await signOut;
    cleanup();
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('manual refresh does not recover a session while logout is pending', async () => {
  let releaseSignOut;
  let sessionReads = 0;
  globalThis.__authProfileTest = {
    session: async () => {
      sessionReads++;
      return { data: { session: { user: { id: 'synthetic-user' } } }, error: null };
    },
    signOut: () => new Promise(resolve => { releaseSignOut = resolve; }),
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const signOut = globalThis.__authContext.signOut();
  try {
    await globalThis.__authContext.refreshUserData();
    assert.equal(sessionReads, 0);
    assert.deepEqual(states.slice(0, 4), [null, null, null, null]);
  } finally {
    releaseSignOut({ error: null });
    await signOut;
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('token refresh cannot restore local access while an invalid session is being cleared', async () => {
  let releaseSignOut;
  const user = { id: 'synthetic-user' };
  const session = { user: { id: 'synthetic-other-user' } };
  globalThis.__authProfileTest = {
    session: async () => ({ data: { session: null }, error: null }),
    signIn: async () => ({ data: { user, session }, error: null }),
    signOut: () => new Promise(resolve => { releaseSignOut = resolve; }),
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[0]();
  await new Promise(setImmediate);
  const signIn = globalThis.__authContext.signIn('synthetic@example.test', 'synthetic-password');
  try {
    await new Promise(setImmediate);
    assert.equal(typeof releaseSignOut, 'function');
    await globalThis.__authProfileTest.onChange('TOKEN_REFRESHED', session);
    assert.deepEqual(states.slice(0, 4), [null, null, null, null]);
  } finally {
    releaseSignOut?.({ error: null });
    await signIn;
    cleanup();
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('password login waits for pending logout to finish before allowing a new attempt', async () => {
  let releaseSignOut;
  let signInCalls = 0;
  const providerError = new Error('synthetic provider response');
  globalThis.__authProfileTest = {
    signOut: () => new Promise(resolve => { releaseSignOut = resolve; }),
    signIn: async () => {
      signInCalls++;
      return { error: providerError };
    },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const { signIn, signOut } = globalThis.__authContext;
  const logout = signOut();
  try {
    const result = await signIn('synthetic@example.test', 'synthetic-password');
    assert.ok(result.error instanceof Error);
    assert.equal(signInCalls, 0);
    assert.equal(states[6], false);
    releaseSignOut({ error: null });
    await logout;
    const retry = await signIn('synthetic@example.test', 'synthetic-password');
    assert.equal(retry.error, providerError);
    assert.equal(signInCalls, 1);
  } finally {
    releaseSignOut({ error: null });
    await logout;
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('invitation signup waits for pending logout before contacting the provider', async () => {
  let releaseSignOut;
  let signUpCalls = 0;
  const providerError = new Error('synthetic provider response');
  globalThis.__authProfileTest = {
    signOut: () => new Promise(resolve => { releaseSignOut = resolve; }),
    signUp: async () => {
      signUpCalls++;
      return { error: providerError };
    },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const { signUp, signOut } = globalThis.__authContext;
  const params = {
    name: 'Synthetic User',
    email: 'synthetic@example.test',
    password: 'synthetic-password',
    organizationId: '11111111-1111-4111-8111-111111111111',
  };
  const logout = signOut();
  try {
    const result = await signUp(params);
    assert.equal(signUpCalls, 0);
    assert.match(result.error?.message, /Aguarde o encerramento da sessão/);
    releaseSignOut({ error: null });
    await logout;
    const retry = await signUp(params);
    assert.equal(retry.error, providerError);
    assert.equal(signUpCalls, 1);
  } finally {
    releaseSignOut({ error: null });
    await logout;
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('password update waits for pending logout before contacting the provider', async () => {
  let releaseSignOut;
  let updateCalls = 0;
  globalThis.__authProfileTest = {
    signOut: () => new Promise(resolve => { releaseSignOut = resolve; }),
    updateUser: async () => {
      updateCalls++;
      return { data: { user: { id: 'synthetic-user' } }, error: null };
    },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const { updatePassword, signOut } = globalThis.__authContext;
  const logout = signOut();
  try {
    const result = await updatePassword('synthetic-password');
    assert.equal(updateCalls, 0);
    assert.match(result.error?.message, /Aguarde o encerramento da sessão/);
    releaseSignOut({ error: null });
    await logout;
    assert.equal((await updatePassword('synthetic-password')).error, null);
    assert.equal(updateCalls, 1);
  } finally {
    releaseSignOut({ error: null });
    await logout;
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('initialization watchdog does not restore an error after logout', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let resolveProfile;
  globalThis.__authProfileTest = {
    session: async () => ({ data: { session: { user: { id: 'synthetic-user' } } }, error: null }),
    lookup: () => new Promise(resolve => { resolveProfile = resolve; }),
    signOut: async () => ({ error: null }),
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[0]();
  try {
    await new Promise(setImmediate);
    assert.equal(typeof resolveProfile, 'function');
    await globalThis.__authContext.signOut();
    t.mock.timers.tick(10000);
    assert.equal(states[8], null);
  } finally {
    cleanup();
    resolveProfile?.({ data: null, error: null });
    await new Promise(setImmediate);
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('an auth event invalidated by logout cannot end loading for a new login', async () => {
  let resolveProfile;
  let resolveLogin;
  globalThis.__authProfileTest = {
    session: async () => ({ data: { session: null }, error: null }),
    lookup: () => new Promise(resolve => { resolveProfile = resolve; }),
    signIn: () => new Promise(resolve => { resolveLogin = resolve; }),
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const cleanup = effects[0]();
  const { signOut, signIn } = globalThis.__authContext;
  const oldEvent = globalThis.__authProfileTest.onChange('TOKEN_REFRESHED', {
    user: { id: 'synthetic-user' },
  });
  await signOut();
  const login = signIn('synthetic@example.test', 'synthetic-password');
  try {
    assert.equal(states[6], true);
    resolveProfile({ data: null, error: null });
    await oldEvent;
    assert.equal(states[6], true);
    resolveLogin({ error: new Error('Synthetic login failure') });
    await login;
    assert.equal(states[6], false);
  } finally {
    resolveProfile?.({ data: null, error: null });
    resolveLogin?.({ error: new Error('Synthetic login failure') });
    await Promise.all([oldEvent, login]);
    cleanup();
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('a password login response arriving after logout is discarded', async () => {
  let resolveLogin;
  let profileLookups = 0;
  const user = { id: 'synthetic-user' };
  globalThis.__authProfileTest = {
    signIn: () => new Promise(resolve => { resolveLogin = resolve; }),
    lookup: async () => {
      profileLookups++;
      return { data: null, error: null };
    },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const { signIn, signOut } = globalThis.__authContext;
  try {
    const login = signIn('synthetic@example.test', 'synthetic-password');
    await signOut();
    resolveLogin({ data: { user, session: { user } }, error: null });
    const result = await login;
    assert.equal(profileLookups, 0);
    assert.match(result.error?.message, /cancelado/);
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('an invitation signup response arriving after logout is discarded', async () => {
  let resolveSignup;
  let profileLookups = 0;
  const user = { id: 'synthetic-user' };
  globalThis.__authProfileTest = {
    signUp: () => new Promise(resolve => { resolveSignup = resolve; }),
    lookup: async () => {
      profileLookups++;
      return { data: null, error: null };
    },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const { signUp, signOut } = globalThis.__authContext;
  try {
    const signup = signUp({
      name: 'Synthetic User',
      email: 'synthetic@example.test',
      password: 'synthetic-password',
      organizationId: '11111111-1111-4111-8111-111111111111',
    });
    await signOut();
    resolveSignup({ data: { user, session: { user } }, error: null });
    const result = await signup;
    assert.equal(profileLookups, 0);
    assert.match(result.error?.message, /cancelado/);
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('password update does not report success after local logout', async () => {
  let resolveUpdate;
  globalThis.__authProfileTest = {
    updateUser: () => new Promise(resolve => { resolveUpdate = resolve; }),
    signOut: async () => ({ error: null }),
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  try {
    const { updatePassword, signOut } = globalThis.__authContext;
    const update = updatePassword('synthetic-password');
    await signOut();
    resolveUpdate({ data: { user: { id: 'synthetic-user' } }, error: null });
    assert.match((await update).error?.message ?? '', /A alteração ainda pode ter sido concluída/);
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('password login releases loading when the provider stays pending', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.__authProfileTest = { signIn: () => new Promise(() => {}) };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  try {
    let result;
    void globalThis.__authContext.signIn('test@example.invalid', 'synthetic-password')
      .then(value => { result = value; });
    assert.equal(states[6], true);

    t.mock.timers.tick(8000);
    await new Promise(setImmediate);

    assert.equal(result?.error?.name, 'TimeoutError');
    assert.equal(states[6], false);
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('invitation signup releases the form when the provider stays pending', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.__authProfileTest = { signUp: () => new Promise(() => {}) };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  try {
    let result;
    void globalThis.__authContext.signUp({
      name: 'Synthetic User',
      email: 'test@example.invalid',
      password: 'synthetic-password',
      organizationId: '11111111-1111-4111-8111-111111111111',
    }).then(value => { result = value; });

    t.mock.timers.tick(8000);
    await new Promise(setImmediate);

    assert.equal(result?.error?.name, 'TimeoutError');
    assert.match(result.error.message, /a conta ainda pode ter sido criada/i);
  } finally {
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('password recovery waits until local logout finishes before calling the provider', async () => {
  const previousWindow = globalThis.window;
  globalThis.window = { location: { origin: 'https://nexus-test.invalid' } };
  let resolveLogout;
  let recoveryCalls = 0;
  globalThis.__authProfileTest = {
    signOut: () => new Promise(resolve => { resolveLogout = resolve; }),
    resetPassword: async () => {
      recoveryCalls++;
      return { error: null };
    },
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  const { resetPassword, signOut } = globalThis.__authContext;
  const logout = signOut();
  try {
    const result = await resetPassword('test@example.invalid');
    assert.equal(recoveryCalls, 0);
    assert.match(result.error?.message ?? '', /Aguarde o encerramento/);

    resolveLogout({ error: null });
    await logout;
    assert.deepEqual(await resetPassword('test@example.invalid'), { error: null });
    assert.equal(recoveryCalls, 1);
  } finally {
    resolveLogout({ error: null });
    await logout;
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});

test('password recovery discards provider success after logout', async () => {
  const previousWindow = globalThis.window;
  globalThis.window = { location: { origin: 'https://nexus-test.invalid' } };
  let resolveRecovery;
  globalThis.__authProfileTest = {
    resetPassword: () => new Promise(resolve => { resolveRecovery = resolve; }),
  };
  callbacks.length = states.length = effects.length = 0;
  AuthProvider({ children: null });
  try {
    const { resetPassword, signOut } = globalThis.__authContext;
    const recovery = resetPassword('test@example.invalid');
    await signOut();
    resolveRecovery({ error: null });

    const result = await recovery;
    assert.match(result.error?.message ?? '', /O email ainda pode chegar/);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    delete globalThis.__authProfileTest;
    delete globalThis.__authContext;
  }
});
