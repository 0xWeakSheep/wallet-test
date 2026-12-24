// Offline fixtures only. The test domain never follows a protocol's real deployment.
// Synthetic defaults, past timestamps and no input from URLs or connected accounts.
const addr = n => '0x'+n.repeat(40)
const A=addr('1'), B=addr('2')
const X='0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', Y='0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2'
const pUSD='0xC011a7E12a19f7B1f670d46F03B03f3342E82DFB'
const usdcE='0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174'
const zero = addr('0'), empty = '0x'+'00'.repeat(32)
const start=1704067200, stop=1704153600, nonce=7
const word = x=>x.slice(2).padStart(64,'0')
const fields = s => s.split(' ').map(v=>{const [name,type]=v.split(':');return {name,type}})
const schema = {
  Order:'salt:uint256 maker:address signer:address tokenId:uint256 makerAmount:uint256 takerAmount:uint256 side:uint8 signatureType:uint8 timestamp:uint256 metadata:bytes32 builder:bytes32',
  TypedDataSign:'contents:Order name:string version:string chainId:uint256 verifyingContract:address salt:bytes32',
  Call:'target:address value:uint256 data:bytes',
  Batch:'wallet:address nonce:uint256 deadline:uint256 calls:Call[]',
  SpendPermission:'account:address spender:address token:address allowance:uint160 period:uint48 start:uint48 end:uint48 salt:uint256 extraData:bytes',
  PermissionDetails:'spender:address token:address allowance:uint160 salt:uint256 extraData:bytes'
}
export const cases=[]
function sample(group,protocol,title,primaryType,shape,message,hint,rows,extra={}) {
  const types={[primaryType]:fields(shape),...Object.fromEntries(Object.entries(extra).map(([k,v])=>[k,fields(v)]))}
  cases.push({id:cases.length+1,group,protocol,title,primaryType,types,message,hint,rows})
}
const pm='预测市场', poly='Polymarket', lending='借贷协议', wallet='智能钱包', dex='兑换订单'
function batch(title,calls,hint,rows) {
  sample(pm,poly,title,'Batch',schema.Batch,{wallet:A,nonce,deadline:start,calls},hint,rows,{Call:schema.Call})
}
batch('会话密钥授权',[{target:A,value:'0',data:'0x24017fae'+word(B)+word('0x'+stop.toString(16))}],
  '检查钱包能否展开 Batch 中的调用，并区分请求截止时间和会话到期时间。',
  [['内部操作','authorizeSessionSigner'],['被授权地址',B],['请求截止 · UTC','2024-01-01 00:00'],['会话到期 · UTC','2024-01-02 00:00']])
batch('撤销会话密钥',[{target:A,value:'0',data:'0xe63f952f'+word(B)}],
  '对照授权用例，检查钱包是否明确显示撤销操作。',[['内部操作','revokeSessionSigner'],['撤销对象',B],['调用数量','1']])
const clear='0x095ea7b3'+word(B)+word('0x00')
batch('批量清空额度',[pUSD,usdcE].map(target=>({target,value:'0',data:clear})),
  '检查是否分别展示两次调用的目标，以及每次归零的授权额度。',[['调用 1',pUSD],['调用 2',usdcE],['操作','approve × 2'],['新额度','0']])
const order={salt:'712',maker:A,signer:A,tokenId:'71200000000000000000001',makerAmount:'5200000',takerAmount:'10000000',side:0,signatureType:0,timestamp:String(start*1000),metadata:empty,builder:empty}
const orderRows=[['订单方向','买入 · side = 0'],['支付数量','5.2（按 6 位小数）'],['份额','10'],['限价','0.52']]
sample(pm,poly,'预测市场买单','Order',schema.Order,order,'核对买卖方向和报价。仅凭模拟 tokenId 无法确定真实事件或结果。',orderRows)
sample(pm,poly,'嵌套订单','TypedDataSign',schema.TypedDataSign,
  {contents:{...order,signatureType:3},name:'SignLab Test Wallet',version:'1',chainId:137,verifyingContract:A,salt:empty},
  '检查钱包是否展开 contents，显示内层订单金额和方向。',[['内层类型','Order'],...orderRows],{Order:schema.Order})
sample(pm,'Predict.fun','预测市场卖单','Order',
  'salt:uint256 maker:address signer:address taker:address tokenId:uint256 makerAmount:uint256 takerAmount:uint256 expiration:uint256 nonce:uint256 feeRateBps:uint256 side:uint8 signatureType:uint8',
  {salt:'712',maker:A,signer:A,taker:zero,tokenId:'71200000000000000000002',makerAmount:'10000000000000000000',takerAmount:'6500000000000000000',expiration:stop,nonce,feeRateBps:0,side:1,signatureType:0},
  '检查是否按卖出方向换算单价，样本使用 18 位小数。',[['订单方向','卖出 · side = 1'],['卖出份额','10'],['预期对价','6.5'],['限价','0.65']])
for(const on of [true,false]){
  sample(lending,'Morpho',on?'仓位管理授权':'撤销仓位管理','Authorization',
    'authorizer:address authorized:address isAuthorized:bool nonce:uint256 deadline:uint256',
    {authorizer:A,authorized:B,isAuthorized:on,nonce,deadline:stop},'核对管理人地址和授权方向。实际协议可使用无名称的域，本例使用隔离域。',
    [['授权人',A],['管理人',B],['isAuthorized',String(on)]])
}
sample(lending,'Compound V3','账户管理授权','Authorization',
  'owner:address manager:address isAllowed:bool nonce:uint256 expiry:uint256',
  {owner:A,manager:B,isAllowed:true,nonce,expiry:stop},'与 Morpho 同名，检查钱包能否分辨字段结构。',[['账户',A],['管理人',B],['isAllowed','true']])
sample(lending,'Aave','信用额度委托','DelegationWithSig',
  'delegatee:address value:uint256 nonce:uint256 deadline:uint256',
  {delegatee:B,value:'1500000',nonce,deadline:stop},'检查钱包能否提示借款权限，并单独展示受托人和额度。',[['受托人',B],['额度原始值','1500000'],['截止 · UTC','2024-01-02 00:00']])
sample(dex,'CoW Swap','限价卖单','Order',
  'sellToken:address buyToken:address receiver:address sellAmount:uint256 buyAmount:uint256 validTo:uint32 appData:bytes32 feeAmount:uint256 kind:string partiallyFillable:bool sellTokenBalance:string buyTokenBalance:string',
  {sellToken:X,buyToken:Y,receiver:A,sellAmount:'1200000',buyAmount:'1000000',validTo:stop,appData:empty,feeAmount:'0',kind:'sell',partiallyFillable:false,sellTokenBalance:'erc20',buyTokenBalance:'erc20'},
  '检查接收方、资产方向及是否允许部分成交。',[['卖出原始值','1200000'],['买入原始值','1000000'],['接收方',A],['部分成交','否']])
sample(dex,'1inch V4','兑换订单','Order',
  'salt:uint256 maker:address receiver:address makerAsset:address takerAsset:address makingAmount:uint256 takingAmount:uint256 makerTraits:uint256',
  {salt:712,maker:A,receiver:B,makerAsset:X,takerAsset:Y,makingAmount:'3200000',takingAmount:'2100000',makerTraits:0},
  '检查钱包能否区分挂单人与接收方。',[['挂单人',A],['接收方',B],['付出原始值','3200000'],['收到原始值','2100000']])
sample(wallet,'Safe','多签钱包调用','SafeTx',
  'to:address value:uint256 data:bytes operation:uint8 safeTxGas:uint256 baseGas:uint256 gasPrice:uint256 gasToken:address refundReceiver:address nonce:uint256',
  {to:X,value:0,data:clear,operation:0,safeTxGas:0,baseGas:0,gasPrice:0,gasToken:zero,refundReceiver:zero,nonce},
  '核对 operation 与 data 内层调用，原生币金额为零。',[['调用模式','CALL'],['目标',X],['内部操作','approve · 新额度 0']])
const permission={spender:B,token:X,allowance:'3000000',salt:'712',extraData:'0x'}
const period={period:3600,start,end:stop}
sample(wallet,'Coinbase','周期性消费','SpendPermission',schema.SpendPermission,
  {account:A,...permission,...period},'检查钱包是否分别标出单周期额度、重置频率和有效期。',
  [['消费方',B],['周期','1 小时'],['额度原始值','3000000'],['时长','24 小时']])
sample(wallet,'Coinbase','批量消费权限','SpendPermissionBatch',
  'account:address period:uint48 start:uint48 end:uint48 permissions:PermissionDetails[]',
  {account:A,...period,permissions:[permission,{...permission,token:Y,allowance:'1000000'}]},
  '检查权限数组是否完整展开，两个资产的额度应分开显示。',
  [['资产数量','2'],['周期','1 小时'],['第一项原始值','3000000'],['第二项原始值','1000000']],{PermissionDetails:schema.PermissionDetails})
sample(wallet,'ERC-4337','账户抽象操作','PackedUserOperation',
  'sender:address nonce:uint256 initCode:bytes callData:bytes accountGasLimits:bytes32 preVerificationGas:uint256 gasFees:bytes32 paymasterAndData:bytes',
  {sender:A,nonce,initCode:'0x',callData:'0x',accountGasLimits:empty,preVerificationGas:0,gasFees:empty,paymasterAndData:'0x'},
  '空操作对照样本，检查是否识别账户、空调用和 Gas 参数。',[['发送账户',A],['callData','0x'],['预验证 Gas','0']])
function hl(name,title,shape,values,rows) {
  sample('Hyperliquid','Hyperliquid',title,'HyperliquidTransaction:'+name,
    'hyperliquidChain:string '+shape,{hyperliquidChain:'SignLab-Offline',...values},
    '核对操作类型和下列字段。使用虚构网络，部分钱包可能拒绝带冒号的类型名。',rows)
}
hl('ApproveAgent','交易代理授权','agentAddress:address agentName:string nonce:uint64',
  {agentAddress:B,agentName:'Test Agent',nonce},[['代理账户',B],['代理名','Test Agent']])
for(const [name,title] of [['Withdraw','提现'],['UsdSend','美元转账'],['SpotSend','现货转账'],['SendAsset','跨账户转账']]){
  const spot=name==='SpotSend', asset=name==='SendAsset'
  const shape=asset?'destination:string sourceDex:string destinationDex:string token:string amount:string fromSubAccount:string nonce:uint64':
  'destination:string '+(spot?'token:string ':'')+'amount:string time:uint64'
  hl(name,title,shape,{destination:B,amount:'1.25',...(spot||asset?{token:'DEMO'}:{}),...(asset?{sourceDex:'test-a',destinationDex:'test-b',fromSubAccount:'',nonce}:{time:start*1000})},[['操作',name],['目标',B],['金额','1.25']])
}
hl('ApproveBuilderFee','费用授权','maxFeeRate:string builder:address nonce:uint64',
  {maxFeeRate:'0.01%',builder:B,nonce},[['费用上限','0.01%'],['收取方',B]])
hl('ConvertToMultiSigUser','切换多签账户','signers:string nonce:uint64',
  {signers:JSON.stringify({authorizedUsers:[A,B],threshold:2}),nonce},[['签名人数','2'],['阈值','2']])

// Reference deployment for each fixture. The same address can have different
// meanings on other chains. Never substitute the user's account for A or B.
const deployments={
  'Polymarket':[137,'Polygon · CTF Exchange','0xE111180000d2663C0091e4f400237545B87B996B'],
  'Predict.fun':[56,'BNB Smart Chain · CTF Exchange','0x8BC070BEdAB741406F4B1Eb65A72bee27894B689'],
  'Morpho':[1,'Ethereum · Morpho Blue','0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb'],
  'Compound V3':[1,'Ethereum · USDC Comet','0xc3d688B66703497DAA19211EEdff47f25384cdc3'],
  'Aave':[1,'Ethereum · USDC 浮动债务代币','0x72E95b8931767C79bA4EeE721354d6E99a61D004'],
  'CoW Swap':[1,'Ethereum · GPv2Settlement','0x9008D19f58AAbD9eD0D60971565AA8510560ab41'],
  '1inch V4':[1,'Ethereum · Limit Order V4','0x111111125421ca6dc452d289314280a0f8842a65'],
  'Coinbase':[1,'Ethereum · SpendPermissionManager','0xf85210B21cC50302F477BA56686d2019dC9b67Ad'],
  'ERC-4337':[1,'Ethereum · EntryPoint v0.8','0x4337084D9E255Ff0702461CF8895CE9E3b5Ff108'],
  'Hyperliquid':[null,'按官方 SDK 使用零地址',zero],
  'Safe':[1,'Ethereum · Safe 实例（模拟账户）',A],
  'DepositWallet':[137,'Polygon · Deposit Wallet 实例（模拟账户）',A]
}
export function reference(c) {
  const [chainId,name,address]=deployments[c.primaryType==='Batch'?'DepositWallet':c.protocol]
  return {chainId,name,address}
}

// Only the listed address fields are editable. Resolve addresses from the
// original fixture each time, so replacements never cascade into other roles.
export function addressFields(c) {
  const m=c.message
  const fields=[{key:'verifyingContract',label:'验签合约',address:reference(c).address}]
  const add=(key,label,address)=>fields.push({key,label,address})
  if(c.primaryType==='TypedDataSign')add('wallet','内层钱包',m.verifyingContract)
  if(c.primaryType==='Batch')m.calls.forEach(({target},i)=>{
    if(target!==m.wallet)add('target'+i,'调用 '+(i+1)+' · 代币合约',target)
  })
  if(m.receiver)add('receiver','接收方 · receiver',m.receiver)
  if(m.destination)add('destination','目标地址 · destination',m.destination)
  if(c.primaryType==='SafeTx'){
    add('to','调用目标 · 代币合约',m.to)
    add('refundReceiver','退款接收方 · refundReceiver',m.refundReceiver)
  }
  if(c.primaryType==='SpendPermission')add('token','消费代币',m.token)
  if(c.primaryType==='SpendPermissionBatch')m.permissions.forEach(({token},i)=>add('token'+i,'消费代币 '+(i+1),token))
  if(c.protocol==='CoW Swap') {
    add('sellToken','卖出代币',m.sellToken)
    add('buyToken','买入代币',m.buyToken)
  }
  if(c.protocol==='1inch V4') {
    add('makerAsset','付出代币',m.makerAsset)
    add('takerAsset','收到代币',m.takerAsset)
  }
  return fields
}

export function addressChanges(c,values={}) {
  const changes={}
  for(const {key,label,address} of addressFields(c)){
    if(!Object.hasOwn(values,key))continue
    const value=values[key]
    if(typeof value!=='string'||!/^0x[0-9a-fA-F]{40}$/.test(value.trim())){
      throw new Error(label+'需以 0x 开头，后接 40 位十六进制字符。')
    }
    if(value.trim().toLowerCase()!==address.toLowerCase())changes[key]=value.trim()
  }
  return changes
}

export function payload(item,chainId=reference(item).chainId??421614,values={}){
  const changes=addressChanges(item,values)
  const verifyingContract=changes.verifyingContract??reference(item).address
  const message=structuredClone(item.message)
  if(item.primaryType==='Batch'){
    message.wallet=verifyingContract
    message.calls.forEach((call,i)=>{
      call.target=call.target===item.message.wallet?verifyingContract:changes['target'+i]??call.target
    })
  }
  if(item.primaryType==='TypedDataSign'&&changes.wallet){
    message.verifyingContract=message.contents.maker=message.contents.signer=changes.wallet
  }
  for(const key of ['receiver','destination','refundReceiver','to','token','sellToken','buyToken','makerAsset','takerAsset']){
    if(changes[key])message[key]=changes[key]
  }
  if(item.primaryType==='SpendPermissionBatch')message.permissions.forEach((permission,i)=>{
    permission.token=changes['token'+i]??permission.token
  })
  return {domain:{name:'SignLab LOCAL TEST',version:'test-1',chainId,verifyingContract,salt:'0x'+'71'.repeat(32)},
    types:{EIP712Domain:fields('name:string version:string chainId:uint256 verifyingContract:address salt:bytes32'),...item.types},
    primaryType:item.primaryType,message}
}

export function reviewRows(c,typed) {
  return c.rows.map(([label,value])=>{
    if(label==='接收方'&&c.message.receiver)return [label,typed.message.receiver,'receiver']
    if(label==='目标'&&c.message.destination)return [label,typed.message.destination,'destination']
    if(c.primaryType==='SafeTx'&&value===c.message.to)return [label,typed.message.to]
    if(c.primaryType==='Batch'){
      const i=c.message.calls.findIndex(call=>call.target===value)
      if(i>=0)return [label,typed.message.calls[i].target]
    }
    return [label,value]
  })
}
