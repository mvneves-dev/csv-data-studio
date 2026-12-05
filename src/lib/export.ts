import { Dataset } from './types';
const csvCell=(v:unknown)=>{const s=v===null?'':String(v);return /[",\r\n;]/.test(s)?`"${s.replaceAll('"','""')}"`:s;};
export const toCsv=(d:Dataset)=>[d.columns.map(csvCell).join(','),...d.rows.map(r=>r.map(csvCell).join(','))].join('\r\n');
export const toJson=(d:Dataset)=>JSON.stringify(d.rows.map(r=>Object.fromEntries(d.columns.map((c,i)=>[c,r[i]??null]))),null,2);
const sqlValue=(v:unknown)=>v===null?'NULL':typeof v==='number'?String(v):typeof v==='boolean'?v?'TRUE':'FALSE':`'${String(v).replaceAll("'","''")}'`;
export const toSql=(d:Dataset,table:string)=>{const safe=table.trim().replace(/[^\w]/g,'_')||'dataset';return `INSERT INTO "${safe}" (${d.columns.map(c=>`"${c.replaceAll('"','""')}"`).join(', ')})\nVALUES\n${d.rows.map(r=>`  (${r.map(sqlValue).join(', ')})`).join(',\n')};`;};
