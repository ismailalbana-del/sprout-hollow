/* Sprout Hollow web shim.
   Gives the game the same window.claude.use('db' | 'user' | 'room') it has on claude.ai,
   backed by Supabase (table public.docs + Realtime channels). The game code is unchanged. */
(function () {
  const CFG = window.SPROUT_CFG || {};
  const ok = CFG.url && CFG.key && window.supabase && window.supabase.createClient;
  let sb = null;
  if (ok) {
    try { sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 20 } } }); }
    catch (e) { sb = null; }
  }
  const me = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* ---------- db: collection(name).doc(id).get/set, collection(name).get ---------- */
  function makeDb() {
    const T = () => sb.from('docs');
    const snap = (id, row) => ({ id, exists: !!row, data: () => (row ? row.data : undefined) });
    return {
      collection(col) {
        return {
          doc(id) {
            id = String(id);
            return {
              async get() {
                const { data, error } = await T().select('data').eq('col', col).eq('id', id).maybeSingle();
                if (error) throw error;
                return snap(id, data);
              },
              async set(obj) {
                const { error } = await T().upsert({ col, id, data: obj }, { onConflict: 'col,id' });
                if (error) throw error;
              }
            };
          },
          async get() {
            const { data, error } = await T().select('id,data').eq('col', col).order('updated_at', { ascending: false }).limit(500);
            if (error) throw error;
            return { docs: (data || []).map(r => snap(r.id, r)) };
          }
        };
      }
    };
  }

  /* ---------- rooms ----------
     Presence (who is here) is rate limited, so it only carries a small, rarely changing payload.
     Fast-changing player state (position, garden) goes over broadcast, throttled. */
  function channel(name, opts) {
    const fast = !!opts.fast;              // servers: payload over broadcast
    const ch = sb.channel(name, { config: { presence: { key: me }, broadcast: { self: false } } });
    let mine = null, sentPres = null, sentFast = null, lastFast = 0, fastT = null, presT = null, lastPres = 0;
    const payloads = new Map();            // peer -> latest broadcast payload
    let members = new Map();               // peer -> presence payload
    const subs = [];
    let closed = false, joined = false;

    const peers = () => {
      const out = [];
      for (const [peer, pres] of members) {
        if (peer === me) continue;
        out.push({ peer, sameTab: false, presence: fast ? (payloads.get(peer) || null) : pres });
      }
      out.push({ peer: me, sameTab: true, presence: mine });
      return out;
    };
    const fire = () => { const p = peers(); for (const s of subs) { try { s.cb({ peers: p }) } catch (e) {} } };

    const sendPres = () => {
      presT = null; if (closed || !joined) return;
      const payload = fast ? { on: 1 } : mine;
      if (same(payload, sentPres)) return;
      sentPres = payload; lastPres = Date.now();
      ch.track(payload || {}).catch(() => {});
    };
    const queuePres = () => {
      if (presT) return;
      const wait = Math.max(0, 2500 - (Date.now() - lastPres));
      presT = setTimeout(sendPres, wait);
    };
    const sendFast = force => {
      fastT = null; if (closed || !joined || !mine) return;
      if (!force && same(mine, sentFast)) return;
      sentFast = mine; lastFast = Date.now();
      ch.send({ type: 'broadcast', event: 'p', payload: { k: me, p: mine } }).catch(() => {});
    };
    const queueFast = () => {
      if (fastT) return;
      const wait = Math.max(0, 260 - (Date.now() - lastFast));
      fastT = setTimeout(() => sendFast(false), wait);
    };

    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState(); const m = new Map();
      for (const k in st) { const a = st[k]; if (a && a.length) { const v = Object.assign({}, a[a.length - 1]); delete v.presence_ref; m.set(k, v) } }
      for (const k of [...payloads.keys()]) if (!m.has(k)) payloads.delete(k);
      const fresh = [...m.keys()].some(k => !members.has(k) && k !== me);
      members = m;
      if (fast && fresh) setTimeout(() => sendFast(true), 150 + Math.random() * 300); // say hello to newcomers
      fire();
    });
    if (fast) ch.on('broadcast', { event: 'p' }, msg => {
      const d = msg && msg.payload; if (!d || typeof d.k !== 'string' || d.k === me) return;
      payloads.set(d.k, d.p); if (!members.has(d.k)) members.set(d.k, { on: 1 }); fire();
    });

    const ready = new Promise((res, rej) => {
      let done = false;
      ch.subscribe(status => {
        if (status === 'SUBSCRIBED') { joined = true; sentPres = null; sendPres(); if (fast) sendFast(true); if (!done) { done = true; res() } }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          if (!done) { done = true; rej(new Error(status)) }
          else if (opts.reportClose) for (const s of subs) { try { s.close && s.close() } catch (e) {} }
        }
      });
      setTimeout(() => { if (!done) { done = true; rej(new Error('timeout')) } }, 12000);
    });

    return {
      ready,
      api: {
        presence(p) { if (same(p, mine)) return Promise.resolve(); mine = p; if (fast) queueFast(); else queuePres(); return Promise.resolve(); },
        peers,
        onPeers(cb, close) { subs.push({ cb, close }); setTimeout(fire, 0); return () => { const i = subs.findIndex(s => s.cb === cb); if (i >= 0) subs.splice(i, 1) } },
        async leave() { closed = true; clearTimeout(fastT); clearTimeout(presT); try { await ch.untrack() } catch (e) {} try { await sb.removeChannel(ch) } catch (e) {} }
      }
    };
  }

  async function makeRoom() {
    const lobby = channel('sprout-lobby', { fast: false });
    try { await lobby.ready } catch (e) { /* keeps retrying in the background */ }
    const api = lobby.api;
    api.join = async n => {
      const c = channel('sprout-' + String(n).slice(0, 40), { fast: true, reportClose: true });
      try { await c.ready } catch (e) { try { await c.api.leave() } catch (x) {} throw e }
      return c.api;
    };
    return api;
  }

  /* ---------- auth: passwords are checked on the server, saves are private ---------- */
  async function makeAuth() {
    const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw error; return data };
    try { await rpc('acc_salt', { p_u: '__probe__' }) } catch (e) { return null } // server not upgraded yet: game falls back to the old way
    return {
      salt: u => rpc('acc_salt', { p_u: u }),
      signup: (u, salt, h, s) => rpc('acc_signup', { p_u: u, p_salt: salt, p_h: h, p_s: s || '' }),
      login: (u, h) => rpc('acc_login', { p_u: u, p_h: h }),
      save: async (u, h, s, t) => { const ok = await rpc('acc_save', { p_u: u, p_h: h, p_s: s, p_t: t }); if (!ok) throw new Error('save refused') }
    };
  }

  const caps = {};
  window.claude = {
    use(n) {
      if (!sb) return Promise.resolve(null);
      if (n === 'db') return caps.db || (caps.db = Promise.resolve(makeDb()));
      if (n === 'auth') return caps.auth || (caps.auth = makeAuth().catch(() => null));
      if (n === 'room') return caps.room || (caps.room = makeRoom().catch(() => null));
      return Promise.resolve(null); // 'user' (Claude login) does not exist on the web build
    }
  };
})();
