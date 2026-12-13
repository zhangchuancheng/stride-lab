"""An original 21-bar miniature for electric keys, wood, bass, bells and footsteps."""
import wave,math
import numpy as np
from pathlib import Path
S=48000
TAU=2*math.pi
def compose(path):
    rng=np.random.default_rng(2817)
    stereo=np.zeros((S*42,2))
    def put(at,signal,level,pan=0):
        i=round(at*S);n=min(len(signal),len(stereo)-i)
        if n<=0:return
        theta=(pan+1)*math.pi/4
        stereo[i:i+n]+=signal[:n,None]*np.array([math.cos(theta),math.sin(theta)])*level
    def key(at,pitch,duration,level,pan=0,voice='key'):
        t=np.arange(round(duration*S))/S
        p=t*TAU*440*2**((pitch-69)/12)
        tail=np.minimum(1,(duration-t)/min(duration*.32,.1))
        if voice=='key':
            shape=(1-np.exp(-t*270))*np.exp(-t*3.15)
            y=np.sin(p+.48*np.sin(2.003*p)*np.exp(-12*t))+.27*np.sin(2.009*p)*np.exp(-5*t)+.13*np.sin(3.993*p)*np.exp(-9*t)
        elif voice=='pad':
            shape=np.clip(t/.38,0,1)*np.clip((duration-t)/.52,0,1)
            y=(np.sin(.998*p)+np.sin(1.002*p)+.36*np.sin(2.003*p))/2
        elif voice=='bass':
            shape=(1-np.exp(-t*95))*np.exp(-1.75*t)
            y=np.tanh(1.36*np.sin(p+.35*np.exp(-30*t))+.24*np.sin(2*p)+.12*np.sin(3*p))
        elif voice=='mallet':
            shape=(1-np.exp(-t*800))*np.exp(-5.9*t)
            y=np.sin(p)+.32*np.sin(3.015*p)*np.exp(-15*t)+.29*np.sin(5.615*p)*np.exp(-25*t)
        else:
            shape=(1-np.exp(-t*180))*np.exp(-2*t)
            y=np.sin(p)+.32*np.sin(p*2.01)*np.exp(-t*4)+.12*np.sin(p*3.97)
        put(at,y*shape*tail,level,pan)
    def kick(at,vol=.24):
        t=np.arange(15000)/S
        put(at,np.sin(TAU*(48*t+2.9*(1-np.exp(-42*t))))*np.exp(-15*t)*(1-np.exp(-900*t)),vol)
    def noise(at,d,level,pan=0,mode='hat'):
        t=np.arange(round(S*d))/S
        z=rng.normal(size=len(t))
        if mode=='hat':
            a=np.diff(z,prepend=0)*np.exp(-6*t/d)
        elif mode=='brush':
            a=np.convolve(z,np.ones(5)/2.23,'same')*np.exp(-5*t/d)
        else:
            a=np.convolve(z,np.ones(29)/5.38,'same')*np.sin(math.pi*t/d)**2
        put(at,a,level,pan)
    def thunk(t,vol=.22):
        kick(t,vol);noise(t,.16,vol*.22,.2,'brush')
        key(t+.012,48,.14,vol*.47,-.26,'mallet')
    # Tonic is D. Voicings are deliberately open to leave room for the motor sounds.
    chords={'D':(38,[54,57,61,64]),'G':(31,[55,59,62,66]),'A':(33,[52,57,59,64]),'B':(35,[54,59,62,69]),'F':(30,[52,57,61,66]),'E':(40,[55,59,62,66]),'C':(37,[52,57,61,64])}
    song='D A G D B F G A D B G A F B E A A G A B D'.split()
    hooks=[[74,78,81,0,78,76,0,69],[73,76,0,74,0,0,69,73],
           [71,74,78,0,81,78,0,74],[78,0,76,74,0,69,71,73],
           [74,78,0,81,0,83,81,78],[73,0,69,71,73,0,0,69],
           [71,74,78,81,83,0,81,78],[76,0,73,0,69,73,76,81]]
    for bar,label in enumerate(song):
        start=bar*2
        bass,voicing=chords[label]
        scarce=bar in (8,9,12,13,14,15)
        gain=.48 if scarce else .89 if bar<2 else 1.
        for j,n in enumerate(voicing):
            pan=(j-1.5)*.39
            key(start+.026*j,n,2.35,.032*gain,pan,'pad')
            key(start+.019*j,n,1.65,.072*gain,pan)
            if not scarce and bar<20:
                key(start+1.246+.014*j,n,.68,.043*gain,-pan)
        key(start,bass,1.38,.196*gain,0,'bass')
        if not scarce and bar<20:
            key(start+1.24,bass+12,.38,.114,.04,'bass')
            key(start+1.75,bass+7,.23,.09,-.12,'bass')
        if 2<=bar<=19 and not scarce:
            for t in (0,.98,1.74):kick(start+t,.24 if t==0 else .16)
            for t in (.506,1.504):
                noise(start+t,.16,.042,-.1,'brush')
                key(start+t,60,.118,.084,.28,'mallet')
            for j in range(8):noise(start+.25*j+(.017 if j%2 else 0),.104,.016 if j%2 else .008,.35 if j%2 else -.35)
        if not scarce and bar<20:
            riff=hooks[(bar+2 if bar>15 else bar)%8]
            for j,n in enumerate(riff):
                if n:
                    at=start+j*.25+(.012 if j%2 else 0)
                    key(at,n,.77,.124 if j in (0,4) else .093,.16*math.cos(bar+j),'mallet')
                    if j in (0,4) or (bar>=17 and j==3):key(at,n+12,1.22,.034,-.38,'bell')
        if scarce and bar!=13:
            for j in range(4):
                key(start+.25+j*.5,voicing[j]+12,.37,.066,(-1)**j*.31)
    # Sync points in the 42-second cut.
    for when in (3.7,12.78,15.73,22.78,33.65):
        noise(when,.47,.042,-.16,'swell')
    for t in (17.2,24.2):
        noise(t-.165,.32,.1,.12,'swell');thunk(t,.43)
    for t in (18.03,18.34,19.97,20.24,24.74,25.21,26.26,29.23,30.86,31.19):thunk(t,.174)
    for k,t in enumerate([.23,.34,21.64,21.8,26.56,26.79,28.06,28.18,28.3,32.29,32.48,32.65]):
        key(t,[74,81,78,86,71,66,71,74,81,76,81,86][k],.46,.085,.11,'bell')
    for j,n in enumerate([62,69,74,78,81,86]):key(40+j*.068,n,1.8,.092,-.3+.11*j,'bell')
    for delay,vol in [( .107,.12),(.248,.128),(.375,.088),(.505,.052),(.756,.032)]:
        k=int(delay*S);stereo[k:]+=stereo[:-k,::-1]*vol
    stereo[-S:]*=np.linspace(1.,0.,S)[:,None]**1.6
    signal=np.tanh(stereo*1.44)
    signal*=.88/abs(signal).max()
    print('score peak/rms',float(abs(signal).max()),round(float(np.mean(signal**2)**.5),4))
    with wave.open(str(path),'wb') as f:
        f.setparams((2,2,S,0,'NONE','NONE'))
        f.writeframes((signal*32767).astype('<i2').tobytes())
if __name__=='__main__':compose(Path(__file__).with_name('stride.wav'))
