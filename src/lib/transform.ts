import { Cell,Dataset } from './types';
export type Transform = (d:Dataset)=>Dataset;
export function applyTransform(d:Dataset,fn:Transform):Dataset{return fn(d);}
export const removeDuplicates:Transform=d=>({...d,rows:d.rows.filter((r,i,a)=>a.findIndex(x=>JSON.stringify(x)===JSON.stringify(r))===i)});
export const dropNullRows:Transform=d=>({...d,rows:d.rows.filter(r=>r.every(v=>v!==null&&String(v).trim()!==''))});
export const fillNulls=(value:string|number):Transform=>d=>({...d,rows:d.rows.map(r=>r.map(v=>v===null?value:v))});
export const fillNullsWithMean=(col:number):Transform=>d=>{const nums=d.rows.map(r=>r[col]).filter((v):v is number|string=>v!==null&&String(v).trim()!=='').map(Number).filter(Number.isFinite);if(!nums.length)throw new Error('A coluna não possui valores numéricos para calcular a média.');const mean=nums.reduce((a,b)=>a+b,0)/nums.length;return {...d,rows:d.rows.map(r=>r.map((v,i)=>i===col&&v===null?mean:v))};};
export const trimValues:Transform=d=>({...d,rows:d.rows.map(r=>r.map(v=>typeof v==='string'?v.trim():v))});
export const changeCase=(mode:'upper'|'lower'|'title'):Transform=>d=>({...d,rows:d.rows.map(r=>r.map(v=>{if(typeof v!=='string')return v;if(mode==='upper')return v.toLocaleUpperCase('pt-BR');if(mode==='lower')return v.toLocaleLowerCase('pt-BR');return v.toLocaleLowerCase('pt-BR').replace(/(^|\s)\p{L}/gu,x=>x.toLocaleUpperCase('pt-BR'));}))});
export const changeColumnCase=(index:number,mode:'upper'|'lower'|'title'):Transform=>d=>({...d,rows:d.rows.map(r=>r.map((v,i)=>{if(i!==index||typeof v!=='string')return v;if(mode==='upper')return v.toLocaleUpperCase('pt-BR');if(mode==='lower')return v.toLocaleLowerCase('pt-BR');return v.toLocaleLowerCase('pt-BR').replace(/(^|\s)\p{L}/gu,x=>x.toLocaleUpperCase('pt-BR'));}))});
export const renameColumn=(index:number,name:string):Transform=>d=>{if(!name.trim())throw new Error('Informe um nome de coluna.');if(d.columns.some((c,i)=>i!==index&&c.toLowerCase()===name.trim().toLowerCase()))throw new Error('Já existe uma coluna com esse nome.');const columns=[...d.columns];columns[index]=name.trim();return {...d,columns};};
export const deleteColumn=(index:number):Transform=>d=>({...d,columns:d.columns.filter((_,i)=>i!==index),rows:d.rows.map(r=>r.filter((_,i)=>i!==index))});
export const editCell=(row:number,col:number,value:Cell):Transform=>d=>({...d,rows:d.rows.map((r,i)=>i===row?r.map((v,j)=>j===col?value:v):r)});
