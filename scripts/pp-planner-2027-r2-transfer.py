"""Authorized one-off transfer of exact approved private planner artwork via GitHub Actions.
Never write artwork, signed URLs, or provider credentials to logs or public artifacts.
"""
import hashlib, io, json, os, re, struct, time, urllib.parse, urllib.request, urllib.error, uuid, zipfile
from collections import Counter
import psycopg2
SHA='4851462b4172d552a738fdf2de42bc8b6fa0495dccdefa1bc780d40c3fbd1ea1'
MANIFEST='d21df0b8243a032dca7ff7873ca313167f391282843d1a8b58386c9cb24d3504'
COUNTS={'everyday':30,'wellness':35,'creative':30,'money':32}
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None
opener=urllib.request.build_opener(NoRedirect)
def digest(x):return hashlib.sha256(x).hexdigest()
def safe_artifact(url):
    u=urllib.parse.urlsplit(url);h=u.hostname or ''
    return u.scheme=='https' and u.username is None and u.password is None and u.port in (None,443) and len(url)<=12000 and bool(u.query) and any(h.endswith(s) for s in ('.blob.core.windows.net','.actions.githubusercontent.com','.githubusercontent.com','.github.com'))
def http(url,headers=None,data=None,method='GET',limit=2**20):
    req=urllib.request.Request(url,headers=headers or {},data=data,method=method)
    try:
        with opener.open(req,timeout=30) as r:
            payload=r.read(limit+1)
            if len(payload)>limit:raise ValueError('Response too large')
            return r.status,r.headers,payload
    except urllib.error.HTTPError as e:
        return e.code,e.headers,b''
def verified_connection():
    def connect(uri):
        u=urllib.parse.urlsplit(uri)
        assert u.hostname and u.hostname.replace('-pooler.','.')=='ep-mute-hall-be5h4hlz.c-9.us-east-2.aws.neon.tech' and u.path=='/neondb' and u.username=='pp_worker'
        conn=psycopg2.connect(uri,sslmode='require',connect_timeout=10);conn.autocommit=True
        cur=conn.cursor();cur.execute('select current_user,current_database()');assert cur.fetchone()==('pp_worker','neondb')
        return conn
    try:return connect(os.environ.get('NEON_URL',''))
    except Exception:
        token=os.environ.get('NEON_API_KEY','')
        if not token:raise RuntimeError('Existing production Neon credential unavailable')
        p=urllib.parse.urlencode({'branch_id':'br-bitter-union-be2i11jv','endpoint_id':'ep-mute-hall-be5h4hlz','database_name':'neondb','role_name':'pp_worker','pooled':'false'})
        status,_,raw=http('https://console.neon.tech/api/v2/projects/polished-heart-23570698/connection_uri?'+p,{'Authorization':'Bearer '+token},limit=65536)
        if status!=200:raise RuntimeError('Existing production Neon role unavailable')
        return connect(json.loads(raw)['uri'])
def validate(data):
    assert len(data)==5352234 and digest(data)==SHA
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert z.testzip() is None
        raw=z.read('manifest.json');assert digest(raw)==MANIFEST
        entries=json.loads(raw);assert len(entries)==127 and Counter(x['edition'] for x in entries)==COUNTS
        assets={};paths={'manifest.json'}
        for x in entries:
            e=x['edition'];i=x['id'];assert type(i) is int and 1<=i<=COUNTS[e] and x['file']==f'{e}-{i:02}.png'
            path=f"{e}/{x['file']}";assert path not in paths;paths.add(path)
            png=z.read(path);assert 33<=len(png)<=1024*1024 and png[:8]==b'\x89PNG\r\n\x1a\n' and png[12:16]==b'IHDR'
            assert struct.unpack('>II',png[16:24])==(x['width'],x['height']) and png[25]==6 and digest(png)==x['sha256']
            slug=f'planner-2027-{e}-{i:02}';key='originals/catalog/'+slug+'.png';assets[key]=(x,png)
        assert len(assets)==127 and len({x['sha256'] for x,p in assets.values()})==127 and sorted(z.namelist())==sorted(paths)
    return assets
def receive():
    conn=verified_connection()
    try:
        cur=conn.cursor();nonce=str(uuid.uuid4())
        cur.execute('select public.pp_planner_2027_request_artifact(%s::uuid)',(nonce,))
        if cur.fetchone()[0] is not True:raise RuntimeError('Another handoff is already active')
        print('Requested one approved artifact using the verified production worker role.',flush=True)
        deadline=time.monotonic()+480
        while time.monotonic()<deadline:
            cur.execute('select public.pp_planner_2027_take_artifact(%s::uuid)',(nonce,))
            url=cur.fetchone()[0]
            if url:
                if not safe_artifact(url):raise RuntimeError('Unapproved artifact redirect')
                status,_,outer=http(url,limit=6000000)
                if status==200:
                    with zipfile.ZipFile(io.BytesIO(outer)) as archive:
                        names=archive.namelist();assert names==['pop-peel-2027-127-png-recortes-limpios.zip']
                        info=archive.getinfo(names[0]);assert info.file_size==5352234
                        data=archive.read(names[0])
                    assets=validate(data)
                    cur.execute('select public.pp_planner_2027_ack_artifact(%s::uuid,%s)',(nonce,SHA));assert cur.fetchone()[0] is True
                    print('All 127 PNGs recovered unchanged; temporary download link cleared.',flush=True)
                    return assets
                if status not in (401,403,404,410):raise RuntimeError('Artifact HTTP '+str(status))
            time.sleep(3)
        raise RuntimeError('Scoped artifact handoff expired')
    finally:conn.close()
def upload(assets):
    token=os.environ.get('CF_TOKEN','');account=os.environ.get('CF_ACCOUNT','')
    assert token and re.fullmatch('[a-f0-9]{32}',account)
    root=f'https://api.cloudflare.com/client/v4/accounts/{account}/r2/buckets/pop-peel-assets/objects'
    auth={'Authorization':'Bearer '+token}
    status,_,raw=http(root+'?per_page=200&prefix=originals%2Fcatalog%2Fplanner-2027-',auth)
    if status!=200:raise RuntimeError('Existing R2 read denied: HTTP '+str(status))
    d=json.loads(raw)
    if d.get('success') is not True or d.get('result_info',{}).get('is_truncated') is True:raise RuntimeError('Unverified or truncated namespace')
    existing={x['key']:x for x in d['result']}
    if any(k not in assets for k in existing):raise RuntimeError('Unrecognized existing planner namespace; no writes')
    def read(key,expected):
        status,h,body=http(root+'/'+key,auth)
        if status==404:return False
        if status!=200:raise RuntimeError('Object read HTTP '+str(status))
        if body!=expected:raise RuntimeError('Existing object differs; no overwrite')
        return True
    for key,(_,png) in assets.items():
        found=read(key,png)
        if found!=(key in existing):raise RuntimeError('Namespace changed during preflight')
    print('All 127 reserved keys preflighted. Existing identical files will be reused.',flush=True)
    uploaded=0;reused=0
    for key,(entry,png) in assets.items():
        if read(key,png):reused+=1
        else:
            headers={**auth,'Content-Type':'image/png','Content-Length':str(len(png)),'If-None-Match':'*'}
            status,_,raw=http(root+'/'+key,headers,png,'PUT',limit=262144)
            if status==412:
                if not read(key,png):raise RuntimeError('Conditional write conflict')
                reused+=1
            elif status in (200,201):
                if json.loads(raw).get('success') is not True:raise RuntimeError('R2 rejected write')
                uploaded+=1
            else:raise RuntimeError('R2 write denied or failed: HTTP '+str(status))
        if not read(key,png):raise RuntimeError('R2 readback missing')
        print('VERIFIED '+key.removeprefix('originals/catalog/')+' '+entry['sha256']+' '+str(len(png)),flush=True)
    status,_,raw=http(root+'?per_page=200&prefix=originals%2Fcatalog%2Fplanner-2027-',auth)
    if status!=200:raise RuntimeError('Final inventory unavailable')
    d=json.loads(raw);assert d.get('success') is True and not d.get('result_info',{}).get('is_truncated')
    bykey={x['key']:x for x in d['result']};assert set(bykey)==set(assets)
    for k,(entry,png) in assets.items():
        m=bykey[k];assert m['size']==len(png) and m.get('http_metadata',{}).get('contentType')=='image/png'
    print(f'R2 VERIFIED 127/127 | uploaded {uploaded} | reused {reused} | original bytes and image/png metadata confirmed.',flush=True)
if __name__=='__main__':
    try:upload(receive())
    except Exception as e:
        # Never print exceptions containing a URL, connection string, provider response or authorization header.
        reason=str(e) if isinstance(e,RuntimeError) else type(e).__name__
        print('Transfer stopped safely: '+reason,flush=True);raise SystemExit(1)
