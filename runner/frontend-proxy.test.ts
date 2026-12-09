import {test,expect} from 'bun:test';import {frontendTarget} from './frontend-proxy';
test('front-end proxy has fixed destinations even with protocol-relative or encoded paths',()=>{
 for(const path of ['/trade-api/ui/snapshot','/trade-api//example.com/secrets','//example.com','/research-api/%2f%2fexample.com/secret']){
  const r=frontendTarget('http://127.0.0.1:8090'+path,'http://core:8787','http://127.0.0.1:8091');expect(r.destination.host).toBe(r.api?'core:8787':'127.0.0.1:8091');
 }
 expect(frontendTarget('http://localhost/trade-api/knowledge?q=risco','http://core:8787','http://localhost:8091').destination.pathname).toBe('/knowledge');
});
