import {test,expect} from 'bun:test';import {automationControl} from './frontend-control';
test('local control accepts only an explicit automation boolean from the same local origin',()=>{
 const url='http://127.0.0.1:18090/trade-api/paper/automation',origin='http://127.0.0.1:18090';
 expect(automationControl('POST',url,origin,'application/json','{"enabled":false}')).toEqual({enabled:false});
 for(const args of [['POST',url,null,'application/json','{"enabled":true}'],['POST',url,'https://untrusted.example','application/json','{"enabled":true}'],['POST',url,origin,'text/plain','{"enabled":true}'],['POST',url,origin,'application/json','{"enabled":true,"order":1000}'],['POST',url.replace('automation','order'),origin,'application/json','{"enabled":true}']])expect(()=>automationControl(...args as [string,string,string|null,string|null,string])).toThrow();
});
