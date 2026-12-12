// End-to-end check of sign-up, email codes, pairing, shared theme, avatar
// storage, password reset and recovery codes against a local Supabase stack (supabase start).
// Usage: npm run test:integration (reads URLs and keys from `supabase status`).
const { createClient } = require('@supabase/supabase-js');
const { API_URL, PUBLISHABLE_KEY, MAILPIT_URL } = process.env;
const mk = () =>
  createClient(API_URL, PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0,
  fail = 0;
const check = (ok, label) => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
};

async function latestCode(email, subjectPart) {
  for (let i = 0; i < 20; i++) {
    const list = await (
      await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent('to:' + email)}`)
    ).json();
    const msg = (list.messages || []).find((m) => m.Subject.includes(subjectPart));
    if (msg) {
      const full = await (await fetch(`${MAILPIT_URL}/api/v1/message/${msg.ID}`)).json();
      const m = /\b(\d{6})\b/.exec(full.Text || full.HTML);
      if (m) {
        await fetch(`${MAILPIT_URL}/api/v1/messages`, {
          method: 'DELETE',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ IDs: [msg.ID] }),
        });
        return m[1];
      }
    }
    await sleep(500);
  }
  throw new Error('no email for ' + email);
}

(async () => {
  const A = mk(),
    B = mk(),
    S = mk();
  const pw = 'correcthorse42';

  // Sign-up is open to any address, but there's no session until the email is confirmed
  const s = await S.auth.signUp({ email: 'stranger@example.com', password: pw });
  check(!s.error && !s.data.session, 'any email can sign up; no session until confirmed');

  // A signs up and confirms with emailed code
  let r = await A.auth.signUp({
    email: 'partner.a@example.com',
    password: pw,
    options: { data: { display_name: 'Asha', timezone: 'Europe/London' } },
  });
  check(!r.error && !r.data.session, 'A signs up; no session until email confirmed');
  const signIn0 = await A.auth.signInWithPassword({ email: 'partner.a@example.com', password: pw });
  check(/not confirmed/i.test(signIn0.error?.message || ''), 'A cannot sign in before confirming');
  const codeA = await latestCode('partner.a@example.com', 'code');
  check(/^\d{6}$/.test(codeA), 'confirmation email contains a 6-digit code');
  check(
    !!(await A.auth.verifyOtp({ email: 'partner.a@example.com', token: '000000', type: 'email' }))
      .error,
    'wrong code is rejected',
  );
  r = await A.auth.verifyOtp({ email: 'partner.a@example.com', token: codeA, type: 'email' });
  check(!r.error && !!r.data.session, 'A confirms with the code and is signed in');

  const profA = await A.from('profiles').select('display_name, timezone').single();
  check(
    profA.data?.display_name === 'Asha' && profA.data?.timezone === 'Europe/London',
    'profile created with name and timezone from sign-up',
  );

  const ws = await A.rpc('create_workspace', { p_name: 'Us', p_home_timezone: 'Europe/London' });
  check(!ws.error && !!ws.data, 'A creates the shared space');
  const inv = await A.rpc('create_invitation');
  const token = inv.data?.[0]?.token;
  check(!inv.error && token?.length === 22, 'A gets a 22-character invite code');

  // B signs up, confirms, joins
  await B.auth.signUp({
    email: 'partner.b@example.com',
    password: pw,
    options: { data: { display_name: 'Ben', timezone: 'Asia/Kolkata' } },
  });
  const codeB = await latestCode('partner.b@example.com', 'code');
  r = await B.auth.verifyOtp({ email: 'partner.b@example.com', token: codeB, type: 'email' });
  check(!r.error, 'B confirms with the code');
  const before = await B.from('couples').select('id');
  check(before.data?.length === 0, 'B sees no space before joining');
  const acc = await B.rpc('accept_invitation', { p_token: token });
  check(acc.data?.couple_id === ws.data, 'B joins with the code');
  const roster = await B.from('couple_members').select('user_id').is('left_at', null);
  check(roster.data?.length === 2, 'both members visible to B');
  const profiles = await B.from('profiles').select('display_name').order('display_name');
  check(
    JSON.stringify(profiles.data?.map((p) => p.display_name)) === '["Asha","Ben"]',
    'B sees both profiles',
  );

  // Shared theme syncs
  const up = await B.from('workspace_theme_preferences')
    .update({ mode: 'dark' })
    .eq('couple_id', ws.data);
  check(!up.error, 'B changes the shared appearance');
  const seen = await A.from('workspace_theme_preferences').select('mode, themes(slug)').single();
  check(
    seen.data?.mode === 'dark' && seen.data?.themes?.slug === 'classic-scrapbook',
    'A sees the change (dark, classic-scrapbook)',
  );

  // Avatar: A uploads, B can view, stranger path blocked
  const uidA = (await A.auth.getUser()).data.user.id;
  const upA = await A.storage
    .from('avatars')
    .upload(`${uidA}/a.jpg`, new Uint8Array([255, 216, 255, 217]), { contentType: 'image/jpeg' });
  check(!upA.error, 'A uploads an avatar');
  const signed = await B.storage.from('avatars').createSignedUrl(`${uidA}/a.jpg`, 60);
  check(!signed.error && !!signed.data?.signedUrl, 'B can get a signed URL for A’s avatar');
  const uidB = (await B.auth.getUser()).data.user.id;
  const bad = await A.storage
    .from('avatars')
    .upload(`${uidB}/evil.jpg`, new Uint8Array([1]), { contentType: 'image/jpeg' });
  check(!!bad.error, 'A cannot upload into B’s avatar folder');
  const anon = await fetch(`${API_URL}/storage/v1/object/avatars/${uidA}/a.jpg`, {
    headers: { apikey: PUBLISHABLE_KEY },
  });
  check(anon.status >= 400, `avatar not downloadable without signing in (HTTP ${anon.status})`);
  const badType = await A.storage
    .from('avatars')
    .upload(`${uidA}/x.html`, new TextEncoder().encode('<script>'), { contentType: 'text/html' });
  check(!!badType.error, 'non-image uploads are rejected by the bucket');

  // Password reset with emailed code
  await mk().auth.resetPasswordForEmail('partner.a@example.com');
  const codeR = await latestCode('partner.a@example.com', 'Reset');
  const R = mk();
  r = await R.auth.verifyOtp({ email: 'partner.a@example.com', token: codeR, type: 'recovery' });
  check(!r.error, 'reset code verifies');
  const weak = await R.auth.updateUser({ password: 'short' });
  check(!!weak.error, 'weak new password rejected');
  const upd = await R.auth.updateUser({ password: 'newpassword77' });
  check(!upd.error, 'new password saved');
  const old = await mk().auth.signInWithPassword({ email: 'partner.a@example.com', password: pw });
  const neu = await mk().auth.signInWithPassword({
    email: 'partner.a@example.com',
    password: 'newpassword77',
  });
  check(!!old.error && !neu.error, 'old password stops working, new one works');

  // Recovery code: no email needed
  const RC = mk();
  await RC.auth.signInWithPassword({ email: 'partner.a@example.com', password: 'newpassword77' });
  const wrongPw = await RC.rpc('create_recovery_code', { p_current_password: 'nope' });
  check(wrongPw.data?.error === 'wrong_password', 'making a recovery code needs the password');
  const made = await RC.rpc('create_recovery_code', { p_current_password: 'newpassword77' });
  const rcode = made.data?.code;
  check(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(rcode || ''), 'recovery code created');
  const wrongCode = await mk().rpc('reset_password_with_recovery_code', {
    p_email: 'partner.a@example.com',
    p_code: 'AAAA-AAAA-AAAA',
    p_new_password: 'recovered123',
  });
  check(wrongCode.data?.error === 'invalid', 'a wrong recovery code is refused');
  const used = await mk().rpc('reset_password_with_recovery_code', {
    p_email: 'partner.a@example.com',
    p_code: rcode.toLowerCase(),
    p_new_password: 'recovered123',
  });
  check(
    !!used.data?.code && used.data.code !== rcode,
    'recovery code resets the password and gives a new code',
  );
  const viaAuth = await mk().auth.signInWithPassword({
    email: 'partner.a@example.com',
    password: 'recovered123',
  });
  check(!viaAuth.error, 'Auth accepts the password set with the recovery code');
  const previousPw = await mk().auth.signInWithPassword({
    email: 'partner.a@example.com',
    password: 'newpassword77',
  });
  check(!!previousPw.error, 'the previous password no longer works');
  const stale = await RC.auth.refreshSession();
  check(!!stale.error, 'sessions from before the reset are signed out');

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error('ERROR', e.message);
  process.exit(1);
});
