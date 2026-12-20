import torch, json
from pathlib import Path
from PIL import Image
import numpy as np
from torch import nn
import torch.nn.functional as F
torch.manual_seed(24)
torch.set_num_threads(2)
root=Path('output/hd')
names=sorted(json.loads(Path('db.json').read_text('utf8'))['o'])
assert names == json.loads(Path('sprite-labels.json').read_text('utf8'))[:-1]
imgs=[np.array(Image.open(root/'faces'/(n+'.png')).resize((56,56),Image.Resampling.BOX)) for n in names]
imgs+=[np.array(Image.open(root/'alt'/(n+'_2.png')).convert('RGBA').resize((56,56),Image.Resampling.BOX)) for n in names]
bank=torch.tensor(np.stack(imgs),device='cuda').permute(0,3,1,2).float()/255
bank[:,:3]*=bank[:,3:]
equipment=[np.array(Image.open(p).convert('RGBA').resize((32,32),Image.Resampling.BOX))
           for p in sorted(Path('output/equipment').glob('*.png'))]
assert len(equipment)==70
gear=torch.tensor(np.stack(equipment),device='cuda').permute(0,3,1,2).float()/255
N=128
y,x=torch.meshgrid(torch.arange(32,device='cuda')-15.5,torch.arange(32,device='cuda')-15.5,indexing='ij')
def r(c=1):return torch.rand(N,c,1,1,device='cuda')
def sample():
    ids=torch.randint(len(imgs),(N,),device='cuda')
    scale=(.73+r()*.58)/30
    u=x*scale*torch.sign(r()-.5)+r()*.52-.26
    v=y*scale+r()*.52-.09
    z=F.grid_sample(bank[ids],torch.cat((u,v),1).permute(0,2,3,1),align_corners=False)
    bg=r()*.76+r(3)*.22
    mix=((22-y.abs())/10).clamp(0,1)
    img=bg+(z[:,:3]-bg*z[:,3:])*mix
    img=torch.where(((y+16).square()+(x-r()*8).square()<r()*40),r()*.4,img)
    img=torch.lerp(img,img.mean(1,keepdim=True),r()*.75)
    img=torch.lerp(img,F.avg_pool2d(img,3,1,1),r()*.75)
    img=img*(.48+r()*.68)+r(3)*.17+torch.randn_like(img)*.021
    reject=r()<.15
    item=gear[torch.randint(len(gear),(N,),device='cuda')]
    negative=torch.where(r()<.5,bg*(1-item[:,3:])+item[:,:3]*item[:,3:],r()*.15+r(3)*.09)
    img=torch.where(reject,negative+torch.randn_like(img)*.04,img)
    return img.clamp(0,1)*2-1,torch.where(reject.flatten(),len(names),ids%len(names))
layers=[]
c=3
for n in (24,40,64):
    for _ in range(2):
        layers.extend([nn.Conv2d(c,n,3,padding=1,bias=False),nn.BatchNorm2d(n),nn.ReLU()])
        c=n
    layers.append(nn.MaxPool2d(2))
net=nn.Sequential(*layers,nn.Flatten(),nn.Linear(1024,160),nn.BatchNorm1d(160),nn.ReLU(),nn.Linear(160,len(names)+1)).cuda()
opt=torch.optim.AdamW(net.parameters())
steps=5000
lr=torch.optim.lr_scheduler.OneCycleLR(opt,.003,total_steps=steps)
for i in range(steps):
    inp,target=sample()
    loss=F.cross_entropy(net(inp),target)
    opt.zero_grad(set_to_none=True)
    loss.backward()
    opt.step()
    lr.step()
    if i%600==0:print(i,loss.item(),torch.cuda.get_device_name())
net.eval()
torch.onnx.export(net.cpu(),torch.zeros(1,3,32,32),str(root/'faces.onnx'),input_names=['rgb'],output_names=['logits'],opset_version=17,dynamic_axes={'rgb':{0:'n'},'logits':{0:'n'}})
(root/'labels.json').write_text(json.dumps(names+[''],ensure_ascii=False),'utf8')
