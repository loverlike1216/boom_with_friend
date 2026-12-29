import { Server } from 'socket.io'
import { build } from 'esbuild'
import fs from 'node:fs'
const io = new Server(39147, { host: '127.0.0.1' })
io.on('connection', (s) =>
  s.on('hello', (_, ack) => {
    ack('pong')
    s.on('seen', () => console.log('probe PASS', s.handshake.headers['user-agent']))
  }),
)
fs.mkdirSync('.cache/probe-web', { recursive: true })
fs.writeFileSync('.cache/probe-web/index.html', '<body>ping<script src="/probe.js"></script>')
await build({
  stdin: {
    contents: `import {io} from "socket.io-client";const s=io("http://127.0.0.1:39147",{transports:["websocket"]});s.on("connect",()=>s.emit("hello",1,r=>{document.body.innerText=r;s.emit("seen")}))`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  outfile: '.cache/probe-web/probe.js',
})
console.log('probe ready')
