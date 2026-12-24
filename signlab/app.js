import { cases, payload } from './cases.js'
const $=id=>document.getElementById(id)
const icon=name=>'<svg aria-hidden="true"><use href="/icons.svg#'+name+'"></use></svg>'
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i))
const byGroup={'预测市场':'arrows-exchange','借贷协议':'building-bank','兑换订单':'coins','智能钱包':'wallet',Hyperliquid:'bolt'}
const grades=['完整解析','部分解析','仅原文','未弹窗']
const checks=['circle-check','circle-half-2','code','ban']
const results=new Map()
const main=document.querySelector('main')
let index=0,raw=false,ungraded=false,busy=false,active=null,timer
function toast(s){clearTimeout(timer);$('toast').textContent=s;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,3100)}
function report(item){return results.get(item.id)||{response:'尚未测试',grade:''}}
function save(item,data){results.set(item.id,{...report(item),...data});render()}
function current(){return cases[index]}
function num(n){return String(n).padStart(2,'0')}
function makeButton(text,fn,cls=''){const b=document.createElement('button');b.textContent=text;b.className=cls;b.onclick=fn;return b}
function list(){
  const search=$('search').value.trim().toLowerCase(),nav=$('list')
  const visible=cases.filter(c=>(!ungraded||!report(c).grade)&&[c.title,c.primaryType,c.protocol,c.group,...c.rows.flat()].join(' ').toLowerCase().includes(search))
  nav.replaceChildren()
  $('count').textContent=visible.length
  for(const [name,glyph] of Object.entries(byGroup)){
    const rows=visible.filter(c=>c.group===name)
    if(!rows.length)continue
    const group=document.createElement('div');group.className='group'
    group.innerHTML=icon(glyph)+name+'<span class="push"></span><b>'+rows.length+'</b>';nav.append(group)
    for(const c of rows){
      const mark=grades.indexOf(report(c).grade)
      const b=makeButton('',()=>select(c.id-1),'row'+(c===current()?' current':''))
      b.setAttribute('aria-current',String(c===current()))
      b.innerHTML='<span class="num">'+num(c.id)+'</span><span>'+c.title+'<small>'+c.protocol+'</small></span><span class="push"></span>'+icon(mark<0?'circle-dashed':checks[mark])
      if(mark>=0){b.lastChild.classList.add('marked');b.title=grades[mark]}
      b.disabled=busy
      nav.append(b)
    }
  }
  if(!visible.length)nav.append(makeButton('没有匹配项，重置筛选',()=>{$('search').value='';ungraded=false;render()},'link'))
  $('filter').classList.toggle('on',ungraded)
  $('filter').textContent=ungraded?'查看全部':'仅未核对'
}
function select(i){
  if(busy||!cases[i])return
  index=i;main.classList.remove('open');render()
  const row=document.querySelector('.current')
  if(row&&row.offsetParent) {
    const pane=$('list'),a=row.getBoundingClientRect(),b=pane.getBoundingClientRect()
    if(a.top<b.top||a.bottom>b.bottom)pane.scrollTop+=a.top-b.top-55
  }
  if(matchMedia('(max-width:760px)').matches) window.scrollTo(0,0)
}
function data(){return payload(current(),active?.chain)}
function render(){
  const c=current(),r=report(c)
  $('acct').textContent=active?active.account.slice(0,6)+'…'+active.account.slice(-4):'连接钱包'
  $('network').textContent=active?'链 ID '+active.chain:'本地测试'
  $('title').textContent=c.title;$('type').textContent=c.primaryType
  $('category').textContent=c.group;$('protocol').textContent=c.protocol
  $('pos').textContent=num(c.id)+' / '+cases.length
  $('hint').textContent=c.hint;$('graphic').innerHTML=icon(c.id<=2?'key':byGroup[c.group])
  $('prev').disabled=busy||index===0;$('next').disabled=busy||index===cases.length-1
  $('fields').replaceChildren()
  for(const [key,val] of c.rows){
    const row=document.createElement('div'),v=document.createElement('strong')
    row.className='field';v.textContent=val;row.append(key,v);$('fields').append(row)
  }
  $('raw').classList.toggle('active',raw);$('overview').classList.toggle('active',!raw)
  $('fields').hidden=raw;$('json').hidden=!raw
  const value=JSON.stringify(data(),null,2)
  if($('json').textContent!==value){
    $('json').replaceChildren()
    for(const s of value.split(/("[a-zA-Z0-9_:]+"(?=:))/g)){
      if(s[0]==='"'){const v=document.createElement('span');v.textContent=s;$('json').append(v)}
      else $('json').append(s)
    }
    $('json').scrollTop=0
  }
  $('status').textContent=busy?'等待钱包响应…':r.response
  $('signlabel').textContent=busy?'等待钱包…':active?'发起签名测试':'连接测试钱包'
  $('connect').disabled=$('sign').disabled=$('reset').disabled=busy
  $('grades').replaceChildren()
  grades.forEach((grade,i)=>{
    const b=makeButton('',()=>save(c,{grade:r.grade===grade?'':grade}),r.grade===grade?'chosen':'')
    b.setAttribute('aria-pressed',String(grade===r.grade));b.innerHTML=icon(checks[i])+grade;b.disabled=busy
    $('grades').append(b)
  })
  $('progress').textContent='已核对 '+[...results.values()].filter(x=>x.grade).length+' / '+cases.length
  list()
}
function modal(title,text){
  $('dialogTitle').textContent=title
  const p=document.createElement('p');p.textContent=text;$('dialogBody').replaceChildren(p)
  if(!$('dialog').open)$('dialog').showModal()
}
$('close').onclick=()=>$('dialog').close()
const injected=new Map()
window.addEventListener('eip6963:announceProvider',e=>{
  const {provider,info}=e.detail||{}
  if(typeof provider?.request==='function'&&typeof info?.name==='string')injected.set(provider,info.name.slice(0,60))
})
function discover(){window.dispatchEvent(new Event('eip6963:requestProvider'))}
discover()
function disconnect(){
  if(active)for(const key of ['accountsChanged','chainChanged','disconnect']) active.provider.removeListener?.(key,changed)
  active=null;render()
}
function changed(){disconnect();toast('钱包或网络已变化，请重新连接。')}
function chainId(v){const id=Number(v);if(!Number.isSafeInteger(id)||id<=0)throw Error();return id}
function errorText(e){
  if(+e?.code===4001)return '用户已拒绝'
  if(+e?.code===-32002)return '已有待处理请求'
  if([4200,-32601].includes(+e?.code))return '钱包不支持此方法'
  return '请求失败'+(Number.isInteger(e?.code)?' ('+e.code+')':'')
}
async function connect(provider,name){
  if(busy)return
  $('dialog').close();busy=true;render()
  try{
    const [account]=await provider.request({method:'eth_requestAccounts'})
    const chain=chainId(await provider.request({method:'eth_chainId'}))
    if(!/^0x[\da-f]{40}$/i.test(account))throw Error()
    active={provider,name,account,chain}
    for(const key of ['accountsChanged','chainChanged','disconnect'])provider.on?.(key,changed)
    toast('已连接。点击发起签名测试，逐项核对。')
  }catch(e){disconnect();toast('连接未完成 · '+errorText(e))}
  finally{busy=false;render()}
}
function picker(){
  if(busy)return
  if(active){
    modal(active.name,active.account+' · 链 ID '+active.chain+'。切换钱包前请导出已有记录。')
    $('dialogBody').append(makeButton('断开本页连接',()=>{disconnect();$('dialog').close()}));return
  }
  discover()
  const choices=new Map(injected)
  const legacy=window.ethereum?.providers
  if(Array.isArray(legacy))legacy.forEach((p,i)=>{if(!choices.has(p))choices.set(p,'注入钱包 '+(i+1))})
  if(!choices.size&&window.ethereum?.request)choices.set(window.ethereum,'浏览器钱包')
  if(!choices.size){
    modal('未检测到钱包','请在已启用钱包扩展的浏览器里打开本页。可先浏览用例或复制 JSON 到你们的离线解析器。')
    $('dialogBody').append(makeButton('重新检测',picker));return
  }
  modal('选择测试钱包','仅连接空的测试账户。页面不会自动发起签名，也不会切换网络。')
  for(const [provider,name] of choices)$('dialogBody').append(makeButton(name,()=>connect(provider,name)))
}
async function sign(){
  if(!active)return picker()
  if(busy||!['127.0.0.1','localhost'].includes(location.hostname)||window.top!==window)return
  const session=active,c=current(),typed=data()
  const {provider,account,chain}=session
  busy=true;render()
  try{
    const [id,addresses]=await Promise.all(['eth_chainId','eth_accounts'].map(method=>provider.request({method})))
    if(active!==session||chainId(id)!==chain||addresses[0]?.toLowerCase()!==account.toLowerCase())return changed()
    if(typed.domain.name!=='SignLab LOCAL TEST'||!/^0x0{40}$/.test(typed.domain.verifyingContract))throw Error()
    // Discard the response immediately; no log, storage, clipboard or network sink.
    const ok=await provider.request({method:'eth_signTypedData_v4',params:[account,JSON.stringify(typed)]})
      .then(v=>typeof v==='string'&&/^0x[0-9a-f]+$/i.test(v))
    save(c,{response:active!==session?'连接已变更':ok?'已返回签名，已丢弃':'未返回有效数据',chain})
  }catch(e){save(c,{response:errorText(e),chain})}
  finally{busy=false;render()}
}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(data(),null,2));toast('已复制测试 JSON')}catch{raw=true;render();toast('请手动复制签名原文')}}
$('prev').onclick=()=>select(index-1);$('next').onclick=()=>select(index+1)
$('raw').onclick=()=>{raw=true;render()};$('overview').onclick=()=>{raw=false;render()}
$('pick').onclick=()=>{main.classList.toggle('open');window.scrollTo(0,0)}
$('hide').onclick=()=>main.classList.remove('open')
$('search').oninput=list;$('filter').onclick=()=>{ungraded=!ungraded;list()}
$('reset').onclick=()=>{
  modal('清空本次记录？','将删除此页面内存中的钱包响应状态和手动标记。')
  $('dialogBody').append(makeButton('确认清空',()=>{results.clear();render();$('dialog').close()}))
}
$('export').onclick=()=>{
  const reportData=cases.map(c=>({id:c.id,protocol:c.protocol,title:c.title,primaryType:c.primaryType,...report(c)}))
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(reportData,null,2)],{type:'application/json'}))
  a.download='signlab-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('connect').onclick=picker;$('sign').onclick=sign
render()
