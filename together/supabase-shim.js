/* claude.ai 밖(GitHub Pages 등)에서 열릴 때, 페이지가 쓰는 claude.use("db"|"user"|"sample")를 Supabase로 대신 제공한다.
   claude.ai 안에서는 window.claude가 이미 있으므로 아무것도 하지 않는다. */
(function () {
  if (window.claude && typeof window.claude.use === 'function') return;
  const cfg = window.CHU_CONFIG || {};
  const NAME_KEY = 'together-name';

  function loadLib() {
    return new Promise((res, rej) => {
      if (window.supabase) return res();
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js';
      s.onload = res; s.onerror = () => rej(new Error('Supabase 라이브러리를 불러오지 못했어요.'));
      document.head.appendChild(s);
    });
  }

  function askName() {
    let n = '';
    try { n = localStorage.getItem(NAME_KEY) || ''; } catch (e) {}
    if (n) return Promise.resolve(n);
    return new Promise(res => {
      const d = document.createElement('div');
      d.setAttribute('role', 'dialog');
      d.style.cssText = 'position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:rgba(10,12,20,.55);padding:16px';
      d.innerHTML = '<form style="background:var(--bg,#fff);color:var(--ink,#111);border-radius:18px;padding:24px;width:min(100%,380px);display:grid;gap:12px">' +
        '<h2 style="margin:0;font-size:24px">이름을 알려 주세요</h2><p style="margin:0;color:var(--mute,#666)">친구들에게 이 이름으로 보여요.</p>' +
        '<input id="nmIn" maxlength="20" required placeholder="예: 종윤" style="min-height:48px;font-size:17px;padding:0 12px;border:1px solid #ccd;border-radius:10px">' +
        '<button style="min-height:48px;border:0;border-radius:10px;background:#1d2bd8;color:#fff;font-weight:700;font-size:16px">시작하기</button></form>';
      document.body.appendChild(d);
      const inp = d.querySelector('#nmIn'); setTimeout(() => inp.focus(), 50);
      d.querySelector('form').addEventListener('submit', e => {
        e.preventDefault(); const v = inp.value.trim().slice(0, 20); if (!v) return;
        try { localStorage.setItem(NAME_KEY, v); } catch (er) {}
        d.remove(); res(v);
      });
    });
  }

  const boot = (async () => {
    if (!cfg.url || !cfg.key) throw new Error('together/config.js에 Supabase 주소와 키를 넣어 주세요.');
    await loadLib();
    const sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true } });
    let { data: { session } } = await sb.auth.getSession();
    if (!session) {
      const r = await sb.auth.signInAnonymously();
      if (r.error) throw new Error('익명 로그인이 꺼져 있어요. Supabase에서 Anonymous Sign-Ins를 켜 주세요.');
      session = r.data.session;
    }
    const uid = session.user.id;
    const myName = await askName();

    const store = {}; const subs = new Set();
    const notify = () => subs.forEach(f => { try { f(); } catch (e) {} });
    const { data: rows, error } = await sb.from('docs').select('path,data');
    if (error) throw new Error('데이터를 불러오지 못했어요. schema.sql을 실행했는지 확인해 주세요.');
    (rows || []).forEach(r => { store[r.path] = r.data; });
    sb.channel('docs-all')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, p => {
        if (p.eventType === 'DELETE') { if (p.old && p.old.path) delete store[p.old.path]; }
        else if (p.new && p.new.path) store[p.new.path] = p.new.data;
        notify();
      })
      .subscribe();
    // 실시간 연결이 끊겨도 30초마다 맞춰 준다
    setInterval(async () => {
      const { data } = await sb.from('docs').select('path,data');
      if (!data) return;
      const seen = new Set();
      data.forEach(r => { seen.add(r.path); store[r.path] = r.data; });
      Object.keys(store).forEach(k => { if (!seen.has(k)) delete store[k]; });
      notify();
    }, 30000);

    const clone = v => JSON.parse(JSON.stringify(v));
    const snap = p => ({ exists: p in store, id: p.split('/').pop(), data: () => store[p], metadata: { fromCache: false } });
    const fail = e => { throw { message: (e && e.message) || '저장하지 못했어요.' }; };

    const db = {
      doc: p => ({
        get: async () => snap(p),
        set: async v => {
          let data = clone(v);
          if (p === 'members/' + uid) data = { ...data, name: myName };
          store[p] = data; notify();
          const { error: e } = await sb.from('docs').upsert({ path: p, data, owner: uid });
          if (e) fail(e);
        },
        delete: async () => {
          delete store[p]; notify();
          const { error: e } = await sb.from('docs').delete().eq('path', p);
          if (e) fail(e);
        },
        onSnapshot: (cb, onErr) => { const f = () => cb(snap(p)); subs.add(f); setTimeout(f, 0); return () => subs.delete(f); }
      }),
      collection: c => ({
        onSnapshot: (cb, onErr) => {
          const f = () => cb({ metadata: { fromCache: false }, docs: Object.keys(store).filter(k => k.split('/')[0] === c && k.split('/').length === 2).map(snap) });
          subs.add(f); setTimeout(f, 0); return () => subs.delete(f);
        }
      })
    };

    const user = {
      id: async () => uid,
      isOwner: async () => false,
      canEdit: async () => false,
      can: async () => true,
      me: async () => ({ id: uid, name: myName }),
      profiles: async ids => Object.fromEntries(ids.map(i => [i, { id: i, name: (store['members/' + i] && store['members/' + i].name) || (i === uid ? myName : '') }]))
    };

    async function callAI(prompt) {
      const { data, error: e } = await sb.functions.invoke('plan', { body: { prompt } });
      if (e) {
        let msg = 'AI 서버에 연결하지 못했어요.';
        try { const j = await e.context.json(); if (j && j.error) msg = j.error; if (j && j.code === 'rate_limited') throw { code: 'rate_limited', message: msg }; } catch (x) { if (x && x.code) throw x; }
        throw { message: msg };
      }
      return data;
    }
    const sample = async prompt => ({ text: JSON.stringify(await callAI(prompt)), truncated: false });
    sample.json = async prompt => callAI(prompt);

    return { db, user, sample };
  })();

  boot.catch(e => {
    const s = document.getElementById('status');
    if (s) s.textContent = e.message || '연결하지 못했어요.';
  });

  window.claude = {
    use: async name => {
      try { const caps = await boot; return caps[name] || null; } catch (e) { setTimeout(() => { const st = document.getElementById('status'); if (st) st.textContent = e.message || '연결하지 못했어요.'; }, 60); return null; }
    }
  };
})();
