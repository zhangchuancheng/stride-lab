"""Train from random weights with PPO. Run from the project root after compile.py."""
import argparse,ctypes as C, json, math, os, shutil, time
from pathlib import Path
import numpy as np
import torch
from torch import nn
import mujoco
from robot import ROOT

OBS=50
ACT=12
class Arena:
    def __init__(self,n,threads,seed,recover):
        self.paths=[os.add_dll_directory(str(Path(mujoco.__file__).parent)),os.add_dll_directory(str(Path(shutil.which('g++')).parent))]
        lib=C.CDLL(str(ROOT/'lab'/('recover.dll' if recover else 'world.dll')))
        fp=C.c_void_p
        lib.setup.argtypes=[C.c_char_p,C.c_int,C.c_int,C.c_int,fp]
        lib.setup.restype=C.c_int
        lib.advance.argtypes=[fp,fp,fp,fp,fp,fp,C.c_double]
        lib.advance.restype=lib.finish.restype=None
        self.lib=lib
        self.obs=torch.empty(n,OBS)
        self.stats=torch.empty(n,5)
        code=lib.setup(b'src/bud.xml',n,threads,seed,self.obs.data_ptr())
        if code:raise RuntimeError(code)
    def step(self,action,reward,done,timeout,level):
        self.lib.advance(action.data_ptr(),self.obs.data_ptr(),reward.data_ptr(),done.data_ptr(),timeout.data_ptr(),self.stats.data_ptr(),level)
    def close(self):
        self.lib.finish()
def network(out):
    seq=nn.Sequential(nn.Linear(OBS,128),nn.ELU(),nn.Linear(128,96),nn.ELU(),nn.Linear(96,64),nn.ELU(),nn.Linear(64,out))
    for i in range(0,7,2):
        nn.init.orthogonal_(seq[i].weight,math.sqrt(2) if i<6 else .5 if out==ACT else 1.)
        nn.init.zeros_(seq[i].bias)
    return seq
def save_actor(actor,path):
    np.concatenate([p.detach().numpy().reshape(-1) for p in actor.parameters()]).astype('<f4').tofile(path)

def main(args):
    os.chdir(ROOT)
    torch.manual_seed(args.seed);torch.set_num_threads(args.learners)
    torch.set_num_interop_threads(1)
    log=ROOT/'records'/args.run
    log.mkdir(exist_ok=True,parents=True)
    t0=time.perf_counter()
    n,T=args.n,args.steps
    arena=Arena(n,args.workers,args.seed,args.recover)
    actor,critic=network(ACT),network(1)
    lr=.0009
    opt=torch.optim.Adam([*actor.parameters(),*critic.parameters()],lr=lr,eps=1e-5,foreach=True)
    begin=0
    if args.resume:
        chk=torch.load(args.resume,map_location='cpu',weights_only=True)
        actor.load_state_dict(chk['actor']);critic.load_state_dict(chk['critic'])
        opt.load_state_dict(chk['opt']);begin=chk['iteration'];lr=chk['lr']
    (log/'config.json').write_text(json.dumps(vars(args),indent=2))
    save_actor(actor,log/f'policy-{begin:04d}.bin')
    X=torch.empty(T,n,OBS);A=torch.empty(T,n,ACT);U=torch.empty_like(A)
    R=torch.empty(T,n);D=torch.empty_like(R);B=torch.empty_like(R);V=torch.empty_like(R)
    metrics=torch.empty(T,n,5)
    Z=torch.empty_like(R)
    adv=torch.empty_like(R)
    count=0
    sums=np.zeros(8)
    print('Ready',torch.__version__,mujoco.__version__,n,T,flush=True)
    tick=time.perf_counter()
    logpath=log/'training.jsonl'
    with logpath.open('w',encoding='utf-8') as fout:
        for j in range(begin+1,args.iterations+1):
            progress=j/args.iterations
            level=min(1,max(0,(j-45)/660))
            std=.52-.33*min(1,max(0,(progress-.07)/.86))
            if args.recover:
                std=.5-.32*min(1,max(0,(progress-.10)/.82))
                level=min(1,max(0,(j-40)/390))
            if args.resume: std=min(std,.27)
            # All twelve target offsets are sampled, including in the very first rollout.
            with torch.no_grad():
                for t in range(T):
                    X[t].copy_(arena.obs)
                    U[t]=actor(X[t]);V[t]=critic(X[t]).flatten()
                    noise=torch.randn_like(U[t])
                    A[t]=U[t]+noise*std
                    Z[t]=-.5*(noise*noise).sum(-1)
                    arena.step(A[t],R[t],D[t],B[t],level)
                    metrics[t].copy_(arena.stats)
                nextv=critic(arena.obs).flatten()
                tail=torch.zeros(n)
                for t in reversed(range(T)):
                    cont=1-D[t]
                    diff=R[t]+.99*(nextv*cont+V[t]*B[t])-V[t]
                    tail=diff+.99*.95*cont*tail
                    adv[t]=tail;nextv=V[t]
                target=(adv+V).reshape(-1,1)
                gae=adv.flatten()
                gae=(gae-gae.mean())/(gae.std()+1e-7)
            xf=X.view(-1,OBS);af=A.view(-1,ACT);uf=U.view(-1,ACT)
            kl_sum=0;vl=0;nsteps=0
            for epoch in range(args.epochs):
                for ids in torch.randperm(T*n).chunk(args.batches):
                    xb=xf[ids];pred=actor(xb);value=critic(xb)
                    with torch.no_grad():
                        kl=.5*(pred-uf[ids]).square().sum(-1).mean().item()/std**2
                        if kl>.033:lr=max(.000045,lr/1.25)
                        elif 0<kl<.009:lr=min(.0018,lr*1.11)
                        if progress>.88:lr=min(lr,.00025)
                        for group in opt.param_groups:group['lr']=lr
                    ratio=(-.5*((af[ids]-pred)/std).square().sum(-1)-Z.view(-1)[ids]).clamp(-12,12).exp()
                    weight=gae[ids]
                    policy=-torch.minimum(weight*ratio,weight*ratio.clamp(.8,1.2)).mean()
                    loss_value=(value-target[ids]).square().mean()
                    loss=policy+loss_value
                    opt.zero_grad(set_to_none=True);loss.backward()
                    nn.utils.clip_grad_norm_(actor.parameters(),1.)
                    nn.utils.clip_grad_norm_(critic.parameters(),1.)
                    opt.step()
                    kl_sum+=kl;vl+=float(loss_value.detach());nsteps+=1
            m=metrics.mean((0,1)).numpy()
            sums+=np.r_[float(R.mean()),m,kl_sum/nsteps,vl/nsteps];count+=1
            if j%10==0 or j==begin+1 or j==args.iterations:
                now=time.perf_counter()
                keys=['reward','speed_error','yaw_error','falls_per_frame','height','rhythm','kl','value_loss']
                if args.recover:keys=['reward','upright','pose_delta','timeout','height','success','kl','value_loss']
                row=dict(iteration=j,decisions=j*n*T,level=level,elapsed=round(now-t0,2),rate=int(count*T*n/(now-tick)),std=std,lr=lr,**dict(zip(keys,(sums/count).tolist())))
                if not np.isfinite(sums).all():raise FloatingPointError(row)
                fout.write(json.dumps(row)+'\n');fout.flush()
                print(j,' '.join(k+'='+str(round(row[k],5)) for k in keys+['lr','rate']),flush=True)
                tick=now;sums*=0;count=0
            if j in [5,10,25,50,75,125,150] or j%100==0 or j==args.iterations:
                save_actor(actor,log/f'policy-{j:04d}.bin')
                torch.save(dict(actor=actor.state_dict(),critic=critic.state_dict(),opt=opt.state_dict(),iteration=j,lr=lr),log/'resume.tmp')
                os.replace(log/'resume.tmp',log/'resume.pt')
    arena.close()
if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name,d in dict(seed=467281,n=256,steps=32,iterations=1800,epochs=4,batches=4,workers=10,learners=3).items():
        p.add_argument('--'+name,type=int,default=d)
    p.add_argument('--run',default='learn')
    p.add_argument('--recover',action='store_true')
    p.add_argument('--resume',default='')
    main(p.parse_args())
