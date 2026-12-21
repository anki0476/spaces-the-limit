import {createServer} from 'node:http'
import {readFile} from 'node:fs'
const index=new URL('./index.html',import.meta.url)
const server=createServer((req,res)=>{
  const file=req.url.split('?')[0]
  if(file!=='/'&&file!=='/index.html'){
    res.writeHead(file==='/favicon.ico'?204:404).end()
    return
  }
  readFile(index,(error,html)=>{
    if(error){
      res.writeHead(503,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'})
      res.end('Game unavailable. Run node build.mjs in the game folder and reload.')
      return
    }
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
    res.end(html)
  })
})
server.listen(Number(process.env.PORT??8176),'127.0.0.1',()=>{
  console.log("Space's the Limit · Pine Ridge is at http://127.0.0.1:"+server.address().port+"/")
})
