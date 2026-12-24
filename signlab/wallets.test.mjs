import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setupDiscovery} from './wallets.js'
import {cases,payload,reference} from './cases.js'

const mock = extra => ({request(){assert.fail('Discovery must not call RPC')},...extra})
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
test('all cases keep test domain, version and no dynamic input',()=>{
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
