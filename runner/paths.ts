import {join,dirname} from 'node:path';
export const DATA_FILE=process.env.DATA_FILE??'./data/paper-state.json';
export const STATE_DIR=dirname(DATA_FILE);
export const FEED_DIR=process.env.PUBLIC_FEED_DIR??'/public-feed';
export const feedPath=(name:string)=>join(FEED_DIR,name);
