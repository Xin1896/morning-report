import Anthropic from '@anthropic-ai/sdk'

async function safeFetch(url: string): Promise<any> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

function fmtPrice(p: number) {
  return p > 100
    ? '$' + p.toLocaleString('en-US', { maximumFractionDigits: 0 })
    : '$' + p.toFixed(2)
}

function fmtChange(c: number) {
  return (c >= 0 ? '+' : '') + c.toFixed(2) + '%'
}

export default async function handler(req: any, res: any) {
  // Allow GET and POST
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    // ── 1. Fetch market data in parallel ──────────────────────────────────
    const [prices, fng, funding, btcOi] = await Promise.all([
      safeFetch(
        'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,binancecoin&vs_currencies=usd&include_24hr_change=true&include_market_cap=true'
      ),
      safeFetch('https://api.alternative.me/fng/?limit=2'),
      safeFetch('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=BTCUSDT'),
      safeFetch('https://fapi.binance.com/fapi/v1/openInterest?symbol=BTCUSDT'),
    ])

    const btc = {
      price: prices?.bitcoin?.usd ?? 0,
      change: prices?.bitcoin?.usd_24h_change ?? 0,
    }
    const eth = {
      price: prices?.ethereum?.usd ?? 0,
      change: prices?.ethereum?.usd_24h_change ?? 0,
    }
    const sol = {
      price: prices?.solana?.usd ?? 0,
      change: prices?.solana?.usd_24h_change ?? 0,
    }
    const bnb = {
      price: prices?.binancecoin?.usd ?? 0,
      change: prices?.binancecoin?.usd_24h_change ?? 0,
    }

    const todayFng = fng?.data?.[0]
    const yestFng  = fng?.data?.[1]
    const fearGreed = {
      value: todayFng ? parseInt(todayFng.value) : 50,
      label: todayFng?.value_classification ?? 'Neutral',
      yesterday: yestFng ? parseInt(yestFng.value) : null,
    }

    const fundingRate = funding?.lastFundingRate
      ? parseFloat(funding.lastFundingRate) * 100
      : 0

    const openInterest = btcOi?.openInterest
      ? parseFloat(btcOi.openInterest).toLocaleString('en-US', { maximumFractionDigits: 0 })
      : 'N/A'

    const marketData = { btc, eth, sol, bnb, fearGreed, fundingRate, openInterest }

    // ── 2. Build prompt ───────────────────────────────────────────────────
    const now = new Date()
    const dateStr = now.toLocaleDateString('zh-CN', {
      timeZone: 'Asia/Singapore',
      year: 'numeric', month: 'long', day: 'numeric', weekday: 'long',
    })

    const fngDelta = fearGreed.yesterday !== null
      ? `（较昨日 ${fearGreed.yesterday} ${fearGreed.value > fearGreed.yesterday ? '修复' : '下跌'}）`
      : ''

    const fundingDesc = fundingRate < 0
      ? `${fundingRate.toFixed(4)}%，空头支付多头（偏多信号）`
      : `${fundingRate.toFixed(4)}%，多头支付空头（偏热信号）`

    const prompt = `你是一位专业的加密货币市场分析师，风格犀利、直接、有立场，像顶级交易员写给交易员看。

今天是 ${dateStr}。以下是实时市场数据：

**价格（24h）：**
- BTC：${fmtPrice(btc.price)}（${fmtChange(btc.change)}）
- ETH：${fmtPrice(eth.price)}（${fmtChange(eth.change)}）
- SOL：${fmtPrice(sol.price)}（${fmtChange(sol.change)}）
- BNB：${fmtPrice(bnb.price)}（${fmtChange(bnb.change)}）

**情绪与衍生品：**
- 恐慌贪婪指数：${fearGreed.value}（${fearGreed.label}）${fngDelta}
- BTC 资金费率：${fundingDesc}
- BTC 未平仓合约：${openInterest} BTC

请生成一份完整交易晨报，严格按以下 JSON 格式返回，不要有任何其他文字：

{
  "summary": "2-3句话执行摘要，必须有明确立场，不模棱两可",
  "tags": [
    { "text": "恐慌 ${fearGreed.value}${fngDelta ? fngDelta.replace(/[（）]/g, '') : ''}，${fearGreed.label}", "type": "warning" },
    { "text": "BTC 费率 ${fundingRate.toFixed(4)}%，${fundingRate < 0 ? '空头未死' : '多头偏热'}", "type": "${fundingRate < 0 ? 'info' : 'danger'}" },
    { "text": "今日关键：[用5个字内概括最重要的一件事]", "type": "success" },
    { "text": "OI ${openInterest} BTC，[一句话评价持仓水平]", "type": "neutral" }
  ],
  "signals": [
    "BTC结构信号：基于价格和资金费率的分析",
    "ETH信号：ETH相对BTC的结构判断",
    "情绪信号：基于恐慌指数和持仓的判断",
    "风险提示：当前最需要警惕的一个风险"
  ],
  "handles": [
    {
      "tag": "BTC 主线",
      "tagColor": "#3B82F6",
      "title": "3-5字的核心策略",
      "content": "具体操作逻辑和条件，50字以内，有数字有条件"
    },
    {
      "tag": "ETH 补涨",
      "tagColor": "#8B5CF6",
      "title": "3-5字的核心策略",
      "content": "ETH的具体策略，结合ETH/BTC比值逻辑"
    },
    {
      "tag": "SOL 风险",
      "tagColor": "#10B981",
      "title": "3-5字的核心策略",
      "content": "SOL的机会或风险提示"
    },
    {
      "tag": "宏观对冲",
      "tagColor": "#F59E0B",
      "title": "今晚关注",
      "content": "宏观层面的关注点和对冲思路"
    }
  ],
  "capitalFlow": [
    "主力资金：基于当前市场状态对机构资金方向的判断",
    "最大风险：[具体说明当前最大的下行风险]",
    "噪音过滤：[说明哪类信息此时不应过度解读]"
  ],
  "actions": [
    { "icon": "✅", "label": "做多触发", "text": "具体的入场条件（有价格或信号）" },
    { "icon": "✅", "label": "相对价值", "text": "ETH/BTC或其他相对价值交易思路" },
    { "icon": "⚠️", "label": "风险对冲", "text": "当前如何对冲组合风险" },
    { "icon": "🚫", "label": "套利雷达", "text": "当前套利机会评估，暂无则说明原因" }
  ]
}`

    // ── 3. Call Claude ────────────────────────────────────────────────────
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

    const message = await client.messages.create({
      model: 'claude-opus-4-6',
      max_tokens: 2048,
      messages: [{ role: 'user', content: prompt }],
    })

    const rawText = message.content[0].type === 'text' ? message.content[0].text : '{}'
    const jsonMatch = rawText.match(/\{[\s\S]*\}/)

    let report: any = {}
    if (jsonMatch) {
      try { report = JSON.parse(jsonMatch[0]) } catch { report = { summary: rawText } }
    }

    // ── 4. Return ─────────────────────────────────────────────────────────
    res.status(200).json({ report, marketData, generatedAt: now.toISOString() })
  } catch (err: any) {
    console.error('[generate]', err)
    res.status(500).json({ error: err?.message ?? String(err) })
  }
}
