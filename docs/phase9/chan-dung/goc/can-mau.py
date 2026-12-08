import numpy as np, cv2, sys
BG=np.array([0x0c,0x10,0x15],np.float32)
lab=lambda a:cv2.cvtColor(a.astype(np.float32)/255,cv2.COLOR_BGR2LAB)
bgr=lambda l:np.clip(cv2.cvtColor(l.astype(np.float32),cv2.COLOR_LAB2BGR)*255,0,255)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
blur=lambda m,s:cv2.GaussianBlur(m.astype(np.float32),(0,0),s)
def sel(L,hue,w,cmin=12):
    h=np.degrees(np.arctan2(L[...,2],L[...,1])); d=np.abs((h-hue+180)%360-180)
    return (1-ss(w*.7,w,d))*ss(cmin*.6,cmin,np.hypot(L[...,1],L[...,2]))
Y,X=np.mgrid[:640,:512]
def box(x0,y0,x1,y1,s=3): return blur((X>=x0)&(X<x1)&(Y>=y0)&(Y<y1),s)
SRC=dict(zip(['ngo-quyen','tran-hung-dao','nguyen-trai','quang-trung'],['D_ngo','C_tran','B_nguyen',sys.argv[1] if len(sys.argv)>1 else 'D_quang']))
res=[]
for k,f in SRC.items():
    a=cv2.imread(f'out/{f}.png').astype(np.float32)
    if k=='quang-trung': a=cv2.warpAffine(a,np.float32([[.95,0,-2],[0,.95,-4]])@np.float32([[1,0,0],[0,1,0],[0,0,1]]),(512,640),flags=cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE) if 0 else a
    if k=='ngo-quyen': # xoa dom cam
        m=np.zeros((640,512),np.uint8); cv2.ellipse(m,(219,262),(7,9),0,0,360,255,-1); cv2.ellipse(m,(218,240),(9,5),0,0,360,0,-1)
        a=cv2.inpaint(a.astype(np.uint8),m,5,cv2.INPAINT_TELEA).astype(np.float32)
    L=lab(a); face=box(170,90,350,350,4)
    skin=sel(L,88 if k!='nguyen-trai' else 78,26,18)*ss(38,52,L[...,0])*face
    if k=='nguyen-trai':
        cheek=box(225,145,325,230,9); L[...,1]-=cheek*np.clip(L[...,1]-5,0,40)*.95; w=ss(82,96,L[...,0])*(1-ss(8,16,np.hypot(L[...,1],L[...,2]))); L[...,0]-=9*w; L[...,2]+=7*w
    ref=np.average(L.reshape(-1,3),axis=0,weights=skin.ravel()+1e-6); tgt=np.array([68,7,42],np.float32)
    amt=np.array([.75,.8,.8],np.float32)
    L+=skin[...,None]*(tgt-ref)*amt
    if k=='tran-hung-dao':
        m=sel(L,295,35,9); L[...,1]-=m*np.clip(L[...,1]-1,0,40)*.85; L[...,2]*=1-.35*m
    if k=='quang-trung':
        m=sel(L,25,30,14)*(1-skin); L[...,2]+=13*m; L[...,1]+=3*m
    if k=='ngo-quyen':
        m=sel(L,62,24,24)*(1-skin); L[...,1:]*=1-.22*m[...,None]
    a=bgr(L)
    # nen: diem toi, it mau -> dung mau nen web; phan sang giu nguyen
    g=blur(a.max(2),.6); t=ss(30,78,g) if k!='nguyen-trai' else ss(22,60,g)
    top=1-ss(250,330,Y) # nua tren nen loe sang hon
    fig=cv2.fillPoly(np.zeros((640,512),np.uint8),[np.array(P,np.int32)],255) if (P:=[(512,640),(505,480),(455,335),(380,275),(425,200),(340,130),(350,50),(300,12),(240,20),(190,90),(180,170),(195,300),(140,330),(95,480),(50,560),(8,640)]) else 0
    inn=blur(fig>0,6)*ss(95,135,Y)
    gr=1-ss(0,90,Y); t=t*(1-gr)+gr*ss(80,125,g) if k!='nguyen-trai' else t
    n,lb,st,_=cv2.connectedComponentsWithStats((t>.08).astype(np.uint8)); keep=lb==1+np.argmax(st[1:,4])
    t=t*blur(cv2.dilate(keep.astype(np.uint8),np.ones((3,3))),.6)
    t=t*(1-inn)+inn*ss(8,30,g)
    a=BG*(1-t[...,None])+np.maximum(a,BG)*t[...,None]
    res.append(a); cv2.imwrite(f'out/F_{k}.png',a.round().astype(np.uint8)); print(k,ref.round(1))
cv2.imwrite('v.png',cv2.resize(np.hstack(res),None,fx=.9,fy=.9,interpolation=cv2.INTER_AREA).round().astype(np.uint8))
