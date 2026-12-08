from PIL import Image, ImageDraw
import os,sys,glob
import numpy as np
A=str(__import__('pathlib').Path(__file__).resolve().parents[2])+'/'
R=A+'public/rong/'; N=A+'public/nhan-dien/'; C=A+'public/chan-dung/'
for d in (R,N,C): os.makedirs(d,exist_ok=True)
def s(src,dst,q,size=None,aq=70,box=None):
    i=Image.open(src) if isinstance(src,str) else src
    i=i.convert('RGBA') if i.mode!='RGB' else i
    if box: i=i.crop(box)
    if size: i=i.resize(size,Image.LANCZOS)
    i.save(dst,quality=q,method=6,alpha_quality=aq); print(os.path.basename(dst),i.size,os.path.getsize(dst)//1024)
s('tile.png',R+'than.webp',74); s('parts.png',R+'bo-phan.webp',68,(944,850))
s('drum.png',R+'trong.webp',58,(800,800)); s('front.png',R+'chu.webp',66,(880,880))
s('full.png',N+'logo.webp',62,(1000,1000)); s('full.png',N+'logo-nho.webp',80,(224,224))
for k in ['ngo-quyen','tran-hung-dao','nguyen-trai','quang-trung']:
    s(A+f'docs/phase9/chan-dung/{k}.png',C+k+'.webp',68,(400,500))

h=Image.open('p_head.png').convert('RGBA'); G=A+'gateway/'
from PIL import ImageDraw
def ic(z,r):
    b=Image.new('RGBA',(512,512),(0,0,0,0)); ImageDraw.Draw(b).rounded_rectangle((0,0,511,511),r,fill=(21,16,12,255))
    c=h.crop(h.getbbox()); k=500/max(c.size); c=c.resize((int(c.width*k),int(c.height*k)),Image.LANCZOS); b.alpha_composite(c,((512-c.width)//2,(512-c.height)//2)); return b.resize((z,z),Image.LANCZOS)
ic(96,96).save(A+'src/app/icon.png',optimize=True); ic(180,0).save(A+'src/app/apple-icon.png',optimize=True); ic(96,96).save(G+'icon.png',optimize=True)
s('full.png',G+'logo.webp',74,(720,720))
v=Image.new('RGB',(400,110),(235,235,235)); x=4
for z in (96,48,32,16): t=ic(z,96); v.paste(t,(x,6),t); x+=z+10
v.save('v.png')
