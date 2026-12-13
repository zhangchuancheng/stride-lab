import fs from 'node:fs';
import path from 'node:path';
import load from '@mujoco/mujoco';
import {Policy, Bot} from '../src/physics.js';
export const xml=fs.readFileSync(new URL('../src/bud.xml',import.meta.url),'utf8');
export const M=await load();
export const model=M.MjModel.from_xml_string(xml);
export function file(iter,run='learn'){
  return path.join('records',run,'policy-'+String(iter).padStart(4,'0')+'.bin');
}
export function agent(iter,run='learn',from=model){
  return new Bot(M,from,new Policy(fs.readFileSync(file(iter,run))));
}
