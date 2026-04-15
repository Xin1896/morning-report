import { useState, useEffect, useCallback } from 'react'

// ── Types ──────────────────────────────────────────────────────────────────

interface PriceData { price: number; change: number }

interface ReportTag { text: string; type: 'info' | 'warning' | 'danger' | 'success' | 'neutral' }

interface TradeHandle {
  tag: string
  tagColor: string
  title: string
  content: string
}

interface ActionItem { icon: string; label: string; text: string }

interface Report {
  summary: string
  tags: ReportTag[]
  signals: string[]
  handles: TradeHandle[]
  capitalFlow: string[]
  actions: ActionItem[]
}

interface MarketData {
  btc: PriceData
  eth: PriceData
  sol: PriceData
  bnb: PriceData
  fearGreed: { value: number; label: string; yesterday: number | null }
  fundingRate: number
  openInterest: string
}

interface ApiResponse {
  report: Report
  marketData: MarketData
  generatedAt: string
}

// ── Helpers ────────────────────────────────────────────────────────────────

function fmtPrice(p: number) {
  if (!p) return '—'
  return p > 100
    ? '$' + p.toLocaleString('en-US', { maximumFractionDigits: 0 })
    : '$' + p.toFixed(2)
}

function fmtChange(c: number) {
  if (c === 0) return '0.00%'
  return (c > 0 ? '+' : '') + c.toFixed(2) + '%'
}

function fmtTime(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString('zh-CN', {
    timeZone: 'Asia/Singapore',
    month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  }) + ' SGT'
}

function fmtDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('zh-CN', {
    timeZone: 'Asia/Singapore',
    year: 'numeric', month: 'long', day: 'numeric', weekday: 'long',
  })
}

// ── Small components ───────────────────────────────────────────────────────

function Tag({ text, type }: ReportTag) {
  const colors: Record<string, string> = {
    info:    'tag-info',
    warning: 'tag-warning',
    danger:  'tag-danger',
    success: 'tag-success',
    neutral: 'tag-neutral',
  }
  return <span className={`tag ${colors[type] ?? 'tag-neutral'}`}>{text}</span>
}

function PriceCard({ symbol, data }: { symbol: string; data: PriceData }) {
  const up = data.change >= 0
  return (
    <div className="price-card">
      <div className="price-symbol">{symbol}</div>
      <div className={`price-value ${up ? 'up' : 'down'}`}>{fmtPrice(data.price)}</div>
      <div className={`price-change ${up ? 'up' : 'down'}`}>24h {fmtChange(data.change)}</div>
    </div>
  )
}

function HandleCard({ handle }: { handle: TradeHandle }) {
  return (
    <div className="handle-card">
      <span className="handle-tag" style={{ background: handle.tagColor + '18', color: handle.tagColor, border: `1px solid ${handle.tagColor}40` }}>
        {handle.tag}
      </span>
      <div className="handle-title">{handle.title}</div>
      <div className="handle-content">{handle.content}</div>
    </div>
  )
}

function Skeleton() {
  return (
    <div className="skeleton-wrap">
      <div className="skel skel-header" />
      <div className="skel-row">
        <div className="skel skel-box" />
        <div className="skel skel-box" />
      </div>
      <div className="skel-grid">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skel skel-card" />)}
      </div>
      <div className="skel skel-block" />
      <div className="skel skel-block short" />
    </div>
  )
}

// ── Report sections ────────────────────────────────────────────────────────

function ReportHeader({ report, marketData, generatedAt }: { report: Report; marketData: MarketData; generatedAt: string }) {
  return (
    <div className="section header-section">
      <div className="header-top">
        <div className="header-brand">
          <span className="brand-emoji">📊</span>
          <span className="brand-title">交易晨报</span>
          <span className="brand-emoji">📈</span>
        </div>
        <div className="header-date">{fmtDate(generatedAt)}</div>
      </div>

      <p className="summary-text">{report.summary}</p>

      <div className="tags-row">
        {(report.tags ?? []).map((t, i) => <Tag key={i} {...t} />)}
      </div>

      <div className="etf-row">
        <div className="etf-pill btc-pill">
          <span className="etf-dot" style={{ background: '#F7931A' }} />
          BTC 资金费率&nbsp;<strong>{marketData.fundingRate.toFixed(4)}%</strong>
        </div>
        <div className="etf-pill eth-pill">
          <span className="etf-dot" style={{ background: '#627EEA' }} />
          恐慌贪婪指数&nbsp;<strong>{marketData.fearGreed.value}</strong>
          &nbsp;·&nbsp;{marketData.fearGreed.label}
        </div>
      </div>
    </div>
  )
}

function MarketRow({ report, marketData }: { report: Report; marketData: MarketData }) {
  return (
    <div className="market-row">
      {/* Left: price grid */}
      <div className="section market-section">
        <div className="section-title">市场快照</div>
        <div className="price-grid">
          <PriceCard symbol="BTC" data={marketData.btc} />
          <PriceCard symbol="ETH" data={marketData.eth} />
          <PriceCard symbol="SOL" data={marketData.sol} />
          <PriceCard symbol="BNB" data={marketData.bnb} />
        </div>
      </div>

      {/* Right: signals */}
      <div className="section signals-section">
        <div className="section-title">结构信号</div>
        <ul className="signal-list">
          {(report.signals ?? []).map((s, i) => (
            <li key={i} className="signal-item">
              <span className="signal-dot" />
              <span>{s}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function HandlesSection({ handles }: { handles: TradeHandle[] }) {
  return (
    <div className="section">
      <div className="section-title">今天最重要的 4 个交易抓手</div>
      <div className="handles-grid">
        {(handles ?? []).map((h, i) => <HandleCard key={i} handle={h} />)}
      </div>
    </div>
  )
}

function CapitalFlowSection({ items }: { items: string[] }) {
  return (
    <div className="section">
      <div className="section-title">资金流与风险</div>
      <ul className="bullet-list">
        {(items ?? []).map((s, i) => (
          <li key={i} className="bullet-item">
            <span className="bullet-dot">•</span>
            <span>{s}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ActionSection({ actions }: { actions: ActionItem[] }) {
  return (
    <div className="section">
      <div className="section-title">今日动作清单</div>
      <ul className="action-list">
        {(actions ?? []).map((a, i) => (
          <li key={i} className="action-item">
            <span className="action-icon">{a.icon}</span>
            <span>
              <strong>{a.label}：</strong>
              {a.text}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ReportFooter({ generatedAt }: { generatedAt: string }) {
  return (
    <div className="report-footer">
      AI 生成 · 仅供参考，不构成投资建议 · 生成时间：{fmtTime(generatedAt)}
    </div>
  )
}

// ── Main App ───────────────────────────────────────────────────────────────

type Status = 'idle' | 'loading' | 'done' | 'error'

export default function App() {
  const [status, setStatus] = useState<Status>('idle')
  const [data, setData]   = useState<ApiResponse | null>(null)
  const [error, setError] = useState<string>('')

  const generate = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const res = await fetch('/api/generate')
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }
      const json: ApiResponse = await res.json()
      setData(json)
      setStatus('done')
    } catch (e: any) {
      setError(e.message ?? String(e))
      setStatus('error')
    }
  }, [])

  useEffect(() => { generate() }, [generate])

  return (
    <div className="page">
      {/* Top bar */}
      <div className="topbar">
        <span className="topbar-title">📊 交易晨报</span>
        <button
          className="regen-btn"
          onClick={generate}
          disabled={status === 'loading'}
        >
          {status === 'loading' ? '生成中…' : '重新生成'}
        </button>
      </div>

      <div className="report-column">
        {status === 'loading' && <Skeleton />}

        {status === 'error' && (
          <div className="error-box">
            <div className="error-icon">⚠️</div>
            <div className="error-msg">{error}</div>
            <button className="regen-btn" onClick={generate}>重试</button>
          </div>
        )}

        {status === 'done' && data && (
          <div className="report-card">
            <ReportHeader
              report={data.report}
              marketData={data.marketData}
              generatedAt={data.generatedAt}
            />
            <MarketRow report={data.report} marketData={data.marketData} />
            <HandlesSection handles={data.report.handles} />
            <CapitalFlowSection items={data.report.capitalFlow} />
            <ActionSection actions={data.report.actions} />
            <ReportFooter generatedAt={data.generatedAt} />
          </div>
        )}
      </div>
    </div>
  )
}
