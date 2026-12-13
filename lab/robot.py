"""Write the shared physical model. Leg order is front left, front right, rear left, rear right."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
def make():
    legs, servos = [], []
    for tag,x,side in [('fl', .196, 1), ('fr', .196, -1), ('rl', -.196, 1), ('rr', -.196, -1)]:
        legs.append(f"""
      <body name="{tag}_hip" pos="{x} {side*.093} 0">
        <joint name="{tag}_a" axis="1 0 0" range="-.8 .8"/>
        <geom type="capsule" fromto="0 0 0 0 {side*.069} 0" size=".034" mass=".34"/>
        <body name="{tag}_upper" pos="0 {side*.069} 0">
          <joint name="{tag}_b" axis="0 -1 0" range="-1.25 2.4"/>
          <geom type="capsule" fromto="0 0 0 0 0 -.215" size=".026" mass=".53"/>
          <body name="{tag}_lower" pos="0 0 -.215">
            <joint name="{tag}_c" axis="0 -1 0" range="-2.67 -.25"/>
            <geom type="capsule" fromto="0 0 0 0 0 -.187" size=".018" mass=".21"/>
            <geom name="{tag}_pad" type="sphere" pos="0 0 -.221" size=".031" mass=".084" priority="1"/>
            <site name="{tag}_foot" pos="0 0 -.221" size=".01"/>
          </body>
        </body>
      </body>""")
        servos.extend(f'    <position joint="{tag}_{j}" kp="{kp}" kv="{kv}" forcerange="-{lim} {lim}"/>' for j,kp,kv,lim in [('a',48,1.5,24),('b',48,1.5,26),('c',52,1.5,28)])
    target = ('0 .735 -1.46 ' * 4).strip()
    return f"""<mujoco model="BUD-12">
  <compiler angle="radian" autolimits="true"/>
  <option timestep=".005" integrator="implicitfast" solver="Newton" cone="elliptic" iterations="7" tolerance="1e-8" gravity="0 0 -9.81"/>
  <default>
    <joint damping=".18" armature=".014"/>
    <geom friction=".91 .01 .001" solref=".014 1" solimp=".92 .96 .003" condim="3" contype="1" conaffinity="2"/>
  </default>
  <worldbody>
    <geom name="ground" type="plane" size="0 0 .1" contype="2" conaffinity="1"/>
    <body name="base" pos="0 0 .367">
      <freejoint/>
      <geom name="trunk" type="box" size=".241 .098 .077" mass="5.65"/>
      <geom name="head" type="box" pos=".236 0 .059" size=".079 .099 .077" mass=".51"/>
      <geom name="back" type="box" pos="-.04 0 .086" size=".128 .084 .038" mass=".32"/>
      {''.join(legs)}
    </body>
  </worldbody>
  <actuator>
{chr(10).join(servos)}
  </actuator>
  <keyframe><key name="ready" qpos="0 0 .367 1 0 0 0 {target}" ctrl="{target}"/></keyframe>
</mujoco>
"""
if __name__=='__main__':
    (ROOT/'src'/'bud.xml').write_text(make(), encoding='utf-8')
