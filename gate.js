/* The only public code. Guests are shown the invitation straight away.
   Hosts sign in (add ?hosts to the link) to reach the host preview and the dashboard. */
(function () {
  const CFG = {
    url: 'https://vmibktrnxfscuytnewtw.supabase.co',
    key: 'sb_publishable_sIxBzJuphnIW2tiWMu_x9Q_XRace78o'
  };
  const SESSION = 'ks-wedding.host.v1';
  const VIEW = 'ks-view';
  const $ = id => document.getElementById(id);
  const say = text => { $('message').textContent = text || ''; };

  const load = () => { try { return JSON.parse(localStorage.getItem(SESSION)); } catch { return null; } };
  const store = s => { try { if (s) localStorage.setItem(SESSION, JSON.stringify(s)); else localStorage.removeItem(SESSION); } catch { /* private window */ } };
  const view = {
    get() { try { return sessionStorage.getItem(VIEW); } catch { return null; } },
    set(v) { try { if (v) sessionStorage.setItem(VIEW, v); else sessionStorage.removeItem(VIEW); } catch { /* private window */ } }
  };
  let session = load();
  const params = new URLSearchParams(location.search);

  async function call(path, { method = 'GET', body, token } = {}) {
    const headers = { apikey: CFG.key };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    let res;
    try {
      res = await fetch(CFG.url + path, { method, headers, cache: 'no-store', body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
      throw new Error('Could not connect. Check your internet and try again.');
    }
    if (!res.ok) { const e = new Error('Request failed'); e.status = res.status; throw e; }
    return res;
  }

  function keep(s, email) {
    session = {
      access: s.access_token, refresh: s.refresh_token,
      expires: Date.now() + (s.expires_in || 3600) * 1000,
      email: s.user?.email || email || session?.email || ''
    };
    store(session);
  }

  async function token() {
    if (!session) return null;
    if (Date.now() < session.expires - 60000) return session.access;
    try {
      const res = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh } });
      keep(await res.json());
      return session.access;
    } catch (err) {
      if (err.status) { session = null; store(null); return null; }
      throw err;
    }
  }

  async function isHost(t) {
    const res = await call('/rest/v1/rpc/is_host', { method: 'POST', body: {}, token: t });
    return (await res.json()) === true;
  }

  function showSignIn(message) {
    view.set(null);
    $('home').hidden = true;
    $('signin').hidden = false;
    say(message);
    $('email').focus();
  }

  function showHome() {
    $('signin').hidden = true;
    $('home').hidden = false;
    $('who').textContent = session?.email ? `Signed in as ${session.email}` : '';
    say('');
  }

  async function signOut(message) {
    const t = session?.access;
    session = null;
    store(null);
    if (t) await call('/auth/v1/logout', { method: 'POST', token: t }).catch(() => {});
    showSignIn(message);
  }

  async function open(name, btn) {
    const label = btn?.textContent;
    if (btn) { btn.disabled = true; btn.textContent = 'Opening'; }
    say('');
    try {
      const t = await token();
      if (!t) { showSignIn('Please sign in again.'); return; }
      // A fresh address each time, so a new upload shows at once instead of a cached copy.
      const res = await call(`/storage/v1/object/private-site/${name}.html?v=${Date.now()}`, { token: t });
      const html = await res.text();
      view.set(name);
      document.open();
      if (name === "invitation") prepareCover();
      document.write(html);
      document.close();
    } catch (err) {
      view.set(null);
      showHome();
      say(err.status === 401 || err.status === 403 || err.status === 400 ? 'Your account cannot open this page.' : (err.message === 'Request failed' ? 'That page could not open. Try again.' : err.message));
      if (btn) { btn.disabled = false; btn.textContent = label; }
    }
  }

  /* The guest copy saves real RSVPs. A personal link (?i=...) shows that party's own events. */
  function prepareCover() {
    // document.write can pause at a stylesheet before the cover is parsed.
    function applyCover() {
      try { installWeddingCover(); } catch (err) { console.warn("Using original invitation cover", err); }
    }
    document.addEventListener("DOMContentLoaded", applyCover, { once: true });
    queueMicrotask(applyCover);
  }

  function installWeddingCover(){
   const cover=document.getElementById('cover'), photo=document.querySelector('.hero-photo img'), button=document.getElementById('open');
   if(!cover||!photo||!button||!cover.contains(button)||cover.dataset.fold)return;
   // iPadOS can report a desktop Mac identity, even with a trackpad attached.
   const mobile = /Android|iPad|iPhone|iPod|Mobile/i.test(navigator.userAgent)
     || (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1)
     || navigator.userAgentData?.mobile === true;
   const laptop = !mobile && matchMedia('(hover:hover) and (pointer:fine)').matches;
   const style=document.createElement('style');
   style.textContent=`
   #cover[data-fold]{position:fixed;inset:0;overflow:hidden;display:grid;place-items:center;padding:0;margin:0;background:transparent;z-index:60;transition:opacity .24s 1.27s;visibility:visible;perspective:150vw}
   #cover[data-fold]::before,#cover[data-fold]::after{content:none}
   #cover[data-fold].is-open{opacity:0;pointer-events:none}
   #cover[data-fold].is-gone{display:none}
   #cover .leaf{position:absolute;inset:0 50% 0 0;background:#472713;overflow:hidden;transform-origin:left center;transition:transform 1.22s .21s cubic-bezier(.55,.03,.19,1);box-shadow:0 0 25px #30170f88}
   #cover .leaf.right{left:50%;right:0;transform-origin:right center}
   #cover .leaf img{position:absolute;top:0;left:0;width:200%;height:100%;max-width:none;object-fit:cover;object-position:40% 39%}
   #cover .right img{left:-100%}
   #cover .leaf:after{content:'';position:absolute;inset:0;background:linear-gradient(#26100644,transparent 35%,#32140522 50%,#290d0570),linear-gradient(90deg,transparent 95%,#471b0940);border-right:2px solid #ffefbee6;box-shadow:inset -4px 0 #9d6b31,inset -5px 0 #ffe4ab}
   #cover .right:after{transform:scaleX(-1)}
   #cover .leaf:before{content:'';position:absolute;inset:13px 6px 13px 13px;border:1px solid #ffe4adbf;border-radius:44px 0 0 44px;z-index:2}
   #cover .right:before{inset:13px 13px 13px 6px;border-radius:0 44px 44px 0}
   #cover .sprig{position:absolute;z-index:3;width:min(44vw,28vh,245px);height:auto;left:10px;top:10px;filter:drop-shadow(0 1px 2px #532b17)}
   #cover .sprig.low{top:auto;bottom:10px;transform:scaleY(-1)}
   #cover .right .sprig{left:auto;right:10px;scale:-1 1}
   #cover.is-open .leaf{transform:rotateY(-88deg)}
   #cover.is-open .right{transform:rotateY(88deg)}
   #cover #open.foldSeal{all:unset;position:absolute;left:50%;top:65%;width:min(55vw,30vh,255px);aspect-ratio:220/156;display:grid;place-items:center;cursor:pointer;transform:translate(-50%,-50%);filter:drop-shadow(0 6px 9px #33170677);transition:opacity .32s,transform .42s}
   #cover #open.foldSeal:focus-visible{outline:3px solid ivory;outline-offset:4px;border-radius:44%}
   #cover #open.foldSeal:is(:before,:after){content:none}
   #cover .foldSeal svg{width:100%;height:auto;display:block;overflow:visible}
   #cover.is-open #open.foldSeal{opacity:0;transform:translate(-50%,-50%) scale(1.16)}
   ${laptop ? `@media (orientation:landscape){
 #cover[data-fold]{perspective:140vh}
 #cover .veil{position:absolute;inset:-12%;background:center 42% / cover;filter:blur(35px) brightness(.36) saturate(.82);transition:opacity 1s .23s}
 #cover[data-fold] .leaf{transition:transform .96s .045s cubic-bezier(.32,.12,.18,1);will-change:transform}
 #cover[data-fold].is-open .leaf.left{transform:rotateY(-90deg)}
 #cover[data-fold].is-open .leaf.right{transform:rotateY(90deg)}
 #cover[data-fold].is-open .leaf{box-shadow:none;outline:none}
 #cover[data-fold].is-open .veil{opacity:1}
 #cover[data-fold]{transition:opacity .39s 1.03s}
 #cover[data-fold] #open.foldSeal{transition:opacity .18s,transform .24s}
 #cover .leaf{top:4vh;bottom:4vh;left:calc(50% - 30.66667vh);outline:1px solid #eed191;box-shadow:0 12px 38px #20090355}
 #cover .leaf.right{left:50%;right:calc(50% - 30.66667vh)}
 #cover .sprig{width:19vh}
 #cover #open.foldSeal{top:74%;width:min(29vh,254px)}
 }
 @media (orientation:portrait){#cover .veil{display:none}}` : ''}
   @media(prefers-reduced-motion:reduce){#cover[data-fold],#cover .leaf,#cover #open.foldSeal{transition:none}}
   `;
   const stems=Array.from({length:7},(_,i)=>`<g transform="translate(${23+i*19} ${37-16*Math.sin(i*.45)}) rotate(${-30+i*6})"><path d="M0 0 Q4 -13 17 -10 Q12 1 0 0 M0 0 Q10 0 13 12 Q2 11 0 0" fill="#fbe6b3" fill-opacity=".74"/></g>`).join('');
   const branch=`<path d="M9 65Q42 -4 153 32Q172 37 177 19" fill="none"/>${stems}<circle cx="177" cy="19" r="3"/>`;
   const sprig=`<svg aria-hidden="true" viewBox="0 0 186 186" stroke="#ffedbe" stroke-width="1" fill="#ffe0a0">${branch}<g transform="matrix(0 1 1 0 0 0)">${branch}</g><g transform="translate(27 27)">${Array.from({length:8},(_,i)=>`<ellipse rx="3" ry="8" cy="-9" transform="rotate(${45*i})"/>`).join('')}<circle r="5" fill="#ab7133"/></g></svg>`;
   const halves=['left','right'].map(side=>{
   const panel=document.createElement('div');panel.className='leaf '+side;panel.setAttribute('aria-hidden','true');
   const img=new Image();img.src=photo.currentSrc||photo.src;img.alt='';panel.append(img);
   for(const pos of ['high','low'])panel.insertAdjacentHTML('beforeend',sprig.replace('<svg ', '<svg class="sprig '+pos+'" '));
   return panel});
   const contour='M110 3 C127 17 152 8 166 25 Q178 41 195 42 Q197 65 217 78 Q197 91 195 114 Q178 115 166 131 C152 148 127 139 110 153 C93 139 68 148 54 131 Q42 115 25 114 Q23 91 3 78 Q23 65 25 42 Q42 41 54 25 C68 8 93 17 110 3Z';
   button.className='foldSeal';button.removeAttribute('autofocus');if(document.activeElement===button)button.blur();button.setAttribute('aria-label','Open the invitation. Music will play unless muted.');
   button.innerHTML=`<svg aria-hidden="true" viewBox="0 0 220 156"><defs><radialGradient id="foldPearl"><stop stop-color="#fffef8"/><stop offset=".85" stop-color="#fff5df"/><stop offset="1" stop-color="#ecd1a3"/></radialGradient></defs>
   <path d="${contour}" fill="url(#foldPearl)" stroke="#ffebbb" stroke-width="4"/>
   <path d="${contour}" fill="none" stroke="#906029" stroke-width="1.4"/>
   <path d="${contour}" transform="translate(6.6 4.68) scale(.94)" fill="none" stroke="#bf8c46"/>
   <g text-anchor="middle" fill="#672d20"><text x="110" y="68" font-family="Georgia,serif" font-size="34" font-style="italic">S<tspan font-size="21"> &amp; </tspan>K</text>
   <path d="M64 80H102M118 80H156M106 80l4 -4 4 4 -4 4Z" stroke="#bf8c46" fill="#bf8c46"/>
   <text x="111" y="102" font-family="Georgia,serif" font-size="12" letter-spacing="2">TAP TO OPEN</text>
   <text x="110" y="121" font-family="Georgia,serif" font-size="10" fill="#805335">&#9834; With music</text></g></svg>`;
   document.head.append(style);cover.dataset.fold='yes';
   if (laptop) {
     const veil = document.createElement('div');
     veil.className = 'veil';
     veil.style.backgroundImage = 'url("' + photo.src + '")';
     cover.replaceChildren(veil, ...halves, button);
   } else {
     cover.replaceChildren(...halves, button);
   }
  }

  async function openGuest() {
    $('signin').hidden = true;
    $('home').hidden = true;
    say('Opening the invitation…');
    try {
      const res = await call(`/storage/v1/object/private-site/guest.html?v=${Date.now()}`);
      const html = await res.text();
      document.open();
      prepareCover();
      document.write(html);
      document.close();
    } catch {
      say('The invitation could not open. Check your connection and refresh the page.');
    }
  }

  $('signin').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('email').value.trim().toLowerCase();
    const password = $('password').value;
    if (!email || !password) { say('Enter your email and password.'); return; }
    const btn = $('signinBtn');
    btn.disabled = true;
    btn.textContent = 'Signing in';
    say('');
    try {
      const res = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
      keep(await res.json(), email);
      if (!(await isHost(session.access))) { await signOut('This account is not on the hosts list.'); return; }
      $('password').value = '';
      showHome();
    } catch (err) {
      say(err.status === 400 ? 'That email or password is not right.' : err.status === 429 ? 'Too many tries. Wait a minute and try again.' : err.message === 'Request failed' ? 'Could not sign in. Try again.' : err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign in';
    }
  });
  $('openInvitation').addEventListener('click', e => open('invitation', e.currentTarget));
  $('openDashboard').addEventListener('click', e => open('dashboard', e.currentTarget));
  $('signout').addEventListener('click', () => signOut());

  (async function start() {
    if (params.has('i') || (!session && !params.has('hosts'))) { await openGuest(); return; }
    if (!session) { showSignIn(); return; }
    try {
      const t = await token();
      if (!t || !(await isHost(t))) { await signOut('Please sign in again.'); return; }
      const last = view.get();
      if (last === 'invitation' || last === 'dashboard') { await open(last); return; }
      showHome();
    } catch (err) {
      if (err.status === 401 || err.status === 403) await signOut('Please sign in again.');
      else { showHome(); say(err.message === 'Request failed' ? 'Could not connect. Try again.' : err.message); }
    }
  })();
})();
