"""Independent spot checks of sensing, exported actor and 20 ms state transition."""
import json,subprocess,math
import torch,numpy as np,mujoco as mj
from train import network,ROOT
torch.set_num_threads(1)
net=network(12)
checkpoint=torch.load(ROOT/'records/learn/resume.pt',map_location='cpu',weights_only=True)
assert checkpoint['iteration']==1800
net.load_state_dict(checkpoint['actor']);net.eval()
model=mj.MjModel.from_xml_path(str(ROOT/'src/bud.xml'));d=mj.MjData(model)
rotation=np.zeros((3,3));pose=model.key_ctrl[0]
rows=[json.loads(s) for s in subprocess.check_output(['node','lab/samples.js'],cwd=ROOT).splitlines()]
obs=[];peak=np.zeros(4)
for r in rows:
    mj.mj_resetDataKeyframe(model,d,0)
    d.qpos[:]=r['q'];d.qvel[:]=r['v'];d.qacc_warmstart[:]=r['warm']
    mj.mju_quat2Mat(rotation.ravel(),d.qpos[3:7])
    a=math.tau*r['phase']
    vec=np.concatenate((rotation.T@d.qvel[:3],d.qvel[3:6]*.35,-rotation[2],r['cmd'],[math.sin(a),math.cos(a)],(d.qpos[7:]-pose)*1.7,d.qvel[6:]*.06,r['last'])).astype('f')
    obs.append(vec)
    d.ctrl[:]=r['ctrl'];d.xfrc_applied.ravel()[:]=r['force']
    mj.mj_step(model,d,nstep=4)
    peak=np.maximum(peak,[np.max(abs(vec-r['obs'])),np.max(abs(d.qpos-r['qx'])),np.max(abs(d.qvel-r['vx'])),np.max(abs(pose+np.tile([.32,.52,.58],4)*r['act']-r['ctrl']))])
with torch.inference_mode():
    native=net(torch.from_numpy(np.stack(obs))).clamp(-1.8,1.8).numpy()
diff=abs(native-[r['act'] for r in rows])
output=dict(samples=len(rows),angles=int(diff.size),actionMax=float(diff.max()),actionMAE=float(diff.mean()),observationMax=peak[0],posMax=peak[1],velMax=peak[2],mappingMax=peak[3],mass=model.body_mass.sum(),parameters=sum(p.numel() for p in net.parameters()))
print(json.dumps(output,indent=2))
assert len(rows)==1024 and diff.max()<1e-5 and np.all(peak<np.array([1e-6,1e-6,1e-5,1e-10]))
(ROOT/'records/parity.json').write_text(json.dumps(output,indent=2))
