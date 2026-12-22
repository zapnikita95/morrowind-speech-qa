// Bounded planning-only HTTP boundary, extracted from the existing runtime.
import http from 'node:http';
export function createPlanServer(planner) {
  return http.createServer(async (req,res)=>{
    const send=(status,body)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(body));};
    if(req.method==='GET'&&req.url==='/health')return send(200,{status:'ready',mode:'planning_only',...planner.counts});
    if(req.method!=='POST'||req.url!='/plan')return send(404,{error:'NOT_FOUND'});
    try{
      let size=0;const chunks=[];
      for await(const chunk of req){size+=chunk.length;if(size>32768){send(413,{error:'REQUEST_TOO_LARGE'});return;}chunks.push(chunk);}
      return send(200,await planner.plan(JSON.parse(Buffer.concat(chunks).toString('utf8'))));
    }catch(error){return send(400,{error:error.message});}
  });
}
