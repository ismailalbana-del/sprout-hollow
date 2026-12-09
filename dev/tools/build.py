"""Build the standalone web version of Sprout Hollow from the Claude artifact source.
usage: python3 build.py <artifact index.html> <src dir> <out dir> [supabase_url] [anon_key]"""
import sys, os, shutil, json, hashlib
game, src, out = sys.argv[1:4]
url = sys.argv[4] if len(sys.argv) > 4 else ''
key = sys.argv[5] if len(sys.argv) > 5 else ''
h = open(game, encoding='utf-8').read()

def rep(old, new, count=1):
    global h
    assert h.count(old) == count, (old[:60], h.count(old))
    h = h.replace(old, new)

# Web-only wording (the artifact keeps its Claude wording).
rep('Friends can join after you share this game with them on Claude (use the Share button on this page). Up to 6',
    'Friends can join by opening this same website and typing your code. Up to 6')
rep("toast('Friends\\' servers need this game open on claude.ai while signed in.')",
    "toast('Can\\'t reach the game servers right now. Check your internet and try again.')")
rep("'<p class=\"sub\">Servers need you to be signed in to Claude with this game open on claude.ai. Solo play works everywhere.</p>'",
    "'<p class=\"sub\">Connecting to the game servers… Solo play works even without internet.</p>'")
rep("'Accounts only work when the game is open on claude.ai and you are signed in. You can play as a guest.'",
    "'Can\\'t reach the game\\'s save right now. Check your internet, or play as a guest.'")
rep("\"Game accounts work when this game is open on claude.ai and you're signed in. You can still play as a guest on this device.\"",
    "\"Can't reach the game's save right now, so accounts are off. You can still play as a guest on this device.\"")
rep("'You are a guest. Your garden saves to this Claude login only.'", "'You are a guest. Your garden saves in this browser only.'")

head = '''<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#6fcf4f">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Sprout Hollow">
<link rel="icon" type="image/png" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<script src="supabase.js"></script>
<script>window.SPROUT_CFG=%s;</script>
<script src="shim.js"></script>
<script>if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));</script>
''' % json.dumps({'url': url, 'key': key})
rep('</style></head><body>', '</style>\n' + head + '</head><body>')

os.makedirs(out, exist_ok=True)
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(h)
shutil.copy(os.path.join(os.path.dirname(os.path.abspath(game)), 'sprout3d.js'), os.path.join(out, 'sprout3d.js'))
files = ['supabase.js', 'shim.js', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']
for f in files: shutil.copy(os.path.join(src, f), os.path.join(out, f))

manifest = {"name": "Sprout Hollow", "short_name": "Sprout Hollow", "description": "A cozy garden-growing game.",
  "start_url": "./", "scope": "./", "display": "fullscreen", "orientation": "any",
  "background_color": "#6fcf4f", "theme_color": "#6fcf4f",
  "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}
json.dump(manifest, open(os.path.join(out, 'manifest.webmanifest'), 'w'), indent=1)

allf = ['./', 'index.html', 'manifest.webmanifest', 'sprout3d.js'] + files
hh = hashlib.sha1()
for f in allf[1:]: hh.update(open(os.path.join(out, f), 'rb').read())
ver = hh.hexdigest()[:10]
sw = '''// Sprout Hollow offline cache. Network first for the page so updates arrive; cache as fallback.
const C='sprout-%s',FILES=%s;
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 const mine=u.origin===location.origin,font=/fonts\\.(googleapis|gstatic)\\.com$/.test(u.hostname);if(!mine&&!font)return;
 e.respondWith(fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))))});
''' % (ver, json.dumps(allf))
open(os.path.join(out, 'sw.js'), 'w').write(sw)
open(os.path.join(out, '.nojekyll'), 'w').write('')
print('built', out, 'config' if url else 'NO CONFIG', ver)
