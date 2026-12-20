"""Synthetic sprite-only pilot. Run from project root after derive.mjs."""
from pathlib import Path
import json
import time
import sys
import numpy as np
from PIL import Image
import torch
from torch import nn
import torch.nn.functional as F

refine = '--refine' in sys.argv
out = Path('output/trial') / ('v5' if refine else 'v4')
out.mkdir(exist_ok=True,parents=True)
torch.manual_seed(42)
torch.set_num_threads(2)
device = 'cuda'
print(torch.cuda.get_device_name(), torch.__version__, flush=True)
rows = json.loads(Path('output/models/index.json').read_text('utf8'))
names = sorted({r[0] for r in rows})
names.append('非干员')
poses = []
for name, skin, url in rows:
    file = ('back_' if '/back/' in url else '') + url.split('/')[-1] + '.png'
    with Image.open(Path('output/pose') / file) as im:
        poses.append(np.array(im.convert('RGBA').resize((88,96), Image.Resampling.BOX)))
bank = torch.tensor(np.stack(poses), device=device).permute(0,3,1,2).float()/255
bank[:,:3] *= bank[:,3:]
labels = torch.tensor([names.index(r[0]) for r in rows], device=device)
y, x = torch.meshgrid(torch.arange(34,device=device)+.5,torch.arange(30,device=device)+.5,indexing='ij')
batch = 128
# Use unrelated gameplay frames for textured backgrounds, never evaluation crops.
rng = np.random.default_rng(42)
tiles = []
frames = sorted(Path('output').glob('BV1VC*.png'))[:40]
# Keep BV1Vh and BV1hS entirely out of training.
for prefix in ['BV1ytUJzvEQj','BV1YDUJzSEtx']:
    frames.extend(sorted((out.parent/'maps').glob(prefix+'-*.png')))
for file in frames:
    with Image.open(file) as im:
        frame = np.asarray(im.convert('RGB').resize((400,225)))
    for _ in range(80):
        i,j = rng.integers([35,55],[133,320])
        tiles.append(frame[i:i+34,j:j+30])
if tiles:
    tiles = torch.tensor(np.stack(tiles),device=device).permute(0,3,1,2).float()/255
print('backgrounds',len(tiles))

def rand(ch=1, size=1):
    return torch.rand(batch,ch,size,size,device=device)

def sprite(index, dx, dy):
    scale = .85 + rand()*.32
    u = (x-15-dx)*torch.sign(rand()-.5)*5/88/scale
    v = ((y-29-dy)*5/scale+73)/96
    grid = torch.cat([u,v],1).permute(0,2,3,1)
    return F.grid_sample(bank[index],grid,align_corners=False)

def generate():
    idx = torch.randint(len(rows),(batch,),device=device)
    fg = sprite(idx, rand()*3-1.5, rand()*4-2)
    base = .18 + rand(3)*.66
    sand = torch.tensor([.84,.68,.48],device=device).view(1,3,1,1)
    base = torch.where(rand()<.45, sand + rand()*.22-.11, base)
    bg = base + F.interpolate(rand(3,5)-.5,(34,30),mode='bilinear')*.25
    if len(tiles):
        bg = torch.where(rand()<.88,tiles[torch.randint(len(tiles),(batch,),device=device)],bg)
    img = fg[:,:3] + bg*(1-fg[:,3:])
    other = sprite(torch.randint(len(rows),(batch,),device=device),rand()*16-8,rand()*10+11)
    img = torch.where(rand()<.35,other[:,:3]+img*(1-other[:,3:]),img)
    # Synthetic devices with a low profile, varied housings and indicator colours.
    # Include plain terrain and neighbours behind the device as hard negatives.
    dx = x-15 + rand()*4-2
    dy = y-28 + rand()*4-2
    h = rand()*7+6
    w = rand()*3+2.5
    shape = (dx.abs()<w) & (dy<0) & (dy>-h)
    housing = torch.where(dx.abs()<w*.58,rand(3)*.3,rand(3)*.65+.26)
    lamp = dx.square()+(dy+h).square() < 2+rand()*5
    device_bg = torch.where(rand()<.45,torch.roll(fg, -17, 2),torch.zeros_like(fg))
    floor = device_bg[:,:3]+bg*(1-device_bg[:,3:])
    # Vary silhouette beyond recolouring: rounded casing, side panels and antenna.
    rounded = (dx/w).square()+((dy+h/2)/(h*.58)).square()<1
    shape = torch.where(rand()<.25,rounded,shape)
    antenna = ((dx-w*.65).abs()<.65) & (dy>-h-4) & (dy<-h) & (rand()<.3)
    tower = torch.where(lamp,rand(3),torch.where(shape|antenna,housing,floor))
    negative = rand()<.11
    # Avoid teaching the model to reject an operator just because it is obscured.
    img = torch.where(negative,tower,img)
    bar = ((y-rand()*24).abs()<1.4) & ((x-15).abs()<8) & (rand()<.14)
    img = torch.where(bar,rand(),img)
    # Neighbouring rank plates and compressed video.
    # A lower neighbour can cover the torso while a health bar crosses the head.
    health = ((y-8-rand()*10).abs()<1.7) & ((x-15).abs()<9) & (rand()<.19)
    img = torch.where(health,torch.where(rand()<.5,.06,.92),img)
    edge = (x<rand()*6) & (y<rand()*9)
    img = torch.where(edge,rand()*.24,img)
    if refine:
        # Dark HUD across the back row and badges over the middle of the crop.
        hud = (y < rand()*16+4) & (rand()<.28)
        img = torch.where(hud,img*(.43+rand()*.38),img)
        plate = ((x-15).abs()>rand()*4+6) & ((y-17).abs()<4) & (rand()<.37)
        img = torch.where(plate,rand()*.18,img)
        # Simulate video aliasing and sub-pixel shifts.
        low = F.interpolate(F.interpolate(img,(24,21),mode='bilinear'),(34,30),mode='bilinear')
        img = torch.where(rand()<.24,low,img)
    blur = rand()*.72
    img = img*(1-blur)+F.avg_pool2d(img,3,1,1)*blur
    img = img*(.76+rand()*.44) + rand(3)*.08-.04 + torch.randn_like(img)*.032
    return img.clamp(0,1)*2-1, torch.where(negative.flatten(),len(names)-1,labels[idx])

layers = []
channels = 3
for width in (32,64,96):
    for _ in range(2):
        layers.extend([nn.Conv2d(channels,width,3,padding=1,bias=False),nn.BatchNorm2d(width),nn.ReLU()])
        channels = width
    layers.append(nn.MaxPool2d(2))
model = nn.Sequential(*layers,nn.Flatten(),nn.Linear(96*4*3,256),nn.BatchNorm1d(256),
                      nn.ReLU(),nn.Linear(256,len(names))).to(device)
steps = 2400 if refine else 3600
if refine:
    model.load_state_dict(torch.load(out.parent/'v4'/'pilot.pt',weights_only=True))
    assert json.loads((out.parent/'v4'/'names.json').read_text('utf8')) == names
opt = torch.optim.AdamW(model.parameters(),lr=.003)
schedule = torch.optim.lr_scheduler.OneCycleLR(opt,.0009 if refine else .003,total_steps=steps,pct_start=.12)
start = time.monotonic()
if '--export-only' in sys.argv:
    model.load_state_dict(torch.load(out/'pilot.pt',weights_only=True))
    steps=0
for step in range(1,steps+1):
    inputs,target = generate()
    opt.zero_grad(set_to_none=True)
    logits = model(inputs)
    loss = F.cross_entropy(logits,target)
    loss.backward()
    opt.step()
    schedule.step()
    if step%200==0 or step==1:
        print(step, 'loss',round(loss.item(),3),'seconds',round(time.monotonic()-start,1),
              'peak MiB reserved',torch.cuda.max_memory_reserved()//2**20,flush=True)
        torch.save(model.state_dict(),out/'pilot.pt')

if refine:
    # Average the fine-tuned checkpoint with its starting weights to preserve
    # the original detector response on devices. Export only one network.
    initial=torch.load(out.parent/'v4'/'pilot.pt',weights_only=True)
    with torch.no_grad():
        for key,weight in model.state_dict().items():
            if weight.is_floating_point():
                weight.lerp_(initial[key],.5)
    torch.save(model.state_dict(),out/'averaged.pt')
model.eval()
with torch.no_grad():
    hits = 0
    for _ in range(20):
        inputs,target = generate()
        hits += (model(inputs).argmax(1)==target).sum().item()
    print('fresh synthetic, shared poses',hits,20*batch)
    for file in ['spot','12256bb7','51498abd','trial/new']:
        path = Path('output')/(file+'.json')
        if not path.exists(): continue
        spots = json.loads(path.read_text('utf8'))
        real = torch.tensor([s['sample'] for s in spots],device=device).view(-1,34,30,4)
        scores = model(real[:,:,:,:3].permute(0,3,1,2).float()/127.5-1).softmax(1)
        predictions = [[(names[i],round(float(row[i]),4)) for i in row.topk(3).indices.tolist()] for row in scores.cpu()]
        (out/(Path(file).name+'.json')).write_text(json.dumps(predictions,ensure_ascii=False),'utf8')
        if file=='spot' and Path('visual.json').exists():
            truth = json.loads(Path('visual.json').read_text('utf8'))
            assert len(predictions)==len(truth)
            print('real top1/top3', [sum(t['name'] in dict(p[:k]) for t,p in zip(truth,predictions)) for k in (1,3)],len(truth))
(out/'names.json').write_text(json.dumps(names,ensure_ascii=False),'utf8')
torch.onnx.export(model.cpu(),torch.zeros(1,3,34,30),str(out/'pilot.onnx'),opset_version=17,
                  input_names=['rgb'],output_names=['logits'],dynamic_axes={'rgb':{0:'n'},'logits':{0:'n'}})
