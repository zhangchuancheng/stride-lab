"""Record the same controllers with deterministic simulation clocks and camera cuts."""
import base64,subprocess,sys,json,hashlib,time
import imageio_ffmpeg
from view import *
FF=imageio_ffmpeg.get_ffmpeg_exe()
FPS=30
DURATION=42
VIDEO=ROOT/'小满学走路.mp4'
def frames(pg):
    for t in [.7,3.2,11.4,14.6,18.36,20.25,26.5,27.7,29.9,31.5,33.9,40.9]:
        img=pg.evaluate('t=>frame(t,false)',t)
        (SC/('film'+str(t)+'.png')).write_bytes(base64.b64decode(img))
        print('frame',t)
def capture(pg):
    from score import compose
    track=HERE/'stride.wav'
    compose(track)
    enc=subprocess.Popen([FF,'-nostdin','-v','error','-y','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-i','pipe:0','-i',str(track),'-c:v','libx264','-threads','6','-crf','16','-pix_fmt','yuv420p','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-preset','fast','-c:a','aac','-ar','48000','-b:a','192k','-metadata','title=小满学走路','-movflags','+faststart',str(VIDEO)],stdin=subprocess.PIPE)
    tic=time.perf_counter()
    try:
        for i in range(FPS*DURATION):
            raw=pg.evaluate('t=>frame(t,true)',i/FPS)
            enc.stdin.write(base64.b64decode(raw))
            if i%100==0: print('encoded',i,'of',FPS*DURATION,round(time.perf_counter()-tic,2),'s',flush=True)
    finally:
        enc.stdin.close()
        code=enc.wait()
    if code:raise RuntimeError('encode failed')
    progress=subprocess.run([FF,'-v','error','-i',str(VIDEO),'-progress','pipe:1','-f','null','-'],capture_output=True,text=True,check=True)
    print(progress.stdout[-450:])
    assert 'frame=1260' in progress.stdout and 'out_time=00:00:42' in progress.stdout and not progress.stderr
    print(VIDEO.name,VIDEO.stat().st_size,hashlib.sha256(VIDEO.read_bytes()).hexdigest())
if __name__=='__main__':
    errors=[]
    with sync_playwright() as p:
        b=p.chromium.launch(channel='msedge',headless=True)
        try:
            pg=open_page(b,HERE/'film.html',(1600,900),errors)
            if '--render' in sys.argv:capture(pg)
            else:frames(pg)
        finally:b.close()
    assert not errors,errors
