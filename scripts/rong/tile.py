import pickle,numpy as np,cv2,json
from scipy.ndimage import gaussian_filter,gaussian_filter1d
st,meta=pickle.load(open('strips.pkl','rb')); d={k:s.astype(np.float32) for k,s,_ in st}; Z=2
def rect(a,top,bot,x0,x1,h,ext0,ext1):
    """nan thang dai: duong top->0, bot->h (px dau ra), keo them ext"""
    xs=np.arange(x0,x1,.25); t=np.interp(xs,*zip(*top)); b=np.interp(xs,*zip(*bot)); t=gaussian_filter1d(t,60,mode='nearest'); b=gaussian_filter1d(b,60,mode='nearest'); sc=(b-t)/h
    L=np.r_[0,np.cumsum(.25/sc[:-1])]; n=int(L[-1]); q=np.interp(np.arange(n),L,np.arange(len(xs))).astype(int); v=np.arange(-ext0,h+ext1)[:,None]
    Y=(t[q]+v*sc[q]).astype(np.float32); X=np.broadcast_to(xs[q],Y.shape).astype(np.float32)
    pm=np.dstack([a[...,:3]*a[...,3:]/255,a[...,3]]); r=cv2.remap(pm,X,Y,cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_CONSTANT); return np.clip(r,0,255)
def tile(r,ov,lo,hi):
    """chon chu ky khop nhat, khau theo duong cat it lech"""
    n=r.shape[1]; best=min(range(lo,min(hi,n-ov)),key=lambda p:float(((r[:,:ov]-r[:,p:p+ov])**2).mean())); P=best
    e=((r[:,:ov]-r[:,P:P+ov])**2).sum(2); e=gaussian_filter(e,2); c=e.copy()
    for i in range(1,len(c)): q=np.pad(c[i-1],1,constant_values=1e12); c[i]+=np.minimum(np.minimum(q[:-2],q[1:-1]),q[2:])
    j=int(c[-1,8:-8].argmin())+8; m=np.zeros(e.shape,np.float32)
    for i in range(len(c)-1,-1,-1):
        m[i,:j]=1
        if i: k=max(j-1,0); j=k+int(c[i-1,k:j+2].argmin())
    m=gaussian_filter(m,(0,2.2))[...,None]; o=r[:,:P].copy(); o[:,:ov]=r[:,P:P+ov]*m+r[:,:ov]*(1-m); return o
H=150; D=d['D'][::-1]; f=2.9
top=[(330+x/f,y/f) for x,y in [(110,158),(180,160),(290,161),(500,153),(700,149),(930,131),(1100,124)]]; bot=[(330+x/f,y/f) for x,y in [(110,352),(300,358),(450,343),(700,316),(900,294),(1000,283)]]
core=rect(D,top,bot,372,668,H,6,0); lum=core[...,:3].sum(2); g=lum[20:].mean(0); g=gaussian_filter1d(g,45,mode='nearest'); core[...,:3]*=(g.mean()/g)[None,:,None]
core[34:,:,3]=255; core=tile(core,90,300,560); P=core.shape[1]
C=d['C'][:,::-1]; n=C.shape[1]; ct=[(n-x/f,y/f) for x,y in [(1000,170),(900,165),(700,165),(500,165),(300,165),(200,165)]]; cb=[(n-x/f,y/f) for x,y in [(1000,330),(900,350),(700,369),(500,371),(300,364),(200,347),(100,322)]]
fin=rect(C,ct,cb,n-745/f,n-150/f,H,0,112)[H-7:]; fin=tile(fin,60,300,420); k=max(1,round(P/fin.shape[1])); fin=cv2.resize(np.tile(fin,(1,k,1)),(P,fin.shape[0]),interpolation=cv2.INTER_AREA)
T=np.zeros((288,P,4),np.float32); T[10+6+H-7:10+6+H-7+fin.shape[0]]=fin
w=np.clip((H+6-np.arange(H+6))/7,0,1)[:,None,None]; a=core*w; s=T[10:10+H+6]; T[10:10+H+6]=a+s*(1-a[...,3:]/255)
T=np.tile(T,(1,3,1)); bl=gaussian_filter(T,(1.6,1.6,0)); T[...,:3]=np.clip(T[...,:3]+.75*(T[...,:3]-bl[...,:3]),0,T[...,3:]); T=T[:,P:2*P]
def save(pm,f): a=np.maximum(pm[...,3:],1); cv2.imwrite(f,np.dstack([np.clip(pm[...,:3]*255/a,0,255),pm[...,3]]).astype(np.uint8))
save(T,'tile.png')
# --- dau, chan, duoi x2
def up(im):
    im=im.astype(np.float32); pm=np.dstack([im[...,:3]*im[...,3:]/255,im[...,3]]); pm=np.clip(cv2.resize(pm,None,fx=Z,fy=Z,interpolation=cv2.INTER_LANCZOS4),0,255); bl=gaussian_filter(pm,(1.6,1.6,0)); a=pm[...,3:]; pm[...,:3]=np.clip(pm[...,:3]+.7*(pm[...,:3]-bl[...,:3]),0,a); return pm
pc=json.load(open('pieces.json')); head=cv2.imread('p_head.png',-1); leg=cv2.imread('p_leg1.png',-1).astype(np.float32); lx,ly=pc['leg1'][:2]
yy,xx=np.mgrid[:leg.shape[0],:leg.shape[1]].astype(np.float32); xx+=lx; yy+=ly
cut=np.clip((xx-372+np.clip((yy-262)*1.2,0,60))/14,0,1); cx,cy=440,238; e=np.hypot((xx-cx)/60,(yy-cy)/46); fe=np.where(yy<262,np.clip((1.02-e)/.35,0,1),1); bl=np.clip((yy-250)/22,0,1); leg[...,3]*=cut*(fe*(1-bl)+bl)
E=d['E'].copy(); E[...,3]*=np.clip(np.arange(E.shape[1])/46,0,1)[None]; al=(E[...,3]>30).astype(np.uint8); nn,l,s9,_=cv2.connectedComponentsWithStats(al); E[...,3]*=cv2.dilate((l==1+np.argmax(s9[1:,4])).astype(np.uint8),np.ones((5,5)))
def vien(im,it,box=None):
    im=im.copy().astype(np.float32); v=im[...,:3].max(2); sat=1-im[...,:3].min(2)/np.maximum(v,1); dk=(v<88)|((sat<.42)&(v<120)); 
    if box: dk[box[1]:box[3],box[0]:box[2]]=False
    out=im[...,3]<60
    for _ in range(it): out|=(cv2.dilate(out.astype(np.uint8),np.ones((3,3)))>0)&dk
    k=gaussian_filter(1-out.astype(np.float32),.7); im[...,3]=np.minimum(im[...,3],255*np.clip(k*1.35-.2,0,1)); return im
hz=np.zeros(head.shape[:2],np.uint8); P2=lambda p:np.array([((x-4)/2,(y-672)/2) for x,y in p],np.int32)
cv2.fillPoly(hz,[P2([(512,938),(545,950),(585,965),(612,990),(618,1035),(600,1048),(578,1032),(560,1018),(530,1012),(506,990)])],1); cv2.fillPoly(hz,[P2([(10,945),(62,948),(98,985),(84,1004),(10,1000)])],1)
head=head.astype(np.float32); head[...,3]*=1-gaussian_filter(hz.astype(np.float32),.8); head=vien(head,26,(190,165,300,290)); leg=vien(leg,10); E=vien(E,30)
A=np.zeros((1000,1110,4),np.float32); at={}
for n_,im,x,y in (('tail',E,4,4),('head',head,4,384),('leg',leg,690,384)): u=up(im); A[y:y+u.shape[0],x:x+u.shape[1]]=u; at[n_]=[x,y,u.shape[1],u.shape[0]]
save(A,'parts.png'); json.dump(dict(P=P/Z,tile=[P,288],axis=(16+H/2)/288,th=288/Z,at=at,parts=[1110,1000],src=dict(head=pc['head'],leg=pc['leg1']),spine=json.load(open('spine.json'))),open('at2.json','w')); print(P,at)
bg=np.array([120,60,20]); v=np.tile(T,(1,5,1))[:,:1500]; v=v[...,:3]+bg*(1-v[...,3:]/255); p=A[...,:3]+bg*(1-A[...,3:]/255); p=cv2.copyMakeBorder(p,0,0,0,390,cv2.BORDER_CONSTANT); cv2.imwrite('v.png',np.vstack([v,p]))
# logo tinh: trong + rong + may, bo nen da
I=cv2.imread('logo.png').astype(np.float32); M=cv2.imread('dragon_mask.png',0); dr=cv2.imread('drum.png',-1)[...,3]; fr=cv2.imread('front.png',-1)[...,3]; cv2.imwrite('full.png',np.dstack([I,np.maximum(np.maximum(dr,fr),gaussian_filter(M.astype(np.float32),.9))]).astype(np.uint8))
