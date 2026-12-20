"""Fully convolutional operator locator, 640x360 input. Run after trial.ps1."""
import json
from pathlib import Path
import numpy as np
from PIL import Image
import torch
from torch import nn
import torch.nn.functional as F

torch.manual_seed(17)
torch.set_num_threads(2)
root=Path('output/trial')
out=root/'locator2'
out.mkdir(parents=True,exist_ok=True)
print(torch.cuda.get_device_name(), flush=True)
# Visible friendly operators only. Coordinates mark the rank plate centre.
# Each rectangle excludes stream overlays, chat and shop. Only these pixels enter training.
train=[
 ('BV1VCkYz3EEu-2100', (125,62,620,252), [(323,82),(252,103),(289,110),(324,110),(359,110),(215,141),(288,141),(325,141),(286,203),(448,203)]),
 ('BV1VCkYz3EEu-4000',(125,62,620,252),[(225,82),(258,74),(187,110),(222,110),(257,110),(182,141),(219,141),(255,141)]+[(x,203) for x in (129,169,209,331,371,412,452)]),
 ('BV1VCkYz3EEu-5500',(125,62,620,252),[(391,82),(289,110),(324,110),(394,110),(288,141),(325,141),(361,141),(398,141),(367,203),(407,203),(448,203)]),
 ('BV1VCkYz3EEu-6200',(125,62,620,252),[(323,82),(391,82),(289,110),(324,110),(394,110),(288,141),(325,141),(361,141)]+[(x,203) for x in (125,165,205,246,286,326,367,407,448)]),
 ('BV1VCkYz3EEup2-5710',(155,62,620,252),[(221,82),(255,82),(290,82),(218,110),(252,103),(288,110),(215,141),(251,141),(288,141)]+[(x,203) for x in (165,246,286,326,367,407,448)]),
 ('trial/detect/BV1VhUnzpEi6-12200',(100,60,600,250),[(307,55),(341,55),(274,82),(308,82),(273,110),(309,110),(343,110),(381,141)]+[(x,203) for x in (188,228,268,349,431,470)]),
 ('trial/detect/BV1VhUnzpEi6-15090',(122,62,600,250),[(307,55),(342,55),(375,55),(307,82),(341,82),(375,82),(306,110),(376,110)]+[(x,203) for x in (145,226,266,347,388,428)]),
]
def frame(key):
    with Image.open(Path('output')/(key+'.png')) as im:
        assert im.size==(640,360)
        return np.array(im.convert('RGB'))
def tensor(im):
    return torch.tensor(im,device='cuda').permute(0,3,1,2).float()/127.5-1
train.append(('BV1VCkYz3EEu-3300',(222,75,635,317),[(306,102),(347,110),(306,146),(348,146),(262,184),(306,184),(351,184),(395,184)]+[(x,266) for x in (257,306,357,406,456,506)]))
images=[]
for key,(l,t,r,b),points in train:
    im=frame(key)
    target=np.zeros((360,640),np.float32)
    yy,xx=np.mgrid[:360,:640]
    for x,y in points:
        target=np.maximum(target,np.exp(-((xx-x-16)**2+(yy-y-26)**2)/25))
    pack=torch.cat([tensor(im[None])[0],torch.tensor(target,device='cuda',dtype=torch.float32)[None]])
    # Resize the 1.25x zoomed frame back to game scale.
    crop=pack[:,t:b,l:r]
    if key.endswith('-3300'):
        crop=F.interpolate(crop[None],scale_factor=.82,mode='bilinear')[0]
    images.append(crop)

# Pack disjoint training regions as separate tiles, never sample across seams.
w=410
h=min(p.shape[1] for p in images)
data=torch.stack([F.pad(p[:,:h,:w],(0,max(0,w-p.shape[2]))) for p in images])
# Generate crowded boards with real rank plates and independently sampled outfits.
rng=np.random.default_rng(17)
patches=[]
for key,_,points in train[:5]:
    src=frame(key)
    patches.extend(src[y-7:y+7,x-7:x+7] for x,y in points if y==203)
sprites=[]
for path in sorted(Path('output/pose').glob('*.png')):
    with Image.open(path) as im:
        sprites.append(im.convert('RGBA').resize((56,61),Image.Resampling.LANCZOS))
background=Image.fromarray(frame('BV1VCkYz3EEu-1500')[125:285,150:410])
synth=[]
for _ in range(140):
    scene=background.resize((192,160))
    target=np.zeros((160,192),np.float32)
    yy,xx=np.mgrid[:160,:192]
    for y in (15,44,73,102):
        for x in (10,46,82,118,154):
            if rng.random()<.42: continue
            x+=rng.integers(-2,3)
            sprite=sprites[rng.integers(len(sprites))]
            scene.paste(sprite,(x-13,y-9),sprite)
            scene.paste(Image.fromarray(patches[rng.integers(len(patches))]),(x-7,y-7))
            target=np.maximum(target,np.exp(-((xx-x-16)**2+(yy-y-26)**2)/25))
    synth.append(np.dstack([np.array(scene)/127.5-1,target]))
synthetic=torch.tensor(np.stack(synth),device='cuda',dtype=torch.float32).permute(0,3,1,2)

batch=32
yy,xx=torch.meshgrid(torch.arange(96,device='cuda'),torch.arange(96,device='cuda'),indexing='ij')
def rand():
    return torch.rand(batch,1,1,device='cuda')
def sample():
    scale=.85+.32*rand()
    u=xx*scale+rand()*(w-96*scale)
    v=yy*scale+rand()*(h-96*scale)
    grid=torch.stack([2*u/(w-1)-1,2*v/(h-1)-1],-1)
    z=F.grid_sample(data[torch.randint(len(train),(batch,),device='cuda')],grid,align_corners=True)
    aug=F.grid_sample(synthetic[torch.randint(len(synth),(8,),device='cuda')],grid[:8],align_corners=True)
    z[:8]=aug
    x=z[:,:3]
    a=rand()[:,None]*.65
    x=x*(1-a)+F.avg_pool2d(x,3,1,1)*a
    x=x*(.65+.7*rand()[:,None])+torch.randn(batch,3,1,1,device='cuda')*.13+torch.randn_like(x)*.06
    # Random horizontal health bars and local cutout.
    mask=((xx-rand()*96).abs()<13)&((yy-rand()*96).abs()<3)
    x=torch.where(mask[:,None],rand()[:,None]*2-1,x)
    return x,z[:,3:,::2,::2]

layers=[]
c=3
for width,stride,dilation in [(16,2,1),(24,1,1),(32,1,1),(32,1,2),(48,1,3),(48,1,4),(48,1,3),(32,1,2),(24,1,1)]:
    layers.extend([nn.Conv2d(c,width,3,stride,padding=dilation,dilation=dilation,bias=False),nn.BatchNorm2d(width),nn.ReLU()])
    c=width
model=nn.Sequential(*layers,nn.Conv2d(c,1,1),nn.Sigmoid()).cuda()
opt=torch.optim.AdamW(model.parameters(),lr=.002)
steps=2100
sched=torch.optim.lr_scheduler.OneCycleLR(opt,.002,total_steps=steps,pct_start=.12)
for i in range(steps):
    x,t=sample()
    y=model(x)
    loss=((y-t).square()*(1+15*t))[:,:,6:-6,6:-6].mean()
    opt.zero_grad(set_to_none=True)
    loss.backward()
    opt.step()
    sched.step()
    if (i+1)%300==0:
        print(i+1,loss.item(),torch.cuda.max_memory_reserved()//2**20,flush=True)
        torch.save(model.state_dict(),out/'locator.pt')
model.eval()
torch.onnx.export(model.cpu(),torch.zeros(1,3,360,640),str(out/'locator.onnx'),opset_version=17,
                  input_names=['rgb'],output_names=['centres'])
