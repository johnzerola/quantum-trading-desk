export function frontendTarget(input:string,runner:string,ssr:string){
 const url=new URL(input),api=url.pathname.startsWith('/trade-api/')||url.pathname.startsWith('/research-api/');
 const destination=new URL(api?runner:ssr);
 destination.pathname=api?url.pathname.replace(/^\/(trade|research)-api/,''):url.pathname;destination.search=url.search;
 return {api,destination};
}
