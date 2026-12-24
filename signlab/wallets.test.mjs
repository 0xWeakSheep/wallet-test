import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setupDiscovery,walletContext} from '../public/wallets.js'
import {cases,payload,reference,addressFields,addressChanges,reviewRows} from '../public/cases.js'

const mock = extra => ({request(){assert.fail('Discovery must not call RPC')},...extra})
function context(url,secure=true,embedded=false){
  const browser={location:new URL(url),isSecureContext:secure}
  browser.top=embedded?{}:browser
  return walletContext(browser)
}
test('direct HTTPS tabs and local development servers support the test wallet',()=>{
  assert.equal(context('https://example.vercel.app/#binance').allowed,true)
  assert.equal(context('https://custom.example/').allowed,true)
  assert.equal(context('http://127.0.0.1:7712/').allowed,true)
  assert.equal(context('http://localhost:7712/').allowed,true)
})
test('HTTP sites, frames, local files and insecure contexts stay in preview mode',()=>{
  assert.equal(context('http://example.vercel.app/').allowed,false)
  assert.equal(context('https://example.vercel.app/',true,true).allowed,false)
  assert.equal(context('https://example.vercel.app/',false).allowed,false)
  assert.equal(context('file:///index.html').allowed,false)
})

function announce(browser,provider,rdns='com.binance.wallet',name='Binance Wallet'){
  const event=new Event('eip6963:announceProvider')
  event.detail={provider,info:{name,rdns}}
  browser.dispatchEvent(event)
}

test('dedicated injected provider wins even with a different default extension',()=>{
  const browser=new EventTarget()
  const binance=mock(),other=mock()
  browser.binancew3w={ethereum:binance}
  browser.ethereum=other
  const {read}=setupDiscovery(browser,()=>{})
  announce(browser,binance)
  announce(browser,other,'com.example','Other wallet')
  assert.deepEqual(read().filter(c=>c.binance).map(c=>c.provider),[binance])
  assert.equal(read().length,2)
})
test('handles late announcements and deduplicates repeated events',()=>{
  const browser=new EventTarget(),binance=mock()
  let calls=0
  const {read}=setupDiscovery(browser,()=>calls++)
  assert.equal(read().length,0)
  announce(browser,binance)
  announce(browser,binance)
  assert.equal(read()[0].binance,true)
  assert.equal(calls,1)
})
test('no automatic fallback to another wallet or a name with a mismatching domain',()=>{
  const browser=new EventTarget(),p=mock()
  const {read}=setupDiscovery(browser,()=>{})
  browser.ethereum=p
  assert.equal(read()[0].binance,false)
  announce(browser,p,'com.binance.wallet.example')
  assert.equal(read()[0].binance,false)
})
test('legacy injected wallet list and new requests',()=>{
  const browser=new EventTarget()
  const p=mock({isBinance:true})
  browser.ethereum={providers:[mock(),p]}
  const {read,discover}=setupDiscovery(browser,()=>{})
  assert.equal(read().find(c=>c.binance).provider,p)
  browser.addEventListener('eip6963:requestProvider',()=>announce(browser,p))
  discover()
  assert.equal(read().length,2)
})
test('all cases default to the isolated domain and reference address',()=>{
  assert.equal(cases.length,23)
  for(const c of cases){
    const data=payload(c,56)
    assert.equal(data.domain.name,'SignLab LOCAL TEST')
    assert.equal(data.domain.version,'test-1')
    assert.equal(data.domain.chainId,56)
    assert.equal(data.domain.salt,'0x'+'71'.repeat(32))
    assert.equal(data.domain.verifyingContract, reference(c).address)
    assert.equal(payload(c).domain.chainId,reference(c).chainId??421614)
    assert.ok(data.types[data.primaryType])
    assert.match(data.domain.verifyingContract,/^0x[\da-f]{40}$/i)
  }
})

const custom='0x'+'ab'.repeat(20)
const second='0x'+'cd'.repeat(20)

test('receiver edits only change the matching message field and preview',()=>{
  const orders=cases.filter(c=>c.message.receiver)
  assert.deepEqual(orders.map(c=>c.protocol),['CoW Swap','1inch V4'])
  for(const c of orders){
    const original=payload(c)
    const typed=payload(c,undefined,{receiver:' '+custom+' '})
    assert.deepEqual(typed,{...original,message:{...original.message,receiver:custom}})
    assert.equal(reviewRows(c,typed).find(([label])=>label==='接收方')[1],custom)
    assert.deepEqual(payload(c),original)
    assert.deepEqual(addressChanges(c,{receiver:c.message.receiver}),{})
  }
})

test('invalid address edits fail and unrelated input cannot change signed fields',()=>{
  const c=cases.find(c=>c.protocol==='1inch V4')
  for(const invalid of [null,1,'',custom.slice(1),custom+'0',custom.slice(0,-1)+'z']){
    assert.throws(()=>payload(c,1,{receiver:invalid}),/receiver/)
    assert.throws(()=>payload(c,1,{verifyingContract:invalid}),/验签合约/)
  }
  assert.deepEqual(payload(c,1,{name:'other',chainId:56,salt:123,maker:custom,version:'1',value:'5'}),payload(c,1))
})

test('wallet overrides follow Batch self-calls and never replace token targets',()=>{
  for(const c of cases.filter(c=>c.primaryType==='Batch')){
    const typed=payload(c,137,{verifyingContract:custom})
    assert.equal(typed.message.wallet,custom)
    for(const [i,original] of c.message.calls.entries()){
      const target=original.target===c.message.wallet?custom:original.target
      assert.deepEqual(typed.message.calls[i],{...original,target})
    }
  }
  const clear=cases.find(c=>c.message.calls?.length===2)
  const changed=payload(clear,137,{target1:second})
  assert.equal(changed.message.calls[1].target,second)
  assert.equal(reviewRows(clear,changed)[1][1],second)
  assert.deepEqual(changed.message.calls[0],clear.message.calls[0])
})

test('inner wallet and outer exchange can be set independently',()=>{
  const c=cases.find(c=>c.primaryType==='TypedDataSign')
  const typed=payload(c,137,{verifyingContract:custom,wallet:second})
  assert.equal(typed.domain.verifyingContract,custom)
  assert.equal(typed.message.verifyingContract,second)
  assert.equal(typed.message.contents.signer,second)
  assert.equal(typed.message.contents.maker,second)
})

test('every editable field is reflected in its payload and leaves the original intact',()=>{
  for(const c of cases){
    const original=structuredClone(payload(c))
    for(const {key,address} of addressFields(c)){
      const edited=payload(c,undefined,{[key]:custom})
      assert.ok(JSON.stringify(edited).includes(custom),c.title+' '+key)
      assert.deepEqual(edited.domain,{...original.domain,verifyingContract:key==='verifyingContract'?custom:original.domain.verifyingContract})
      assert.deepEqual(payload(c),original)
      assert.deepEqual(addressChanges(c,{[key]:address.toLowerCase()}),{})
    }
  }
})
test('dynamic account, protocol and zero addresses are kept distinct',()=>{
  const of = (protocol,type) => cases.find(c=>c.protocol===protocol&&c.primaryType===type)
  const ref = (protocol,type) => payload(of(protocol,type)).domain.verifyingContract
  assert.equal(ref('Polymarket','Batch'),of('Polymarket','Batch').message.wallet)
  assert.equal(ref('Polymarket','Order'),ref('Polymarket','TypedDataSign'))
  assert.notEqual(ref('Polymarket','Batch'),ref('Polymarket','Order'))
  for (const c of cases){
    assert.equal(/^0x0{40}$/.test(reference(c).address),c.protocol==='Hyperliquid')
  }
})
