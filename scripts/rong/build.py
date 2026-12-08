import cv2, numpy as np, json
from scipy.interpolate import splprep, splev
from scipy.ndimage import gaussian_filter, map_coordinates
exec(open('seg.py',encoding='utf8').read().split("def spl(")[0].split("# spine")[0])
src=open('seg.py',encoding='utf8').read(); exec("S=dict("+src.split("S=dict(")[1].split("\nP=dict(")[0])
M=cv2.imread('dragon_mask.png',0)
Hf=I.astype(np.float32)
yy,xx=np.mgrid[:H,:W].astype(np.float32); CX,CY,RR=630,627,430
def poly(ps):
    z=np.zeros((H,W),np.uint8)
    for p in ps: cv2.fillPoly(z,[np.array(p,np.int32)],255)
    return z
def soft(m,s=.9): return np.clip(gaussian_filter(m.astype(np.float32),s),0,255)
# ---- pieces
headP=poly([[(495,50),(560,88),(558,100),(575,150),(592,188),(545,200),(540,232),(535,262),(560,300),(600,345),(740,360),(770,395),(812,365),(812,300),(838,280),(838,236),(800,215),(785,200),(770,175),(740,110),(700,60),(640,45)]])
wh=np.zeros((H,W),np.uint8)
def curve(p,n=600):
    p=np.array(p,float); t,_=splprep(p.T,s=0,k=min(3,len(p)-1)); q=np.stack(splev(np.linspace(0,1,4000),t),1)
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(q[:,:2],axis=0).T))]; s=np.linspace(0,d[-1],n or int(d[-1])+1); return np.stack([np.interp(s,d,q[:,i]) for i in range(q.shape[1])],1),d[-1]
for x,y in curve([(776,110),(792,118),(794,135),(782,158),(786,178),(800,192),(822,197),(845,208),(857,230),(850,250),(835,257)])[0]: cv2.circle(wh,(int(x),int(y)),5,255,-1)
head=((headP>0)|(wh>0))&(M>0)
leg1P=poly([[(305,165),(352,180),(372,262),(372,215),(392,250),(430,215),(470,200),(492,235),(480,262),(440,285),(462,325),(520,325),(520,415),(400,415),(395,315),(350,300),(318,250)]])
leg1=(leg1P>0)&(M>0); leg2=(poly([[(890,285),(950,288),(985,325),(982,345),(945,380),(900,350)]])>0)&(M>0); leg3=(poly([[(990,475),(1040,474),(1095,490),(1095,575),(1000,575)]])>0)&(M>0)
rigid=head|leg1|leg2|leg3
# ---- drum fill (polar, mirror across gaps)
front=poly([]); 
g=np.full((H,W),cv2.GC_BGD,np.uint8)
cl=dict(c1=[(140,296),(200,290),(240,255),(255,225),(330,220),(345,250),(345,300),(330,312),(260,305),(180,308)],
 c2=[(475,330),(510,300),(545,295),(580,318),(615,340),(590,345),(530,362),(500,355)],
 c3=[(100,740),(135,708),(200,715),(230,760),(238,800),(170,812),(105,790)],
 c4=[(320,915),(350,900),(355,875),(390,868),(420,890),(460,902),(400,920)],
 c5=[(812,910),(880,890),(890,860),(930,850),(995,880),(990,910),(930,932),(880,915)],
 c6=[(940,632),(1010,625),(1030,600),(1080,600),(1100,635),(1185,655),(1130,672),(1050,672),(1000,645)],
 c7=[(900,805),(985,780),(990,745),(1050,708),(1110,720),(1160,760),(1158,815),(1100,830),(1040,838),(990,820),(930,815)])
hsv=cv2.cvtColor(I,cv2.COLOR_BGR2HSV).astype(int)
front=np.zeros((H,W),np.uint8)
for k,p in cl.items():
    gm=np.full((H,W),cv2.GC_BGD,np.uint8); z=poly([p]); gm[cv2.dilate(z,np.ones((7,7)))>0]=cv2.GC_PR_BGD; gm[z>0]=cv2.GC_PR_FGD
    er=cv2.erode(z,np.ones((13,13))); gm[er>0]=cv2.GC_FGD; gm[(M>0)&(er==0)]=cv2.GC_BGD
    b_,f_=np.zeros((1,65)),np.zeros((1,65)); cv2.grabCut(I,gm,None,b_,f_,5,cv2.GC_INIT_WITH_MASK); c=((gm==1)|(gm==3)).astype(np.uint8)*255
    n,l,st,_=cv2.connectedComponentsWithStats(c); c=(l==1+np.argmax(st[1:,4])).astype(np.uint8)*255; c=cv2.morphologyEx(c,cv2.MORPH_CLOSE,np.ones((5,5)))
    front|=c
# chu: vien do tuoi + long chu vang
T=poly([[(312,405),(985,405),(985,500),(960,612),(860,648),(812,645),(800,612),(520,645),(462,645),(440,612),(312,612)],[(342,668),(850,668),(870,632),(920,632),(945,668),(945,700),(915,838),(800,850),(545,872),(490,872),(480,838),(342,838)]])
red=((hsv[...,0]<6)|(hsv[...,0]>172))&(hsv[...,1]>195)&(hsv[...,2]>135)&(T>0)
t=cv2.morphologyEx(red.astype(np.uint8)*255,cv2.MORPH_CLOSE,np.ones((5,5))); n,l,st,_=cv2.connectedComponentsWithStats(t)
for i in range(1,n):
    if st[i,4]<500: t[l==i]=0
cs,hi=cv2.findContours(t,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); gold=(hsv[...,1]<190)&(hsv[...,2]>135)
for c,hh in zip(cs,hi[0]):
    if hh[3]>=0:
        z=np.zeros((H,W),np.uint8); cv2.drawContours(z,[c],-1,255,-1)
        if gold[z>0].mean()>.6: t[z>0]=255
text=t; front|=text
rad0=np.hypot(xx-CX,yy-CY); disc=np.hypot(xx-CX,yy-CY)<=RR
Hb=poly([[(343,670),(468,670),(468,838),(343,838)]]); front|=Hb
keepT=cv2.dilate(text|Hb,np.ones((5,5)))>0
bad=cv2.dilate((M>0).astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25)))>0
for p in [[(540,60),(620,60),(850,400),(700,400),(560,330),(500,300)],[(300,160),(520,160),(540,420),(400,430),(300,320)]]: bad|=(poly([p])>0)&(rad0>300)&(front==0)
avoid=bad|keepT|(cv2.dilate(front,np.ones((15,15)))>0)
bad&=~keepT
NT=2880; rs=np.arange(0,RR+1); th=np.arange(NT)*2*np.pi/NT
px=CX+rs[:,None]*np.cos(th); py=CY+rs[:,None]*np.sin(th)
pol=np.stack([map_coordinates(Hf[...,c],[py,px],order=1) for c in range(3)],-1); pb_=map_coordinates(bad.astype(np.float32),[py,px],order=0)>.5; av_=map_coordinates(avoid.astype(np.float32),[py,px],order=0)>.5
fill=pol.copy()
low=lambda a,s:gaussian_filter(a,s,mode='wrap')
for i,r in enumerate(rs):
    b=pb_[i]
    if not b.any() or b.all(): continue
    bb=av_[i]; ok=np.where(~bb)[0]
    if len(ok)<40: continue
    e=np.flatnonzero(np.diff(np.r_[b[-1],b].astype(int))==1)
    for s0 in e:
        L=0
        while b[(s0+L)%NT] and L<NT: L+=1
        idx=(s0+np.arange(L))%NT; a=(s0-1-np.arange(L))%NT; z=(s0+L+np.arange(L)[::-1])%NT
        def samp(q):
            bq=bb[q]; v=pol[i][q].copy()
            if bq.any(): v[bq]=pol[i][ok[np.searchsorted(ok,q[bq])%len(ok)]]
            return v
        w=np.clip((np.arange(L)/max(L-1,1)-.42)/.16,0,1)[:,None]; fill[i][idx]=samp(a)*(1-w)+samp(z)*w
ang=np.mod(np.arctan2(yy-CY,xx-CX),2*np.pi)*NT/(2*np.pi); rad=np.hypot(xx-CX,yy-CY)
dr=np.stack([map_coordinates(np.c_[fill[...,c],fill[:,:1,c]],[np.clip(rad,0,RR),ang],order=1) for c in range(3)],-1)
bs=soft(bad*255.,2)[...,None]/255; drum=Hf*(1-bs)+dr*bs
aD=np.clip((RR-2-rad)+.5,0,1)*255
cv2.imwrite('drum.png',np.dstack([drum,aD]).clip(0,255).astype(np.uint8))
cv2.imwrite('front.png',np.dstack([Hf,soft(front,.8)]).clip(0,255).astype(np.uint8))
# ---- strip
HW=92; clean=cv2.inpaint(I,cv2.dilate(wh,np.ones((5,5))),5,cv2.INPAINT_TELEA).astype(np.float32)
secs={}; q={k:curve(v,None) for k,v in S.items()}
D=np.stack([np.min([np.hypot(xx-x,yy-y) for x,y,_ in c[::12]],axis=0) for c,_ in q.values()]); own=D.argmin(0)
strips=[];meta={};off=0
bodymask=(M>0)&~(leg1|leg2|leg3|((headP>0)&(xx<790)))
core=np.zeros((H,W),bool)
for n_,(k,(c,L)) in enumerate(q.items()):
    ps=c[:,:2]; tg=np.gradient(ps,axis=0); tg=gaussian_filter(tg,(6,0)); tg/=np.hypot(*tg.T)[:,None]; nr=np.stack([-tg[:,1],tg[:,0]],1)
    u=np.arange(-HW,HW+1)
    X=ps[:,0]+u[:,None]*nr[:,0]; Y=ps[:,1]+u[:,None]*nr[:,1]
    col=np.stack([map_coordinates(clean[...,j],[Y,X],order=1,mode='nearest') for j in range(3)],-1)
    mk=(bodymask&(own==n_)).astype(np.uint8)*255
    # loi than luon dac (cho bi chan/dau che)
    if k=='D': mk=((bodymask)&((own==n_)|((D[3]<60)&(own==4)))).astype(np.uint8)*255
    a=map_coordinates(soft(mk),[Y,X],order=1)
    lim=np.full(len(c),58.)
    if k=='D': lim[:340]=46; lim[:140]=np.linspace(32,46,140)
    if k=='B': lim[:]=54
    if k=='E': lim[:]=92
    a=a*np.clip(lim[None]+u[:,None]+1,0,1)
    strips.append((k,np.dstack([col,a]),c)); meta[k]=dict(off=off,len=len(c),pts=[[round(float(x),1),round(float(y),1)] for x,y,_ in c[::10]]); off+=len(c)
import pickle; pickle.dump((strips,meta),open('strips.pkl','wb'))
full=np.concatenate([s for _,s,_ in strips],1)
pm=np.dstack([full[...,:3]*full[...,3:]/255,full[...,3]]); o=meta; Bsrc=pm[:,o['B']['off']+95:o['B']['off']+290].copy(); Bsrc=np.concatenate([Bsrc,Bsrc[:,::-1]],1)
def patch(x0,x1,f=26):
    n=x1-x0; w=np.clip(np.minimum(np.arange(n)/f,(n-1-np.arange(n))/f),0,1)[None,:,None]; pm[:,x0:x1]=pm[:,x0:x1]*(1-w)+Bsrc[:,:n]*w
patch(o['A']['off']+85,o['B']['off']+95); patch(o['C']['off']-35,o['C']['off']+45); patch(o['C']['off']+325,o['D']['off']+75); patch(o['E']['off']-50,o['E']['off']+14,20)
# khu duoi: bo vay thua o goc duoi va manh vun cuoi dai
e0=o['E']['off']; U=np.abs(np.arange(-HW,HW+1))[:,None]; X_=np.arange(pm.shape[1])[None]
lim2=np.where((X_>e0-45)&(X_<e0+70),np.interp(X_,[e0-45,e0-5,e0+20,e0+70],[70,50,40,92]),999); pm*=np.clip((lim2-U)/6,0,1)[...,None]
al8=(pm[...,3]>40).astype(np.uint8); n9,l9,st9,_=cv2.connectedComponentsWithStats(al8); big=l9==1+np.argmax(st9[1:,4]); near=cv2.dilate(big.astype(np.uint8),np.ones((5,5)))>0; pm*=near[...,None]
a_=np.maximum(pm[...,3:],1); full=np.dstack([np.clip(pm[...,:3]*255/a_,0,255),pm[...,3]]); cv2.imwrite('strip.png',full.astype(np.uint8)); json.dump(dict(total=full.shape[1],hw=HW,secs={k:dict(off=v['off'],len=v['len'],pts=v['pts']) for k,v in meta.items()}),open('spine.json','w')); bg=np.full(full.shape[:2]+(3,),(120,60,20),np.float32); al=full[...,3:]/255
cv2.imwrite('strip_view.png',(full[...,:3]*al+bg*(1-al)).astype(np.uint8)); print(full.shape,{k:(v['off'],v['len']) for k,v in meta.items()})
def piece(m,name):
    ys,xs=np.where(m); x0,x1,y0,y1=xs.min()-3,xs.max()+4,ys.min()-3,ys.max()+4
    cv2.imwrite(name+'.png',np.dstack([I,soft(m*255)])[y0:y1,x0:x1].clip(0,255).astype(np.uint8)); return [int(x0),int(y0),int(x1-x0),int(y1-y0)]
pc={n:piece(m,'p_'+n) for n,m in dict(head=head,leg1=leg1,leg2=leg2,leg3=leg3).items()}; print(pc); json.dump(pc,open('pieces.json','w'))
v=np.full((H,W,3),(120,60,20),np.float32)
for L in ('drum.png','front.png'):
    z=cv2.imread(L,-1).astype(np.float32); v=v*(1-z[...,3:]/255)+z[...,:3]*z[...,3:]/255
cv2.imwrite('nodragon.png',v.astype(np.uint8))
