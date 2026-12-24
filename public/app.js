import {setupDiscovery,walletContext} from './wallets.js'
import { cases, payload, reference, addressFields, addressChanges, reviewRows } from './cases.js'
const $=id=>document.getElementById(id)
const icon=name=>'<svg aria-hidden="true"><use href="/icons.svg#'+name+'"></use></svg>'
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i))
const byGroup={'预测市场':'arrows-exchange','借贷协议':'building-bank','兑换订单':'coins','智能钱包':'wallet',Hyperliquid:'bolt'}
const grades=['完整解析','部分解析','仅原文','未弹窗']
const checks=['circle-check','circle-half-2','code','ban']
const results=new Map()
const overrides=new Map()
const main=document.querySelector('main')
const context=walletContext(window)
let index=0,raw=false,ungraded=false,busy=false,active=null,timer
function toast(s){clearTimeout(timer);$('toast').textContent=s;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,3100)}
function report(item){return results.get(item.id)||{response:'尚未测试',grade:''}}
function save(item,data){results.set(item.id,{...report(item),...data});render()}
function current(){return cases[index]}
function num(n){return String(n).padStart(2,'0')}
function makeButton(text,fn,cls=''){const b=document.createElement('button');b.textContent=text;b.className=cls;b.onclick=fn;return b}
function list(){
  const search=$('search').value.trim().toLowerCase(),nav=$('list')
  const visible=cases.filter(c=>(!ungraded||!report(c).grade)&&[c.title,c.primaryType,c.protocol,c.group,...c.rows.flat(),...addressFields(c).map(f=>f.label)].join(' ').toLowerCase().includes(search))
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
function data(){return payload(current(),active?.chain,overrides.get(current().id))}
function renderAddresses(c,typed){
  const ref=reference(c),changes=overrides.get(c.id)||{}
  $('ref').textContent=changes.verifyingContract?'自定义验签合约 · 链 ID '+typed.domain.chainId:ref.name
  $('address').textContent=typed.domain.verifyingContract
  $('changedFields').replaceChildren()
  for(const {key,label} of addressFields(c)){
    if(key==='verifyingContract'||!changes[key])continue
    const row=document.createElement('div'),name=document.createElement('span'),value=document.createElement('code')
    row.className='address-row custom'
    name.textContent=label+'（自定义）';value.textContent=changes[key]
    row.append(name,value);$('changedFields').append(row)
  }
  $('edit').disabled=$('restore').disabled=busy
  $('restore').hidden=!overrides.has(c.id)
  $('warning').hidden=!active||!ref.chainId||active.chain===ref.chainId
  $('warning').textContent='钱包当前链为 '+active?.chain+'，用例参考链为 '+ref.chainId+'。如需切换，请在扩展里切链后重新连接。'
}
function render(){
  const c=current(),r=report(c),typed=data()
  $('acct').textContent=active?active.account.slice(0,6)+'…'+active.account.slice(-4):'连接币安钱包'
  const useBinance=!active||active.binance
  $('walletIcon').innerHTML=icon(useBinance?'brand-binance':'wallet')
  $('connect').classList.toggle('binance',useBinance)
  $('network').textContent=active?'链 ID '+active.chain:context.label
  $('title').textContent=c.title;$('type').textContent=c.primaryType
  $('category').textContent=c.group;$('protocol').textContent=c.protocol
  $('pos').textContent=num(c.id)+' / '+cases.length
  $('hint').textContent=c.hint;$('graphic').innerHTML=icon(c.id<=2?'key':byGroup[c.group])
  $('prev').disabled=busy||index===0;$('next').disabled=busy||index===cases.length-1
  $('fields').replaceChildren()
  for(const [key,val,editable] of reviewRows(c,typed)){
    const row=document.createElement('div'),v=document.createElement('strong')
    row.className='field';v.textContent=val;row.append(key,v);$('fields').append(row)
    if(editable){
      row.classList.add('editable')
      const btn=makeButton('修改 '+editable,()=>editAddresses(editable),'link')
      btn.disabled=busy;row.append(btn)
    }
  }
  $('raw').classList.toggle('active',raw);$('overview').classList.toggle('active',!raw)
  $('fields').hidden=raw;$('json').hidden=!raw
  const value=JSON.stringify(typed,null,2)
  if($('json').textContent!==value){
    $('json').replaceChildren()
    for(const s of value.split(/("[a-zA-Z0-9_:]+"(?=:))/g)){
      if(s[0]==='"'){const v=document.createElement('span');v.textContent=s;$('json').append(v)}
      else $('json').append(s)
    }
    $('json').scrollTop=0
  }
  renderAddresses(c,typed)
  $('status').textContent=!context.allowed?'请在独立标签页打开 HTTPS 站点或本机测试页':busy?'等待钱包响应…':r.response
  $('signlabel').textContent=!context.allowed?'仅预览':busy?'等待钱包…':active?'发起签名测试':'连接币安钱包'
  $('connect').disabled=$('sign').disabled=busy||!context.allowed
  $('reset').disabled=busy
  $('grades').replaceChildren()
  grades.forEach((grade,i)=>{
    const b=makeButton('',()=>save(c,{grade:r.grade===grade?'':grade}),r.grade===grade?'chosen':'')
    b.setAttribute('aria-pressed',String(grade===r.grade));b.innerHTML=icon(checks[i])+grade;b.disabled=busy
    $('grades').append(b)
  })
  $('progress').textContent='已核对 '+[...results.values()].filter(x=>x.grade).length+' / '+cases.length
  list()
}
function setAddresses(c,changes){
  if(busy||current()!==c)return
  if(JSON.stringify(overrides.get(c.id)||{})===JSON.stringify(changes))return
  const custom=Object.keys(changes).length>0
  if(custom)overrides.set(c.id,changes)
  else overrides.delete(c.id)
  const cleared=results.delete(c.id)
  render()
  toast((custom?'已应用自定义地址':'已恢复默认地址')+(cleared?'，已清除该用例的旧记录':''))
}
function editAddresses(focus='verifyingContract'){
  if(busy)return
  const c=current(),fields=addressFields(c),changes=overrides.get(c.id)||{}
  $('editTitle').textContent='编辑地址 · '+c.protocol
  const note=c.primaryType==='Batch'?'验签合约会同步到 wallet 和钱包自调用。':
    c.primaryType==='TypedDataSign'?'内层钱包会同步到订单 maker 和 signer。':''
  $('editHint').textContent=note+'仅影响当前用例，地址变更会清除本项旧记录。刷新恢复默认。'
  $('inputs').replaceChildren()
  const clearError=()=>{
    $('editError').hidden=true
    for(const input of $('inputs').querySelectorAll('input'))input.removeAttribute('aria-invalid')
  }
  clearError()
  for(const {key,label,address} of fields){
    const group=document.createElement('label'),input=document.createElement('input'),hint=document.createElement('small')
    input.id='input-'+key;input.value=changes[key]??address
    input.spellcheck=false;input.autocapitalize='off';input.placeholder='0x…'
    input.setAttribute('aria-describedby','editError')
    input.oninput=clearError
    hint.textContent='默认 '+address
    group.append(label,input,hint);$('inputs').append(group)
  }
  $('fillDefaults').onclick=()=>{
    for(const {key,address} of fields)$('input-'+key).value=address
    clearError()
  }
  $('addressForm').onsubmit=e=>{
    e.preventDefault()
    if(busy||current()!==c)return
    const values={}
    for(const {key} of fields){
      const input=$('input-'+key)
      values[key]=input.value
      try{addressChanges(c,{[key]:input.value})}
      catch(err){
        $('editError').textContent=err.message;$('editError').hidden=false
        input.setAttribute('aria-invalid','true');input.focus();return
      }
    }
    setAddresses(c,addressChanges(c,values))
    $('editor').close()
  }
  $('editor').showModal()
  $('input-'+focus).select()
}
$('edit').onclick=()=>editAddresses()
$('restore').onclick=()=>setAddresses(current(),{})
$('cancelEdit').onclick=$('cancelChanges').onclick=()=>$('editor').close()
$('editor').addEventListener('close',()=>{$('inputs').replaceChildren()})
function modal(title,text){
  $('dialogTitle').textContent=title
  const p=document.createElement('p');p.textContent=text;$('dialogBody').replaceChildren(p)
  if(!$('dialog').open)$('dialog').showModal()
}
$('close').onclick=()=>$('dialog').close()
let pickerVisible=false
$('dialog').addEventListener('close',()=>{pickerVisible=false})
const wallets=context.allowed && setupDiscovery(window,()=>{
  if(pickerVisible)queueMicrotask(()=>{if(pickerVisible&&$('dialog').open)drawChoices()})
})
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
async function connect({provider,name,binance}){
  if(busy||!context.allowed)return
  pickerVisible=false;$('dialog').close();busy=true;render()
  try{
    const [account]=await provider.request({method:'eth_requestAccounts'})
    const chain=chainId(await provider.request({method:'eth_chainId'}))
    if(!/^0x[\da-f]{40}$/i.test(account))throw Error()
    active={provider,name,account,chain,binance}
    for(const key of ['accountsChanged','chainChanged','disconnect'])provider.on?.(key,changed)
    toast('已连接。点击发起签名测试，逐项核对。')
  }catch(e){disconnect();toast('连接未完成 · '+errorText(e))}
  finally{busy=false;render()}
}
function drawChoices(){
  const all=wallets.read(),matches=all.filter(p=>p.binance),others=all.filter(p=>!p.binance)
  const body=$('choices')
  if(!body)return
  const expanded=body.querySelector('details')?.open
  body.replaceChildren()
  const label=document.createElement('div')
  label.className='wallet-identity'
  label.innerHTML=icon('brand-binance')+'<div><strong>Binance Wallet</strong><small></small></div>'
  label.querySelector('small').textContent=matches.length?'检测到币安钱包接口':'此浏览器未检测到币安钱包接口'
  body.append(label)
  function add(parent,choice){
    const b=makeButton('',()=>connect(choice),choice.binance?'binance':'')
    b.innerHTML=icon('wallet')+'<span></span>'+icon('arrow-right')
    b.querySelector('span').textContent=(choice.binance?'连接币安钱包':choice.name)+' · '+choice.source
    parent.append(b)
  }
  for(const choice of matches)add(body,choice)
  if(!matches.length){
    const msg=document.createElement('p')
    msg.textContent='请启用币安钱包扩展并允许访问当前站点，然后刷新页面。若扩展未标明身份，可在其他钱包接口中手动选择。'
    body.append(msg)
    const retry=makeButton('重新检测',()=>{wallets.discover();drawChoices();toast('已刷新钱包列表')})
    body.append(retry)
  }
  if(others.length){
    const more=document.createElement('details'),summary=document.createElement('summary')
    summary.textContent='其他钱包接口（'+others.length+'）'
    more.append(summary)
    for(const choice of others)add(more,choice)
    more.open=!!expanded;body.append(more)
  }
}
function picker(){
  if(busy||!context.allowed)return
  if(active){
    modal(active.name,active.account+' · 链 ID '+active.chain+'。切换钱包前请导出已有记录。')
    $('dialogBody').append(makeButton('断开本页连接',()=>{disconnect();$('dialog').close()}));return
  }
  wallets.discover()
  modal('连接币安钱包','请核对当前站点 '+location.host+'。仅连接无资产的测试账户，每笔测试签名均需手动发起。')
  const choices=document.createElement('div');choices.id='choices'
  $('dialogBody').append(choices)
  pickerVisible=true
  drawChoices()
}
async function sign(){
  if(busy||!context.allowed)return
  if(!active)return picker()
  const session=active,c=current(),typed=data()
  const {provider,account,chain}=session
  busy=true;render()
  try{
    const [id,addresses]=await Promise.all(['eth_chainId','eth_accounts'].map(method=>provider.request({method})))
    if(active!==session||chainId(id)!==chain||addresses[0]?.toLowerCase()!==account.toLowerCase())return changed()
    if(typed.domain.name!=='SignLab LOCAL TEST'||typed.domain.version!=='test-1'||
       typed.domain.salt!=='0x'+'71'.repeat(32)||typed.domain.chainId!==chain||
       c!==current()||JSON.stringify(typed)!==JSON.stringify(data()))throw Error()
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
  const reportData=cases.map(c=>({id:c.id,protocol:c.protocol,title:c.title,primaryType:c.primaryType,
    customFields:Object.keys(overrides.get(c.id)||{}),...report(c)}))
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(reportData,null,2)],{type:'application/json'}))
  a.download='signlab-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('connect').onclick=picker;$('sign').onclick=sign
render()

function openBinance(){
  if(location.hash==='#binance'&&!$('dialog').open&&!$('editor').open&&!busy&&!active)picker()
}
window.addEventListener('hashchange',openBinance)
openBinance()
