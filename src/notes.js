import {$,setText} from './hud.js';
const help=`
<h3>先让小满跑起来</h3>
<p>点地面指定目的地，或者按「自主巡游」跑完一圈。按「画条路线」进入俯视图，按住鼠标或手指画一条线，松开后就会出发。再点一次画笔可以取消绘制。按方向键接管它。</p>
<table><tr><td>W / S 或 ↑ / ↓</td><td>前进、后退，按住 Shift 加速前进</td></tr>
<tr><td>A / D 或 ← / →</td><td>向小满的左手、右手方向转身</td></tr>
<tr><td>Q / E</td><td>保持朝向，横向移动</td></tr>
<tr><td>拖动、滚轮</td><td>旋转视角、调整远近</td></tr>
<tr><td>C / 相机</td><td>切换斜侧、跟随、俯视三种镜头</td></tr>
<tr><td>空格 / R</td><td>暂停或继续、回到起点</td></tr></table>
<h3>试试让它失去平衡</h3>
<p>轻推和用力推分别朝小满左侧施加 12 和 28 N·s 的冲量。一次持续 0.1 秒。摔倒时留意它的腿，可以按右上角的倍速键慢放。点左上角波形，青色和橙色代表两组对角脚，亮起表示脚底距地面不超过约 4 毫米。</p>
<h3>想公平地比较</h3>
<p>「成长对照」让三个版本同步执行同一个指令，各自有独立的镜头和物理世界。角度显示累计转向，位移按起点坐标算，跌倒时该版本定格。点「抗推实验」可以重复固定条件。起步相位控制迈步节奏从一圈里的哪个位置开始。</p>`;
function chart(rows){
  const c=$('#curve'),g=c.getContext('2d');
  g.scale(2,2);g.font='12px "Segoe UI",sans-serif';
  const h=Math.ceil(Math.max(...rows.map(r=>r[1]))*5)/5;
  for(let i=0;i<=3;i++){
    const y=16+36*i;g.fillStyle='#58727a';g.fillText((h*(1-i/3)).toFixed(2),0,y+4);
    g.fillStyle='#dae5e6';g.fillRect(39,y,546,1);
  }
  g.beginPath();
  rows.forEach(([iter,err],i)=>{
    const x=39+iter/1800*546,y=124-108*err/h;
    if(i)g.lineTo(x,y);else g.moveTo(x,y);
  });
  g.lineJoin='round';g.strokeStyle='#008e83';g.lineWidth=2.4;g.stroke();
  g.lineTo(585,124);g.lineTo(39,124);g.fillStyle='#109d9219';g.fill();
  g.fillStyle='#51717a';g.fillText('0',39,144);g.fillText('900',290,144);g.fillText('1,800 轮',538,144);
}
export function openBook(r,manual=false){
  const n=r.push.reduce((a,b)=>a+b.n,0),stable=r.push.reduce((a,b)=>a+b.stable,0);
  setText('#title',manual?'操作说明':'小满的训练笔记');
  $('#content').innerHTML=manual?help:`
  <p class="lead">让一只重约 11.1 公斤、有 12 个关节的虚拟小狗，自己学会迈出第一步。</p>
  <h3>01　每 20 毫秒做一次决定</h3>
  <p>我先搭了骨架、电机和地面，再让 256 只小满同时练。走得接近指定速度、对角迈步、保持平衡会加分。摔倒、脚打滑、动作太费力会扣分。网络从随机权重开始，经过 1,800 轮更新，合计 <mark>14,745,600 次控制决策</mark>。</p>
  <p>每一步，网络读取 50 个数，包括重力方向、关节位置、速度、指令和节拍。经三层隐藏层，输出 12 个关节的目标角度偏移。物理引擎随后计算四次，每次 5 毫秒。待命时电机回到站姿，耳朵、尾巴和表情为装饰动画。</p>
  <h3>02　走直线还有多难</h3>
  <p>训练中，身体实际速度与指令的平均差距，单位为米每秒。前期逐渐加快速度并加入随机推力，曲线会反弹。</p>
  <canvas id="curve" width="1192" height="304" aria-label="训练中速度误差随轮数的变化"></canvas>
  <small>图中为训练记录，首轮单列，之后按约 10 轮取平均。每一轮都含有不同指令。</small>
  <p>再单独给相同的直行指令，每秒 1 米，持续 8 秒，理想终点在正前方 8 米。</p>
  <table><tr><th>训练轮次</th><th>向前位移</th><th>侧偏</th><th>最大倾角</th></tr>
  ${Object.entries(r.walk).map(([i,v])=>'<tr><td>'+Number(i).toLocaleString('en-US')+'</td><td>'+v[0].x.toFixed(2)+' m</td><td>'+(v[0].y>0?'左 ':'右 ')+Math.abs(v[0].y).toFixed(2)+' m</td><td>'+v[0].peak.toFixed(1)+'°</td></tr>').join('')}</table>
  <p>最后一版仍会偏左约 1 米。操场上的自动巡游会不断看目标方向来修正，成长对照保留原本的偏差。</p>
  <h3>03　摔倒后，先在副本里试一遍</h3>
  <p>我单独训练过 1,500 轮起身网络。把同样的 ${r.drops.down} 个倒地状态交给两种办法，单用这套网络有 ${r.paired[0]} 次站稳并继续走，换成下面的方法有 ${r.paired[1]} 次。</p>
  <p>先用搜索找到两种翻身动作。每次摔倒，复制此刻的姿势和速度，按需尝试收腿、镜像翻身和不同力度，每次最多预演 21 种，选一套表现好的交给电机。如果仍未站稳，最多再试两次。整个过程中身体由关节、重力和碰撞带动。</p>
  <h3>04　推到什么程度会摔倒</h3>
  <p>每档测试 4 个方向 × 16 种起步相位，共 ${n} 次，含零冲量对照。有 ${n-stable} 次触发失衡，其中 ${r.failures.length} 次没能恢复。冲量 28 N·s 相当于连续 0.1 秒施加 280 牛的力。</p>
  <table><tr><th>冲量 N·s</th><th>没摔倒</th><th>摔后恢复</th><th>未恢复</th></tr>
  ${r.push.map(v=>'<tr><td>'+v.ns+'</td><td>'+v.stable+'</td><td>'+v.recovered+'</td><td>'+(v.n-v.stable-v.recovered)+'</td></tr>').join('')}</table>
  <p>三个失败条件都向前推。分别为 32 N·s 配 12/16，36 N·s 配 10/16 和 14/16。进入抗推实验，按「挑战极限」试试第一种。</p>
  <small>当机身向上分量小于 0.52，或中心高度离开 0.162 至 0.68 米，就判为失衡。未失衡的测满 4 秒。失衡后需连续 0.32 秒满足起身条件，再切回步行指令 1.2 秒保持平衡。界面峰值倾角统计到失衡或 4 秒为止。</small>
  <h3>05　如果先让自己倒下呢</h3>
  <p>那三个失败案例都卡在几乎相同的坐姿。点「原地再想办法」，小满会在现场生成新的前后腿动作，再接上翻身，给<mark>整套动作的结局</mark>打分。中间就算躺到地上，最后能站稳也算好办法。</p>
  <p>在这三个已知案例里，第一批 16 套组合就找到了办法。另测 256 组新条件，改变摩擦系数、速度、起步相位、方向和冲量，96 次没摔倒，159 次靠常规动作恢复，1 次用了组合搜索。搜索能在副本里使用相同的物理参数，这是仿真给它的优势。</p>
  <h3>06　哪些地方做了简化</h3>
  <p>测试使用同一套平地模型。电机和碰撞形状做过简化，路锥、护栏、海岛属于布景。实体硬件上的摩擦、传感误差、时延和发热都需要另测。</p>
  <small>步行训练使用 PPO。模拟由 MuJoCo 3.8.0 执行，三维画面由 Three.js 绘制。权重、仿真引擎和验证数据都在本地。项目目录保留训练记录、模型及复验脚本。</small>`;
  if(!manual)chart(r.training);
  $('#sheet').showModal();$('#sheet').scrollTop=0;
}
