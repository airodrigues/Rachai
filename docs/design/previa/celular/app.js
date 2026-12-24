"use strict";
const query=new URLSearchParams(location.search);
const labels=["Postal","Turma","Pulso","Postal + Pulso"];
const version=labels[Number(query.get("v"))-1]?Number(query.get("v")):1;
const label=labels[version-1];
const combined=version===4;
const postalList=version===1||combined;
document.title="Rachaí · "+label;
document.documentElement.classList.add("v"+version);
const dock=$("#dock");
Object.assign(icons,{
 menu:"M5 12h.3M12 12h.3M19 12h.3M5 11a1 1 0 1 1 0 2 1 1 0 1 1 0-2m7 0a1 1 0 1 1 0 2 1 1 0 1 1 0-2m7 0a1 1 0 1 1 0 2 1 1 0 1 1 0-2",
 down:"m6 9 6 6 6-6",trend:"m5 18 13-13M6 5h12v12", incoming:"M18 6 6 18m11 0H6V7",
 check:"m5 12 4 4L19 6",graph:"M5 19V9m7 10V4m7 15v-7", filter:"M3 7h4m4 0h10M3 17h10m4 0h4M9 5a2 2 0 1 0 .1 0M15 15a2 2 0 1 0 .1 0",
 grid:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
 search:"M10 3a7 7 0 1 0 .1 0M15 15l6 6",
 wallet:"M20 8V6q0-2-2-2H6a3 3 0 0 0 0 6h15v10H6q-3 0-3-3V7m18 6h-4a2 2 0 0 0 0 4h4",
 list:"M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1",
 pin:"M12 22Q4 14 4 9a8 8 0 0 1 16 0q0 5-8 13M12 6a3 3 0 1 0 .1 0",
 arrow:"M4 12h16m-7-7 7 7-7 7"
});
const photos=["1494790108377-be9c29b29330","1500648767791-00dcc994a43e","1534528741775-53994a69daeb","1506794778202-cad84cf45f1d"];
if(version!==2)face=i=>`<img alt="" class="avatar" src="${photos[i]}.jpg">`;
const amount=n=>money(n).replace("R$","<em>R$</em>");
const people=item=>item.parts.filter(Boolean).length;
const initials=()=>g.members.map(i=>face(i)).join("");
const total=()=>sum(g.items.map(item=>item.amount));
const accountBalance=()=>balances(g)[0];
const personal=()=>accountBalance()>0?"A receber":accountBalance()<0?"A pagar":"Em dia";
const textBalance=()=>accountBalance()>0?"Você recebe":accountBalance()<0?"Você paga":"Em dia";
const current=()=>money(Math.abs(accountBalance()));
const action=(k,text,fn,cls="")=>`<button class="hit ${cls}" onclick="${fn}" aria-label="${text}">${icon(k)}</button>`;
const more=()=>action("menu","Opções do grupo","options()");
const switcher=()=>action(dark?"sol":"lua",dark?"Usar tema claro":"Usar tema escuro","toggle()");
const back=()=>action("voltar","Meus grupos","page('Grupos')");
const shortDate=()=>g.date.replace("de dezembro","dez");
const categories=["Mercado","Alimentação","Transporte","Hospedagem","Outros"];
// O exemplo de viagem está em dezembro e termina no dia 12.
const demoDay=12;
const recentDays=Array.from({length:5},(_,i)=>demoDay-4+i);
if(combined)purchaseFields=function(item){
 const date=item?.day??day??demoDay;
 const type=item?.type??4;
 return `<div class="actions"><label>Categoria<select id="category">${categories.map((name,i)=>`<option value="${i}" ${i===type?"selected":""}>${name}</option>`).join("")}</select></label>
 <label>Dia<select id="purchase-day">${[...new Set([...recentDays,date])].sort((a,b)=>b-a).map(n=>`<option value="${n}" ${n===date?"selected":""}>${n} de dez.</option>`).join("")}</select></label></div>`;
};
const nameAndDate=()=>`<h1>${esc(g.name)}</h1><span class="date">${g.date}${g.closed?" · Encerrado":""}</span>`;
let pane="Despesas", friend=null, day=null;
function applyNight(n){
 dark=n;
 document.documentElement.classList.toggle("dark",n);
 document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
 if(view==="Viagem")render();else renderOther(view);
}
function toggle(){
 if(parent!==window)parent.postMessage({toggleRachai:!dark},"*");
 else applyNight(!dark);
}
addEventListener("message",e=>{
 if(e.source===parent&&typeof e.data?.rachaiTheme==="boolean"&&dark!==e.data.rachaiTheme)applyNight(e.data.rachaiTheme);
});
function options(){
 const items=[["Amigos","Participantes","showPeople()"],["wallet","Minha chave Pix","account()"],["Atividade","Atividade","page('Atividade')"],["Grupos","Meus grupos","page('Grupos')"]];
 modal(g.name,`${items.map(([k,t,f])=>`<button class="row" onclick="${f}">${icon(k)}<span class="text">${t}</span>${icon("abrir")}</button>`).join("")}
 ${closeButton()}<p class="hint">Prévia ${label} · Só dados fictícios. Não há envio de mensagens.</p>
 <div class="bar"><button onclick="location.reload()">Reiniciar</button><a href="index.html" target="_top">Comparar versões</a></div>`);
}
function closeButton(){
 return `<button class="primary wide" onclick="review()" ${g.items.length?"":"disabled"}>${icon("fechar")}${g.closed?"Ver acertos":"Encerrar grupo"}</button>`;
}
function setPane(n){
 pane=n;friend=null;day=null;
 render();
}
function renderOther(next){
 const pageContent=next==="Grupos"?home():other(next);
 $("#screen").innerHTML=`<div class="bar subhead">${action("voltar","Voltar à viagem","page('Viagem')")}<b>Rachaí</b>${switcher()}</div><div class="sub">${pageContent}</div>`;
 dock.innerHTML=`<button class="primary wide" onclick="page('Viagem')">${icon("voltar")} Voltar à viagem</button>`;
}
page=function(next,index){
 if(index!==undefined)g=groups[index];
 view=next;pane="Despesas";friend=null;day=null;
 dialog.close();
 if(next==="Viagem")render();else renderOther(next);
 window.scrollTo(0,0);
};
function render(){
 $("#screen").innerHTML=[postal,turma,pulso,pulso][version-1]();
 const addButton=g.closed?`<button class="launch" onclick="review()">${icon("Acertos")}Ver acertos</button>`:
   `<button class="launch" onclick="add()" aria-label="Nova despesa">${icon("mais")}${version===2?"":"Nova despesa"}</button>`;
 const tab=(k,t,fn,on)=>`<button class="tab ${on?"selected":""}" onclick="${fn}">${icon(k)}${t}</button>`;
 if(version===1)dock.innerHTML=tab("Grupos","Grupos","page('Grupos')")+addButton+tab("Acertos","Acertos","review()");
 if(version===2)dock.innerHTML=tab("Grupos","Grupos","page('Grupos')")+tab("4","Despesas","setPane('Despesas');window.scrollTo(0,0)",pane==="Despesas")+addButton+tab("wallet","Saldos","setPane('Saldos');window.scrollTo(0,0)",pane==="Saldos")+tab("Amigos","Amigos","page('Amigos')");
 if(version===3)dock.innerHTML=addButton+`<button class="finish" onclick="review()" ${g.items.length?"":"disabled"}>${icon(g.closed?"Amigos":"fechar")}${g.closed?"Pagamentos":"Encerrar"}</button>`;
 if(combined){
  const end=g.closed?tab("Amigos","Pessoas","showPeople()"):tab("fechar","Encerrar","review()");
  dock.innerHTML=tab("Grupos","Grupos","page('Grupos')")+addButton+end;
 }
 if(!g.items.length)for(const b of dock.querySelectorAll('[onclick="review()"]'))b.disabled=true;
 if(g.closed&&version===3)dock.innerHTML=addButton;
 if(g.closed&&version===1)dock.innerHTML=tab("Grupos","Grupos","page('Grupos')")+addButton+tab("Amigos","Pessoas","showPeople()");
 if(g.closed&&version===2)dock.querySelector(".launch").innerHTML=icon("Acertos");
}
function tabs(){
 return `<div class="tabs">${["Despesas","Saldos","Acertos"].map(t=>`<button aria-pressed="${pane===t}" onclick="setPane('${t}')">${t}</button>`).join("")}</div>`;
}
function payList(){
 const pairs=g.closed||transfers();
 return `<div class="ledger"><p class="hint">${g.closed?"Valores do fechamento":"Se a viagem terminasse agora"}</p>
 ${pairs.map(t=>`<div class="row">${face(t.from)}<span class="text">${names[t.from]} → ${names[t.to]}${t.paid?"<small>Recebido</small>":""}</span><b>${money(t.value)}</b></div>`).join("")||"Tudo em dia."}${closeButton()}</div>`;
}
function ledger(){
 return `<div class="ledger"><div class="bar"><h3>Saldos do grupo</h3><button onclick="showPeople()" class="hit" aria-label="Participantes">${icon("Amigos")}</button></div>
 ${members(g)}${closeButton()}</div>`;
}
function list(){
 if(pane==="Saldos")return ledger();
 if(pane==="Acertos")return payList();
 let last=0;
 let rows="";
 g.items.forEach((item,i)=>{
  if(friend!==null&&!item.parts[friend]&&friend!==item.payer)return;
  if(day!==null&&item.day!==day)return;
  if(version!==3&&last!==item.day&&day===null){
   rows+=`<h3 class="day">${item.day} de dezembro</h3>`;
   last=item.day;
  }
  const subtitle=version===3?(item.parts[0]?"Sua parte · "+money(item.parts[0]):"Você não participou"):`${who(item.payer)} pagou · ${people(item)} ${people(item)===1?"pessoa":"pessoas"}`;
  const tile=postalList?`<span class="tile c${item.type%4}" aria-label="${categories[item.type]}" role="img">${icon(item.type)}</span>`:version===2?face(item.payer):`<span class="cal">${item.day}<span>DEZ</span></span>`;
  rows+=`<button class="entry" onclick="detail(${i})">${tile}
   <span class="copy"><strong>${esc(item.name)}</strong><small>${subtitle}</small></span>
   <b>${money(item.amount)}</b></button>`;
 });
 return `<div class="entries">${rows||'<p class="hint">Nenhuma despesa por aqui.</p>'}</div>`;
}
function postal(){
 return `<section class="photo">
 <div class="tools">${back()}<span>Rachaí</span>${switcher()}${more()}</div>
 <div class="place"><h1>${esc(g.name)}</h1>
 <button onclick="showPeople()"><span class="faces">${initials()}</span><span>${shortDate()} · ${g.members.length} pessoas</span></button></div></section>
 <section class="sheet"><button class="ticket" onclick="setPane('Saldos')">
 <span><small>Total da viagem</small><b>${amount(total())}</b></span>
 <span><small>${textBalance()}</small><b class="${accountBalance()<0?"minus":"plus"}">${amount(Math.abs(accountBalance()))}</b></span>
 </button>${tabs()}${list()}</section>`;
}
function pick(i){
 friend=friend===i?null:i;pane="Despesas";render();
}
function turma(){
 return `<div class="tools">${back()}<b>Rachaí</b>${switcher()}${more()}</div>
 <div class="gang"><div class="heading">${nameAndDate()}</div>
 <div class="friends">${g.members.map(i=>`<button onclick="pick(${i})" aria-pressed="${friend===i}" aria-label="Filtrar por ${names[i]}">${face(i)}${who(i)}</button>`).join("")}</div>
 <button class="sunbox" onclick="setPane('Saldos')"><span><small>Total da turma</small><b>${amount(total())}</b>
 <span class="credit">${icon(accountBalance()>=0?"incoming":"trend")}${textBalance()} ${current()}</span></span><img alt="" src="sol.svg"></button>
 <div class="bar intro"><h2>${pane==="Despesas"?friend===null?"Quem pagou o quê?":friend===0?"Suas despesas":"Despesas de "+names[friend]:"Por pessoa"}</h2>
 ${friend!==null?'<button onclick="pick(null)">Ver todas</button>':`<button onclick="setPane('${pane==="Despesas"?"Saldos":"Despesas"}')">${pane==="Despesas"?"Saldos":"Despesas"} ${icon("arrow")}</button>`}</div>
 ${list()}</div>`;
}
function filterDay(n){
 day=n===day?null:n;pane="Despesas";render();
}
function pulso(){
 const days=recentDays;
 const sums=days.map(n=>sum(g.items.filter(item=>item.day===n).map(item=>item.amount)));
 const peak=Math.max(1,...sums);
 const spent=day===null?total():sums[days.indexOf(day)];
 return `<div class="tools">${back()}<button class="picker" onclick="page('Grupos')">${esc(g.name)} ${icon("down")}</button>${switcher()}${more()}</div>
 <div class="pulse">
 <div class="chart"><div class="chart-title"><div><small>${day===null?"Total da viagem":day+" de dezembro"}</small><h1>${amount(spent)}</h1></div>
 <button onclick="showPeople()" aria-label="Participantes" class="faces">${initials()}</button></div>
 <div class="bars">${days.map((n,i)=>`<button onclick="filterDay(${n})" aria-label="${n} de dezembro, ${money(sums[i])}" aria-pressed="${day===n}" class="${day!==null&&day!==n?"dim":""}"><span class="${sums[i]?"":"zero"}" style="height:${Math.max(2,60*sums[i]/peak)}px"></span>${n} dez</button>`).join("")}</div></div>
 <button class="mine ${accountBalance()<0?"outgoing":""}" onclick="setPane('Saldos')"><span class="coin">${icon(accountBalance()>=0?"incoming":"trend")}</span>${textBalance()}<b class="${accountBalance()<0?"minus":"plus"}">${current()}</b>${icon("abrir")}</button>
 ${tabs()}${day===null?"":`<div class="bar active-day">${day} de dezembro <button onclick="filterDay(null)">Todos os dias</button></div>`}${list()}</div>`;
}
view="Viagem";
applyNight(query.get("tema")==="escuro");
if(parent!==window)parent.postMessage({ready:true},"*");
