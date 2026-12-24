// Only direct, secure tabs can interact with an extension. Other pages stay read-only.
export function walletContext(browser){
  const {hostname,protocol}=browser.location
  const local=['127.0.0.1','localhost','[::1]'].includes(hostname)
  const allowed=browser.top===browser && browser.isSecureContext &&
    (protocol==='https:' || (local && protocol==='http:'))
  return {allowed,label:!allowed?'仅预览':local?'本地测试':'HTTPS 测试'}
}

// Provider names and flags are selection hints only. No permissions are requested on discovery.
const knownNames = /^(?:binance(?:[ -]?(?:web3|chain|defi))?[ -]?wallet|binance web3|币安(?: web3)?钱包)$/i
const knownDomains = new Set(['com.binance','com.binance.wallet','com.binance.web3wallet','com.binance.w3w','com.binance.binancewallet'])
const supported = p => typeof p?.request === 'function'

export function setupDiscovery(browser,update){
  const announcements = new Map()
  browser.addEventListener('eip6963:announceProvider',event=>{
    const {provider,info}=event.detail||{}
    if(!supported(provider)||typeof info?.name!=='string')return
    const name=info.name.slice(0,60).trim()
    const rdns=String(info.rdns||'').slice(0,100).toLowerCase()
    if(!name||announcements.has(provider))return
    announcements.set(provider,{name,rdns})
    update()
  })
  const discover=()=>browser.dispatchEvent(new Event('eip6963:requestProvider'))
  browser.addEventListener('ethereum#initialized',update)
  discover()

  function read(){
    const providers=new Map()
    const add=(provider,source,dedicated=false)=>{
      if(!supported(provider)||providers.has(provider))return
      const {name,rdns}=announcements.get(provider)||{}
      const marked=provider.isBinance===true || provider.isBinanceWallet===true ||
        provider.isBinanceChain===true || provider.isBinanceWeb3Wallet===true || provider.isBinanceW3W===true
      const binance=dedicated||marked||knownDomains.has(rdns)||(!rdns&&knownNames.test(name||''))
      providers.set(provider,{
        provider,binance,source:rdns||source,
        name:name||(binance?'Binance Wallet':'浏览器钱包')
      })
    }
    add(browser.binancew3w?.ethereum,'binancew3w.ethereum',true)
    add(browser.binanceWallet?.ethereum,'binanceWallet.ethereum',true)
    add(browser.binancew3w,'binancew3w',true)
    add(browser.binanceWallet,'binanceWallet',true)
    add(browser.BinanceChain,'BinanceChain',true)
    for(const p of announcements.keys())add(p,'EIP-6963')
    const eth=browser.ethereum
    if(Array.isArray(eth?.providers)&&eth.providers.length){
      eth.providers.forEach((p,i)=>add(p,'ethereum.providers['+i+']'))
    }else if(!announcements.size||eth?.isBinance||eth?.isBinanceWallet||eth?.isBinanceWeb3Wallet||eth?.isBinanceChain||eth?.isBinanceW3W){
      add(eth,'ethereum')
    }
    return [...providers.values()]
  }
  return {discover,read}
}
