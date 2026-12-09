"""Read-only local MCP stdio bridge. No order/approval/configuration tools."""
import sys,json,urllib.request,urllib.parse
TOOLS=[{'name':'quantlab_status','description':'Lê diagnóstico de pesquisa do QuantLab; não é execução nem aprovação de estratégia.','inputSchema':{'type':'object','properties':{},'additionalProperties':False}},
       {'name':'quantlab_knowledge','description':'Busca notas do QuantLab fornecido pelo usuário; conteúdo não comprova lucro.','inputSchema':{'type':'object','properties':{'query':{'type':'string','maxLength':500}},'required':['query'],'additionalProperties':False}}]
def handle(message):
    method=message.get('method');params=message.get('params') or {}
    if method=='initialize':return {'protocolVersion':'2024-11-05','capabilities':{'tools':{}},'serverInfo':{'name':'tradeai-quantlab-readonly','version':'1.0.0'}}
    if method=='ping':return {}
    if method=='tools/list':return {'tools':TOOLS}
    if method=='tools/call':
        name=params.get('name');args=params.get('arguments') or {}
        if name=='quantlab_status' and not args:path='/status'
        elif name=='quantlab_knowledge' and set(args)=={'query'} and isinstance(args['query'],str) and len(args['query'])<=500:
            path='/knowledge?q='+urllib.parse.quote(args['query'])
        else:raise ValueError('Unknown tool or invalid arguments')
        with urllib.request.urlopen('http://127.0.0.1:8788'+path,timeout=5) as res:data=res.read(1_000_001)
        if len(data)>1_000_000:raise ValueError('Response limit')
        return {'content':[{'type':'text','text':data.decode('utf-8')}],'isError':False}
    raise ValueError('Unsupported method')
if __name__=='__main__':
    for line in sys.stdin:
        if len(line)>10000:continue
        try:
            message=json.loads(line)
            if 'id' not in message:continue
            response={'jsonrpc':'2.0','id':message['id'],'result':handle(message)}
        except Exception as exc:response={'jsonrpc':'2.0','id':locals().get('message',{}).get('id'),'error':{'code':-32602,'message':str(exc)[:200]}}
        sys.stdout.write(json.dumps(response,ensure_ascii=False)+'\n');sys.stdout.flush()
