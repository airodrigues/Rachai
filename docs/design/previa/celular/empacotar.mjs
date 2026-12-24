// Gera uma cópia que abre sem servidor e sem dependências externas.
import {readFileSync, writeFileSync} from "node:fs";
const path = name => new URL(name,import.meta.url);
const read = name => readFileSync(path(name),"utf8");
function data(name){
 const type={svg:"image/svg+xml",jpg:"image/jpeg",woff2:"font/woff2"}[name.split(".").pop()];
 return "data:"+type+";base64,"+readFileSync(path(name)).toString("base64");
}
const embed=css=>css.replace(/url\(([^)]+)\)/g,(_,file)=>"url("+data(file)+")");
const code=read("app.js")
 .replace('new URLSearchParams(location.search)','new URLSearchParams("v=VERSAO_APP")')
 .replace(/"(\d+-[a-f0-9]+)"/g,(_,id)=>JSON.stringify(data(id+".jpg")))
 .replace('${photos[i]}.jpg','${photos[i]}')
 .replace('src="sol.svg"','src="'+data("sol.svg")+'"')
 .replace('href="index.html" target="_top"','href="#" onclick="dialog.close();parent.postMessage({compare:true},\'*\')"');
const mobile=read("app.html")
 .replace(/<link rel="stylesheet"[^>]+>|<script defer.*?<\/script>/g,"")
 .replace("</head>",()=>"<style>"+embed(read("../estilo.css").replaceAll("url(rio.svg)","url(../rio.svg)")+"\n"+read("app.css"))+"</style></head>")
 .replace("</body>",()=>"<script>"+read("../viagem.js")+"</script><script>"+code+"</script></body>");
const encoded=JSON.stringify(mobile).replaceAll("<","\\u003c");
const licenses="\n<!--\n"+["dm-sans","baloo-2","fraunces"].map(name=>read(name+"-LICENSE.txt")).join("\n")+"\n-->";
if(process.argv.includes("--combinacao")){
 const preview=mobile.replace("v=VERSAO_APP","v=4").replace(/<a href="#" onclick="dialog.close\(\);parent\.postMessage.*?<\/a>/,"");
 const layout=read("combinacao.html");
 const result=embed(layout)
  .replace(/el\.src="app\.html.*?;/,()=>`el.srcdoc=${JSON.stringify(preview).replaceAll("<","\\u003c")};`);
 if(!result.includes("el.srcdoc="))throw new Error("Falha ao gerar a prévia combinada");
 writeFileSync(path("../Rachai-Postal-Pulso.html"),result+licenses);
 process.exit(0);
}
const out=embed(read("index.html").replaceAll("\r\n","\n").replace("function url(", "function endereco(").replaceAll("url(i)", "endereco(i)"))
 .replace('<a href="../index.html">Original ↗</a>','')
 .replace('const labels=',()=>`const mobile = ${encoded};\nconst labels=`)
 .replace(' src="${endereco(i)}"','')
 .replace('});\nwindow.addEventListener("message"', ' target.lastElementChild.querySelector("iframe").srcdoc=mobile.replace("VERSAO_APP",i+1);\n});\nwindow.addEventListener("message"')
 .replace('if(e.data?.ready)',"if(e.data?.compare&&document.body.classList.contains('focus'))target.querySelector('.active a').click();\n if(e.data?.ready)")
 .replace("</html>",()=>"</html>"+licenses);
if(!out.includes('.srcdoc=mobile.replace'))throw new Error("Falha ao incluir as telas");
writeFileSync(path("../Rachai-celular.html"),out);
