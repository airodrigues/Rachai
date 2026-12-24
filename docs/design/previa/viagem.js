"use strict";
const $ = s => document.querySelector(s);
const dialog = $("dialog");
const icons = {
 Grupos:"M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M7 7v14m10-14v14",
 Amigos:"M3 20v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 1 0 0 7ZM16 3a3.5 3.5 0 0 1 0 7m2 4q4 1 4 6",
 Acertos:"M3 7h17l-4-4m5 14H4l4 4",
 Atividade:"M12 3a9 9 0 1 1-8 5M3 3v5h5m4-1v5l3 2",
 lua:"M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z",
 sol:"M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
 voltar:"M20 12H4m7-7-7 7 7 7",mais:"M12 4v16M4 12h16",abrir:"m9 6 6 6-6 6",sair:"m6 6 12 12M6 18 18 6",
 data:"M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18",
 fechar:"M5 21V4q3-2 7 0t8 0v10q-4 2-8 0t-7 0",
 0:"M2 4h3l3 12h11l3-9H6M9 20h1m8 0h1m-8-10v3m5-3v3",
 1:"M4 3v5q0 4 3 4t3-4V3M7 3v18m12 0V3q-5 1-5 9h5",
 2:"M3 18v-6l3-7h12l3 7v6H3Zm0-7h18M7 14v1m10-1v1M5 18v2m14-2v2",
 3:"M3 20V5m0 12h18v3m0-3v-5q0-3-3-3h-6v8m-9-4h9M7 8a2 2 0 1 0 .1 0Z",
 4:"M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2ZM9 9h6m-6 5h4"
};
const icon = k => `<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${icons[k]}"/></svg>`;
const esc = v => String(v).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const money = n => (n/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const sum = ns => ns.reduce((a,b)=>a+b,0);
const names = ["Marina","Caio","Bia","Davi"];
const who = i => i===0 ? "Você" : names[i];
const keys = names.map(n=>n.toLowerCase()+"@example.com");
const groups = [
 {name:"Rio de Janeiro",members:[0,1,2,3],date:"8 a 12 de dezembro",items:[
  {name:"Compras no mercado",type:0,day:12,amount:16000,payer:0,parts:[8000,0,8000,0]},
  {name:"Jantar em Ipanema",type:1,day:12,amount:36000,payer:1,parts:[9000,9000,9000,9000]},
  {name:"Uber para a praia",type:2,day:11,amount:8000,payer:3,parts:[0,0,4000,4000]},
  {name:"Hospedagem",type:3,day:8,amount:88000,payer:0,parts:[22000,22000,22000,22000]}
 ]},
 {name:"Fim de semana em Paraty",members:[0,2,3],date:"5 e 6 de dezembro",items:[
  {name:"Almoço no centro",type:1,day:6,amount:18750,payer:2,parts:[6250,0,6250,6250]}
 ]}
];
let g=groups[0], view="Viagem", dark=false, timer;
function face(i){
 const [bg,skin,hair,shirt]=[
 ["#f8b5d0","#eba079","#482143","#9758b8"],["#9dd8fc","#a95b3c","#302439","#224a89"],
 ["#c6b5ff","#f7ba8e","#a93e2e","#2d8071"],["#8fd9c9","#c27c56","#22203c","#e56b41"]
 ][i];
 return `<svg class="avatar" aria-hidden="true" viewBox="0 0 48 48">
 <path fill="${bg}" d="M0 0h48v48H0z"/>
 <path fill="${hair}" d="${[
 "M8 39Q3 28 10 16Q13 3 25 6Q37 4 39 19L42 39Z",
 "M10 24Q4 15 10 12Q10 5 17 6Q24 0 28 6Q38 5 36 12Q42 17 36 24Z",
 "M7 41Q11 36 9 21Q10 4 24 5Q41 4 39 26L42 41Z",
 "M11 26Q5 7 15 9Q19 3 32 7L38 6Q41 13 37 18L36 26Z"
 ][i]}"/>
 <path fill="${shirt}" d="M5 49Q9 36 24 36T43 49Z"/>
 <path fill="${skin}" d="M20 29h8v9q-4 5-8 0Z"/>
 <rect fill="${skin}" x="12" y="11" width="24" height="24" rx="11"/>
 <path fill="${hair}" d="${["M10 22Q20 20 24 13L38 21Q35 8 24 9Q10 8 10 22","M10 18Q16 18 18 13Q26 20 36 16L35 10H12Z","M10 20Q16 20 25 12Q28 18 37 20L33 10H15Z","M10 17Q15 14 30 15L36 18V10H12Z"][i]}"/>
 <g fill="#31253c"><circle cx="19" cy="23" r="1.25"/><circle cx="29" cy="23" r="1.25"/></g>
 <path d="M21 28q3 3 6 0" fill="none" stroke="#6c3030" stroke-width="1.4" stroke-linecap="round"/>
 ${i===3?'<path d="M12 21h10v4q-5 5-10 0Zm14 0h10v4q-5 5-10 0Zm-4 2h4" fill="none" stroke="#151426" stroke-width="1.6"/>':""}</svg>`;
}
const stack = group => `<span class="stack"><span class="faces">${group.members.map(face).join("")}</span>${group.members.length} pessoas</span>`;
function theme(on){
 dark=on;
 document.documentElement.classList.toggle("dark",on);
 $("#theme").innerHTML=icon(on?"sol":"lua");
 $("#theme").ariaLabel=on?"Usar tema claro":"Usar tema escuro";
 try{localStorage.setItem("previa-rachai",on?"escuro":"claro")}catch{}
}
function modal(title,body){
 $("#content").innerHTML=`<div class="bar"><h2 id="title">${esc(title)}</h2><button class="round" onclick="dialog.close()" aria-label="Fechar">${icon("sair")}</button></div>`+body;
 dialog.showModal();
 dialog.scrollTop=0;
}
function notify(message){
 clearTimeout(timer);
 $("#notice").textContent=message;
 timer=setTimeout(()=>$("#notice").textContent="",3500);
}
function balances(group){
 const net=names.map(()=>0);
 for(const item of group.items){
  net[item.payer]+=item.amount;
  item.parts.forEach((part,i)=>net[i]-=part);
 }
 for(const t of group.closed||[]) if(t.paid){net[t.from]+=t.value;net[t.to]-=t.value}
 return net;
}
function transfers(){
 const net=balances(g);
 const sorted=sign=>g.members.filter(i=>sign*net[i]>0).sort((a,b)=>sign*(net[b]-net[a])||a-b);
 const pairs=[], receivers=sorted(1);
 for(const from of sorted(-1)){
  while(net[from]<0){
   const to=receivers[0], value=Math.min(-net[from],net[to]);
   pairs.push({from,to,value,key:keys[to]});
   net[from]+=value; net[to]-=value;
   if(!net[to])receivers.shift();
  }
 }
 return pairs;
}
function value(n){
 return `<span class="right ${n>0?"plus":n<0?"minus":"muted"}">${n?`<small>${n>0?"A receber":"A pagar"}</small><b>${money(Math.abs(n))}</b>`:"Em dia"}</span>`;
}
function members(group){
 const net=balances(group);
 return group.members.map(i=>`<button class="row" onclick="person(${i})">${face(i)}<span class="text"><strong>${i===0?"Marina (você)":names[i]}</strong></span>${value(net[i])}</button>`).join("");
}
function itemRow(item,i){
 const people=item.parts.filter(Boolean).length;
 return `<button class="row" onclick="detail(${i})"><span class="tile c${item.type%4}">${icon(item.type)}</span>
 <span class="text"><strong>${esc(item.name)}</strong><small>${who(item.payer)} pagou · ${people===1?"1 pessoa":people+" pessoas"}</small></span><b>${money(item.amount)}</b>${icon("abrir")}</button>`;
}
function trip(){
 let day;
 const items=g.items.map((item,i)=>{
  const label=day===item.day?"":`<span class="section">${item.day} de dezembro</span>`;
  day=item.day;
  return label+itemRow(item,i);
 }).join("");
 const total=sum(g.items.map(item=>item.amount));
 return `<button class="back" onclick="page('Grupos')">${icon("voltar")} Meus grupos</button>
 <section class="hero"><div><h1>${esc(g.name)}</h1><div class="lead">${icon("data")} ${g.date}${g.closed?" · Encerrado":""}</div>
 <button onclick="showPeople()">${stack(g)}${icon("abrir")}</button></div></section>
 <button class="summary" onclick="$('.balance').scrollIntoView({block:'start'})">
 <span class="text"><small>Total do grupo</small><b>${money(total)}</b></span>${value(balances(g)[0])}${icon("abrir")}</button>
 <div class="columns">
 <section class="box"><div class="bar"><h2>Despesas</h2>
 ${g.closed?'<span class="muted">Grupo encerrado</span>':`<button class="primary" onclick="add()">${icon("mais")}Nova despesa</button>`}</div>
 ${items||'<p class="section">Adicione a primeira despesa da viagem.</p>'}</section>
 <aside class="box balance"><div class="total"><h3>Total do grupo</h3><b class="number">${money(total)}</b></div>
 <div class="section">${g.closed?"Saldos em aberto":"Saldos até agora"}</div>${members(g)}
 ${g.closed?'<button class="primary wide" onclick="review()">Ver acertos</button>':`<button class="ghost wide" onclick="review()" ${!total?"disabled":""}>${icon("fechar")}Encerrar grupo</button>`}</aside></div>`;
}
function page(next,index){
 if(index!==undefined)g=groups[index];
 view=next;
 dialog.close();
 $("nav").innerHTML=["Grupos","Amigos","Acertos","Atividade"].map(n=>`<button class="${(n===next||(n==="Grupos"&&next==="Viagem"))?"active":""}" onclick="page('${n}')">${icon(n)}${n}</button>`).join("");
 $("#screen").innerHTML=next==="Viagem"?trip():next==="Grupos"?home():other(next);
 window.scrollTo(0,0);
}
function home(){
 return `<div class="bar" style="margin-top:32px"><h1>Meus grupos</h1><button class="primary" onclick="newGroup()">${icon("mais")}Novo grupo</button></div>
 <div class="trips">${groups.map((group,i)=>`<button class="trip" onclick="page('Viagem',${i})"><span class="art ${i%2?"alt":""}"></span><div>
 <div class="bar"><h2>${esc(group.name)}</h2>${value(balances(group)[0])}</div><span class="muted">${group.closed?"Encerrado":group.date}</span>${stack(group)}</div></button>`).join("")}</div>`;
}

function other(next){
 let rows="";
 if(next==="Amigos"){
  rows=names.slice(1).map((n,j)=>`<button class="row" onclick="person(${j+1})">${face(j+1)}<span class="text">${n}</span>${icon("abrir")}</button>`).join("");
 }else if(next==="Atividade"){
  rows=groups.map((group,i)=>`<h3 class="section">${esc(group.name)}</h3>${group.closed?`<button class="row" onclick="page('Viagem',${i})">Grupo encerrado ${icon("abrir")}</button>`:""}
  ${group.items.map((item,j)=>`<button class="row" onclick="g=groups[${i}];detail(${j})">${face(item.payer)}<span class="text">${who(item.payer)} pagou ${money(item.amount)}<small>${esc(item.name)} · ${item.day} de dezembro</small></span>${icon("abrir")}</button>`).join("")}`).join("");
 }else{
  const directions=[1,-1].map(sign=>{
   const list=groups.flatMap((group,i)=>(group.closed||[]).filter(t=>!t.paid&&(sign===1?t.to:t.from)===0).map(t=>({group,i,t})));
   return `<h3 class="section">${sign===1?"A receber":"A pagar"} · ${money(sum(list.map(l=>l.t.value)))}</h3>
   ${list.map(({group,i,t})=>`<button class="row" onclick="g=groups[${i}];review()">${face(t.from||t.to)}<span class="text">${names[t.from||t.to]}<small>${esc(group.name)}</small></span><b>${money(t.value)}</b>${icon("abrir")}</button>`).join("")}`;
  });
  rows=directions.join("")+'<p class="hint">Aqui aparecem seus acertos pendentes de grupos encerrados.</p>'+groups.map((group,i)=>`<button class="row" onclick="page('Viagem',${i})"><span class="text">${esc(group.name)}<small>${group.closed?"Encerrado":"Em andamento"}</small></span>${icon("abrir")}</button>`).join("");
 }
 return `<div class="box list"><h2>${next}</h2>${rows}</div>`;
}
function person(i){
 modal(names[i],groups.map((group,j)=>group.members.includes(i)?`<button class="row" onclick="page('Viagem',${j})"><span class="text">${esc(group.name)}<small>${group.closed?"Encerrado":"Em andamento"}</small></span>${value(balances(group)[i])}</button>`:"").join("")+'<p class="hint">Os valores representam o saldo da pessoa em cada grupo.</p>');
}
function showPeople(){modal("Quem participa",members(g))}
function account(){
 modal("Minha conta",`<div class="row">${face(0)}<strong class="text">Marina</strong></div>
 <form onsubmit="saveKey(event)"><label>Minha chave Pix<input id="key" value="${esc(keys[0])}" maxlength="77" autocomplete="off" required></label>
 <p class="hint">Use uma chave fictícia nesta prévia. Só quem precisa pagar você recebe a chave no fechamento. Alterações valem para os próximos grupos encerrados.</p>
 <button class="primary wide">Salvar chave</button></form>`);
}
function saveKey(e){
 e.preventDefault();
 if(!$("#key").value.trim())return;
 keys[0]=$("#key").value.trim();
 dialog.close();
 notify("Chave salva nesta prévia");
}
const chooser=(list,creating)=>list.map(i=>`<label class="row">
 <input type="checkbox" name="people" value="${i}" checked ${creating&&i===0?"disabled":""}>
 ${face(i)}<strong>${who(i)}</strong><span data-share="${i}"></span></label>`).join("");
const selected=()=>[...document.querySelectorAll("[name=people]:checked")].map(el=>Number(el.value));
function newGroup(){
 modal("Novo grupo",`<form onsubmit="createGroup(event)"><label>Nome do grupo<input id="name" placeholder="Viagem a Salvador" required maxlength="32"></label>
 <fieldset><legend>Quem vai participar?</legend>${chooser([0,1,2,3],true)}</fieldset>
 <p class="hint" id="warning">Escolha entre os amigos da prévia.</p><button class="primary wide">Criar grupo</button></form>`);
}
function createGroup(e){
 e.preventDefault();
 const name=$("#name").value.trim(), people=selected();
 if(!name||people.length<2){$("#warning").textContent="Dê um nome ao grupo e escolha pelo menos um amigo.";return}
 groups.unshift({name,members:people,items:[],date:"12 de dezembro"});
 page("Viagem",0);
}
function detail(i){
 const item=g.items[i];
 modal(item.name,`<div class="muted">${esc(g.name)} · ${item.day} de dezembro</div>
 <div class="row">${face(item.payer)}<span class="text">${who(item.payer)} pagou</span><b>${money(item.amount)}</b></div>
 <h3 class="section">Como ficou a divisão</h3>${g.members.map(j=>`<div class="row">${face(j)}<span class="text">${who(j)}</span>${item.parts[j]?money(item.parts[j]):'<small>Não participou</small>'}</div>`).join("")}
 ${g.closed?"":`<button class="ghost wide" onclick="add(${i})">Editar despesa</button>`}`);
}
let editing;
let purchaseFields=()=>"";
function add(index){
 if(g.closed)return;
 editing=index;
 const item=g.items[index];
 modal(item?"Editar despesa":"Nova despesa",`<form id="form" onsubmit="saveItem(event)">
 <label>Descrição<input required maxlength="60" id="name" value="${esc(item?.name||"")}" placeholder="Ex. Mercado"></label>
 <div class="actions"><label>Valor (R$)<input id="amount" inputmode="decimal" required placeholder="0,00" value="${item?decimal(item.amount):""}"></label>
 <label>Quem pagou?<select id="payer">${g.members.map(i=>`<option value="${i}" ${i===item?.payer?"selected":""}>${who(i)}</option>`).join("")}</select></label></div>
 ${purchaseFields(item)}
 <label>Como dividir?<select id="mode"><option>Em partes iguais</option><option>Valores personalizados</option></select></label>
 <fieldset><legend><span class="bar">Quem participa?<button type="button" onclick="toggleAll()" id="all">Desmarcar todos</button></span></legend>${chooser(g.members,false)}</fieldset>
 <p id="hint" class="hint" aria-live="polite"></p><button class="primary wide" id="save">Salvar despesa</button></form>`);
 if(item){
  for(const el of document.querySelectorAll("[name=people]"))el.checked=!!item.parts[el.value];
  if(item.custom)$("#mode").selectedIndex=1;
 }
 $("#form").oninput=split;
 split();
}
function toggleAll(){
 const checked=selected().length!==g.members.length;
 for(const el of document.querySelectorAll("[name=people]"))el.checked=checked;
 split();
}
function decimal(n){return (n/100).toFixed(2).replace(".",",")}
function readAmount(v){
 const str=v.trim().replace(/^R\$\s*/,"");
 if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(str)&&!/^\d+\.\d{1,2}$/.test(str))return 0;
 const [a,b=""]=(/^\d+\.\d{1,2}$/.test(str)?str:str.replaceAll(".","")).split(/[.,]/);
 const n=Number(a)*100+Number(b.padEnd(2,"0"));
 return n<=999999999? n:0;
}
function split(){
 const ids=selected(), amount=readAmount($("#amount").value), custom=$("#mode").selectedIndex===1;
 const parts=names.map(()=>0);
 $("#all").textContent=ids.length===g.members.length?"Desmarcar todos":"Selecionar todos";
 for(const i of g.members){
  const field=$('[data-share="'+i+'"]'), at=ids.indexOf(i);
  if(at<0){field.innerHTML="";continue}
  if(custom){
   if(!field.firstElementChild)field.innerHTML=`<input type="text" aria-label="Parte de ${names[i]}" inputmode="decimal" placeholder="0,00" value="${editing===undefined?"":decimal(g.items[editing].parts[i])}">`;
   parts[i]=readAmount(field.firstElementChild.value);
  }else{
   parts[i]=Math.floor(amount/ids.length)+(at<amount%ids.length?1:0);
   field.textContent=money(parts[i]);
  }
 }
 const diff=amount-sum(parts);
 const error=!amount?"Informe o valor da despesa.":!ids.length?"Escolha pelo menos uma pessoa.":diff?`${diff>0?"Faltam":"Sobram"} ${money(Math.abs(diff))} para fechar a divisão.`:ids.some(i=>!parts[i])?"Cada participante deve ter uma parte maior que zero.":"";
 $("#hint").textContent=error||`${ids.length} de ${g.members.length} pessoas participam. Total de ${money(amount)}.`;
 $("#save").disabled=!!error||!$("#name").value.trim();
 return {amount,parts,custom};
}
function saveItem(e){
 e.preventDefault();
 const data=split();
 if($("#save").disabled||g.closed)return;
 const item={day:12,type:4,...g.items[editing],...data,name:$("#name").value.trim(),payer:Number($("#payer").value)};
 if($("#category")){
  item.type=Number($("#category").value);
  item.day=Number($("#purchase-day").value);
 }
 if(editing===undefined)g.items.unshift(item);else g.items[editing]=item;
 if($("#purchase-day"))g.items.sort((a,b)=>b.day-a.day);
 page("Viagem");
 notify("Despesa salva e saldos atualizados");
}

function review(){
 const done=!!g.closed;
 const pairs=g.closed||transfers();
 const senders=[...new Set(pairs.map(t=>t.from))];
 const left=pairs.filter(t=>!t.paid);
 modal(done?"Acertos da viagem":"Encerrar grupo?",`<p><b>${esc(g.name)}</b> · ${money(sum(g.items.map(x=>x.amount)))} em despesas</p>
 <p class="muted">${done?left.length?"As despesas estão fechadas. Só confirme os valores que você já recebeu.":"Tudo em dia. Não há pagamentos pendentes.":"Confira quem paga a quem. Ao encerrar, as despesas ficam bloqueadas e cada pessoa que deve recebe uma mensagem privada."}</p>
 ${pairs.map((t,i)=>`<div class="row">${face(t.from)}<span class="text"><strong>${names[t.from]} → ${names[t.to]}</strong>
 <small>${t.paid?"Recebido":done?"Aguardando pagamento":"Por Pix"}</small></span><b>${money(t.value)}</b>
 ${done&&!t.paid&&t.to===0?`<button class="ghost" onclick="confirmReceipt(${i})">Recebi</button>`:""}</div>`).join("")}
 ${senders.length?`<h3 class="section">${done?"Mensagens simuladas":"Prévia das mensagens"}</h3>
 ${senders.map(id=>`<button class="row" onclick="message(${id})"><span class="text">Mensagem para ${names[id]}</span>${icon("abrir")}</button>`).join("")}`:""}
 <div class="hint">Simulação da tela de cada pessoa. Nenhum aviso será enviado.</div>
 ${done?'<button class="ghost wide" onclick="dialog.close()">Voltar</button>':`<button class="primary wide" onclick="closeGroup()">${senders.length?"Encerrar e avisar":"Encerrar grupo"}</button>`}`);
}
function closeGroup(){
 if(g.closed)return;
 g.closed=transfers();
 page("Viagem");review();
}
function confirmReceipt(i){
 const t=g.closed[i];
 if(t.to||t.paid)return;
 modal("Confirmar recebimento?",`<p>Você recebeu <b>${money(t.value)}</b> de ${names[t.from]}? Confira no seu banco antes de confirmar.</p>
 <button class="primary wide" onclick="g.closed[${i}].paid=true;page('Viagem');review()">Sim, recebi</button><button class="ghost wide" onclick="review()">Voltar</button>`);
}
function message(id){
 const pairs=(g.closed||transfers()).filter(t=>t.from===id&&!t.paid);
 const msg=`Oi, ${names[id]}! Fechamos o grupo “${g.name}”. Seu total a pagar é de ${money(sum(pairs.map(t=>t.value)))}.\n\n${pairs.map(t=>`${money(t.value)} para ${names[t.to]}\nChave Pix de ${names[t.to]} — ${t.key}`).join("\n\n")}\n\nConfira o nome de quem vai receber antes de fazer o Pix.`;
 modal("Mensagem para "+names[id],`<p class="muted">Prévia privada no Rachaí · ${g.closed?"Saldo em aberto":"Antes de encerrar"}</p>
 ${pairs.length?`<div class="callout"><p>${esc(msg)}</p></div><button class="primary wide" onclick="draft(${id})">Preparar para WhatsApp</button>`:"<p>Esta pessoa já acertou tudo.</p>"}
 <button class="ghost wide" onclick="review()">Voltar aos acertos</button>`);
 window.draft=()=>{
  modal("Compartilhar pelo WhatsApp",`<p>Revise a mensagem individual para ${names[id]}. Nesta prévia você pode copiar o texto, sem abrir o WhatsApp.</p><textarea rows="8" id="draft">${esc(msg)}</textarea>
  <button class="primary wide" id="copy">Copiar mensagem</button><button class="ghost wide" onclick="review()">Voltar</button>`);
  $("#copy").onclick=async()=>{
   try{await navigator.clipboard.writeText($("#draft").value);$("#copy").textContent="Mensagem copiada"}
   catch{$("#draft").select();$("#copy").textContent="Texto selecionado para copiar"}
  };
 };
}
dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close()});
$("#profile").innerHTML=face(0);
try{dark=localStorage.getItem("previa-rachai")==="escuro"}catch{}
theme(dark);
page("Viagem");
