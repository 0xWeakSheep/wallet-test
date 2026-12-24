# wallet-test

SignLab 是静态的 EIP-712 钱包解析测试台，支持 Vercel 和本机运行。23 个样本覆盖预测市场、借贷账户、兑换订单、智能账户和 Hyperliquid。支持币安钱包浏览器扩展和其他注入式 EVM 钱包。

## 部署到 Vercel

1. 打开 [Vercel 新建项目](https://vercel.com/new)，在 Import Git Repository 中选择 [0xWeakSheep/wallet-test](https://github.com/0xWeakSheep/wallet-test)。
2. 保留仓库根目录 `./`，点击 Deploy。[vercel.json](vercel.json) 已指定 Other 静态站和输出目录 `public`，安装与构建命令留空。无需环境变量、私钥或 RPC 地址。
3. 在装有币安钱包扩展的浏览器里，用独立标签页打开部署后的 HTTPS 网址。访问 `/#binance` 直接打开钱包选择窗口。只有手动点击后才会请求连接或发起测试签名。

只发布 `public/` 下的静态文件。本地服务、启动脚本和测试留在 `signlab/`。页面禁止嵌入，远程 HTTP 页面仅可预览。建议仅向测试人员开放部署。配置说明见 [Vercel 静态站点设置](https://vercel.com/docs/builds/configure-a-build)。

## 本机启动

需要 Python 3。运行时只用标准库，无需安装 npm 依赖。

```sh
python3 signlab/serve.py --open
```

macOS 也可以双击 `signlab/启动测试台.command`。打开 [币安钱包连接窗口](http://127.0.0.1:7712/#binance)，或访问 [用例列表](http://127.0.0.1:7712/)。服务只监听本机，按 Ctrl+C 关闭。

## 核对流程

1. 在已启用币安钱包扩展的浏览器中打开页面。核对域名，确认扩展可访问当前测试页，使用一个无资产的测试账户。
2. 选择币安钱包，核对真正弹出确认窗口的扩展。页面使用 `binancew3w.ethereum`、EIP-6963 及兼容注入接口发现钱包。扩展自报的名称与标志只能用于选择。
3. 选取用例，查看签名原文、参考网络、验签合约和预期字段。若网络不匹配，请手动切换到参考链并重新连接。
4. 点击「发起签名测试」，核对钱包弹窗。查看后可以拒绝。签名成功与解析完整是两个独立的结果。
5. 手动标记并导出 JSON。页面不持久化记录，刷新或关闭前请导出。导出内容不含账户地址或签名。

## 修改接收方和合约地址

在左侧搜索 `receiver`，选择 CoW Swap「限价卖单」或 1inch V4「兑换订单」。点击接收方旁的「修改 receiver」，填入测试地址，点击「应用地址」。在「签名原文」核对 `message.receiver`。只改接收方时，其他订单字段和验签合约保持不变。Safe 的退款地址 `refundReceiver` 和 Hyperliquid 的 `destination` 分别在对应样本中编辑。

每个用例均可通过「编辑地址」修改 `domain.verifyingContract`，部分用例还可以修改代币地址。Polymarket Batch 的验签地址会同步更新 `wallet` 及钱包自调用目标。嵌套订单的「内层钱包」会同步更新内层验签地址和订单的 `maker`、`signer`。

只校验地址格式（`0x` 加 40 位十六进制字符），不检查校验和、合约部署或地址归属。修改只影响当前用例，应用或恢复时若地址发生变化，会清除该用例的旧响应和评级。点击「恢复默认」可单独还原当前用例，刷新会还原全部用例。「复制 JSON」包含修改后的地址，导出的核对记录只在 `customFields` 中列出修改过的字段名。

## 数据边界

- 固定部署使用下表中的官方参考地址。连接后使用钱包当前链 ID。若当前网络与参考部署不匹配，页面会提示，地址本身不变。
- 所有请求固定使用隔离域 `SignLab LOCAL TEST`、版本 `test-1` 和专用域盐。默认参与方为示例账户，有效期字段使用历史时间。用于测试类型、字段解析和地址识别，无法完全覆盖严格依赖生产域、有效期、真实账户或链上状态的规则。
- Deposit Wallet 和 Safe 按账户实例验签，样本使用固定模拟实例。Hyperliquid 的用户操作遵循官方 SDK 的零地址约定，并使用虚构的业务网络。
- 不读取私钥，不自动请求签名，不保存签名，不广播交易。托管平台会接收页面和静态资源请求。前端不向服务器提交账户、测试数据、核对结果或签名。

## 部署依据

| 协议 | 固定参考或地址规则 |
| --- | --- |
| Polymarket | [Polygon 标准 CTF Exchange](https://docs.polymarket.com/trading/place-orders) 与 [Deposit Wallet 实例](https://docs.polymarket.com/trading/wallets-auth) |
| Predict.fun | [BNB Smart Chain 普通 CTF Exchange](https://github.com/PredictDotFun/sdk/blob/main/src/Constants.ts) |
| Morpho | [Ethereum Morpho Blue](https://docs.morpho.org/learn/resources/addresses/) |
| Compound V3 | [Ethereum USDC Comet 代理](https://github.com/compound-finance/comet/blob/main/deployments/mainnet/usdc/roots.json) |
| Aave V3 | [Ethereum USDC 浮动债务代币、USDC 和 WETH](https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Ethereum.sol) |
| CoW Swap | [Ethereum GPv2Settlement](https://github.com/cowprotocol/contracts/blob/main/networks.json) |
| 1inch | [Limit Order V4](https://github.com/1inch/limit-order-sdk/blob/master/src/constants.ts) |
| Coinbase | [SpendPermissionManager](https://github.com/coinbase/spend-permissions#deployments) |
| ERC-4337 | [Ethereum EntryPoint v0.8](https://github.com/eth-infinitism/account-abstraction/blob/releases/v0.8/deployments/ethereum/EntryPoint.json) |
| Safe | [Safe 实例](https://github.com/safe-global/safe-smart-account/blob/main/contracts/Safe.sol) |
| Hyperliquid | [用户操作域](https://github.com/hyperliquid-dex/hyperliquid-python-sdk/blob/master/hyperliquid/utils/signing.py) |

可使用 Node.js 22.12+ 运行离线测试。

```sh
node --test signlab/wallets.test.mjs
```

图标使用 Tabler Icons，许可见 [TABLER-LICENSE.txt](public/TABLER-LICENSE.txt)。
