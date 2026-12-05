export type Cell = string | number | boolean | null;
export type DataType = 'texto' | 'número' | 'data' | 'booleano' | 'e-mail';
export interface Dataset { name:string; columns:string[]; rows:Cell[][]; }
export interface HistoryState { past:Dataset[]; future:Dataset[]; }
export interface ColumnProfile { name:string; type:DataType; filled:number; nulls:number; unique:number; min?:number; max?:number; mean?:number; }
export type ChartKind='bar'|'line'|'area';
export const STORAGE_KEY='app:csv-data-studio:workspace';
export const clone=(d:Dataset):Dataset=>({name:d.name,columns:[...d.columns],rows:d.rows.map(r=>[...r])});
