"""Build the native training environment with MinGW-w64. The offline app needs no DLLs."""
from pathlib import Path
import subprocess
import mujoco
from robot import ROOT

def compile_world(recovery=False):
    base=Path(mujoco.__file__).resolve().parent
    command=['g++','-std=c++17','-O3','-static-libstdc++','-static-libgcc','-fopenmp','-shared',
             '-I'+str(base/'include'),str(ROOT/'lab'/'world.cpp'),str(base/'mujoco.dll'),
             '-o',str(ROOT/'lab'/('recover.dll' if recovery else 'world.dll'))]
    if recovery:command.insert(1,'-DRIGHTING')
    subprocess.run(command,check=True)
if __name__=='__main__':
    import sys
    compile_world('--recover' in sys.argv)
