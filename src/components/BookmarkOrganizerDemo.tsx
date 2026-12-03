import { useEffect, useRef, useState } from 'react'
import { Toolbar } from './Toolbar'
import { Tab } from './Tab'
import { BookmarkBar } from './BookmarkBar'
import './bookmark-organizer.css'

type Phase = 'ready' | 'scanning' | 'cleanup' | 'classifying' | 'structure' | 'applying' | 'done' | 'undone'
type Page = 'bookmarks' | 'preview'
type Candidate = { id: string; name: string; url: string; detail: string }

const IMPORTED_COUNT = 68
const INVALID: Candidate[] = [
  { id: 'i1', name: '2021 版设计规范', url: 'design.example.com/guideline-2021', detail: '404 · 页面不存在' },
  { id: 'i2', name: '旧产品需求文档', url: 'docs.example.com/prd/archive', detail: '404 · 页面不存在' },
  { id: 'i3', name: '旧版组件库入口', url: 'ui.example.com/v1/components', detail: '404 · 页面不存在' },
  { id: 'i4', name: '历史活动链接', url: 'event.example.com/2022', detail: '域名无法解析' },
]
const DUPLICATES: Candidate[] = [
  { id: 'd1', name: 'Figma 官方网站', url: 'figma.com', detail: '2 处收藏 · 保留「设计工具」中的版本' },
  { id: 'd2', name: 'GitHub', url: 'github.com', detail: '2 处收藏 · 保留「开发工具」中的版本' },
  { id: 'd3', name: 'Notion 帮助中心', url: 'notion.so/help', detail: '2 处收藏 · 保留最近添加的版本' },
]
const FOLDERS = [
  { id: 'research', name: 'AI 与产品研究', color: '#6175d8', icon: '✦', items: ['AI Agent 设计模式', 'OpenAI 开发者文档', 'AI 产品趋势观察', 'Browser Agent 研究'] },
  { id: 'design', name: '设计工具与资源', color: '#be82db', icon: '◈', items: ['Figma 官方网站', 'Material Design', '交互设计资源', '图标与组件库'] },
  { id: 'dev', name: '技术与开发', color: '#54a493', icon: '⌘', items: ['GitHub', 'React 文档', 'TypeScript 手册', '浏览器开发文档'] },
  { id: 'work', name: '工作与协作', color: '#d49d51', icon: '▤', items: ['项目管理', 'Notion 帮助中心', '需求文档', '团队知识库'] },
  { id: 'life', name: '生活与兴趣', color: '#6a9fbe', icon: '☼', items: ['旅行目的地', '咖啡与美食', '阅读清单', '影音收藏'] },
]
const ORIGINAL_ROWS = [
  ['Figma 官方网站', 'figma.com', '未命名文件夹 (2)'],
  ['GitHub', 'github.com', '导入的书签'],
  ['2021 版设计规范', 'design.example.com/guideline-2021', '旧收藏'],
  ['AI Agent 设计模式', 'research.example.com/agent', '未命名文件夹'],
  ['Notion 帮助中心', 'notion.so/help', '常用网站'],
  ['Figma 官方网站', 'figma.com', '旧收藏'],
  ['React 文档', 'react.dev', '导入的书签'],
  ['GitHub', 'github.com', '常用网站'],
  ['旅行目的地', 'travel.example.com', '未命名文件夹 (2)'],
]
const PHASE_STEPS: Record<'scanning' | 'classifying' | 'applying', { name: string; description: string }[]> = {
  scanning: [
    { name: '已读取浏览器书签', description: '读取 68 条本地导入书签及目录信息' },
    { name: '已检查链接状态', description: '发现 4 条疑似失效，排除登录受限和临时网络失败' },
    { name: '已检测重复地址', description: '对 URL 标准化后发现 3 组完全重复' },
    { name: '已生成清理建议', description: '待你确认后才会修改收藏数据' },
  ],
  classifying: [
    { name: '已读取保留书签的标题与域名', description: '提取标题、网址与现有文件夹' },
    { name: '已识别收藏主题', description: '综合内容语义与现有目录生成分类' },
    { name: '已生成新目录预览', description: '暂未修改实际书签结构' },
  ],
  applying: [
    { name: '已创建目标文件夹', description: '建立 5 个一级分类目录' },
    { name: '已移动书签到对应目录', description: '保留书签链接和收藏内容' },
  ],
}

function BotMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M16 3.3 25.8 9l1.6 10.7L16 28.7 4.6 19.7 6.2 9 16 3.3Z" fill="#3A76F6" />
      <path d="m16 8.1 2.1 5.9 5.9 2.1-5.9 2.1-2.1 5.9-2.1-5.9-5.9-2.1 5.9-2.1L16 8.1Z" fill="white" />
      <circle cx="26.4" cy="5.2" r="3.1" fill="#9D6AF4" />
    </svg>
  )
}
function Glyph({ name, size = 16 }: { name: 'check' | 'chevron' | 'folder' | 'search' | 'close' | 'undo' | 'expand' | 'spark' | 'plus'; size?: number }) {
  const d: Record<typeof name, React.ReactNode> = {
    check: <path d="m4 9 3 3 6-7" />,
    chevron: <path d="m4.5 6 3.5 3.5L11.5 6" />,
    folder: <path d="M2 4h5l1.5 2H14v7H2z" />,
    search: <><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3.5 3.5" /></>,
    close: <path d="M4 4 12 12M12 4 4 12" />,
    undo: <><path d="M6 4 2 8l4 4" /><path d="M2 8h8a4 4 0 0 1 0 8" /></>,
    expand: <><path d="M4 6V3h9M12 10v3H3" /></>,
    spark: <path d="m8 1.5 1.7 4.8L14.5 8l-4.8 1.7L8 14.5 6.3 9.7 1.5 8l4.8-1.7Z" />,
    plus: <path d="M8 3v10M3 8h10" />,
  }
  return <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d[name]}</svg>
}
function Action({ children, onClick, subtle = false, disabled = false }: { children: React.ReactNode; onClick: () => void; subtle?: boolean; disabled?: boolean }) {
  return <button type="button" className={subtle ? 'bo-btn bo-btn-subtle' : 'bo-btn bo-btn-primary'} onClick={onClick} disabled={disabled}>{children}</button>
}
function ToolEvent({ name, description, done, running = false }: { name: string; description: string; done: boolean; running?: boolean }) {
  return (
    <details className="bo-tool">
      <summary>
        <span className={done ? 'bo-tool-state bo-done' : running ? 'bo-tool-state bo-loading' : 'bo-tool-state'}>{done ? <Glyph name="check" size={13} /> : running ? <span className="bo-spinner" /> : '·'}</span>
        <span className="bo-tool-label">{name}</span>
        <Glyph name="chevron" size={13} />
      </summary>
      <div className="bo-tool-details">{description}</div>
    </details>
  )
}
function CandidateList({ title, subtitle, rows, selected, onChange }: { title: string; subtitle: string; rows: Candidate[]; selected: string[]; onChange: (next: string[]) => void }) {
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter(v => v !== id) : [...selected, id])
  return (
    <section className="bo-candidate-wrap">
      <div className="bo-candidate-heading"><strong>{title}</strong><span>{subtitle}</span></div>
      <div className="bo-candidate-list">
        {rows.map(item => <label className="bo-candidate" key={item.id}>
          <input type="checkbox" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} />
          <span className="bo-candidate-copy"><strong>{item.name}</strong><small>{item.url}</small><em>{item.detail}</em></span>
        </label>)}
      </div>
    </section>
  )
}

export default function BookmarkOrganizerDemo() {
  const [phase, setPhase] = useState<Phase>('ready')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showBubble, setShowBubble] = useState(true)
  const [progress, setProgress] = useState(0)
  const [invalidSelected, setInvalidSelected] = useState(INVALID.map(x => x.id))
  const [duplicatesSelected, setDuplicatesSelected] = useState(DUPLICATES.map(x => x.id))
  const [removedInvalid, setRemovedInvalid] = useState(0)
  const [removedDuplicate, setRemovedDuplicate] = useState(0)
  const [page, setPage] = useState<Page>('bookmarks')
  const [selectedFolder, setSelectedFolder] = useState('all')
  const [expandedActivity, setExpandedActivity] = useState(true)
  const [input, setInput] = useState('')
  const [toast, setToast] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (phase !== 'scanning' && phase !== 'classifying' && phase !== 'applying') return
    const steps = PHASE_STEPS[phase]
    let i = 0
    const id = window.setInterval(() => {
      i += 1
      setProgress(i)
      if (i >= steps.length) {
        window.clearInterval(id)
        setPhase(phase === 'scanning' ? 'cleanup' : phase === 'classifying' ? 'structure' : 'done')
      }
    }, 800)
    return () => window.clearInterval(id)
  }, [phase])

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [phase, progress, expandedActivity])

  function start() {
    setPhase('scanning')
    setProgress(0)
    setSidebarOpen(true)
    setShowBubble(false)
    setPage('bookmarks')
    setSelectedFolder('all')
    setToast('')
  }
  function reset() {
    setPhase('ready')
    setProgress(0)
    setInvalidSelected(INVALID.map(x => x.id))
    setDuplicatesSelected(DUPLICATES.map(x => x.id))
    setRemovedInvalid(0)
    setRemovedDuplicate(0)
    setSidebarOpen(false)
    setShowBubble(true)
    setPage('bookmarks')
    setSelectedFolder('all')
    setToast('已重新导入演示书签，可以再次触发整理')
  }
  function confirmCleanup(skip = false) {
    setRemovedInvalid(skip ? 0 : invalidSelected.length)
    setRemovedDuplicate(skip ? 0 : duplicatesSelected.length)
    setProgress(0)
    setPhase('classifying')
  }
  function apply() {
    setProgress(0)
    setPhase('applying')
    setPage('bookmarks')
    setSelectedFolder('all')
  }
  function send() {
    if (!input.trim()) return
    if (phase === 'ready' || phase === 'undone') start()
    else if (phase === 'cleanup') confirmCleanup()
    else if (phase === 'structure') apply()
    else setToast('当前任务正在执行或等待结果，请按界面提示继续')
    setInput('')
  }

  const arranged = phase === 'done'
  const remaining = IMPORTED_COUNT - removedInvalid - removedDuplicate
  const weights = [0.295, 0.213, 0.197, 0.164]
  const counts = weights.map(w => Math.floor(remaining * w))
  counts.push(remaining - counts.reduce((a, b) => a + b, 0))
  const phaseIsBusy = phase === 'scanning' || phase === 'classifying' || phase === 'applying'
  const steps = phase === 'scanning' ? PHASE_STEPS.scanning : phase === 'classifying' ? PHASE_STEPS.classifying : PHASE_STEPS.applying
  const showRunning = phaseIsBusy
  const toolProgress = showRunning ? progress : phase === 'cleanup' ? PHASE_STEPS.scanning.length : phase === 'structure' ? PHASE_STEPS.classifying.length : PHASE_STEPS.applying.length
  const priorSteps = phase === 'cleanup' ? PHASE_STEPS.scanning : phase === 'structure' ? PHASE_STEPS.classifying : steps

  return (
    <div className="bo-app">
      <div className="bo-hint"><span>DEMO / 智能整理书签</span><button onClick={reset} type="button">重新导入演示书签 ↻</button><span>模拟数据 · 不会修改真实浏览器</span></div>
      <div className="bo-browser">
        <header className="bo-tabs">
          <div className="bo-traffic"><i /><i /><i /></div>
          <div className="bo-tab-item" role="tab" tabIndex={0} aria-selected={page === 'bookmarks'} onClick={() => setPage('bookmarks')} onKeyDown={e => e.key === 'Enter' && setPage('bookmarks')}><Tab label="书签管理器" selected={page === 'bookmarks'} icon={<Glyph name="folder" size={15} />} /></div>
          {page === 'preview' && <div className="bo-tab-item" role="tab" tabIndex={0} aria-selected={true} onClick={() => setPage('preview')} onKeyDown={e => e.key === 'Enter' && setPage('preview')}><Tab label="整理结构预览" selected icon={<Glyph name="folder" size={15} />} /></div>}
          <span className="bo-new-tab" aria-hidden="true"><Glyph name="plus" /></span>
          <span className="bo-window-label">Lenovo Browser</span>
        </header>
        <div className="bo-browser-inner">
          <Toolbar
            urlText={page === 'preview' ? 'browser://bookmarks/preview' : 'browser://bookmarks'}
            onBookmark={() => setPage('bookmarks')}
            assistantButton={
              <button className={'bo-toolbar-agent' + (showBubble ? ' bo-proactive' : '')} type="button" onClick={startIfNeeded} aria-label="打开 Browser Bot">
                <BotMark size={20} /><strong>Browser Bot</strong>
                {showBubble && <span>整理一下刚导入的书签？</span>}
              </button>
            }
          />
          <div className="bo-bookmark-bar"><BookmarkBar items={[{ label: '书签' }, { label: 'Figma' }, { label: 'GitHub' }, { label: 'AI 研究' }]} /></div>
          <div className="bo-content-row">
            <main className="bo-page">
              <div className="bo-page-header">
                <div className="bo-page-header-copy">
                  <span className="bo-eyebrow">BOOKMARK MANAGER</span>
                  <h1>{page === 'preview' ? '整理后的书签结构' : '书签管理器'}</h1>
                  <p>{page === 'preview' ? '以下为拟调整的目录结构，确认前不会修改书签。' : arranged ? '书签已按照主题重新分类，结构已更新。' : '刚从其他浏览器导入了 68 条书签，部分目录比较杂乱。'}</p>
                </div>
                {page === 'preview' ? <button className="bo-page-action" onClick={() => setPage('bookmarks')}>← 返回书签</button> : <button className="bo-page-action" type="button" onClick={reset}><Glyph name="plus" /> 导入书签</button>}
              </div>

              <div className="bo-manager">
                <nav className="bo-folder-nav">
                  <div className="bo-nav-title">我的收藏</div>
                  <button className={selectedFolder === 'all' ? 'selected' : ''} onClick={() => setSelectedFolder('all')}><Glyph name="folder" /> 所有书签 <span>{arranged ? remaining : IMPORTED_COUNT}</span></button>
                  {page === 'preview' || arranged ? FOLDERS.map((f, i) => <button className={selectedFolder === f.id ? 'selected' : ''} key={f.id} onClick={() => setSelectedFolder(f.id)}><span style={{ color: f.color }}>{f.icon}</span>{f.name}<span>{counts[i]}</span></button>) : ['书签栏', '导入的书签', '未命名文件夹', '未命名文件夹 (2)', '旧收藏', '常用网站'].map((name, i) => <button key={name} className={selectedFolder === name ? 'selected' : ''} onClick={() => setSelectedFolder(name)}><Glyph name="folder" />{name}<span>{[7,16,12,11,9,13][i]}</span></button>)}
                </nav>
                <div className="bo-bookmark-content">
                  {page === 'preview' || arranged ? (
                    <>
                      <div className="bo-content-title"><h2>{selectedFolder === 'all' ? '按主题整理' : FOLDERS.find(f => f.id === selectedFolder)?.name}</h2><span>{selectedFolder === 'all' ? '5 个文件夹' : '预览内容'}</span></div>
                      {selectedFolder === 'all' ? <div className="bo-category-cards">{FOLDERS.map((f, i) => <button key={f.id} className="bo-category-card" onClick={() => setSelectedFolder(f.id)}><span className="bo-category-icon" style={{ color: f.color, backgroundColor: f.color + '18' }}>{f.icon}</span><span><strong>{f.name}</strong><small>{counts[i]} 条书签</small></span><span className="bo-chevron">›</span></button>)}</div> : <div className="bo-bookmark-list">{(FOLDERS.find(f => f.id === selectedFolder)?.items ?? []).map(name => <div key={name} className="bo-bookmark-row"><span className="bo-favicon">✦</span><div><strong>{name}</strong><small>收藏的网页 · 预览条目</small></div></div>)}</div>}
                      {page === 'preview' && <div className="bo-preview-note">预览模式：分类和数量为拟应用方案，尚未修改浏览器书签。</div>}
                    </>
                  ) : (
                    <>
                      <div className="bo-content-title"><h2>{selectedFolder === 'all' ? '全部书签' : selectedFolder}</h2><span>导入的收藏 · 68 条</span></div>
                      <div className="bo-import-notice"><span className="bo-notice-icon">!</span><div><strong>书签已导入</strong><p>检测到目录重叠、重复收藏和疑似失效链接，可以请 Browser Bot 帮你整理。</p></div><button onClick={start}>智能整理</button></div>
                      <div className="bo-bookmark-list">{ORIGINAL_ROWS.filter(row => selectedFolder === 'all' || row[2] === selectedFolder).map((row, i) => <div key={row[0] + i} className="bo-bookmark-row"><span className="bo-favicon">{row[0].slice(0, 1)}</span><div><strong>{row[0]}</strong><small>{row[1]}</small></div><span className="bo-row-folder">{row[2]}</span></div>)}</div>
                    </>
                  )}
                </div>
              </div>
            </main>

            {sidebarOpen && <aside className="bo-assistant">
              <header className="bo-assistant-header"><div className="bo-assistant-title"><BotMark size={24} /><strong>Browser Bot</strong></div><div className="bo-header-actions"><button title="新建任务" onClick={reset}><Glyph name="plus" /></button><button title="关闭侧边栏" onClick={() => setSidebarOpen(false)}><Glyph name="close" /></button></div></header>
              <div className="bo-chat" ref={scrollRef}>
                {phase === 'ready' ? <div className="bo-start-card"><BotMark size={28} /><h3>你好，我是 Browser Bot</h3><p>我可以帮你检查重复、失效书签，重新整理收藏目录。</p><Action onClick={start}>开始整理书签</Action></div> :
                <>
                  <div className="bo-user-message">整理一下刚导入的书签</div>
                  <section className="bo-chat-section">
                    <p className="bo-explanation">我会先检查书签链接和重复项，再根据内容生成分类方案。涉及删除或调整目录时，会先请你确认。</p>
                    <button className="bo-activity-toggle" onClick={() => setExpandedActivity(v => !v)}><span className={showRunning ? 'bo-spinner' : 'bo-small-check'}>{showRunning ? '' : '✓'}</span><span>{phase === 'scanning' || phase === 'cleanup' ? '检查书签' : phase === 'classifying' || phase === 'structure' ? '整理目录结构' : '应用书签变更'}</span><span className="bo-activity-count">{showRunning ? Math.min(toolProgress, priorSteps.length) : priorSteps.length}/{priorSteps.length}</span><Glyph name="chevron" /></button>
                    {expandedActivity && <div className="bo-activity">{priorSteps.map((step, i) => <ToolEvent key={step.name} name={step.name} description={step.description} done={!showRunning || i < toolProgress} running={showRunning && i === toolProgress} />)}</div>}
                  </section>
                  {phase === 'scanning' && <div className="bo-reasoning"><span className="bo-spinner" /> 正在分析收藏数据…</div>}
                  {phase === 'cleanup' && <section className="bo-chat-section bo-answer">
                    <h2>发现需要清理的书签</h2>
                    <p>共检查 <strong>68 条</strong>书签，发现 <strong>4 条疑似失效</strong>和 <strong>3 组重复链接</strong>。我已经选中建议处理的项目，你可以取消勾选。</p>
                    <CandidateList title="疑似失效书签" subtitle="4 项 · 建议移至回收区" rows={INVALID} selected={invalidSelected} onChange={setInvalidSelected} />
                    <CandidateList title="重复书签" subtitle="3 组 · 每组保留一条" rows={DUPLICATES} selected={duplicatesSelected} onChange={setDuplicatesSelected} />
                    <div className="bo-footnote">仅将明确重复或无法访问的项目列为候选；不会把需要登录或暂时超时的链接直接删除。所有操作均可撤销。</div>
                    <div className="bo-action-row"><Action subtle onClick={() => confirmCleanup(true)}>全部保留</Action><Action onClick={() => confirmCleanup()} >确认处理 {invalidSelected.length + duplicatesSelected.length} 项</Action></div>
                  </section>}
                  {phase === 'classifying' && <section className="bo-chat-section"><h2>清理确认已完成</h2><p>按你的选择，标记处理了 <strong>{removedInvalid} 条失效书签</strong>，合并了 <strong>{removedDuplicate} 组重复收藏</strong>。正在生成分类目录。</p><div className="bo-reasoning"><span className="bo-spinner" /> 分析书签主题中…</div></section>}
                  {phase === 'structure' && <section className="bo-chat-section bo-answer">
                    <h2>建议整理为 5 个文件夹</h2>
                    <p>在保留原有收藏链接的基础上，按主题重新归类。预计保留 <strong>{remaining} 条书签</strong>，目录结构如下：</p>
                    <div className="bo-tree-preview">{FOLDERS.map((f, i) => <div className="bo-tree-line" key={f.id}><span style={{ color: f.color }}><Glyph name="folder" /></span><strong>{f.name}</strong><small>{counts[i]} 条</small></div>)}</div>
                    <a className="bo-html-link" href="#bookmark-preview" onClick={() => { setPage('preview'); setSelectedFolder('all') }}><Glyph name="expand" size={14} /> 在新页签预览完整结构 ↗</a>
                    <div className="bo-footnote">以上仅为预览。点击确认后才会移动书签、创建文件夹。</div>
                    <div className="bo-action-row"><Action subtle onClick={() => { setToast('已保留预览，尚未修改书签') }}>暂不应用</Action><Action onClick={apply}>确认并应用</Action></div>
                  </section>}
                  {phase === 'applying' && <section className="bo-chat-section"><h2>正在应用新目录</h2><p>创建分类文件夹并移动书签，执行后将自动检查结果。</p><div className="bo-reasoning"><span className="bo-spinner" /> 正在更新书签管理器…</div></section>}
                  {phase === 'done' && <section className="bo-chat-section bo-answer">
                    <h2>书签整理完成</h2>
                    <p>已经按照你的确认完成整理，浏览器书签管理器中的目录也同步更新了。</p>
                    <div className="bo-stats"><div><strong>{removedInvalid}</strong><small>条失效书签处理</small></div><div><strong>{removedDuplicate}</strong><small>组重复收藏合并</small></div><div><strong>5</strong><small>个主题文件夹</small></div></div>
                    <p className="bo-summary">最终保留 <strong>{remaining} 条书签</strong>。可以打开书签管理器检查，也能撤销本次调整。</p>
                    <div className="bo-action-row"><Action subtle onClick={() => { setPhase('undone'); setPage('bookmarks'); setSelectedFolder('all') }}><Glyph name="undo" size={14} /> 撤销整理</Action><Action onClick={() => { setPage('bookmarks'); setSelectedFolder('all') }}>查看整理结果</Action></div>
                  </section>}
                  {phase === 'undone' && <section className="bo-chat-section bo-answer"><h2>已撤销本次整理</h2><p>模拟书签已恢复到导入时的目录结构，没有保留本次清理和分类结果。</p><Action onClick={reset}>重新开始</Action></section>}
                </>}
              </div>
              <footer className="bo-composer"><div className="bo-composer-box"><textarea rows={2} value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} placeholder="向 Browser Bot 发送消息…" /><div className="bo-compose-actions"><span>演示任务模式</span><button type="button" aria-label="发送" disabled={!input.trim()} onClick={send}>↑</button></div></div></footer>
            </aside>}
          </div>
        </div>
      </div>
      {toast && <div role="status" className="bo-toast" onClick={() => setToast('')}>{toast} <span>×</span></div>}
    </div>
  )

  function startIfNeeded() {
    if (phase === 'ready' || phase === 'undone') start()
    else setSidebarOpen(v => !v)
  }
}
