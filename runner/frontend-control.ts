/** Local same-origin control for the authorized fictitious executor; never an order API. */
export function automationControl(method:string,url:string,origin:string|null,contentType:string|null,body:string){
 if(method!=='POST'||new URL(url).pathname!=='/trade-api/paper/automation')throw Error('Unsupported command');
 if(!origin||origin!==new URL(url).origin||!['127.0.0.1','localhost'].includes(new URL(url).hostname))throw Error('Local same-origin request required');
 if(contentType?.split(';')[0].trim()!=='application/json'||body.length>256)throw Error('Invalid control payload');
 const parsed=JSON.parse(body);if(!parsed||Object.keys(parsed).length!==1||typeof parsed.enabled!=='boolean')throw Error('enabled must be the only argument');
 return {enabled:parsed.enabled};
}
