import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { generateOpaqueToken, hashToken } from '../security.ts';

const TEST_ADMIN_EMAIL = 'info@xaladhalay.so';
const TEST_ADMIN_PW_INITIAL = 'Initial-Test-Pass!2026';
const TEST_ADMIN_PW_RESET = 'Reset-Test-Pass!2026';
const TEST_ADMIN_PW_ENV_IGNORED = 'Bootstrap-Should-Not-Overwrite!2026';
const TEST_USER_EMAIL = 'member@xaladhalay.so';
const TEST_USER_PW = 'Member-Test-Pass!2026';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xaladhalay-auth-test-'));
const dbPath = path.join(tempDir, 'xaladhalay.sqlite');
const port = 3456;
const baseUrl = `http://127.0.0.1:${port}`;

async function waitForServer(url: string, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // Wait for boot
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Server did not become ready within ${timeoutMs}ms`);
}

function startServer(extraEnv: Record<string, string> = {}): ChildProcess {
  const proc = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
    cwd: process.cwd(),
    detached: true,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      DATA_DIR: tempDir,
      SQLITE_DB_PATH: dbPath,
      APP_URL: baseUrl,
      RESEND_API_KEY: '',
      ADMIN_BOOTSTRAP_EMAIL: '',
      ADMIN_BOOTSTRAP_PASSWORD: '',
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  proc.stderr?.on('data', (chunk) => {
    const text = chunk.toString();
    if (!text.includes('ExperimentalWarning')) {
      process.stderr.write(`[test-server:err] ${text}`);
    }
  });
  return proc;
}

async function stopServer(proc: ChildProcess): Promise<void> {
  if (proc.exitCode !== null || !proc.pid) return;
  const pid = proc.pid;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      try {
        process.kill(-pid, 'SIGKILL');
      } catch {
        // Already exited
      }
      resolve();
    }, 5000);
    proc.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    try {
      process.kill(-pid, 'SIGTERM');
    } catch {
      clearTimeout(timer);
      resolve();
    }
  });
}

async function api(
  route: string,
  options: { method?: string; body?: unknown; token?: string } = {}
): Promise<{ status: number; data: Record<string, unknown> }> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const res = await fetch(`${baseUrl}${route}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json()) as Record<string, unknown>;
  return { status: res.status, data };
}

async function main(): Promise<void> {
  const results: string[] = [];
  const pass = (name: string) => {
    results.push(`PASS: ${name}`);
    console.log(`PASS: ${name}`);
  };

  let proc = startServer();
  try {
    await waitForServer(baseUrl);

    // 1. Health & initial uninitialized state
    const health1 = await api('/api/health');
    assert.equal(health1.status, 200);
    assert.equal(health1.data.authoritativeAuth, 'sqlite');
    assert.equal(health1.data.dataDirMode, 'custom');
    assert.equal(health1.data.authInitialized, false);
    const setup1 = await api('/api/auth/setup-status');
    assert.equal(setup1.data.needsAdminSetup, true);
    pass('Fresh persistent DB reports authInitialized=false and needsAdminSetup=true');

    // 2. Initial Super Admin setup
    const created = await api('/api/auth/setup-super-admin', {
      method: 'POST',
      body: {
        fullName: 'Xaladhalay Institute',
        email: TEST_ADMIN_EMAIL,
        password: TEST_ADMIN_PW_INITIAL,
      },
    });
    assert.equal(created.status, 201);
    const createdUser = created.data.user as Record<string, unknown>;
    assert.equal(createdUser.email, TEST_ADMIN_EMAIL);
    assert.equal(createdUser.role, 'super_admin');
    assert.equal(createdUser.active, true);
    assert.equal(createdUser.emailVerified, true);
    assert.equal(typeof created.data.token, 'string');
    const setupToken = created.data.token as string;
    pass('Initial Super Admin setup succeeds with super_admin role and active/verified flags');

    // 3. Duplicate setup blocked
    const dupSetup = await api('/api/auth/setup-super-admin', {
      method: 'POST',
      body: {
        fullName: 'Attacker',
        email: 'other@xaladhalay.so',
        password: 'Another-Password!2026',
      },
    });
    assert.equal(dupSetup.status, 409);
    pass('Subsequent setup-super-admin call is locked (409)');

    // 4. Existing admin login (exact + mixed-case)
    const loginOk = await api('/api/auth/login', {
      method: 'POST',
      body: { email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PW_INITIAL, portal: 'admin' },
    });
    assert.equal(loginOk.status, 200);
    const adminToken = loginOk.data.token as string;
    const loginMixed = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'Info@Xaladhalay.SO', password: TEST_ADMIN_PW_INITIAL, portal: 'user' },
    });
    assert.equal(loginMixed.status, 200);
    pass('Admin login succeeds for exact and mixed-case email addresses');

    // 5. Wrong password & unknown email
    const wrongPw = await api('/api/auth/login', {
      method: 'POST',
      body: { email: TEST_ADMIN_EMAIL, password: 'wrong-password', portal: 'admin' },
    });
    assert.equal(wrongPw.status, 401);
    assert.equal(wrongPw.data.error, 'Invalid email address or password.');

    const unknownEmail = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'unknown@xaladhalay.so', password: 'wrong-password', portal: 'admin' },
    });
    assert.equal(unknownEmail.status, 401);
    assert.equal(unknownEmail.data.error, 'Invalid email address or password.');
    pass('Incorrect password and unknown email return consistent 401 response');

    // 6. Forgot password writes token hash to authoritative DB
    const forgot = await api('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'INFO@xaladhalay.so' },
    });
    assert.equal(forgot.status, 200);
    assert.equal(forgot.data.ok, true);

    const dbRead = new DatabaseSync(dbPath, { readOnly: true });
    const rowAfterForgot = dbRead
      .prepare('SELECT reset_token_hash, reset_token_expires_at FROM users WHERE email = ?')
      .get(TEST_ADMIN_EMAIL) as { reset_token_hash: string | null; reset_token_expires_at: string | null };
    dbRead.close();
    assert.ok(rowAfterForgot.reset_token_hash && rowAfterForgot.reset_token_hash.length === 64);
    assert.ok(
      rowAfterForgot.reset_token_expires_at &&
        new Date(rowAfterForgot.reset_token_expires_at).getTime() > Date.now()
    );
    pass('Forgot password stores SHA-256 token hash and future expiry in authoritative DB');

    // 7. Expired reset token rejected
    const expiredToken = generateOpaqueToken(24);
    {
      const dbW = new DatabaseSync(dbPath);
      dbW
        .prepare('UPDATE users SET reset_token_hash = ?, reset_token_expires_at = ? WHERE email = ?')
        .run(hashToken(expiredToken), new Date(Date.now() - 60_000).toISOString(), TEST_ADMIN_EMAIL);
      dbW.close();
    }
    const expiredRes = await api('/api/auth/reset-password', {
      method: 'POST',
      body: { token: expiredToken, newPassword: TEST_ADMIN_PW_RESET },
    });
    assert.equal(expiredRes.status, 400);
    pass('Expired reset token is rejected (400)');

    // 8. Valid reset token updates password & revokes existing sessions
    const validToken = generateOpaqueToken(24);
    {
      const dbW = new DatabaseSync(dbPath);
      dbW
        .prepare('UPDATE users SET reset_token_hash = ?, reset_token_expires_at = ? WHERE email = ?')
        .run(hashToken(validToken), new Date(Date.now() + 30 * 60_000).toISOString(), TEST_ADMIN_EMAIL);
      dbW.close();
    }
    const resetOk = await api('/api/auth/reset-password', {
      method: 'POST',
      body: { token: validToken, newPassword: TEST_ADMIN_PW_RESET },
    });
    assert.equal(resetOk.status, 200);

    const oldSessionCheck = await api('/api/auth/me', { token: setupToken });
    assert.equal(oldSessionCheck.status, 401);

    const replayReset = await api('/api/auth/reset-password', {
      method: 'POST',
      body: { token: validToken, newPassword: 'Replay-Password!2026' },
    });
    assert.equal(replayReset.status, 400);

    const oldPwLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PW_INITIAL, portal: 'admin' },
    });
    assert.equal(oldPwLogin.status, 401);

    const newPwLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PW_RESET, portal: 'admin' },
    });
    assert.equal(newPwLogin.status, 200);
    const postResetToken = newPwLogin.data.token as string;
    pass('Password reset updates DB, revokes prior sessions, rejects replay/old password, and accepts new password');

    // 9. Logout and login again
    const logoutRes = await api('/api/auth/logout', { method: 'POST', token: postResetToken });
    assert.equal(logoutRes.status, 200);
    const meAfterLogout = await api('/api/auth/me', { token: postResetToken });
    assert.equal(meAfterLogout.status, 401);
    const relogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PW_RESET, portal: 'admin' },
    });
    assert.equal(relogin.status, 200);
    const adminSession2 = relogin.data.token as string;
    pass('Logout revokes session and subsequent login succeeds');

    // 10. RBAC check: create standard user and verify admin portal isolation
    const createUser = await api('/api/admin/users', {
      method: 'POST',
      token: adminSession2,
      body: {
        fullName: 'Standard Member',
        email: TEST_USER_EMAIL,
        password: TEST_USER_PW,
        role: 'user',
      },
    });
    assert.equal(createUser.status, 201);

    const memberAdminLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: TEST_USER_EMAIL, password: TEST_USER_PW, portal: 'admin' },
    });
    assert.equal(memberAdminLogin.status, 403);

    const memberUserLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: TEST_USER_EMAIL, password: TEST_USER_PW, portal: 'user' },
    });
    assert.equal(memberUserLogin.status, 200);

    const memberAdminDash = await api('/api/admin/dashboard', {
      token: memberUserLogin.data.token as string,
    });
    assert.equal(memberAdminDash.status, 403);

    const adminDash = await api('/api/admin/dashboard', { token: adminSession2 });
    assert.equal(adminDash.status, 200);
    pass('RBAC preserves super_admin access and blocks standard users from admin portal and APIs');

    // 11. Email verification token updates authoritative DB
    const verifyToken = generateOpaqueToken(24);
    {
      const dbW = new DatabaseSync(dbPath);
      dbW
        .prepare(
          'UPDATE users SET email_verified = 0, email_verify_token_hash = ?, email_verify_expires_at = ? WHERE email = ?'
        )
        .run(hashToken(verifyToken), new Date(Date.now() + 3600_000).toISOString(), TEST_USER_EMAIL);
      dbW.close();
    }
    const verifyRes = await api('/api/auth/verify-email', {
      method: 'POST',
      body: { token: verifyToken },
    });
    assert.equal(verifyRes.status, 200);
    {
      const dbR = new DatabaseSync(dbPath, { readOnly: true });
      const verifiedRow = dbR
        .prepare('SELECT email_verified FROM users WHERE email = ?')
        .get(TEST_USER_EMAIL) as { email_verified: number };
      dbR.close();
      assert.equal(verifiedRow.email_verified, 1);
    }
    pass('Email verification updates email_verified=1 in authoritative DB');

    // 12. Simulate server restart / redeploy with env bootstrap set (must NOT overwrite reset password!)
    await stopServer(proc);
    proc = startServer({
      ADMIN_BOOTSTRAP_EMAIL: TEST_ADMIN_EMAIL,
      ADMIN_BOOTSTRAP_PASSWORD: TEST_ADMIN_PW_ENV_IGNORED,
    });
    await waitForServer(baseUrl);

    const health2 = await api('/api/health');
    assert.equal(health2.status, 200);
    assert.equal(health2.data.authInitialized, true);

    const setup2 = await api('/api/auth/setup-status');
    assert.equal(setup2.data.needsAdminSetup, false);

    const loginAfterRestart = await api('/api/auth/login', {
      method: 'POST',
      body: { email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PW_RESET, portal: 'admin' },
    });
    assert.equal(loginAfterRestart.status, 200);
    assert.equal((loginAfterRestart.data.user as Record<string, unknown>).role, 'super_admin');

    const envPwLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PW_ENV_IGNORED, portal: 'admin' },
    });
    assert.equal(envPwLogin.status, 401);

    const memberAfterRestart = await api('/api/auth/login', {
      method: 'POST',
      body: { email: TEST_USER_EMAIL, password: TEST_USER_PW, portal: 'user' },
    });
    assert.equal(memberAfterRestart.status, 200);
    pass('Restart preserves admin role, reset password, and all users without env-bootstrap overwrite');

    // 13. Unused variable sanity check
    void adminToken;
    console.log(`\nALL ${results.length} AUTH TESTS PASSED.`);
  } finally {
    await stopServer(proc);
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('AUTH TEST FAILED:', err);
  fs.rmSync(tempDir, { recursive: true, force: true });
  process.exit(1);
});
